import {
  PinCodeSchema,
  SESSION_TIMEOUT_OPTIONS,
  type SessionTimeoutMinutes,
} from '../validation/schemas';

const PIN_STORAGE_PREFIX = 'ledgerloop_pin_v1_';
const TIMEOUT_STORAGE_PREFIX = 'ledgerloop_timeout_v1_';
const ACTIVITY_STORAGE_PREFIX = 'ledgerloop_activity_v1_';

const MAX_PIN_ATTEMPTS = 5;
const PBKDF2_ITERATIONS = 100_000;

interface StoredPinRecord {
  saltHex: string;
  hashHex: string;
  failedAttempts: number;
  lockedUntil: number;
  lockoutCount: number;
  updatedAt: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePinHashHex(pin: string, uid: string, salt: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  const encoder = new TextEncoder();

  if (subtle) {
    const keyMaterial = await subtle.importKey(
      'raw',
      encoder.encode(`${uid}:${pin}`),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: new Uint8Array(salt).buffer,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return bytesToHex(new Uint8Array(bits));
  }

  // Deterministic fallback only if Web Crypto subtle is unavailable in a restricted context
  let acc = 2166136261;
  const payload = `${bytesToHex(salt)}:${uid}:${pin}`;
  for (let i = 0; i < payload.length; i++) {
    acc ^= payload.charCodeAt(i);
    acc = Math.imul(acc, 16777619);
  }
  return (acc >>> 0).toString(16).padStart(8, '0');
}

function readPinRecord(uid: string): StoredPinRecord | null {
  try {
    const raw = window.localStorage.getItem(`${PIN_STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPinRecord>;
    if (typeof parsed.saltHex !== 'string' || typeof parsed.hashHex !== 'string') {
      return null;
    }
    return {
      saltHex: parsed.saltHex,
      hashHex: parsed.hashHex,
      failedAttempts: typeof parsed.failedAttempts === 'number' ? parsed.failedAttempts : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : 0,
      lockoutCount: typeof parsed.lockoutCount === 'number' ? parsed.lockoutCount : 0,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function writePinRecord(uid: string, record: StoredPinRecord): void {
  try {
    window.localStorage.setItem(`${PIN_STORAGE_PREFIX}${uid}`, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function hasPinConfigured(uid: string): boolean {
  return readPinRecord(uid) !== null;
}

export function getPinLockoutRemainingSec(uid: string): number {
  const record = readPinRecord(uid);
  if (!record || !record.lockedUntil) return 0;
  const diffMs = record.lockedUntil - Date.now();
  return diffMs > 0 ? Math.ceil(diffMs / 1000) : 0;
}

export async function setUserPin(uid: string, rawPin: string): Promise<void> {
  const pin = PinCodeSchema.parse(rawPin);
  const salt = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(salt);
  } else {
    for (let i = 0; i < salt.length; i++) {
      salt[i] = Math.floor(Math.random() * 256);
    }
  }
  const hashHex = await derivePinHashHex(pin, uid, salt);
  writePinRecord(uid, {
    saltHex: bytesToHex(salt),
    hashHex,
    failedAttempts: 0,
    lockedUntil: 0,
    lockoutCount: 0,
    updatedAt: Date.now(),
  });
}

export function clearUserPin(uid: string): void {
  try {
    window.localStorage.removeItem(`${PIN_STORAGE_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}

export async function verifyUserPin(
  uid: string,
  rawPin: string,
): Promise<{ ok: boolean; remainingAttempts: number; lockoutSeconds: number; message?: string }> {
  const record = readPinRecord(uid);
  if (!record) {
    return { ok: false, remainingAttempts: 0, lockoutSeconds: 0, message: 'No PIN is set on this device.' };
  }

  const now = Date.now();
  if (record.lockedUntil > now) {
    const lockoutSeconds = Math.ceil((record.lockedUntil - now) / 1000);
    return {
      ok: false,
      remainingAttempts: 0,
      lockoutSeconds,
      message: `Too many wrong attempts. Try again in ${lockoutSeconds}s or sign in again.`,
    };
  }

  const parsed = PinCodeSchema.safeParse(rawPin);
  if (!parsed.success) {
    return {
      ok: false,
      remainingAttempts: Math.max(0, MAX_PIN_ATTEMPTS - record.failedAttempts),
      lockoutSeconds: 0,
      message: 'Enter a 4 to 6 digit PIN.',
    };
  }

  const candidateHash = await derivePinHashHex(parsed.data, uid, hexToBytes(record.saltHex));
  if (constantTimeEqual(candidateHash, record.hashHex)) {
    writePinRecord(uid, {
      ...record,
      failedAttempts: 0,
      lockedUntil: 0,
      lockoutCount: 0,
    });
    return { ok: true, remainingAttempts: MAX_PIN_ATTEMPTS, lockoutSeconds: 0 };
  }

  const nextAttempts = record.failedAttempts + 1;
  if (nextAttempts >= MAX_PIN_ATTEMPTS) {
    const nextLockoutCount = record.lockoutCount + 1;
    const lockoutSec = nextLockoutCount >= 2 ? 300 : 60;
    writePinRecord(uid, {
      ...record,
      failedAttempts: 0,
      lockedUntil: now + lockoutSec * 1000,
      lockoutCount: nextLockoutCount,
    });
    return {
      ok: false,
      remainingAttempts: 0,
      lockoutSeconds: lockoutSec,
      message: `Too many wrong PIN attempts. Locked for ${lockoutSec}s.`,
    };
  }

  writePinRecord(uid, {
    ...record,
    failedAttempts: nextAttempts,
  });

  const remaining = MAX_PIN_ATTEMPTS - nextAttempts;
  return {
    ok: false,
    remainingAttempts: remaining,
    lockoutSeconds: 0,
    message: `Incorrect PIN. ${remaining} attempt${remaining === 1 ? '' : 's'} left before cooldown.`,
  };
}

export function getSessionTimeoutMinutes(uid: string): SessionTimeoutMinutes {
  try {
    const raw = window.localStorage.getItem(`${TIMEOUT_STORAGE_PREFIX}${uid}`);
    const parsed = Number(raw);
    if ((SESSION_TIMEOUT_OPTIONS as readonly number[]).includes(parsed)) {
      return parsed as SessionTimeoutMinutes;
    }
  } catch {
    // Ignore storage errors
  }
  return 15;
}

export function setSessionTimeoutMinutes(uid: string, minutes: SessionTimeoutMinutes): void {
  try {
    window.localStorage.setItem(`${TIMEOUT_STORAGE_PREFIX}${uid}`, String(minutes));
  } catch {
    // Ignore storage errors
  }
}

export function touchSessionActivity(uid: string, at = Date.now()): void {
  try {
    window.localStorage.setItem(`${ACTIVITY_STORAGE_PREFIX}${uid}`, String(at));
  } catch {
    // Ignore storage errors
  }
}

export function getLastSessionActivity(uid: string): number | null {
  try {
    const raw = window.localStorage.getItem(`${ACTIVITY_STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    const val = Number(raw);
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

export function isSessionExpired(uid: string, timeoutMinutes: SessionTimeoutMinutes): boolean {
  const last = getLastSessionActivity(uid);
  if (!last) return false;
  return Date.now() - last >= timeoutMinutes * 60_000;
}

export function clearSessionActivity(uid: string): void {
  try {
    window.localStorage.removeItem(`${ACTIVITY_STORAGE_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}
