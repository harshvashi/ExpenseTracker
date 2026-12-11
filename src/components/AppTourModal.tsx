import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Flame,
  Landmark,
  Pause,
  Play,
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
      caption: 'Check in morning, afternoon, and evening so every coffee, lunch, and bill stays accounted for.',
      narration:
        'Start on Home. Open LedgerLoop morning, afternoon, and evening to log expenses in seconds, keep your daily pace clear, and build your streak.',
      durationSec: 11,
    },
    {
      id: 'habits',
      targetTab: 'habits',
      title: '2. Money, Personal & Fitness Habits',
      caption: 'Keep financial, personal, and fitness routines in one list—each checkoff extends your streak.',
      narration:
        'Next, open Habits to track routines across Money, Personal growth, and Fitness. Checking off habits earns XP and can sweep savings directly into your Savings Jars.',
      durationSec: 11,
    },
    {
      id: 'investments',
      targetTab: 'investments',
      title: '3. Country-Specific Investments',
      caption: 'Pick your country to set up local account types like Roth IRA, PPF, ISA, TFSA, or NISA.',
      narration:
        'Visit Investments and select your country. You will find local tax-advantaged account templates—like Roth IRA and 401k in the US, PPF and NPS in India, ISA in the UK, or NISA in Japan.',
      durationSec: 11,
    },
    {
      id: 'rewards',
      targetTab: 'goals',
      title: '4. Savings Jars, Dark Mode & Languages',
      caption: 'Pair savings targets with rewards, switch between light and dark themes, and pick from 6 languages.',
      narration:
        'Finally, set personal rewards on your Savings Jars, collect achievement badges, and switch between Light or Dark mode and six languages whenever you like.',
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
        'Comienza en Inicio. Abre la aplicación tres veces al día—mañana, tarde y noche—para registrar tus gastos rápidamente y mantener tu presupuesto al día.',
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
        'Commencez sur Accueil. Ouvrez l’application matin, après-midi et soir pour noter vos dépenses en quelques secondes et prolonger votre série.',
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
        'होम से शुरुआत करें। दिन में तीन बार—सुबह, दोपहर और शाम—ऐप खोलकर खर्च लिखें और अपनी स्ट्रीक बढ़ाएं।',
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
        'Starte auf der Startseite. Öffne die App dreimal am Tag—morgens, mittags und abends—um Ausgaben schnell festzuhalten.',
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
        'ホームから始めましょう。朝・昼・夜の1日3回アプリを開いて支出を記録し、無理なく家計管理を続けましょう。',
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
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="LedgerLoop Video and Audio Walkthrough"
        className="w-full max-w-4xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
      >
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F6F5F1] dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-display font-bold text-stone-900 dark:text-zinc-100 truncate">
                {t.tourWelcomeTitle}
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400 truncate">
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
            className="p-2 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-3">
            <div className="relative rounded-xl border border-stone-200 dark:border-zinc-800 overflow-hidden bg-zinc-950">
              <canvas
                ref={canvasRef}
                width={760}
                height={420}
                className="w-full h-auto block"
              />

              <div className="bg-zinc-900/95 border-t border-zinc-800 px-4 py-3 text-xs text-zinc-100 leading-relaxed flex items-start gap-2.5">
                <Volume2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p>{activeChapter.narration}</p>
              </div>
            </div>

            <div className="bg-[#FAF9F6] dark:bg-zinc-800/70 border border-stone-200 dark:border-zinc-800 rounded-xl px-4 py-3 space-y-2.5">
              <div className="h-1.5 w-full bg-stone-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-700 dark:bg-emerald-500 transition-all duration-100 rounded-full"
                  style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg cursor-pointer whitespace-nowrap"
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5 text-red-500" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />}
                    <span>{muted ? 'Muted' : 'Audio On'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSpeed((s) => (s === 1 ? 1.25 : 1))}
                    className="px-2.5 py-1.5 text-xs font-mono tabular-nums font-medium text-stone-700 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-lg cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Open this view
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-2.5">
            <p className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
              Chapters ({chapterIdx + 1}/{chapters.length})
            </p>
            {chapters.map((ch, idx) => {
              const active = idx === chapterIdx;
              const Icon =
                idx === 0 ? Flame : idx === 1 ? CheckCircle2 : idx === 2 ? Landmark : Target;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => selectChapter(idx)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/35 dark:border-emerald-600'
                      : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#FAF9F6] dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-emerald-800 dark:text-emerald-400' : 'text-stone-400'
                      }`}
                    />
                    <span className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                      {ch.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
                    {ch.caption}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-stone-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-[#FAF9F6] dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => {
              if ('speechSynthesis' in window) window.speechSynthesis.cancel();
              onComplete();
            }}
            className="text-xs font-medium text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
          >
            {t.skipTour}
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={chapterIdx === 0}
              onClick={() => selectChapter(Math.max(0, chapterIdx - 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.prevStep}
            </button>

            {chapterIdx < chapters.length - 1 ? (
              <button
                type="button"
                onClick={() => selectChapter(chapterIdx + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-700 hover:bg-stone-800 dark:hover:bg-emerald-600 rounded-lg cursor-pointer"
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
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg cursor-pointer"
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
  const bg = isDark ? '#111214' : '#f6f5f1';
  const card = isDark ? '#18181b' : '#ffffff';
  const border = isDark ? '#27272a' : '#e7e5e4';
  const text = isDark ? '#f4f4f5' : '#1c1917';
  const muted = isDark ? '#a1a1aa' : '#78716c';
  const accent = isDark ? '#10b981' : '#065f46';

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Sidebar matching real workspace
  ctx.fillStyle = card;
  ctx.fillRect(0, 0, 168, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(168, 0);
  ctx.lineTo(168, h);
  ctx.stroke();

  ctx.fillStyle = text;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('LedgerLoop', 22, 34);

  const navNames = ['Home', 'Spending', 'Habits', 'Investments', 'Savings Jars'];
  const activeNavIdx = chapterIdx === 0 ? 0 : chapterIdx === 1 ? 2 : chapterIdx === 2 ? 3 : 4;
  navNames.forEach((label, i) => {
    const y = 68 + i * 42;
    const isAct = i === activeNavIdx;
    if (isAct) {
      ctx.fillStyle = isDark ? '#047857' : '#1c1917';
      roundRect(ctx, 14, y - 16, 140, 32, 7);
      ctx.fill();
    }
    ctx.fillStyle = isAct ? '#ffffff' : muted;
    ctx.font = isAct ? '600 12px sans-serif' : '500 12px sans-serif';
    ctx.fillText(label, 28, y + 4);
  });

  // Top Header
  ctx.fillStyle = card;
  ctx.fillRect(169, 0, w - 169, 52);
  ctx.strokeStyle = border;
  ctx.beginPath();
  ctx.moveTo(169, 52);
  ctx.lineTo(w, 52);
  ctx.stroke();

  ctx.fillStyle = text;
  ctx.font = '600 13px sans-serif';
  ctx.fillText(chapters[chapterIdx]?.title || 'Quick Tour', 192, 31);

  const px = 192;
  const py = 74;
  const pw = w - 216;

  if (chapterIdx === 0) {
    // Unified 3x Daily Check-In + Pace Bar
    drawCard(ctx, px, py, pw, 120, card, border);
    ctx.fillStyle = text;
    ctx.font = '600 13px sans-serif';
    ctx.fillText('Today’s 3x Expense Rhythm', px + 20, py + 28);

    const filledCount = progress < 0.25 ? 1 : progress < 0.6 ? 2 : 3;
    ctx.fillStyle = accent;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`${filledCount}/3 logged`, px + pw - 96, py + 28);

    const slots = ['Morning · Coffee $4.50', 'Midday · Lunch $13.00', 'Evening · Market $28.40'];
    slots.forEach((slotLabel, i) => {
      const sx = px + 20 + i * 165;
      const sy = py + 48;
      const done = i < filledCount;
      if (i > 0) {
        ctx.strokeStyle = border;
        ctx.beginPath();
        ctx.moveTo(sx - 10, sy + 4);
        ctx.lineTo(sx - 10, sy + 52);
        ctx.stroke();
      }
      ctx.fillStyle = done ? accent : muted;
      ctx.font = '600 11px sans-serif';
      ctx.fillText(done ? '✓ Logged' : 'Pending', sx + 4, sy + 20);
      ctx.fillStyle = text;
      ctx.font = '11px sans-serif';
      ctx.fillText(slotLabel.slice(0, 21), sx + 4, sy + 40);
    });

    drawCard(ctx, px, py + 138, pw, 174, card, border);
    ctx.fillStyle = muted;
    ctx.font = '12px sans-serif';
    ctx.fillText('14-Day Daily Spending vs. Allowance', px + 20, py + 166);
    for (let b = 0; b < 12; b++) {
      const bh = 32 + Math.sin(b * 0.8 + progress * 2) * 26 + 22;
      ctx.fillStyle = b >= 10 ? accent : isDark ? '#52525b' : '#292524';
      roundRect(ctx, px + 24 + b * 41, py + 292 - bh, 22, bh, 3);
      ctx.fill();
    }
  } else if (chapterIdx === 1) {
    const tabs = ['All', 'Money', 'Personal', 'Fitness'];
    const activeTab = Math.min(3, Math.floor(progress * 4));
    drawCard(ctx, px, py, 336, 36, isDark ? '#27272a' : '#e7e5e4', border);
    tabs.forEach((label, i) => {
      const tx = px + 4 + i * 82;
      if (i === activeTab) {
        ctx.fillStyle = card;
        roundRect(ctx, tx, py + 4, 80, 28, 6);
        ctx.fill();
      }
      ctx.fillStyle = i === activeTab ? text : muted;
      ctx.font = '600 11px sans-serif';
      ctx.fillText(label, tx + 16, py + 22);
    });

    const items = [
      { cat: 'Money', title: 'Brew Coffee at Home (+$5.50)', xp: '+30 XP' },
      { cat: 'Personal', title: 'Read 20 Pages Before Bed', xp: '+25 XP' },
      { cat: 'Fitness', title: '30-Minute Walk or Workout', xp: '+35 XP' },
    ];
    drawCard(ctx, px, py + 54, pw, 250, card, border);
    items.forEach((item, i) => {
      const iy = py + 70 + i * 78;
      if (i > 0) {
        ctx.strokeStyle = border;
        ctx.beginPath();
        ctx.moveTo(px + 20, iy - 8);
        ctx.lineTo(px + pw - 20, iy - 8);
        ctx.stroke();
      }
      const checked = progress > 0.25 + i * 0.22;
      ctx.fillStyle = checked ? accent : bg;
      roundRect(ctx, px + 20, iy + 14, 24, 24, 6);
      ctx.fill();
      if (checked) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText('✓', px + 27, iy + 31);
      }
      ctx.fillStyle = muted;
      ctx.font = '11px sans-serif';
      ctx.fillText(item.cat, px + 58, iy + 20);
      ctx.fillStyle = text;
      ctx.font = '600 13px sans-serif';
      ctx.fillText(item.title, px + 58, iy + 40);
      ctx.fillStyle = accent;
      ctx.font = '600 12px monospace';
      ctx.fillText(item.xp, px + pw - 74, iy + 32);
    });
  } else if (chapterIdx === 2) {
    drawCard(ctx, px, py, pw, 80, card, border);
    ctx.fillStyle = muted;
    ctx.font = '11px sans-serif';
    ctx.fillText('Selected Country & Popular Accounts', px + 20, py + 26);
    const countries = [
      'United States · 401(k), Roth IRA, HSA',
      'India · PPF, NPS, ELSS, SIP Mutual Funds',
      'United Kingdom · Stocks & Shares ISA, SIPP',
      'Japan · NISA, iDeCo',
    ];
    const cIdx = Math.min(3, Math.floor(progress * 4));
    ctx.fillStyle = text;
    ctx.font = '600 14px sans-serif';
    ctx.fillText(countries[cIdx], px + 20, py + 54);

    drawCard(ctx, px, py + 98, pw, 212, card, border);
    ctx.fillStyle = text;
    ctx.font = '600 13px sans-serif';
    ctx.fillText('Long-Term Contribution & Portfolio Growth', px + 20, py + 126);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const steps = 18;
    for (let s = 0; s <= Math.floor(steps * Math.max(0.15, progress)); s++) {
      const gx = px + 24 + (s / steps) * (pw - 48);
      const gy = py + 280 - Math.pow(s / steps, 1.35) * 124;
      if (s === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    }
    ctx.stroke();
  } else {
    drawCard(ctx, px, py, pw, 130, card, border);
    ctx.fillStyle = text;
    ctx.font = '600 13px sans-serif';
    ctx.fillText('Emergency Buffer · Savings Jar', px + 20, py + 32);
    const pct = Math.min(100, Math.round(58 + progress * 42));
    ctx.fillStyle = bg;
    roundRect(ctx, px + 20, py + 54, pw - 40, 14, 7);
    ctx.fill();
    ctx.fillStyle = accent;
    roundRect(ctx, px + 20, py + 54, Math.max(24, ((pw - 40) * pct) / 100), 14, 7);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.font = '600 12px monospace';
    ctx.fillText(`${pct}% · Unlocks Weekend Dinner Reward`, px + 20, py + 98);

    drawCard(ctx, px, py + 148, pw, 152, card, border);
    ctx.fillStyle = text;
    ctx.font = '600 13px sans-serif';
    ctx.fillText('Personalize Workspace Anytime', px + 20, py + 182);
    ctx.fillStyle = muted;
    ctx.font = '12px sans-serif';
    ctx.fillText('Theme: Light & Dark Mode', px + 20, py + 214);
    ctx.fillText('Languages: EN · ES · FR · HI · DE · JA', px + 20, py + 240);
  }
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
