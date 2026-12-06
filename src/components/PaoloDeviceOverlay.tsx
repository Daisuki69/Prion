import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, HardDrive, ShieldCheck, Terminal, Usb } from 'lucide-react';
import { playNotificationChime } from '../lib/audio';
import { syncActions, useSimulatedNow, useSyncState } from '../lib/sync';

export function isPaoloRoute(pathname: string, search: string): boolean {
  const params = new URLSearchParams(search);
  const asRole = params.get('as');
  return (
    pathname === '/hub/paolo' ||
    pathname === '/prion' ||
    pathname === '/phish' ||
    (pathname === '/facebool' && asRole !== 'gab')
  );
}

type OverlayPhase = 'none' | 'usb-handshake' | 'usb-dumping' | 'usb-success' | 'usb-fade' | 'blackscreen';

interface DumpEntry {
  tag: 'MOUNT' | 'DUMP' | 'HASH' | 'WIPE';
  path: string;
  sizeMb: number;
  status: string;
}

const HANDSHAKE_LINES = [
  '[0.04s] usb 2-1.4: new SuperSpeed USB device detected (vid=0x1337 pid=0x90a1)',
  '[0.18s] usb-storage: device mounted at /dev/sdb1 -> /mnt/usb_dump [EXFAT 64GB]',
  '[0.41s] autorun: initializing PRION_EXFIL_AGENT v4.2 (silent daemon)',
  '[0.76s] session: local workstation token acquired [PRION-WKSTN-04]',
];

const DUMP_ENTRIES: DumpEntry[] = [
  { tag: 'DUMP', path: '/etc/prion/sso_session_tokens.db', sizeMb: 14.2, status: 'OK' },
  { tag: 'DUMP', path: '/users/paolo/browser_keychain.vault', sizeMb: 8.7, status: 'OK' },
  { tag: 'DUMP', path: '/prion/finance/Payroll_Database_2026.xlsx', sizeMb: 64.5, status: 'OK' },
  { tag: 'DUMP', path: '/prion/finance/Exec_Wire_Routing_Q4.csv', sizeMb: 22.1, status: 'OK' },
  { tag: 'DUMP', path: '/prion/hr/Employee_Master_Directory.sql', sizeMb: 91.4, status: 'OK' },
  { tag: 'DUMP', path: '/prion/it/Admin_VPN_Certs_2026.p12', sizeMb: 11.8, status: 'OK' },
  { tag: 'DUMP', path: '/prion/it/Helpdesk_OAuth_Secrets.json', sizeMb: 6.3, status: 'OK' },
  { tag: 'DUMP', path: '/prion/audit/Security_Canary_Hashes.sha256', sizeMb: 4.9, status: 'OK' },
  { tag: 'DUMP', path: '/var/lib/prion/AD_Kerberos_Tickets.ccache', sizeMb: 38.6, status: 'OK' },
  { tag: 'DUMP', path: '/mnt/corp_share/Client_Contracts_2026.tar.gz', sizeMb: 150.3, status: 'OK' },
  { tag: 'HASH', path: 'SHA-256 package checksum verified (9f84c2e1...7b0a)', sizeMb: 0, status: 'VERIFIED' },
  { tag: 'WIPE', path: 'Clearing local EventLog & USB mount artifacts', sizeMb: 0, status: 'CLEAN' },
];

const TOTAL_MB = 412.8;

function makeHexRows(seed: number): string[] {
  const rows: string[] = [];
  for (let r = 0; r < 6; r++) {
    const addr = (0x7ff4a000 + ((seed * 3 + r) % 4096) * 16).toString(16).toUpperCase();
    const bytes: string[] = [];
    for (let b = 0; b < 8; b++) {
      const val = ((seed * 37 + r * 19 + b * 53 + r * b * 11) & 0xff)
        .toString(16)
        .toUpperCase()
        .padStart(2, '0');
      bytes.push(val);
    }
    rows.push(`0x${addr}: ${bytes.join(' ')}`);
  }
  return rows;
}

