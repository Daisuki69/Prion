import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  KeyRound,
  Lock,
  ShieldAlert,
  Terminal,
  UserX,
  WifiOff,
  X,
} from 'lucide-react';
import { playNotificationChime } from '../lib/audio';
import { useSimulatedNow } from '../lib/sync';

interface LockoutPopup {
  id: string;
  windowTitle: string;
  headline: string;
  body: string;
  statusTag: string;
  topPct: number;
  leftPct: number;
  rotateDeg: number;
}

const TERMINAL_SCRIPT = [
  '> UNAUTHORIZED REMOTE ACCESS DETECTED...',
  '> PRION SSO CREDENTIALS EXFILTRATED VIA PROXY',
  '> ACCOUNT HACKED & LOCKED!',
  '> PASSWORD OVERWRITTEN · 2FA DISABLED · MAILBOX HIJACKED',
  '> TERMINATING ALL ACTIVE CORPORATE SESSIONS...',
];

const INITIAL_POPUPS: LockoutPopup[] = [
  {
    id: 'lock-pop-1',
    windowTitle: 'PRION_SSO_BREACH.SYS',
    headline: 'PASSWORD CHANGED',
    body: 'Your corporate password was overwritten from an unrecognized Linux proxy.',
    statusTag: 'BREACH',
    topPct: 10,
    leftPct: 5,
    rotateDeg: -2,
  },
  {
    id: 'lock-pop-2',
    windowTitle: 'AUTH_REVOKED.EXE',
    headline: 'ACCOUNT HACKED!',
    body: 'Active workspace session hijacked · Inbox and payroll records exported.',
    statusTag: 'HIJACKED',
    topPct: 56,
    leftPct: 50,
    rotateDeg: 2,
  },
  {
    id: 'lock-pop-3',
    windowTitle: 'CRED_HARVEST.BIN',
    headline: 'CREDENTIALS STOLEN',
    body: 'Corporate SSO token dumped and synced to remote relay.',
    statusTag: 'EXFIL',
    topPct: 15,
    leftPct: 48,
    rotateDeg: 1.5,
  },
  {
    id: 'lock-pop-4',
    windowTitle: 'LOCKDOWN_409.DLL',
    headline: 'ACCESS DENIED',
    body: 'Account suspended immediately. Unable to re-authenticate.',
    statusTag: 'LOCKED',
    topPct: 58,
    leftPct: 6,
    rotateDeg: -1.5,
  },
];

const EXTRA_WARNINGS = [
  {
    windowTitle: 'SESSION_KILL.EXE',
    headline: 'STILL LOCKED!',
    body: 'Password recovery disabled by remote session override.',
    statusTag: 'DENIED',
  },
  {
    windowTitle: 'TOKEN_INVALID.SYS',
    headline: 'INVALID LOGIN',
    body: 'Your old PRION password no longer matches this account.',
    statusTag: 'REVOKED',
  },
  {
    windowTitle: 'SECURITY_409.DLL',
    headline: 'CANNOT UNLOCK!',
    body: 'Incident PRN-LOCK-409 active · Report to IT Security Desk.',
    statusTag: 'FROZEN',
  },
  {
    windowTitle: 'REMOTE_ADMIN.BIN',
    headline: 'ACCOUNT OWNED',
    body: 'Remote device holds active root session on this mailbox.',
    statusTag: 'BREACH',
  },
];

const DECOY_BUTTON_LABELS = [
  'ATTEMPT ACCOUNT RECOVERY',
  'ACCESS DENIED — ACCOUNT LOCKED',
  'INVALID PASSWORD — OVERWRITTEN',
  'SESSION REVOKED — CANNOT SIGN IN',
  'LOCKED OUT (CODE PRN-LOCK-409)',
];

interface VictimLockoutTakeoverProps {
  accountEmail: string;
  onResetTake: () => void;
}

