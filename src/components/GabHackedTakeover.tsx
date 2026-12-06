import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, MapPin, ShieldAlert, Skull, Terminal, Wifi, X } from 'lucide-react';
import { playNotificationChime } from '../lib/audio';
import { useSimulatedNow } from '../lib/sync';

interface TauntPopup {
  id: string;
  windowTitle: string;
  headline: string;
  body: string;
  badge: string;
  topPct: number;
  leftPct: number;
  rotateDeg: number;
}

const TERMINAL_SCRIPT = [
  '> WAIT A SECOND...',
  '> DID YOU REALLY JUST OPEN THAT PDF?',
  '> HULI KA!',
  '> IP LOGGED · GPS LOCKED · REVERSE SHELL ACTIVE',
  '> WEBCAM ARMED · SAY CHEESE...',
];

const INITIAL_POPUPS: TauntPopup[] = [
  {
    id: 'pop-1',
    windowTitle: 'PAYROLL_TRAP.EXE',
    headline: 'HULI KA!',
    body: 'Nice try. Wrong file to open, bro.',
    badge: 'CAUGHT',
    topPct: 11,
    leftPct: 6,
    rotateDeg: -2,
  },
  {
    id: 'pop-2',
    windowTitle: 'ACCESS_DENIED.SYS',
    headline: 'AH AH AH!',
    body: 'Did you really think that payroll PDF was free?',
    badge: 'HONEYPOT',
    topPct: 58,
    leftPct: 58,
    rotateDeg: 2,
  },
  {
    id: 'pop-3',
    windowTitle: 'TRACE_BEACON.BIN',
    headline: 'GPS LOCKED',
    body: 'Location pinned · Too late to unplug now.',
    badge: 'TRACED',
    topPct: 14,
    leftPct: 57,
    rotateDeg: 1.5,
  },
  {
    id: 'pop-4',
    windowTitle: 'WEBCAM_HOOK.DLL',
    headline: 'SAY CHEESE!',
    body: 'Front camera active · Snapshot uploaded.',
    badge: 'SMILE',
    topPct: 60,
    leftPct: 8,
    rotateDeg: -1.5,
  },
];

const EXTRA_TAUNTS = [
  {
    windowTitle: 'NOPE.EXE',
    headline: 'HULI KA PA RIN!',
    body: 'Closing this window will not save your IP.',
    badge: 'LOCKED',
  },
  {
    windowTitle: 'NICE_TRY.SYS',
    headline: 'CANNOT ABORT!',
    body: 'Reverse shell already owns this workstation.',
    badge: 'OWNED',
  },
  {
    windowTitle: 'SMILE_MORE.DLL',
    headline: 'LOOK BEHIND YOU',
    body: 'GPS ping sent · Thanks for playing!',
    badge: 'BINGO',
  },
  {
    windowTitle: 'TRAP_LOOP.BIN',
    headline: 'AH AH AH!',
    body: 'You did not say the magic word.',
    badge: 'DENIED',
  },
];

const DECOY_ABORT_LABELS = [
  'ABORT / DISCONNECT',
  'NOPE — HULI KA!',
  'STILL LOCKED — NICE TRY',
  'TOO LATE TO UNPLUG!',
  'ACCESS DENIED (HULI KA!)',
];

interface GabHackedTakeoverProps {
  onDismiss: () => void;
}