export function PaoloDeviceOverlay() {
  const location = useLocation();
  const state = useSyncState();
  const simNow = useSimulatedNow(1000);
  const onPaoloScreen = isPaoloRoute(location.pathname, location.search);

  const { playing, mode, updatedAt } = state.events.cameraFlip;
  const [phase, setPhase] = useState<OverlayPhase>('none');
  const [progress, setProgress] = useState(0);
  const [handshakeCount, setHandshakeCount] = useState(0);
  const [dumpedCount, setDumpedCount] = useState(0);
  const [hexTick, setHexTick] = useState(0);

  const timersRef = useRef<number[]>([]);
  const intervalsRef = useRef<number[]>([]);
  const lastHandledUsbTsRef = useRef<number>(0);
  const initialHydratedRef = useRef<boolean>(false);
  const tapTimesRef = useRef<number[]>([]);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    intervalsRef.current.forEach((id) => window.clearInterval(id));
    intervalsRef.current = [];
  }, []);

  const startUsbSequence = useCallback(() => {
    clearScheduled();
    setPhase('usb-handshake');
    setProgress(0);
    setHandshakeCount(1);
    setDumpedCount(0);
    setHexTick(1);

    try {
      playNotificationChime('default');
    } catch {
      void 0;
    }

    HANDSHAKE_LINES.forEach((_, idx) => {
      if (idx === 0) return;
      const t = window.setTimeout(() => {
        setHandshakeCount(idx + 1);
      }, idx * 240);
      timersRef.current.push(t);
    });

    const startDumpTimer = window.setTimeout(() => {
      setPhase('usb-dumping');
      const dumpStart = Date.now();
      const dumpDuration = 4400;

      const progInterval = window.setInterval(() => {
        const elapsed = Date.now() - dumpStart;
        const pct = Math.min(100, Math.round((elapsed / dumpDuration) * 100));
        setProgress(pct);
        const visibleFiles = Math.min(
          DUMP_ENTRIES.length,
          Math.max(1, Math.ceil((pct / 100) * DUMP_ENTRIES.length)),
        );
        setDumpedCount(visibleFiles);
        setHexTick((prev) => prev + 1);
        if (pct >= 100) {
          window.clearInterval(progInterval);
        }
      }, 95);
      intervalsRef.current.push(progInterval);
    }, 1100);
    timersRef.current.push(startDumpTimer);

    const successTimer = window.setTimeout(() => {
      intervalsRef.current.forEach((id) => window.clearInterval(id));
      intervalsRef.current = [];
      setProgress(100);
      setDumpedCount(DUMP_ENTRIES.length);
      setPhase('usb-success');
      try {
        playNotificationChime('default');
      } catch {
        void 0;
      }
    }, 5650);
    timersRef.current.push(successTimer);

    const fadeTimer = window.setTimeout(() => {
      setPhase('usb-fade');
    }, 7350);
    timersRef.current.push(fadeTimer);

    const blackTimer = window.setTimeout(() => {
      setPhase('blackscreen');
    }, 7800);
    timersRef.current.push(blackTimer);
  }, [clearScheduled]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      initialHydratedRef.current = true;
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!onPaoloScreen) {
      clearScheduled();
      setPhase('none');
      return;
    }

    if (!playing) {
      clearScheduled();
      setPhase('none');
      return;
    }

    if (mode === 'video') {
      clearScheduled();
      setPhase('blackscreen');
      return;
    }

    if (mode === 'webrtc') {
      const isFreshUsbCue = updatedAt % 2 === 1 && updatedAt !== lastHandledUsbTsRef.current;
      if (isFreshUsbCue) {
        lastHandledUsbTsRef.current = updatedAt;
        if (!initialHydratedRef.current) {
          clearScheduled();
          setPhase('blackscreen');
        } else {
          startUsbSequence();
        }
      } else if (phase === 'none') {
        setPhase('blackscreen');
      }
    }
  }, [onPaoloScreen, playing, mode, updatedAt, clearScheduled, startUsbSequence, phase]);

  useEffect(() => {
    return () => clearScheduled();
  }, [clearScheduled]);

  const handleBlackscreenTap = () => {
    const now = Date.now();
    tapTimesRef.current = [...tapTimesRef.current.filter((t) => now - t < 1500), now];
    if (tapTimesRef.current.length >= 5) {
      tapTimesRef.current = [];
      void syncActions.setPaoloLockscreen(false);
    }
  };

  if (!onPaoloScreen || phase === 'none') {
    return null;
  }

  if (phase === 'blackscreen') {
    return (
      <div
        role="presentation"
        aria-label="Simulated Lockscreen"
        onClick={handleBlackscreenTap}
        className="fixed inset-0 z-[9999] bg-black select-none cursor-none"
      />
    );
  }

  const transferredMb = ((progress / 100) * TOTAL_MB).toFixed(1);
  const speedMb = phase === 'usb-dumping' ? (168 + ((hexTick * 17) % 44) + 0.4).toFixed(1) : '0.0';
  const hexRows = makeHexRows(hexTick);

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-[#04070d] text-emerald-400 font-mono flex flex-col justify-between p-4 sm:p-8 select-none overflow-hidden transition-opacity duration-400 ${
        phase === 'usb-fade' ? 'opacity-0 bg-black' : 'opacity-100'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(16,185,129,0.08) 0px, rgba(16,185,129,0.08) 1px, transparent 1px, transparent 3px)',
        }}
      />

      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-emerald-500/25 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
            <Usb className="w-4 h-4 text-emerald-400 animate-pulse" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-bold tracking-wider text-emerald-300">
              USB-HID // AUTOMATED DATA EXTRACTION
            </p>
            <p className="text-[11px] text-emerald-500/80">
              DEV: /dev/sdb1 [PRION_EXFIL_DRV] · MODE: SILENT DUMP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            {phase === 'usb-success' || phase === 'usb-fade' ? 'COMPLETE' : 'ACTIVE I/O'}
          </span>
          <span className="text-slate-400 tabular-nums hidden sm:inline">
            {simNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        </div>
      </header>

      <main className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 py-5 min-h-0 overflow-hidden">
        <section className="lg:col-span-8 flex flex-col gap-4 min-h-0">
          <div className="rounded-xl border border-emerald-500/25 bg-[#070d16] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-emerald-300 font-bold inline-flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-emerald-400" />
                {phase === 'usb-handshake'
                  ? 'MOUNTING TARGET STORAGE...'
                  : phase === 'usb-dumping'
                    ? 'DUMPING ENCRYPTED WORKSTATION ARCHIVES...'
                    : 'EXFILTRATION PACKAGE VERIFIED'}
              </span>
              <span className="tabular-nums text-emerald-200 font-bold">
                {progress}% ({transferredMb} / {TOTAL_MB.toFixed(1)} MB)
              </span>
            </div>

            <div className="h-3.5 w-full rounded bg-slate-900 border border-emerald-500/25 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-cyan-300 transition-all duration-100"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-500/80 tabular-nums">
              <span>THROUGHPUT: {speedMb} MB/s</span>
              <span>
                STREAMS: {dumpedCount} / {DUMP_ENTRIES.length}
              </span>
              <span>TARGET: /mnt/usb_dump/exfil_pkg.enc</span>
            </div>
          </div>

          <div className="flex-1 rounded-xl border border-emerald-500/20 bg-[#050910] p-4 overflow-hidden flex flex-col gap-1.5 text-xs leading-relaxed">
            <div className="flex items-center gap-2 text-[11px] text-slate-400 pb-2 border-b border-emerald-500/15">
              <Terminal className="w-3.5 h-3.5 text-emerald-400" />
              <span>root@prion-wkstn-04:~# ./usb_dump --all --encrypt --wipe-traces</span>
            </div>

            <div className="space-y-1 pt-1 overflow-hidden">
              {HANDSHAKE_LINES.slice(0, handshakeCount).map((line) => (
                <p key={line} className="text-cyan-300/90 truncate">
                  {line}
                </p>
              ))}

              {DUMP_ENTRIES.slice(0, dumpedCount).map((entry) => (
                <div key={entry.path} className="flex items-center justify-between gap-3 text-emerald-300">
                  <span className="truncate">
                    <span className="text-amber-300 font-bold mr-2">[{entry.tag}]</span>
                    {entry.path}
                  </span>
                  <span className="shrink-0 tabular-nums text-emerald-400 font-bold">
                    {entry.sizeMb > 0 ? `${entry.sizeMb.toFixed(1)} MB ` : ''}[{entry.status}]
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <aside className="hidden lg:flex lg:col-span-4 flex-col gap-4">
          <div className="rounded-xl border border-emerald-500/20 bg-[#070d16] p-4 space-y-2.5">
            <p className="text-[11px] font-bold tracking-wider text-cyan-300">
              LIVE MEMORY BUFFER STREAM
            </p>
            <div className="space-y-1 text-[11px] text-emerald-400/80 tabular-nums">
              {hexRows.map((row, idx) => (
                <p key={idx} className="truncate">
                  {row}
                </p>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-emerald-500/20 bg-[#070d16] p-4 space-y-2 text-xs">
            <p className="text-[11px] font-bold tracking-wider text-cyan-300">
              EXTRACTION TELEMETRY
            </p>
            <div className="flex justify-between text-slate-300">
              <span>CIPHER</span>
              <span className="text-emerald-300 font-bold">AES-256-GCM</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>USB PORT</span>
              <span className="text-emerald-300 font-bold">USB 3.2 Gen2</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>EVENT LOGS</span>
              <span className="text-emerald-300 font-bold">
                {progress >= 95 ? 'PURGED' : 'SUPPRESSED'}
              </span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>POST-ACTION</span>
              <span className="text-amber-300 font-bold">AUTO LOCKSCREEN</span>
            </div>
          </div>
        </aside>
      </main>

      <footer className="relative z-10 flex items-center justify-between text-[11px] text-emerald-500/70 border-t border-emerald-500/20 pt-3">
        <span>PRION WORKSTATION KERNEL BRIDGE</span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>ZERO-TRACE TRANSFER</span>
        </span>
      </footer>

      {(phase === 'usb-success' || phase === 'usb-fade') && (
        <div className="fixed inset-0 z-20 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-emerald-400/60 bg-[#061310] p-6 sm:p-8 text-center space-y-4 shadow-[0_0_50px_rgba(16,185,129,0.28)]">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-bold tracking-widest text-emerald-400">
                USB EXTRACTION COMPLETE
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
                SUCCESSFUL
              </h2>
              <p className="text-xs sm:text-sm text-emerald-200/85">
                {TOTAL_MB.toFixed(1)} MB dumped to USB · All traces cleared · Safe to eject
              </p>
            </div>
            <p className="text-[11px] font-bold tracking-widest text-amber-300 pt-1 animate-pulse">
              LOCKING DISPLAY...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
