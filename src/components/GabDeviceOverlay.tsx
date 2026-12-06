import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, HardDrive, Radio, ShieldCheck, Terminal, Usb } from 'lucide-react';
import { playNotificationChime } from '../lib/audio';
import { useSimulatedNow, useSyncState } from '../lib/sync';

export function isGabRoute(pathname: string, search: string): boolean {
  const params = new URLSearchParams(search);
  const asRole = params.get('as');
  return (
    pathname === '/hub/gab' ||
    pathname === '/hub/gab/spyware' ||
    pathname === '/gab' ||
    pathname.startsWith('/gab/') ||
    (pathname === '/facebool' && asRole === 'gab')
  );
}

type GabOverlayPhase = 'none' | 'handshake' | 'copying' | 'complete';

interface ImportEntry {
  tag: 'MOUNT' | 'COPY' | 'DECRYPT' | 'HOOK';
  path: string;
  sizeMb: number;
  status: string;
}

const HANDSHAKE_LINES = [
  '[0.04s] usb 3-2.1: SuperSpeed flash drive mounted -> /dev/sdb1 [PRION_EXFIL_DRV]',
  '[0.21s] importer: verified encrypted archive mirror_09.bin (BLAKE3 checksum match)',
  '[0.46s] workspace: staging destination ~/gab_ops/targets/paolo_santos/',
  '[0.78s] daemon: copying exfiltrated handset dump & activating implant bridge...',
];

const IMPORT_ENTRIES: ImportEntry[] = [
  { tag: 'COPY', path: '/mnt/usb_exfil/sso_session_tokens.db -> ~/gab_ops/paolo/', sizeMb: 14.2, status: 'OK' },
  { tag: 'COPY', path: '/mnt/usb_exfil/Payroll_Database_2026.xlsx -> ~/gab_ops/loot/', sizeMb: 64.5, status: 'OK' },
  { tag: 'COPY', path: '/mnt/usb_exfil/Employee_Master_Directory.sql -> ~/gab_ops/loot/', sizeMb: 91.4, status: 'OK' },
  { tag: 'COPY', path: '/mnt/usb_exfil/Admin_VPN_Certs_2026.p12 -> ~/gab_ops/certs/', sizeMb: 11.8, status: 'OK' },
  { tag: 'COPY', path: '/mnt/usb_exfil/facebool_messenger_cache.db -> ~/gab_ops/paolo/', sizeMb: 48.2, status: 'OK' },
  { tag: 'COPY', path: '/mnt/usb_exfil/Client_Contracts_2026.tar.gz -> ~/gab_ops/loot/', sizeMb: 150.3, status: 'OK' },
  { tag: 'DECRYPT', path: 'Unlocking handset implant telemetry & camera stream keys', sizeMb: 0, status: 'UNLOCKED' },
  { tag: 'HOOK', path: 'Live Camera & Audio Tap relay detected -> routing /gab/camera', sizeMb: 0, status: 'ACTIVE' },
];

const TOTAL_MB = 380.4;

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