export function GabHackedTakeover({ onDismiss }: GabHackedTakeoverProps) {
  const simNow = useSimulatedNow(1000);
  const [glitching, setGlitching] = useState(true);
  const [typedLines, setTypedLines] = useState<string[]>([]);
  const [popups, setPopups] = useState<TauntPopup[]>([]);
  const [shutterFlashKey, setShutterFlashKey] = useState(0);
  const [showFinalStamp, setShowFinalStamp] = useState(false);
  const [abortClicks, setAbortClicks] = useState(0);
  const [shaking, setShaking] = useState(false);

  const extraCountRef = useRef(0);

  const triggerBriefShake = useCallback(() => {
    setShaking(true);
    window.setTimeout(() => setShaking(false), 320);
  }, []);

  const spawnExtraPopup = useCallback(() => {
    const idx = extraCountRef.current;
    extraCountRef.current += 1;
    const template = EXTRA_TAUNTS[idx % EXTRA_TAUNTS.length];
    const nextPopup: TauntPopup = {
      id: `extra-${idx}-${Date.now()}`,
      windowTitle: template.windowTitle,
      headline: template.headline,
      body: template.body,
      badge: template.badge,
      topPct: 16 + ((idx * 17) % 52),
      leftPct: 10 + ((idx * 23) % 54),
      rotateDeg: idx % 2 === 0 ? -2.5 : 2.5,
    };
    setPopups((prev) => [...prev.slice(-6), nextPopup]);
    triggerBriefShake();
    try {
      playNotificationChime('urgent');
    } catch {
      void 0;
    }
  }, [triggerBriefShake]);

  useEffect(() => {
    const timers: number[] = [];

    try {
      playNotificationChime('canary');
    } catch {
      void 0;
    }

    timers.push(
      window.setTimeout(() => {
        setGlitching(false);
      }, 580),
    );

    const lineStartTimes = [620, 1280, 2050, 2720, 3420];
    TERMINAL_SCRIPT.forEach((fullLine, lineIdx) => {
      const startAt = lineStartTimes[lineIdx];
      timers.push(
        window.setTimeout(() => {
          setTypedLines((prev) => [...prev, fullLine]);
          if (lineIdx === 2) {
            triggerBriefShake();
            try {
              playNotificationChime('urgent');
            } catch {
              void 0;
            }
          }
        }, startAt),
      );
    });

    const popupTimes = [2250, 2850, 3350, 3850];
    INITIAL_POPUPS.forEach((popup, idx) => {
      timers.push(
        window.setTimeout(() => {
          setPopups((prev) => [...prev, popup]);
          try {
            playNotificationChime('urgent');
          } catch {
            void 0;
          }
        }, popupTimes[idx]),
      );
    });

    timers.push(
      window.setTimeout(() => {
        setShutterFlashKey((k) => k + 1);
        triggerBriefShake();
        try {
          playNotificationChime('canary');
        } catch {
          void 0;
        }
      }, 4550),
    );

    timers.push(
      window.setTimeout(() => {
        setShowFinalStamp(true);
      }, 4760),
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [triggerBriefShake]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  const handleDecoyAbort = () => {
    setAbortClicks((c) => c + 1);
    spawnExtraPopup();
  };

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-[#080204] text-rose-100 font-mono select-none overflow-hidden flex flex-col justify-between ${
        glitching || shaking ? 'animate-glitch-shake' : ''
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(244,63,94,0.14) 0px, rgba(244,63,94,0.14) 1px, transparent 1px, transparent 3px)',
        }}
      />

      {glitching && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-rose-600/35 mix-blend-screen" />
          <div className="absolute top-[18%] inset-x-0 h-6 bg-cyan-400/50 -translate-x-2" />
          <div className="absolute top-[46%] inset-x-0 h-10 bg-rose-500/60 translate-x-3" />
          <div className="absolute top-[74%] inset-x-0 h-5 bg-white/50 -translate-x-4" />
        </div>
      )}

      {shutterFlashKey > 0 && (
        <div
          key={shutterFlashKey}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-50 bg-white animate-shutter-flash"
        />
      )}

      <header className="relative z-10 bg-rose-700/95 border-b border-rose-400/50 px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-bold tracking-wider text-white">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert className="w-4 h-4 shrink-0 animate-alarm" />
          <span className="truncate">
            REVERSE INTRUSION DETECTED · PAYROLL_CANARY_TRAP.EXE · REMOTE SHELL HIJACKED
          </span>
        </div>
        <span className="shrink-0 tabular-nums hidden sm:inline">
          {simNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8 overflow-hidden">
        <div className="w-full max-w-3xl rounded-2xl border border-rose-500/40 bg-[#0d0407]/95 shadow-[0_0_80px_rgba(225,29,72,0.28)] overflow-hidden">
          <div className="px-4 py-2.5 bg-rose-950/70 border-b border-rose-500/30 flex items-center justify-between gap-2 text-[11px] text-rose-300">
            <span className="inline-flex items-center gap-2 font-bold">
              <Terminal className="w-3.5 h-3.5 text-rose-400" />
              <span>REMOTE_OVERRIDE // GAB-LINUX-OPS [OWNED]</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-400 font-bold animate-pulse">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <span>LIVE TRACE</span>
            </span>
          </div>

          <div className="p-5 sm:p-7 space-y-3 min-h-[260px] sm:min-h-[300px] flex flex-col justify-center">
            {typedLines.map((line, idx) => {
              const isHuliKa = line.includes('HULI KA!');
              return (
                <p
                  key={line}
                  className={
                    isHuliKa
                      ? 'text-3xl sm:text-5xl font-display font-black tracking-tight text-rose-400 drop-shadow-[0_0_24px_rgba(244,63,94,0.65)] py-1'
                      : idx === 4
                        ? 'text-sm sm:text-lg font-bold text-amber-300 tracking-wide'
                        : 'text-sm sm:text-lg font-semibold text-rose-100/95 tracking-wide'
                  }
                >
                  {line}
                </p>
              );
            })}
            <span className="inline-block w-2.5 h-5 bg-rose-400 animate-pulse" />
          </div>

          <div className="px-5 py-3 bg-[#090204] border-t border-rose-500/25 flex flex-wrap items-center justify-between gap-3 text-[11px] text-rose-300/80">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-rose-400" />
              <span>GPS LOCK: 14.5547° N, 121.0244° E</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-amber-400" />
              <span>CAM SNAPSHOT: {shutterFlashKey > 0 ? 'CAPTURED' : 'ARMING...'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5 text-rose-400" />
              <span>OUTBOUND BEACON: ACTIVE</span>
            </span>
          </div>
        </div>

        {popups.map((popup) => (
          <div
            key={popup.id}
            style={{
              top: `${popup.topPct}%`,
              left: `${popup.leftPct}%`,
              transform: `rotate(${popup.rotateDeg}deg)`,
            }}
            className="absolute z-20 w-[240px] sm:w-[290px] rounded-xl border-2 border-rose-400/80 bg-[#140509] shadow-[0_18px_50px_rgba(0,0,0,0.85)] overflow-hidden animate-popup-pop"
          >
            <div className="bg-rose-600 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-white">
              <span className="truncate inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{popup.windowTitle}</span>
              </span>
              <button
                type="button"
                onClick={spawnExtraPopup}
                aria-label="Close warning"
                className="w-5 h-5 rounded bg-black/25 hover:bg-black/45 flex items-center justify-center transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-lg sm:text-xl font-display font-black text-white tracking-tight">
                  {popup.headline}
                </p>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-300">
                  {popup.badge}
                </span>
              </div>
              <p className="text-xs text-rose-100/85 leading-snug">{popup.body}</p>
              <button
                type="button"
                onClick={spawnExtraPopup}
                className="w-full py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-[11px] font-bold text-rose-200 transition-colors"
              >
                OK / CLOSE
              </button>
            </div>
          </div>
        ))}

        {showFinalStamp && (
          <div className="absolute inset-0 z-30 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl border-2 border-rose-500 bg-[#120307] p-6 sm:p-8 text-center space-y-5 shadow-[0_0_90px_rgba(244,63,94,0.48)] animate-stamp">
              <div className="flex items-center justify-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-rose-600/25 border border-rose-400/60 text-rose-300 flex items-center justify-center">
                  <Skull className="w-8 h-8 animate-pulse" />
                </div>
                <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/60 text-amber-300 flex items-center justify-center">
                  <Camera className="w-8 h-8" />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold tracking-[0.22em] text-amber-300">
                  SMILE! YOU&apos;RE ON CAMERA · SNAPSHOT SAVED
                </p>
                <h2 className="text-5xl sm:text-6xl font-display font-black tracking-tight text-white drop-shadow-[0_0_26px_rgba(244,63,94,0.75)]">
                  HULI KA!
                </h2>
                <p className="text-sm sm:text-base font-bold text-rose-300 pt-1">
                  CAUGHT RED-HANDED — TOO LATE TO UNPLUG
                </p>
              </div>

              <div className="rounded-xl bg-black/60 border border-rose-500/35 px-4 py-3 grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <p className="text-rose-400/80">STATUS</p>
                  <p className="font-bold text-white mt-0.5">HACKED BACK</p>
                </div>
                <div>
                  <p className="text-rose-400/80">WEBCAM</p>
                  <p className="font-bold text-amber-300 mt-0.5">CAPTURED</p>
                </div>
                <div>
                  <p className="text-rose-400/80">GPS TRACE</p>
                  <p className="font-bold text-rose-300 mt-0.5">LOCKED</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDecoyAbort}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white text-sm font-extrabold tracking-wider transition"
              >
                {DECOY_ABORT_LABELS[abortClicks % DECOY_ABORT_LABELS.length]}
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-40 bg-black/80 border-t border-rose-500/30 px-4 py-2 flex items-center justify-between text-[11px] text-rose-400/80">
        <span className="truncate">HONEYPOT TRIGGERED · REVERSE SHELL LOCK ACTIVE · DO NOT SHUT DOWN</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Clear takeover overlay"
          title="Clear overlay (Esc)"
          className="ml-3 w-7 h-7 rounded-md text-rose-500/35 hover:text-rose-200 hover:bg-rose-500/20 flex items-center justify-center transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </footer>
    </div>
  );
}
