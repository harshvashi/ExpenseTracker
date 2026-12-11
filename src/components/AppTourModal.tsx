import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Flame,
  Landmark,
  Pause,
  Play,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LANGUAGE_META, type LanguageCode } from '../types/ledger';
import type { TranslationBundle } from '../i18n/translations';

export type TourTargetTab = 'overview' | 'transactions' | 'habits' | 'investments' | 'goals' | 'badges';

interface TourChapter {
  id: string;
  targetTab: TourTargetTab;
  title: string;
  caption: string;
  narration: string;
  durationSec: number;
}

const TOUR_CHAPTERS: Record<'en' | 'es' | 'fr' | 'hi' | 'de' | 'ja', TourChapter[]> = {
  en: [
    {
      id: 'checkin',
      targetTab: 'overview',
      title: '1. Log Expenses 3x a Day',
      caption: 'Open LedgerLoop morning, afternoon, and evening to log expenses—build a daily streak and stay under budget.',
      narration:
        'Welcome to LedgerLoop! Your daily habit starts on Home. Open the app at least three times a day—morning, afternoon, and evening—to log expenses in seconds, keep your budget clear, and build your streak.',
      durationSec: 11,
    },
    {
      id: 'habits',
      targetTab: 'habits',
      title: '2. Money, Personal & Fitness Habits',
      caption: 'Track Financial, Personal, and Fitness habits together—every checkoff earns XP and sweeps savings into goals.',
      narration:
        'Next, open Habits to build routines across three pillars: Money, Personal growth, and Fitness. Checking off habits grows your streak, earns XP levels, and can automatically sweep saved cash into your Savings Jars.',
      durationSec: 11,
    },
    {
      id: 'investments',
      targetTab: 'investments',
      title: '3. Country-Specific Investments',
      caption: 'Select your country to create tailored accounts like Roth IRA, PPF, ISA, TFSA, or NISA and track returns.',
      narration:
        'Visit the Investments tab and pick your country. You will immediately see local tax-smart account types—such as 401k and Roth IRA in the US, PPF and NPS in India, ISA in the UK, or NISA in Japan—ready to track.',
      durationSec: 11,
    },
    {
      id: 'rewards',
      targetTab: 'goals',
      title: '4. Savings Jars, Dark Mode & Languages',
      caption: 'Reach 100% of any Savings Jar to unlock rewards, switch languages anytime, and toggle Dark Mode in one click.',
      narration:
        'Finally, set fun rewards on your Savings Jars, earn achievement medals, and personalize your workspace anytime with Dark Mode and six supported languages. Ready to get started!',
      durationSec: 10,
    },
  ],
  es: [
    {
      id: 'checkin',
      targetTab: 'overview',
      title: '1. Registra gastos 3 veces al día',
      caption: 'Abre LedgerLoop por la mañana, tarde y noche para anotar gastos y proteger tu racha.',
      narration:
        'Bienvenido a LedgerLoop. Abre la aplicación tres veces al día—mañana, tarde y noche—para registrar tus gastos rápidamente y mantener tu presupuesto al día.',
      durationSec: 11,
    },
    {
      id: 'habits',
      targetTab: 'habits',
      title: '2. Hábitos Financieros, Personales y Fitness',
      caption: 'Combina hábitos de dinero, bienestar personal y ejercicio mientras ganas puntos XP.',
      narration:
        'En la pestaña de Hábitos puedes crear rutinas financieras, personales y de fitness. Cada hábito completado suma puntos XP y fortalece tu racha.',
      durationSec: 11,
    },
    {
      id: 'investments',
      targetTab: 'investments',
      title: '3. Inversiones según tu País',
      caption: 'Elige tu país para crear cuentas como 401k, PPF, ISA o planes locales y ver tus rendimientos.',
      narration:
        'En Inversiones selecciona tu país para crear cuentas adaptadas a tu región y dar seguimiento a tus aportes mensuales y ganancias.',
      durationSec: 11,
    },
    {
      id: 'rewards',
      targetTab: 'goals',
      title: '4. Metas, Modo Oscuro e Idiomas',
      caption: 'Alcanza tus metas de ahorro para desbloquear premios y personaliza idioma o tema oscuro.',
      narration:
        'Completa tus metas de ahorro para ganar recompensas reales y cambia entre modo claro, modo oscuro e idiomas cuando quieras.',
      durationSec: 10,
    },
  ],
  fr: [
    {
      id: 'checkin',
      targetTab: 'overview',
      title: '1. Notez vos dépenses 3x par jour',
      caption: 'Ouvrez LedgerLoop matin, midi et soir pour garder un budget maîtrisé.',
      narration:
        'Bienvenue sur LedgerLoop. Ouvrez l’application matin, après-midi et soir pour noter vos dépenses en quelques secondes et prolonger votre série.',
      durationSec: 11,
    },
    {
      id: 'habits',
      targetTab: 'habits',
      title: '2. Habitudes Finances, Perso & Fitness',
      caption: 'Suivez vos habitudes d’argent, personnelles et sportives au même endroit.',
      narration:
        'Dans Habitudes, gérez vos routines financières, personnelles et fitness tout en gagnant des points XP.',
      durationSec: 11,
    },
    {
      id: 'investments',
      targetTab: 'investments',
      title: '3. Investissements par Pays',
      caption: 'Choisissez votre pays pour suivre vos comptes adaptés et versements mensuels.',
      narration:
        'L’onglet Investissements propose des types de comptes adaptés à votre pays pour suivre facilement votre patrimoine.',
      durationSec: 11,
    },
    {
      id: 'rewards',
      targetTab: 'goals',
      title: '4. Objectifs, Mode Sombre & Langues',
      caption: 'Débloquez vos récompenses et passez en mode sombre ou changez de langue à tout moment.',
      narration:
        'Atteignez vos objectifs d’épargne, débloquez des badges et activez le mode sombre ou votre langue préférée en un clic.',
      durationSec: 10,
    },
  ],
  hi: [
    {
      id: 'checkin',
      targetTab: 'overview',
      title: '1. दिन में 3 बार खर्च लिखें',
      caption: 'सुबह, दोपहर और शाम ऐप खोलें और अपने खर्च आसानी से दर्ज करें।',
      narration:
        'LedgerLoop में आपका स्वागत है। दिन में कम से कम तीन बार—सुबह, दोपहर और शाम—ऐप खोलकर खर्च लिखें और अपनी स्ट्रीक बढ़ाएं।',
      durationSec: 11,
    },
    {
      id: 'habits',
      targetTab: 'habits',
      title: '2. पैसा, पर्सनल और फिटनेस आदतें',
      caption: 'तीनों तरह की आदतों को ट्रैक करें, XP कमाएं और बचत लक्ष्य भरें।',
      narration:
        'आदतें टैब में आप पैसे, पर्सनल ग्रोथ और फिटनेस की आदतें जोड़ सकते हैं और हर दिन चेक-ऑफ करके XP जीत सकते हैं।',
      durationSec: 11,
    },
    {
      id: 'investments',
      targetTab: 'investments',
      title: '3. देश के अनुसार निवेश खाते',
      caption: 'भारत के लिए PPF, NPS, ELSS, SIP या अन्य देशों के खाते आसानी से जोड़ें।',
      narration:
        'निवेश टैब में अपना देश चुनें—जैसे भारत के लिए PPF, NPS और SIP—और अपने पोर्टफोलियो की ग्रोथ देखें।',
      durationSec: 11,
    },
    {
      id: 'rewards',
      targetTab: 'goals',
      title: '4. बचत लक्ष्य, डार्क मोड और भाषाएं',
      caption: 'लक्ष्य पूरा करके इनाम अनलॉक करें और डार्क मोड या अपनी भाषा चुनें।',
      narration:
        'बचत लक्ष्य पूरे करें, बैज जीतें और कभी भी डार्क मोड या अपनी पसंदीदा भाषा बदलें।',
      durationSec: 10,
    },
  ],
  de: [
    {
      id: 'checkin',
      targetTab: 'overview',
      title: '1. Ausgaben 3x täglich erfassen',
      caption: 'Öffne LedgerLoop morgens, mittags und abends für volle Budgetkontrolle.',
      narration:
        'Willkommen bei LedgerLoop! Öffne die App dreimal am Tag—morgens, mittags und abends—um Ausgaben schnell festzuhalten.',
      durationSec: 11,
    },
    {
      id: 'habits',
      targetTab: 'habits',
      title: '2. Finanz-, Alltags- & Fitness-Gewohnheiten',
      caption: 'Pflege Gewohnheiten für Geld, Persönlichkeit und Fitness an einem Ort.',
      narration:
        'Im Tab Gewohnheiten kombinierst du Finanz-, Alltags- und Fitnessroutinen und sammelst XP für deine Serie.',
      durationSec: 11,
    },
    {
      id: 'investments',
      targetTab: 'investments',
      title: '3. Investments nach Land',
      caption: 'Wähle dein Land für passende Konten wie ETF-Sparplan, Depot oder 401k.',
      narration:
        'Unter Investments wählst du dein Land aus und erhältst passende Depot- und Vorsorgekonten.',
      durationSec: 11,
    },
    {
      id: 'rewards',
      targetTab: 'goals',
      title: '4. Sparziele, Dunkelmodus & Sprachen',
      caption: 'Belohne dich bei erreichten Zielen und wechsle jederzeit Sprache oder Dunkelmodus.',
      narration:
        'Erreiche deine Sparziele, schalte Abzeichen frei und nutze jederzeit den Dunkelmodus oder deine Wunschsprache.',
      durationSec: 10,
    },
  ],
  ja: [
    {
      id: 'checkin',
      targetTab: 'overview',
      title: '1. 1日3回の支出記録',
      caption: '朝・昼・夜にアプリを開いて支出を記録し、連続記録を伸ばしましょう。',
      narration:
        'LedgerLoopへようこそ。朝・昼・夜の1日3回アプリを開いて支出を記録し、無理なく家計管理を続けましょう。',
      durationSec: 11,
    },
    {
      id: 'habits',
      targetTab: 'habits',
      title: '2. お金・自分磨き・フィットネス習慣',
      caption: 'お金だけでなく健康や日々の習慣も一緒に管理できます。',
      narration:
        '習慣タブではお金・自分磨き・フィットネスの習慣を登録し、達成ごとにXPや連続記録を獲得できます。',
      durationSec: 11,
    },
    {
      id: 'investments',
      targetTab: 'investments',
      title: '3. 国別の投資口座管理',
      caption: 'NISA・iDeCoや海外口座など、国に合わせた投資口座を登録できます。',
      narration:
        '投資タブで国を選ぶと、NISAやiDeCoなど地域に合った口座タイプから簡単に資産管理を始められます。',
      durationSec: 11,
    },
    {
      id: 'rewards',
      targetTab: 'goals',
      title: '4. ご褒美・ダークモード・言語切替',
      caption: '目標達成でご褒美を解放し、ダークモードや言語も自由に切り替えられます。',
      narration:
        '貯金目標の達成やバッジ獲得を楽しみながら、ダークモードや6つの言語設定もいつでも変更できます。',
      durationSec: 10,
    },
  ],
};

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.32);
  } catch {
    // Ignore audio context restriction
  }
}