export function GabDeviceOverlay() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = useSyncState();
  const simNow = useSimulatedNow(1000);
  const onGabScreen = isGabRoute(location.pathname, location.search);

  const lt = state.facebool.liveTyping;
  const [phase, setPhase] = useState<GabOverlayPhase>('none');
  const [progress, setProgress] = useState(0);
  const [handshakeCount, setHandshakeCount] = useState(0);
  const [copiedCount, setCopiedCount] = useState(0);
  const [hexTick, setHexTick] = useState(0);

  const timersRef = useRef<number[]>([]);
  const intervalsRef = useRef<number[]>([]);
  const hydratedRef = useRef(false);
  const lastHandledCopyRef = useRef<number>(lt.thread === 'gab_usb_copy' ? lt.updatedAt : 0);
  const lastHandledPresetRef = useRef<number>(lt.thread === 'gab_preset_video' ? lt.updatedAt : 0);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    intervalsRef.current.forEach((id) => window.clearInterval(id));
    intervalsRef.current = [];
  }, []);

  const startUsbCopySequence = useCallback(
    (cueTs: number) => {
      clearScheduled();
      setPhase('handshake');
      setProgress(0);
      setHandshakeCount(1);
      setCopiedCount(0);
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
        }, idx * 230);
        timersRef.current.push(t);
      });

      const startCopyTimer = window.setTimeout(() => {
        setPhase('copying');
        const copyStart = Date.now();
        const copyDuration = 3600;

        const progInterval = window.setInterval(() => {
          const elapsed = Date.now() - copyStart;
          const pct = Math.min(100, Math.round((elapsed / copyDuration) * 100));
          setProgress(pct);
          const visibleFiles = Math.min(
            IMPORT_ENTRIES.length,
            Math.max(1, Math.ceil((pct / 100) * IMPORT_ENTRIES.length)),
          );
          setCopiedCount(visibleFiles);
          setHexTick((prev) => prev + 1);
          if (pct >= 100) {
            window.clearInterval(progInterval);
          }
        }, 90);
        intervalsRef.current.push(progInterval);
      }, 1050);
      timersRef.current.push(startCopyTimer);

      const completeTimer = window.setTimeout(() => {
        intervalsRef.current.forEach((id) => window.clearInterval(id));
        intervalsRef.current = [];
        setProgress(100);
        setCopiedCount(IMPORT_ENTRIES.length);
        setPhase('complete');
        try {
          playNotificationChime('default');
        } catch {
          void 0;
        }
      }, 4800);
      timersRef.current.push(completeTimer);

      const transferTimer = window.setTimeout(() => {
        setPhase('none');
        navigate(`/gab/camera?autoplay=usb&cue=${cueTs}`, { replace: false });
      }, 6150);
      timersRef.current.push(transferTimer);
    },
    [clearScheduled, navigate],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      hydratedRef.current = true;
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!onGabScreen) {
      clearScheduled();
      setPhase('none');
      return;
    }

    if (lt.thread === 'gab_usb_copy' && lt.text === '' && lt.updatedAt > 0 && lt.updatedAt !== lastHandledCopyRef.current) {
      lastHandledCopyRef.current = lt.updatedAt;
      if (!hydratedRef.current) return;
      startUsbCopySequence(lt.updatedAt);
      return;
    }

    if (
      lt.thread === 'gab_preset_video' &&
      lt.text === '' &&
      lt.updatedAt > 0 &&
      lt.updatedAt !== lastHandledPresetRef.current
    ) {
      lastHandledPresetRef.current = lt.updatedAt;
      if (!hydratedRef.current) return;
      clearScheduled();
      setPhase('none');
      if (location.pathname !== '/gab/camera') {
        navigate(`/gab/camera?autoplay=preset&cue=${lt.updatedAt}`, { replace: false });
      }
    }
  }, [onGabScreen, lt, location.pathname, clearScheduled, startUsbCopySequence, navigate]);

  useEffect(() => {
    return () => clearScheduled();
  }, [clearScheduled]);

  if (!onGabScreen || phase === 'none') {
    return null;
  }

  const transferredMb = ((progress / 100) * TOTAL_MB).toFixed(1);
  const speedMb = phase === 'copying' ? (182 + ((hexTick * 19) % 46) + 0.3).toFixed(1) : '0.0';
  const hexRows = makeHexRows(hexTick);

  return (
    <div className="fixed inset-0 z-[9998] bg-[#04070d] text-emerald-400 font-mono flex flex-col justify-between p-4 sm:p-8 select-none overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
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
              USB-HID // COPYING EXFILTRATED FILES TO GAB LAPTOP
            </p>
            <p className="text-[11px] text-emerald-500/80">
              SOURCE: /dev/sdb1 [PRION_EXFIL_DRV] · DEST: ~/gab_ops/targets/paolo/
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            {phase === 'complete' ? 'LINKED' : 'IMPORTING'}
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
                {phase === 'handshake'
                  ? 'MOUNTING REMOVABLE EXFIL DRIVE...'
                  : phase === 'copying'
                    ? 'COPYING DUMPED ARCHIVES TO LOCAL WORKSTATION...'
                    : 'USB IMPORT COMPLETE · IMPLANT STREAM FOUND'}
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
              <span>TRANSFER RATE: {speedMb} MB/s</span>
              <span>
                STREAMS: {copiedCount} / {IMPORT_ENTRIES.length}
              </span>
              <span>WORKSTATION: GAB-LINUX-OPS</span>
            </div>
          </div>

          <div className="flex-1 rounded-xl border border-emerald-500/20 bg-[#050910] p-4 overflow-hidden flex flex-col gap-1.5 text-xs leading-relaxed">
            <div className="flex items-center gap-2 text-[11px] text-slate-400 pb-2 border-b border-emerald-500/15">
              <Terminal className="w-3.5 h-3.5 text-emerald-400" />
              <span>gab@ops-laptop:~# ./usb_import --mount /dev/sdb1 --decrypt --attach-tap</span>
            </div>

            <div className="space-y-1 pt-1 overflow-hidden">
              {HANDSHAKE_LINES.slice(0, handshakeCount).map((line) => (
                <p key={line} className="text-cyan-300/90 truncate">
                  {line}
                </p>
              ))}

              {IMPORT_ENTRIES.slice(0, copiedCount).map((entry) => (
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
              IMPORT TELEMETRY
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
              <span>IMPLANT BRIDGE</span>
              <span className="text-emerald-300 font-bold">
                {progress >= 85 ? 'CAMERA DETECTED' : 'SCANNING'}
              </span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>AUTO ROUTE</span>
              <span className="text-amber-300 font-bold">LIVE CAMERA TAP</span>
            </div>
          </div>
        </aside>
      </main>

      <footer className="relative z-10 flex items-center justify-between text-[11px] text-emerald-500/70 border-t border-emerald-500/20 pt-3">
        <span>GAB OPS WORKSTATION BRIDGE</span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>ENCRYPTED LOCAL VAULT</span>
        </span>
      </footer>

      {phase === 'complete' && (
        <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-emerald-400/60 bg-[#061310] p-6 sm:p-8 text-center space-y-4 shadow-[0_0_50px_rgba(16,185,129,0.28)]">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-bold tracking-widest text-emerald-400">
                COPY TO GAB LAPTOP COMPLETE
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
                SUCCESSFUL
              </h2>
              <p className="text-xs sm:text-sm text-emerald-200/85">
                {TOTAL_MB.toFixed(1)} MB imported · Mobile implant stream token unlocked
              </p>
            </div>
            <p className="text-[11px] font-bold tracking-widest text-amber-300 pt-1 inline-flex items-center justify-center gap-2 animate-pulse">
              <Radio className="w-3.5 h-3.5" />
              <span>OPENING LIVE CAMERA &amp; AUDIO TAP...</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