export function VictimLockoutTakeover({
  accountEmail,
  onResetTake,
}: VictimLockoutTakeoverProps) {
  const simNow = useSimulatedNow(1000);
  const [glitching, setGlitching] = useState(true);
  const [typedLines, setTypedLines] = useState<string[]>([]);
  const [popups, setPopups] = useState<LockoutPopup[]>([]);
  const [shutterFlashKey, setShutterFlashKey] = useState(0);
  const [showFinalStamp, setShowFinalStamp] = useState(false);
  const [recoveryClicks, setRecoveryClicks] = useState(0);
  const [shaking, setShaking] = useState(false);

  const extraCountRef = useRef(0);
  const shakeTimerRef = useRef<number | null>(null);

  const triggerBriefShake = useCallback(() => {
    setShaking(true);
    if (shakeTimerRef.current) {
      window.clearTimeout(shakeTimerRef.current);
    }
    shakeTimerRef.current = window.setTimeout(() => setShaking(false), 320);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([70, 40, 70]);
      } catch {
        void 0;
      }
    }
  }, []);

  const spawnExtraWarning = useCallback(() => {
    const idx = extraCountRef.current;
    extraCountRef.current += 1;
    const template = EXTRA_WARNINGS[idx % EXTRA_WARNINGS.length];
    const nextPopup: LockoutPopup = {
      id: `lock-extra-${idx}-${Date.now()}`,
      windowTitle: template.windowTitle,
      headline: template.headline,
      body: template.body,
      statusTag: template.statusTag,
      topPct: 14 + ((idx * 17) % 50),
      leftPct: 6 + ((idx * 19) % 44),
      rotateDeg: idx % 2 === 0 ? -2.2 : 2.2,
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

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([120, 60, 120, 60, 180]);
      } catch {
        void 0;
      }
    }

    timers.push(
      window.setTimeout(() => {
        setGlitching(false);
      }, 540),
    );

    const lineStartTimes = [560, 1120, 1750, 2380, 2950];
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

    const popupTimes = [1920, 2420, 2880, 3320];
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
      }, 3920),
    );

    timers.push(
      window.setTimeout(() => {
        setShowFinalStamp(true);
      }, 4120),
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      if (shakeTimerRef.current) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, [triggerBriefShake]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onResetTake();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onResetTake]);

  const handleDecoyRecovery = () => {
    setRecoveryClicks((c) => c + 1);
    spawnExtraWarning();
  };

  return (
    <div
      className={`fixed inset-0 z-[90] bg-[#080204] text-rose-100 font-mono select-none overflow-hidden flex flex-col justify-between ${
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

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-rose-500/15 to-transparent animate-scan-sweep"
      />

      {glitching && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-rose-600/35 mix-blend-screen" />
          <div className="absolute top-[16%] inset-x-0 h-6 bg-cyan-400/50 -translate-x-2" />
          <div className="absolute top-[44%] inset-x-0 h-10 bg-rose-500/60 translate-x-3" />
          <div className="absolute top-[76%] inset-x-0 h-5 bg-white/50 -translate-x-4" />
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
            PRION SECURITY BREACH · ACCOUNT COMPROMISED · SESSION REVOKED
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="tabular-nums hidden sm:inline">
            {simNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
          <button
            type="button"
            onClick={onResetTake}
            title="Reset take (R / Esc)"
            className="w-8 h-8 rounded-md bg-black/25 hover:bg-black/45 text-white/70 hover:text-white font-mono text-xs font-bold flex items-center justify-center transition-colors"
          >
            R
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8 overflow-hidden">
        <div className="w-full max-w-3xl rounded-2xl border border-rose-500/40 bg-[#0d0407]/95 shadow-[0_0_80px_rgba(225,29,72,0.28)] overflow-hidden">
          <div className="px-4 py-2.5 bg-rose-950/70 border-b border-rose-500/30 flex items-center justify-between gap-2 text-[11px] text-rose-300">
            <span className="inline-flex items-center gap-2 font-bold truncate">
              <Terminal className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="truncate">PRION_SSO_LOCKDOWN // {accountEmail}</span>
            </span>
            <span className="text-rose-400 font-bold shrink-0">PRN-LOCK-409</span>
          </div>

          <div className="p-5 sm:p-7 space-y-3 min-h-[240px] sm:min-h-[290px] flex flex-col justify-center">
            {typedLines.map((line, idx) => {
              const isHeroLine = line.includes('ACCOUNT HACKED');
              return (
                <p
                  key={line}
                  className={
                    isHeroLine
                      ? 'text-2xl sm:text-5xl font-display font-black tracking-tight text-rose-400 drop-shadow-[0_0_24px_rgba(244,63,94,0.65)] py-1'
                      : idx === 4
                        ? 'text-xs sm:text-lg font-bold text-amber-300 tracking-wide'
                        : 'text-xs sm:text-lg font-semibold text-rose-100/95 tracking-wide'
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
              <KeyRound className="w-3.5 h-3.5 text-rose-400" />
              <span>PASSWORD: OVERWRITTEN</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserX className="w-3.5 h-3.5 text-amber-400" />
              <span>ORIGIN: UNKNOWN LINUX PROXY</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 text-rose-400" />
              <span>SSO TOKEN: REVOKED</span>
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
            className="absolute z-20 w-[220px] sm:w-[290px] max-w-[82vw] rounded-xl border-2 border-rose-400/80 bg-[#140509] shadow-[0_18px_50px_rgba(0,0,0,0.85)] overflow-hidden animate-popup-pop"
          >
            <div className="bg-rose-600 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-white">
              <span className="truncate inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{popup.windowTitle}</span>
              </span>
              <button
                type="button"
                onClick={spawnExtraWarning}
                aria-label="Close warning"
                className="w-6 h-6 rounded bg-black/25 hover:bg-black/45 flex items-center justify-center transition-colors shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-base sm:text-xl font-display font-black text-white tracking-tight leading-tight">
                  {popup.headline}
                </p>
                <span className="text-[10px] font-bold text-rose-300 shrink-0">
                  {popup.statusTag}
                </span>
              </div>
              <p className="text-xs text-rose-100/85 leading-snug">{popup.body}</p>
              <button
                type="button"
                onClick={spawnExtraWarning}
                className="w-full min-h-[36px] py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-[11px] font-bold text-rose-200 transition-colors"
              >
                OK / DISMISS
              </button>
            </div>
          </div>
        ))}

        {showFinalStamp && (
          <div className="absolute inset-0 z-30 bg-black/68 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl border-2 border-rose-500 bg-[#120307] p-6 sm:p-8 text-center space-y-5 shadow-[0_0_90px_rgba(244,63,94,0.48)] animate-stamp">
              <div className="flex items-center justify-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-rose-600/25 border border-rose-400/60 text-rose-300 flex items-center justify-center">
                  <Lock className="w-8 h-8 animate-pulse" />
                </div>
                <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/60 text-amber-300 flex items-center justify-center">
                  <ShieldAlert className="w-8 h-8" />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold tracking-[0.2em] text-amber-300">
                  SECURITY INCIDENT PRN-LOCK-409 · UNAUTHORIZED TAKEOVER
                </p>
                <h1 className="text-4xl sm:text-6xl font-display font-black tracking-tight text-white drop-shadow-[0_0_26px_rgba(244,63,94,0.75)] [text-wrap:balance]">
                  ACCOUNT LOCKED
                </h1>
                <p className="text-xs sm:text-base font-bold text-rose-300 pt-1">
                  SESSION HIJACKED — CREDENTIALS CHANGED REMOTELY
                </p>
              </div>

              <div className="rounded-xl bg-black/60 border border-rose-500/35 px-4 py-3 grid grid-cols-3 gap-2 text-[11px]">
                <div className="min-w-0">
                  <p className="text-rose-400/80">ACCOUNT</p>
                  <p className="font-bold text-white mt-0.5 truncate">{accountEmail}</p>
                </div>
                <div>
                  <p className="text-rose-400/80">PASSWORD</p>
                  <p className="font-bold text-amber-300 mt-0.5">CHANGED</p>
                </div>
                <div>
                  <p className="text-rose-400/80">ACCESS</p>
                  <p className="font-bold text-rose-300 mt-0.5">REVOKED</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDecoyRecovery}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white text-sm font-extrabold tracking-wider transition"
              >
                {DECOY_BUTTON_LABELS[recoveryClicks % DECOY_BUTTON_LABELS.length]}
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-40 bg-black/80 border-t border-rose-500/30 px-4 py-2 flex items-center justify-between text-[11px] text-rose-400/80">
        <span className="truncate">PRION INC. WORKSPACE SUSPENDED · CONTACT IT SECURITY DESK IMMEDIATELY</span>
        <button
          type="button"
          onClick={onResetTake}
          aria-label="Reset lockout overlay"
          title="Reset take (Esc)"
          className="ml-3 w-7 h-7 rounded-md text-rose-500/35 hover:text-rose-200 hover:bg-rose-500/20 flex items-center justify-center transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </footer>
    </div>
  );
}