interface AppTourModalProps {
  open: boolean;
  language: LanguageCode;
  isDark: boolean;
  t: TranslationBundle;
  onClose: () => void;
  onComplete: () => void;
  onNavigateTab: (tab: TourTargetTab) => void;
}

export function AppTourModal({
  open,
  language,
  isDark,
  t,
  onClose,
  onComplete,
  onNavigateTab,
}: AppTourModalProps) {
  const [chapterIdx, setChapterIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState<1 | 1.25>(1);
  const [progress, setProgress] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastSpokenIdxRef = useRef<number>(-1);

  const chapters = useMemo(() => TOUR_CHAPTERS[language] || TOUR_CHAPTERS.en, [language]);
  const activeChapter = chapters[chapterIdx] || chapters[0];

  // Stop speech synthesis cleanly on close/unmount
  useEffect(() => {
    if (!open) {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      lastSpokenIdxRef.current = -1;
      return;
    }
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [open]);

  // Trigger audio narration when chapter changes while open & playing & unmuted
  useEffect(() => {
    if (!open || !playing || muted) {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    if (lastSpokenIdxRef.current === chapterIdx) return;
    lastSpokenIdxRef.current = chapterIdx;
    playChime();

    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(activeChapter.narration);
        utter.lang = LANGUAGE_META[language]?.speechLocale || 'en-US';
        utter.rate = speed;
        utter.pitch = 1.0;
        window.speechSynthesis.speak(utter);
      } catch {
        // Fallback silently to captions
      }
    }
  }, [open, playing, muted, chapterIdx, activeChapter, language, speed]);

  // Smooth video timeline & animated canvas walkthrough loop
  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      if (playing) {
        setProgress((prev) => {
          const next = prev + (dt * speed) / activeChapter.durationSec;
          if (next >= 1) {
            if (chapterIdx < chapters.length - 1) {
              lastSpokenIdxRef.current = -1;
              setChapterIdx((c) => Math.min(chapters.length - 1, c + 1));
              return 0;
            }
            setPlaying(false);
            return 1;
          }
          return next;
        });
      }

      drawWalkthroughFrame(canvasRef.current, chapterIdx, progress, isDark, chapters);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, playing, chapterIdx, progress, speed, isDark, activeChapter.durationSec, chapters]);

  if (!open) return null;

  function selectChapter(idx: number) {
    lastSpokenIdxRef.current = -1;
    setChapterIdx(idx);
    setProgress(0);
    setPlaying(true);
  }

  function handleTogglePlay() {
    if (playing) {
      setPlaying(false);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } else {
      if (progress >= 0.99 && chapterIdx === chapters.length - 1) {
        setChapterIdx(0);
        setProgress(0);
      }
      lastSpokenIdxRef.current = -1;
      setPlaying(true);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="LedgerLoop Video and Audio Walkthrough"
        className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
      >
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 truncate">
                {t.tourWelcomeTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {t.tourWelcomeDesc}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if ('speechSynthesis' in window) window.speechSynthesis.cancel();
              onClose();
            }}
            aria-label="Close tour"
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Video Stage + Chapter Sidebar */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Animated Video Canvas */}
          <div className="lg:col-span-8 space-y-3">
            <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950">
              <canvas
                ref={canvasRef}
                width={760}
                height={420}
                className="w-full h-auto block"
              />

              {/* Live Subtitles / Captions Bar */}
              <div className="bg-slate-900/95 border-t border-slate-800 px-4 py-3 text-xs text-slate-100 leading-relaxed flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p>{activeChapter.narration}</p>
              </div>
            </div>

            {/* Video Transport & Audio Controls */}
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 space-y-2.5">
              <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-100 rounded-full"
                  style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{playing ? 'Pause' : 'Play'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextMuted = !muted;
                      setMuted(nextMuted);
                      if (nextMuted && 'speechSynthesis' in window) {
                        window.speechSynthesis.cancel();
                      } else {
                        lastSpokenIdxRef.current = -1;
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5 text-red-500" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-600" />}
                    <span>{muted ? 'Audio Muted' : 'Audio On'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSpeed((s) => (s === 1 ? 1.25 : 1))}
                    className="px-2.5 py-1.5 text-xs font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg cursor-pointer"
                  >
                    {speed}x
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onNavigateTab(activeChapter.targetTab);
                    onComplete();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Open this section now
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Chapters List */}
          <div className="lg:col-span-4 space-y-2.5">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Guided Chapters ({chapterIdx + 1}/{chapters.length})
            </p>
            {chapters.map((ch, idx) => {
              const active = idx === chapterIdx;
              const Icon =
                idx === 0 ? Flame : idx === 1 ? Sparkles : idx === 2 ? Landmark : Target;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => selectChapter(idx)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 dark:border-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                      }`}
                    />
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {ch.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {ch.caption}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              if ('speechSynthesis' in window) window.speechSynthesis.cancel();
              onComplete();
            }}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
          >
            {t.skipTour}
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={chapterIdx === 0}
              onClick={() => selectChapter(Math.max(0, chapterIdx - 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.prevStep}
            </button>

            {chapterIdx < chapters.length - 1 ? (
              <button
                type="button"
                onClick={() => selectChapter(chapterIdx + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 rounded-lg cursor-pointer"
              >
                {t.nextStep}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                  onComplete();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
              >
                {t.finishTour}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function drawWalkthroughFrame(
  canvas: HTMLCanvasElement | null,
  chapterIdx: number,
  progress: number,
  isDark: boolean,
  chapters: TourChapter[],
) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const bg = isDark ? '#0b1120' : '#f8fafc';
  const card = isDark ? '#111827' : '#ffffff';
  const border = isDark ? '#1e293b' : '#e2e8f0';
  const text = isDark ? '#f1f5f9' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const accent = '#059669';

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Simulated App Sidebar
  ctx.fillStyle = card;
  ctx.fillRect(0, 0, 168, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(168, 0);
  ctx.lineTo(168, h);
  ctx.stroke();

  ctx.fillStyle = text;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('LedgerLoop', 22, 34);

  const navNames = ['Home', 'Spending', 'Habits', 'Investments', 'Savings Jars'];
  const activeNavIdx = chapterIdx === 0 ? 0 : chapterIdx === 1 ? 2 : chapterIdx === 2 ? 3 : 4;
  navNames.forEach((label, i) => {
    const y = 66 + i * 42;
    const isAct = i === activeNavIdx;
    if (isAct) {
      ctx.fillStyle = accent;
      roundRect(ctx, 14, y - 16, 140, 32, 8);
      ctx.fill();
    }
    ctx.fillStyle = isAct ? '#ffffff' : muted;
    ctx.font = isAct ? 'bold 12px sans-serif' : '12px sans-serif';
    ctx.fillText(label, 28, y + 4);
  });

  // Top Header in Video
  ctx.fillStyle = card;
  ctx.fillRect(169, 0, w - 169, 52);
  ctx.strokeStyle = border;
  ctx.beginPath();
  ctx.moveTo(169, 52);
  ctx.lineTo(w, 52);
  ctx.stroke();

  ctx.fillStyle = text;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(chapters[chapterIdx]?.title || 'Guided Tour', 192, 31);

  // Animated main viewport per chapter
  const px = 192;
  const py = 74;
  const pw = w - 216;

  if (chapterIdx === 0) {
    // Chapter 1: 3x Daily Expense Slots filling up smoothly
    drawCard(ctx, px, py, pw, 128, card, border);
    ctx.fillStyle = text;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Today’s 3x Expense Check-In', px + 20, py + 30);

    const slots = ['Morning · Coffee $4.50', 'Afternoon · Lunch $13.00', 'Evening · Groceries $28.40'];
    const filledCount = progress < 0.25 ? 1 : progress < 0.6 ? 2 : 3;
    slots.forEach((slotLabel, i) => {
      const sx = px + 20 + i * 165;
      const sy = py + 52;
      const done = i < filledCount;
      drawCard(ctx, sx, sy, 152, 56, done ? (isDark ? '#064e3b' : '#ecfdf5') : bg, done ? accent : border);
      ctx.fillStyle = done ? (isDark ? '#a7f3d0' : '#065f46') : muted;
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(done ? '✓ Logged' : 'Tap to Log', sx + 12, sy + 22);
      ctx.fillStyle = text;
      ctx.font = '11px sans-serif';
      ctx.fillText(slotLabel.slice(0, 19), sx + 12, sy + 42);
    });

    // Animated KPI + Bar Chart
    drawCard(ctx, px, py + 148, pw, 165, card, border);
    ctx.fillStyle = muted;
    ctx.font = '12px sans-serif';
    ctx.fillText('Live Daily Budget Pace', px + 20, py + 176);
    for (let b = 0; b < 10; b++) {
      const bh = 36 + Math.sin(b * 0.9 + progress * 2) * 28 + 20;
      ctx.fillStyle = b === 9 ? accent : isDark ? '#334155' : '#cbd5e1';
      roundRect(ctx, px + 24 + b * 48, py + 292 - bh, 28, bh, 4);
      ctx.fill();
    }
  } else if (chapterIdx === 1) {
    // Chapter 2: Financial, Personal & Fitness Habits
    const pills = ['All', 'Money', 'Personal', 'Fitness'];
    const activeTab = Math.min(3, Math.floor(progress * 4));
    pills.forEach((p, i) => {
      const tx = px + i * 102;
      drawCard(ctx, tx, py, 92, 34, i === activeTab ? accent : card, i === activeTab ? accent : border);
      ctx.fillStyle = i === activeTab ? '#ffffff' : text;
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(p, tx + 22, py + 21);
    });

    const items = [
      { cat: 'Money', title: 'Brew Coffee at Home (+$5.50 saved)', xp: '+30 XP' },
      { cat: 'Personal', title: 'Read 20 Pages Before Bed', xp: '+25 XP' },
      { cat: 'Fitness', title: '30-Min Morning Run or Walk', xp: '+35 XP' },
    ];
    items.forEach((item, i) => {
      const iy = py + 52 + i * 86;
      const checked = progress > 0.25 + i * 0.22;
      drawCard(ctx, px, iy, pw, 72, card, checked ? accent : border);
      ctx.fillStyle = checked ? accent : bg;
      roundRect(ctx, px + 18, iy + 22, 26, 26, 6);
      ctx.fill();
      if (checked) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('✓', px + 25, iy + 40);
      }
      ctx.fillStyle = muted;
      ctx.font = '11px sans-serif';
      ctx.fillText(item.cat, px + 58, iy + 27);
      ctx.fillStyle = text;
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(item.title, px + 58, iy + 48);
      ctx.fillStyle = accent;
      ctx.font = 'bold 12px monospace';
      ctx.fillText(item.xp, px + pw - 74, iy + 40);
    });
  } else if (chapterIdx === 2) {
    // Chapter 3: Country-specific Investments
    drawCard(ctx, px, py, pw, 76, card, border);
    ctx.fillStyle = muted;
    ctx.font = '11px sans-serif';
    ctx.fillText('Country Selector', px + 18, py + 26);
    const countries = ['United States (401k / Roth IRA)', 'India (PPF / NPS / SIP)', 'UK (Stocks & Shares ISA)', 'Japan (NISA / iDeCo)'];
    const cIdx = Math.min(3, Math.floor(progress * 4));
    ctx.fillStyle = text;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(countries[cIdx], px + 18, py + 54);

    drawCard(ctx, px, py + 94, pw, 215, card, border);
    ctx.fillStyle = text;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Portfolio Growth Trajectory', px + 18, py + 122);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const steps = 18;
    for (let s = 0; s <= Math.floor(steps * Math.max(0.15, progress)); s++) {
      const gx = px + 24 + (s / steps) * (pw - 48);
      const gy = py + 278 - Math.pow(s / steps, 1.35) * 125;
      if (s === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    }
    ctx.stroke();
  } else {
    // Chapter 4: Savings Jars + Dark Mode + Languages
    drawCard(ctx, px, py, pw, 130, card, border);
    ctx.fillStyle = text;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Emergency Buffer Savings Jar', px + 20, py + 32);
    const pct = Math.min(100, Math.round(58 + progress * 42));
    ctx.fillStyle = bg;
    roundRect(ctx, px + 20, py + 54, pw - 40, 18, 9);
    ctx.fill();
    ctx.fillStyle = accent;
    roundRect(ctx, px + 20, py + 54, Math.max(24, ((pw - 40) * pct) / 100), 18, 9);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`${pct}% Complete · Reward: Weekend Celebration + Streak Freeze`, px + 20, py + 100);

    drawCard(ctx, px, py + 150, pw / 2 - 8, 130, card, border);
    ctx.fillStyle = text;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('Light & Dark Themes', px + 18, py + 184);
    ctx.fillStyle = muted;
    ctx.font = '12px sans-serif';
    ctx.fillText('Switch smoothly anytime', px + 18, py + 208);

    drawCard(ctx, px + pw / 2 + 8, py + 150, pw / 2 - 8, 130, card, border);
    ctx.fillStyle = text;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('6 Languages Ready', px + pw / 2 + 26, py + 184);
    ctx.fillStyle = muted;
    ctx.font = '12px sans-serif';
    ctx.fillText('EN · ES · FR · HI · DE · JA', px + pw / 2 + 26, py + 208);
  }

  // Animated pointer cursor demonstrating interactivity
  const cursorX = px + 90 + Math.sin(progress * Math.PI * 2) * 140 + 120;
  const cursorY = py + 95 + Math.cos(progress * Math.PI * 2) * 55;
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cursorX, cursorY);
  ctx.lineTo(cursorX + 14, cursorY + 11);
  ctx.lineTo(cursorX + 6, cursorY + 12);
  ctx.lineTo(cursorX + 9, cursorY + 20);
  ctx.lineTo(cursorX + 4, cursorY + 21);
  ctx.lineTo(cursorX + 1, cursorY + 13);
  ctx.lineTo(cursorX - 4, cursorY + 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
