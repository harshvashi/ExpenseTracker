import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './config';
import {
  GoalContributionSchema,
  GoalInputSchema,
  HabitInputSchema,
  InvestmentContributionSchema,
  InvestmentInputSchema,
  sanitizePlainText,
  SettingsInputSchema,
  TransactionInputSchema,
} from '../validation/schemas';
import {
  BADGE_CATALOG,
  computeLevelFromXp,
  formatMoney,
  getIsoDateOffset,
  getIsoWeekKey,
  getTodayIsoDate,
  VALIDATION_LIMITS,
  type AppNotification,
  type BadgeEvaluationContext,
  type CountryCode,
  type CurrencyCode,
  type Habit,
  type HabitCategory,
  type HabitFrequency,
  type HabitLog,
  type InvestmentAccount,
  type InvestmentRiskLevel,
  type LanguageCode,
  type SavingsGoal,
  type ThemeMode,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
  type UnlockedBadge,
  type UserProfile,
} from '../types/ledger';

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function sanitizeText(val: string, maxLen: number, fallback = ''): string {
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed || fallback;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

function computeUpdatedStreak(
  lastDate: string,
  today: string,
  currentStreak: number,
  longestStreak: number,
  streakFreezes: number,
): {
  currentStreak: number;
  longestStreak: number;
  streakFreezes: number;
  usedFreeze: boolean;
  advanced: boolean;
} {
  if (lastDate === today) {
    return {
      currentStreak,
      longestStreak,
      streakFreezes,
      usedFreeze: false,
      advanced: false,
    };
  }
  const yesterday = getIsoDateOffset(-1);
  const twoDaysAgo = getIsoDateOffset(-2);

  if (lastDate === yesterday) {
    const next = currentStreak + 1;
    return {
      currentStreak: next,
      longestStreak: Math.max(longestStreak, next),
      streakFreezes,
      usedFreeze: false,
      advanced: true,
    };
  }
  if (lastDate === twoDaysAgo && streakFreezes > 0) {
    const next = currentStreak + 1;
    return {
      currentStreak: next,
      longestStreak: Math.max(longestStreak, next),
      streakFreezes: streakFreezes - 1,
      usedFreeze: true,
      advanced: true,
    };
  }
  return {
    currentStreak: 1,
    longestStreak: Math.max(longestStreak, 1),
    streakFreezes,
    usedFreeze: false,
    advanced: true,
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const displayName = sanitizeText(user.displayName || user.email?.split('@')[0] || 'Ledger Member', VALIDATION_LIMITS.DISPLAY_NAME_MAX, 'Ledger Member');
    const email = sanitizeText(user.email || 'member@example.com', 160, 'member@example.com');
    const initialProfile: UserProfile = {
      uid: user.uid,
      displayName,
      email,
      currency: 'USD',
      monthlyBudgetCents: 250000,
      xp: 0,
      level: 1,
      currentStreak: 0,
      longestStreak: 0,
      streakFreezes: 1,
      lastCheckinDate: '',
      totalHabitsCompleted: 0,
      totalHabitSavedCents: 0,
      demoSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, initialProfile);
    return initialProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedStarterWorkspace(uid: string, profile: UserProfile): Promise<void> {
  if (profile.demoSeeded) return;
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    const today = getTodayIsoDate();
    const d1 = getIsoDateOffset(-1);
    const d2 = getIsoDateOffset(-2);
    const d4 = getIsoDateOffset(-4);

    const goal1Id = generateId('goal_buf');
    const goal2Id = generateId('goal_trip');
    const habit1Id = generateId('hab_coffee');
    const habit2Id = generateId('hab_receipt');

    // 1. Update user profile (1 write)
    batch.update(doc(db, 'users', uid), {
      demoSeeded: true,
      xp: 185,
      level: computeLevelFromXp(185),
      currentStreak: 4,
      longestStreak: 4,
      lastCheckinDate: d1,
      totalHabitsCompleted: 6,
      totalHabitSavedCents: 3200,
      updatedAt: serverTimestamp(),
    });

    // 2-3. Savings Goals with Gamified Rewards (2 writes)
    batch.set(doc(db, 'users', uid, 'goals', goal1Id), {
      ownerId: uid,
      title: '1-Month Emergency Buffer',
      targetCents: 150000,
      currentCents: 94000,
      deadline: getIsoDateOffset(45),
      rewardTitle: 'Weekend Artisan Dinner Out',
      xpBonus: 350,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'goals', goal2Id), {
      ownerId: uid,
      title: 'Kyoto Rail & Gear Fund',
      targetCents: 80000,
      currentCents: 28000,
      deadline: getIsoDateOffset(90),
      rewardTitle: 'Mirrorless Camera Strap Upgrade',
      xpBonus: 250,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 4-5. Financial Habits linked to Savings Goals (2 writes)
    batch.set(doc(db, 'users', uid, 'habits', habit1Id), {
      ownerId: uid,
      title: 'Brew Morning Coffee at Home',
      description: 'Skip the $5.50 cafe run and sweep savings into your Emergency Buffer.',
      frequency: 'daily',
      xpReward: 30,
      estimatedSaveCents: 550,
      linkedGoalId: goal1Id,
      currentStreak: 4,
      bestStreak: 4,
      lastCompletedOn: d1,
      totalCompletions: 4,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'habits', habit2Id), {
      ownerId: uid,
      title: 'Zero-Impulse Evening Check',
      description: 'Review today’s receipts and pause any non-essential cart items for 24h.',
      frequency: 'daily',
      xpReward: 25,
      estimatedSaveCents: 1200,
      linkedGoalId: goal2Id,
      currentStreak: 2,
      bestStreak: 3,
      lastCompletedOn: d1,
      totalCompletions: 2,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 6-9. Recent Transactions (4 writes)
    const sampleTxs: Array<{
      type: TransactionType;
      amountCents: number;
      category: TransactionCategory;
      merchant: string;
      note: string;
      occurredOn: string;
      isEssential: boolean;
    }> = [
      {
        type: 'income',
        amountCents: 385000,
        category: 'Salary',
        merchant: 'Northstar Studio Payroll',
        note: 'Bi-weekly direct deposit',
        occurredOn: d4,
        isEssential: true,
      },
      {
        type: 'expense',
        amountCents: 6420,
        category: 'Food & Dining',
        merchant: 'Trader Joe’s Market',
        note: 'Weekly meal prep groceries',
        occurredOn: d2,
        isEssential: true,
      },
      {
        type: 'expense',
        amountCents: 2150,
        category: 'Transport',
        merchant: 'Metro Transit Pass',
        note: 'Weekly commuter reload',
        occurredOn: d1,
        isEssential: true,
      },
      {
        type: 'expense',
        amountCents: 1490,
        category: 'Entertainment',
        merchant: 'Indie Cinema Collective',
        note: 'Matinee ticket',
        occurredOn: today,
        isEssential: false,
      },
    ];

    for (const tx of sampleTxs) {
      const txId = generateId('tx');
      batch.set(doc(db, 'users', uid, 'transactions', txId), {
        ownerId: uid,
        ...tx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 10. Initial Weekly Summary Notification (1 write)
    const notifId = generateId('notif');
    batch.set(doc(db, 'users', uid, 'notifications', notifId), {
      ownerId: uid,
      kind: 'weekly_summary',
      title: 'Weekly Financial Digest Ready',
      body: 'You kept spending well under budget pace and swept $32.00 into milestones via 6 completed habits.',
      weekKey: getIsoWeekKey(),
      spentCents: 10060,
      savedCents: 3200,
      habitsCount: 6,
      budgetPct: 4,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncUnlockedBadges(
  uid: string,
  ctx: BadgeEvaluationContext,
  existingBadges: UnlockedBadge[],
): Promise<string[]> {
  const existingKeys = new Set(existingBadges.map((b) => b.badgeKey));
  const newlyUnlocked = BADGE_CATALOG.filter((def) => !existingKeys.has(def.key) && def.evaluate(ctx).unlocked);
  if (newlyUnlocked.length === 0) return [];

  const path = `users/${uid}/badges`;
  try {
    const batch = writeBatch(db);
    for (const badge of newlyUnlocked) {
      batch.set(doc(db, 'users', uid, 'badges', badge.key), {
        ownerId: uid,
        badgeKey: badge.key,
        title: badge.title,
        unlockedAt: serverTimestamp(),
      });
      const notifId = generateId('notif');
      batch.set(doc(db, 'users', uid, 'notifications', notifId), {
        ownerId: uid,
        kind: 'badge_unlocked',
        title: `Badge Unlocked: ${badge.title}`,
        body: badge.description,
        weekKey: '',
        spentCents: 0,
        savedCents: 0,
        habitsCount: 0,
        budgetPct: 0,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return newlyUnlocked.map((b) => b.title);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function performDailyCheckin(
  uid: string,
  profile: UserProfile,
): Promise<{ xpAwarded: number; usedFreeze: boolean; newStreak: number }> {
  const today = getTodayIsoDate();
  if (profile.lastCheckinDate === today) {
    return { xpAwarded: 0, usedFreeze: false, newStreak: profile.currentStreak };
  }

  const path = `users/${uid}/checkins/${today}`;
  try {
    const checkinSnap = await getDoc(doc(db, 'users', uid, 'checkins', today));
    if (checkinSnap.exists()) {
      return { xpAwarded: 0, usedFreeze: false, newStreak: profile.currentStreak };
    }

    const streakResult = computeUpdatedStreak(
      profile.lastCheckinDate,
      today,
      profile.currentStreak,
      profile.longestStreak,
      profile.streakFreezes,
    );

    const streakBonus = Math.min(35, streakResult.currentStreak * 5);
    const xpAwarded = 15 + streakBonus;
    const nextXp = profile.xp + xpAwarded;
    const nextLevel = computeLevelFromXp(nextXp);

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'checkins', today), {
      ownerId: uid,
      checkinDate: today,
      xpEarned: xpAwarded,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      xp: nextXp,
      level: nextLevel,
      currentStreak: streakResult.currentStreak,
      longestStreak: streakResult.longestStreak,
      streakFreezes: streakResult.streakFreezes,
      lastCheckinDate: today,
      totalHabitsCompleted: profile.totalHabitsCompleted,
      totalHabitSavedCents: profile.totalHabitSavedCents,
      updatedAt: serverTimestamp(),
    });

    if (streakResult.usedFreeze) {
      batch.set(doc(db, 'users', uid, 'notifications', generateId('notif')), {
        ownerId: uid,
        kind: 'streak_alert',
        title: 'Streak Freeze Activated',
        body: `1 Streak Freeze protected your ${streakResult.currentStreak}-day streak after a missed day.`,
        weekKey: '',
        spentCents: 0,
        savedCents: 0,
        habitsCount: 0,
        budgetPct: 0,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return {
      xpAwarded,
      usedFreeze: streakResult.usedFreeze,
      newStreak: streakResult.currentStreak,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addTransaction(
  uid: string,
  profile: UserProfile,
  input: {
    type: TransactionType;
    amountCents: number;
    category: TransactionCategory;
    merchant: string;
    note: string;
    occurredOn: string;
    isEssential: boolean;
  },
): Promise<{ xpEarned: number }> {
  const parsed = TransactionInputSchema.parse(input);
  const txId = generateId('tx');
  const path = `users/${uid}/transactions/${txId}`;
  const safeDate = parsed.occurredOn;
  const safeAmount = parsed.amountCents;
  const safeMerchant = parsed.merchant;
  const safeNote = parsed.note;

  try {
    const today = getTodayIsoDate();
    const xpEarned = 15;
    const nextXp = profile.xp + xpEarned;
    const nextLevel = computeLevelFromXp(nextXp);
    const streakResult = computeUpdatedStreak(
      profile.lastCheckinDate,
      today,
      profile.currentStreak,
      profile.longestStreak,
      profile.streakFreezes,
    );

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'transactions', txId), {
      ownerId: uid,
      type: parsed.type,
      amountCents: safeAmount,
      category: parsed.category,
      merchant: safeMerchant,
      note: safeNote,
      occurredOn: safeDate,
      isEssential: parsed.isEssential,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      xp: nextXp,
      level: nextLevel,
      currentStreak: streakResult.currentStreak,
      longestStreak: streakResult.longestStreak,
      streakFreezes: streakResult.streakFreezes,
      lastCheckinDate: today,
      totalHabitsCompleted: profile.totalHabitsCompleted,
      totalHabitSavedCents: profile.totalHabitSavedCents,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { xpEarned };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  uid: string,
  txId: string,
  input: {
    type: TransactionType;
    amountCents: number;
    category: TransactionCategory;
    merchant: string;
    note: string;
    occurredOn: string;
    isEssential: boolean;
  },
): Promise<void> {
  const parsed = TransactionInputSchema.parse(input);
  const path = `users/${uid}/transactions/${txId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'transactions', txId), {
      type: parsed.type,
      amountCents: parsed.amountCents,
      category: parsed.category,
      merchant: parsed.merchant,
      note: parsed.note,
      occurredOn: parsed.occurredOn,
      isEssential: parsed.isEssential,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(uid: string, txId: string): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createHabit(
  uid: string,
  input: {
    category: HabitCategory;
    title: string;
    description: string;
    frequency: HabitFrequency;
    xpReward: number;
    estimatedSaveCents: number;
    linkedGoalId: string;
  },
): Promise<void> {
  const parsed = HabitInputSchema.parse(input);
  const habitId = generateId('hab');
  const path = `users/${uid}/habits/${habitId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'habits', habitId), {
      ownerId: uid,
      category: parsed.category,
      title: parsed.title,
      description: parsed.description,
      frequency: parsed.frequency,
      xpReward: parsed.xpReward,
      estimatedSaveCents: parsed.estimatedSaveCents,
      linkedGoalId: parsed.linkedGoalId,
      currentStreak: 0,
      bestStreak: 0,
      lastCompletedOn: '',
      totalCompletions: 0,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateHabitConfig(
  uid: string,
  habitId: string,
  input: {
    category: HabitCategory;
    title: string;
    description: string;
    frequency: HabitFrequency;
    xpReward: number;
    estimatedSaveCents: number;
    linkedGoalId: string;
    archived: boolean;
  },
): Promise<void> {
  const parsed = HabitInputSchema.parse(input);
  const path = `users/${uid}/habits/${habitId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'habits', habitId), {
      category: parsed.category,
      title: parsed.title,
      description: parsed.description,
      frequency: parsed.frequency,
      xpReward: parsed.xpReward,
      estimatedSaveCents: parsed.estimatedSaveCents,
      linkedGoalId: parsed.linkedGoalId,
      archived: Boolean(parsed.archived),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteHabit(uid: string, habitId: string): Promise<void> {
  const path = `users/${uid}/habits/${habitId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'habits', habitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function completeHabitToday(
  uid: string,
  profile: UserProfile,
  habit: Habit,
  goals: SavingsGoal[],
): Promise<{
  xpEarned: number;
  savedCents: number;
  completedGoalTitle?: string;
  rewardUnlocked?: string;
}> {
  const today = getTodayIsoDate();
  const logId = `${habit.id}_${today}`;
  const path = `users/${uid}/habitLogs/${logId}`;

  if (habit.lastCompletedOn === today) {
    return { xpEarned: 0, savedCents: 0 };
  }

  try {
    const existingLog = await getDoc(doc(db, 'users', uid, 'habitLogs', logId));
    if (existingLog.exists()) {
      return { xpEarned: 0, savedCents: 0 };
    }

    const yesterday = getIsoDateOffset(-1);
    const nextHabitStreak = habit.lastCompletedOn === yesterday ? habit.currentStreak + 1 : 1;
    const nextBestStreak = Math.max(habit.bestStreak, nextHabitStreak);
    const streakBonus = Math.min(50, Math.floor(nextHabitStreak / 3) * 5);
    const xpEarned = clampInt(habit.xpReward + streakBonus, 5, 550);
    const savedCents = clampInt(habit.estimatedSaveCents, 0, 10_000_000);

    const userStreakResult = computeUpdatedStreak(
      profile.lastCheckinDate,
      today,
      profile.currentStreak,
      profile.longestStreak,
      profile.streakFreezes,
    );

    let extraGoalXp = 0;
    let extraFreeze = 0;
    let completedGoalTitle: string | undefined;
    let rewardUnlocked: string | undefined;

    const batch = writeBatch(db);

    // 1. Create habitLog
    batch.set(doc(db, 'users', uid, 'habitLogs', logId), {
      ownerId: uid,
      habitId: habit.id,
      habitTitle: sanitizeText(habit.title, VALIDATION_LIMITS.HABIT_TITLE_MAX, 'Financial Habit'),
      completedOn: today,
      xpEarned,
      savedCents,
      createdAt: serverTimestamp(),
    });

    // 2. Update habit progress
    batch.update(doc(db, 'users', uid, 'habits', habit.id), {
      currentStreak: nextHabitStreak,
      bestStreak: nextBestStreak,
      lastCompletedOn: today,
      totalCompletions: habit.totalCompletions + 1,
      updatedAt: serverTimestamp(),
    });

    // 3. Sweep estimated savings into linked active goal if applicable
    if (habit.linkedGoalId && savedCents > 0) {
      const targetGoal = goals.find((g) => g.id === habit.linkedGoalId && g.status === 'active');
      if (targetGoal) {
        const nextGoalCents = Math.min(VALIDATION_LIMITS.MAX_GOAL_CENTS, targetGoal.currentCents + savedCents);
        const reached = nextGoalCents >= targetGoal.targetCents;
        const nextStatus = reached ? 'completed' : 'active';

        batch.update(doc(db, 'users', uid, 'goals', targetGoal.id), {
          currentCents: nextGoalCents,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });

        if (reached) {
          extraGoalXp = targetGoal.xpBonus;
          extraFreeze = 1;
          completedGoalTitle = targetGoal.title;
          rewardUnlocked = targetGoal.rewardTitle;
          batch.set(doc(db, 'users', uid, 'notifications', generateId('notif')), {
            ownerId: uid,
            kind: 'milestone_reached',
            title: `Milestone Reached: ${targetGoal.title}`,
            body: `Your habit sweep completed "${targetGoal.title}"! Reward unlocked: ${targetGoal.rewardTitle} (+${targetGoal.xpBonus} XP & +1 Streak Freeze).`,
            weekKey: '',
            spentCents: 0,
            savedCents: targetGoal.targetCents,
            habitsCount: 1,
            budgetPct: 100,
            isRead: false,
            createdAt: serverTimestamp(),
          });
        }
      }
    }

    // 4. Update user XP, level, and habit stats
    const totalXp = profile.xp + xpEarned + extraGoalXp;
    batch.update(doc(db, 'users', uid), {
      xp: totalXp,
      level: computeLevelFromXp(totalXp),
      currentStreak: userStreakResult.currentStreak,
      longestStreak: userStreakResult.longestStreak,
      streakFreezes: Math.min(99, userStreakResult.streakFreezes + extraFreeze),
      lastCheckinDate: today,
      totalHabitsCompleted: profile.totalHabitsCompleted + 1,
      totalHabitSavedCents: profile.totalHabitSavedCents + savedCents,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      xpEarned: xpEarned + extraGoalXp,
      savedCents,
      completedGoalTitle,
      rewardUnlocked,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createGoal(
  uid: string,
  input: {
    title: string;
    targetCents: number;
    deadline: string;
    rewardTitle: string;
    xpBonus: number;
  },
): Promise<void> {
  const parsed = GoalInputSchema.parse(input);
  const goalId = generateId('goal');
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'goals', goalId), {
      ownerId: uid,
      title: parsed.title,
      targetCents: parsed.targetCents,
      currentCents: 0,
      deadline: parsed.deadline,
      rewardTitle: parsed.rewardTitle,
      xpBonus: parsed.xpBonus,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function contributeToGoal(
  uid: string,
  profile: UserProfile,
  goal: SavingsGoal,
  amountCents: number,
): Promise<{ reached: boolean; xpEarned: number; rewardUnlocked?: string }> {
  if (goal.status === 'completed') {
    return { reached: false, xpEarned: 0 };
  }
  const { amountCents: safeAdd } = GoalContributionSchema.parse({ amountCents });
  const path = `users/${uid}/goals/${goal.id}`;
  const nextCents = Math.min(VALIDATION_LIMITS.MAX_GOAL_CENTS, goal.currentCents + safeAdd);
  const reached = nextCents >= goal.targetCents;
  const depositXp = 20;
  const xpEarned = depositXp + (reached ? goal.xpBonus : 0);
  const today = getTodayIsoDate();

  const streakResult = computeUpdatedStreak(
    profile.lastCheckinDate,
    today,
    profile.currentStreak,
    profile.longestStreak,
    profile.streakFreezes,
  );

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'goals', goal.id), {
      currentCents: nextCents,
      status: reached ? 'completed' : 'active',
      updatedAt: serverTimestamp(),
    });

    const nextXp = profile.xp + xpEarned;
    batch.update(doc(db, 'users', uid), {
      xp: nextXp,
      level: computeLevelFromXp(nextXp),
      currentStreak: streakResult.currentStreak,
      longestStreak: streakResult.longestStreak,
      streakFreezes: Math.min(99, streakResult.streakFreezes + (reached ? 1 : 0)),
      lastCheckinDate: today,
      totalHabitsCompleted: profile.totalHabitsCompleted,
      totalHabitSavedCents: profile.totalHabitSavedCents,
      updatedAt: serverTimestamp(),
    });

    if (reached) {
      batch.set(doc(db, 'users', uid, 'notifications', generateId('notif')), {
        ownerId: uid,
        kind: 'milestone_reached',
        title: `Milestone Reached: ${goal.title}`,
        body: `Target ${formatMoney(goal.targetCents, profile.currency)} reached! Claim your reward: ${goal.rewardTitle}.`,
        weekKey: '',
        spentCents: 0,
        savedCents: goal.targetCents,
        habitsCount: 0,
        budgetPct: 100,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return {
      reached,
      xpEarned,
      rewardUnlocked: reached ? goal.rewardTitle : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'goals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function generateWeeklyDigest(
  uid: string,
  profile: UserProfile,
  transactions: Transaction[],
  habitLogs: HabitLog[],
  focusNote?: string,
): Promise<{ notification: AppNotification; rateLimited: boolean }> {
  const weekStart = getIsoDateOffset(-6);
  const weekLogs = habitLogs.filter((l) => l.completedOn >= weekStart);
  const weekExpenses = transactions.filter((t) => t.type === 'expense' && t.occurredOn >= weekStart);
  const weekIncome = transactions.filter((t) => t.type === 'income' && t.occurredOn >= weekStart);

  const spentCents = weekExpenses.reduce((sum, t) => sum + t.amountCents, 0);
  const incomeCents = weekIncome.reduce((sum, t) => sum + t.amountCents, 0);
  const habitSavedCents = weekLogs.reduce((sum, l) => sum + l.savedCents, 0);
  const netSavedCents = Math.max(habitSavedCents, incomeCents - spentCents + habitSavedCents);
  const weeklyBudgetCents = Math.max(100, Math.round(profile.monthlyBudgetCents / 4.33));
  const budgetPct = Math.min(999, Math.round((spentCents / weeklyBudgetCents) * 100));

  const categoryTotals: Record<string, number> = {};
  for (const tx of weekExpenses) {
    categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amountCents;
  }
  const sortedCategories = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([category, amountCents]) => ({
      category: category as TransactionCategory,
      amountCents,
    }));
  const topCat = sortedCategories[0]?.category || 'None';

  const statusNote =
    budgetPct <= 85
      ? `Right on pace (${budgetPct}% of weekly allowance).`
      : budgetPct <= 105
        ? `Close to weekly cap (${budgetPct}% used).`
        : `Weekly spend is above pace (${budgetPct}% of allowance).`;

  let digestTitle = `Weekly Digest · ${getIsoWeekKey()}`;
  let digestBody = `7-day spend: ${formatMoney(spentCents, profile.currency)} (top: ${topCat}). ${weekLogs.length} habits logged, saving ${formatMoney(habitSavedCents, profile.currency)}. ${statusNote}`;
  let rateLimited = false;

  // Attempt secure server-side Gemini coaching enrichment using Firebase ID token
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (idToken) {
      const resp = await fetch('/api/coach/weekly-digest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          currency: profile.currency,
          spentCents,
          savedCents: Math.max(0, netSavedCents),
          habitsCount: weekLogs.length,
          budgetPct,
          currentStreak: profile.currentStreak,
          topCategories: sortedCategories,
          focusNote: sanitizePlainText(focusNote || '', 160),
        }),
      });
      if (resp.status === 429) {
        rateLimited = true;
      } else if (resp.ok) {
        const aiData = (await resp.json()) as {
          headline?: string;
          insight?: string;
          nextStep?: string;
        };
        if (aiData.headline && aiData.insight && aiData.nextStep) {
          digestTitle = sanitizePlainText(`${getIsoWeekKey()} · ${aiData.headline}`, 120);
          digestBody = sanitizePlainText(`${aiData.insight} Next step: ${aiData.nextStep}`, 500);
        }
      }
    }
  } catch {
    // Graceful fallback to deterministic weekly summary when coaching endpoint is unavailable
  }

  const notifId = generateId('notif');
  const path = `users/${uid}/notifications/${notifId}`;
  const payload = {
    ownerId: uid,
    kind: 'weekly_summary' as const,
    title: sanitizePlainText(digestTitle, 120),
    body: sanitizePlainText(digestBody, 500),
    weekKey: getIsoWeekKey(),
    spentCents,
    savedCents: Math.max(0, netSavedCents),
    habitsCount: weekLogs.length,
    budgetPct,
    isRead: false,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'notifications', notifId), payload);
    return { notification: { id: notifId, ...payload }, rateLimited };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), {
      isRead: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(uid: string, notifications: AppNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.isRead);
  if (unread.length === 0) return;
  const path = `users/${uid}/notifications`;
  try {
    const batch = writeBatch(db);
    for (const n of unread.slice(0, 25)) {
      batch.update(doc(db, 'users', uid, 'notifications', n.id), { isRead: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotification(uid: string, notifId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notifId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notifId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateUserSettings(
  uid: string,
  input: {
    displayName: string;
    currency: CurrencyCode;
    monthlyBudgetCents: number;
    country?: CountryCode;
    language?: LanguageCode;
    theme?: ThemeMode;
    dailyReminderEnabled?: boolean;
  },
): Promise<void> {
  const parsed = SettingsInputSchema.parse(input);
  const path = `users/${uid}`;
  const updatePayload: Record<string, unknown> = {
    displayName: parsed.displayName,
    currency: parsed.currency,
    monthlyBudgetCents: parsed.monthlyBudgetCents,
    updatedAt: serverTimestamp(),
  };
  if (parsed.country) updatePayload.country = parsed.country;
  if (parsed.language) updatePayload.language = parsed.language;
  if (parsed.theme) updatePayload.theme = parsed.theme;
  if (typeof parsed.dailyReminderEnabled === 'boolean') {
    updatePayload.dailyReminderEnabled = parsed.dailyReminderEnabled;
  }
  try {
    await updateDoc(doc(db, 'users', uid), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserUiPreferences(
  uid: string,
  prefs: {
    country?: CountryCode;
    language?: LanguageCode;
    theme?: ThemeMode;
    tourCompleted?: boolean;
    dailyReminderEnabled?: boolean;
  },
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (prefs.country) payload.country = prefs.country;
  if (prefs.language) payload.language = prefs.language;
  if (prefs.theme) payload.theme = prefs.theme;
  if (typeof prefs.tourCompleted === 'boolean') payload.tourCompleted = prefs.tourCompleted;
  if (typeof prefs.dailyReminderEnabled === 'boolean') {
    payload.dailyReminderEnabled = prefs.dailyReminderEnabled;
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createInvestment(
  uid: string,
  input: {
    country: CountryCode;
    accountType: string;
    accountName: string;
    institution: string;
    balanceCents: number;
    contributedCents: number;
    monthlyAutoCents: number;
    riskLevel: InvestmentRiskLevel;
    notes: string;
  },
): Promise<void> {
  const parsed = InvestmentInputSchema.parse(input);
  const investmentId = generateId('inv');
  const path = `users/${uid}/investments/${investmentId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'investments', investmentId), {
      ownerId: uid,
      country: parsed.country,
      accountType: parsed.accountType,
      accountName: parsed.accountName,
      institution: parsed.institution,
      balanceCents: parsed.balanceCents,
      contributedCents: parsed.contributedCents,
      monthlyAutoCents: parsed.monthlyAutoCents,
      riskLevel: parsed.riskLevel,
      notes: parsed.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInvestment(
  uid: string,
  investmentId: string,
  input: {
    country: CountryCode;
    accountType: string;
    accountName: string;
    institution: string;
    balanceCents: number;
    contributedCents: number;
    monthlyAutoCents: number;
    riskLevel: InvestmentRiskLevel;
    notes: string;
  },
): Promise<void> {
  const parsed = InvestmentInputSchema.parse(input);
  const path = `users/${uid}/investments/${investmentId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'investments', investmentId), {
      country: parsed.country,
      accountType: parsed.accountType,
      accountName: parsed.accountName,
      institution: parsed.institution,
      balanceCents: parsed.balanceCents,
      contributedCents: parsed.contributedCents,
      monthlyAutoCents: parsed.monthlyAutoCents,
      riskLevel: parsed.riskLevel,
      notes: parsed.notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function contributeToInvestment(
  uid: string,
  profile: UserProfile,
  account: InvestmentAccount,
  amountCents: number,
): Promise<{ xpEarned: number }> {
  const { amountCents: safeAdd } = InvestmentContributionSchema.parse({ amountCents });
  const path = `users/${uid}/investments/${account.id}`;
  const xpEarned = 25;
  const today = getTodayIsoDate();
  const streakResult = computeUpdatedStreak(
    profile.lastCheckinDate,
    today,
    profile.currentStreak,
    profile.longestStreak,
    profile.streakFreezes,
  );
  const nextXp = profile.xp + xpEarned;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'investments', account.id), {
      balanceCents: Math.min(VALIDATION_LIMITS.MAX_INVESTMENT_CENTS, account.balanceCents + safeAdd),
      contributedCents: Math.min(VALIDATION_LIMITS.MAX_INVESTMENT_CENTS, account.contributedCents + safeAdd),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      xp: nextXp,
      level: computeLevelFromXp(nextXp),
      currentStreak: streakResult.currentStreak,
      longestStreak: streakResult.longestStreak,
      streakFreezes: streakResult.streakFreezes,
      lastCheckinDate: today,
      totalHabitsCompleted: profile.totalHabitsCompleted,
      totalHabitSavedCents: profile.totalHabitSavedCents,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { xpEarned };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInvestment(uid: string, investmentId: string): Promise<void> {
  const path = `users/${uid}/investments/${investmentId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'investments', investmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function ensureDailyExpenseReminderNotification(
  uid: string,
  todayEntriesCount: number,
): Promise<boolean> {
  if (todayEntriesCount >= 3) return false;
  const today = getTodayIsoDate();
  const storageKey = `ledgerloop_3x_reminder_${uid}_${today}`;
  try {
    if (window.localStorage.getItem(storageKey)) return false;
    window.localStorage.setItem(storageKey, '1');
  } catch {
    return false;
  }

  const remaining = 3 - todayEntriesCount;
  const notifId = generateId('notif');
  const path = `users/${uid}/notifications/${notifId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notifications', notifId), {
      ownerId: uid,
      kind: 'streak_alert',
      title: `Daily 3x Expense Reminder (${todayEntriesCount}/3 logged)`,
      body: `Keep your awareness sharp! Open LedgerLoop morning, afternoon, and evening to log ${remaining} more ${remaining === 1 ? 'expense' : 'expenses'} today.`,
      weekKey: '',
      spentCents: 0,
      savedCents: 0,
      habitsCount: todayEntriesCount,
      budgetPct: Math.round((todayEntriesCount / 3) * 100),
      isRead: false,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
