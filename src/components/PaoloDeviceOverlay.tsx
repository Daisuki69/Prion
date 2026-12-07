import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, Cpu, ShieldCheck, Smartphone, Terminal, Usb } from 'lucide-react';
import { playNotificationChime } from '../lib/audio';
import { ACCOUNT_CHANGE_EVENT, loadFaceboolAccount, loadPrionAccount } from '../lib/identity';
import { syncActions, useSimulatedNow, useSyncState } from '../lib/sync';

export function isPaoloRoute(pathname: string, search: string): boolean {
  const params = new URLSearchParams(search);
  const asRole = params.get('as');
  if (pathname === '/prion') {
    const prionAcc = loadPrionAccount();
    return !prionAcc || prionAcc.isPaolo;
  }
  if (pathname === '/facebool') {
    if (asRole === 'gab') return false;
    const fbAcc = loadFaceboolAccount();
    return !fbAcc || fbAcc.isPaolo;
  }
  return pathname === '/hub/paolo' || pathname === '/phish';
}

type OverlayPhase = 'none' | 'usb-handshake' | 'usb-dumping' | 'usb-success' | 'usb-fade' | 'blackscreen';

interface PullEntry {
  tag: 'SYNC' | 'SEAL' | 'MASK';
  artifact: string;
  sizeMb: number;
  status: string;
}

const OTG_INIT_LINES = [
  '[0.03s] otg-bridge: USB-C direct cable handshake locked (rev 3.1 / power-only spoof)',
  '[0.19s] adb-ghost: live handset storage mirrored -> /dev/block/userdata [RO-SNAP]',
  '[0.42s] keystore-hook: decrypting app sandboxes & active OAuth session cache',
  '[0.74s] ghost-pull: streaming encrypted device image to removable flash volume...',
];

const PULL_ENTRIES: PullEntry[] = [
  { tag: 'SYNC', artifact: 'contacts_call_registry.sqlite', sizeMb: 6.4, status: 'COPIED' },
  { tag: 'SYNC', artifact: 'facebool_messenger_cache.db', sizeMb: 48.2, status: 'COPIED' },
  { tag: 'SYNC', artifact: 'gooble_oauth_refresh_tokens.bin', sizeMb: 2.8, status: 'COPIED' },
  { tag: 'SYNC', artifact: 'prion_mobile_vpn_profile.ovpn', sizeMb: 1.9, status: 'COPIED' },
  { tag: 'SYNC', artifact: 'sms_otp_verification_log.enc', sizeMb: 11.5, status: 'COPIED' },
  { tag: 'SYNC', artifact: 'gallery_dcim_camera_roll.pak', sizeMb: 134.6, status: 'COPIED' },
  { tag: 'SYNC', artifact: 'saved_wifi_bssid_history.xml', sizeMb: 3.1, status: 'COPIED' },
  { tag: 'SYNC', artifact: 'location_gps_breadcrumbs.gpx', sizeMb: 9.7, status: 'COPIED' },
  { tag: 'SYNC', artifact: 'app_session_cookies_bundle.tar', sizeMb: 27.4, status: 'COPIED' },
  { tag: 'SYNC', artifact: 'biometric_fallback_hash.key', sizeMb: 0.6, status: 'COPIED' },
  { tag: 'SEAL', artifact: 'Archive signature locked (BLAKE3: 4c91e7a2...d803)', sizeMb: 0, status: 'VERIFIED' },
  { tag: 'MASK', artifact: 'Scrubbing USB-C connect history & notification tray', sizeMb: 0, status: 'CLEAN' },
];

const TOTAL_MB = 246.2;

function makePacketRows(seed: number): string[] {
  const rows: string[] = [];
  for (let r = 0; r < 6; r++) {
    const seq = (0xa400 + ((seed * 5 + r) % 2048) * 16).toString(16).toUpperCase().padStart(4, '0');
    const bytes: string[] = [];
    for (let b = 0; b < 8; b++) {
      const val = ((seed * 41 + r * 23 + b * 67 + r * b * 13) & 0xff)
        .toString(16)
        .toUpperCase()
        .padStart(2, '0');
      bytes.push(val);
    }
    rows.push(`BLK_${seq} | ${bytes.join(' ')}`);
  }
  return rows;
}

export function PaoloDeviceOverlay() {
  const location = useLocation();
  const state = useSyncState();
  const simNow = useSimulatedNow(1000);
  const [accountVersion, setAccountVersion] = useState(0);

  useEffect(() => {
    const onAccountChange = () => setAccountVersion((v) => v + 1);
    window.addEventListener(ACCOUNT_CHANGE_EVENT, onAccountChange);
    return () => window.removeEventListener(ACCOUNT_CHANGE_EVENT, onAccountChange);
  }, []);

  void accountVersion;
  const onPaoloScreen = isPaoloRoute(location.pathname, location.search);

  const { playing, mode, updatedAt } = state.events.cameraFlip;
  const [phase, setPhase] = useState<OverlayPhase>('none');
  const [progress, setProgress] = useState(0);
  const [initCount, setInitCount] = useState(0);
  const [pulledCount, setPulledCount] = useState(0);
  const [packetTick, setPacketTick] = useState(0);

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
    setInitCount(1);
    setPulledCount(0);
    setPacketTick(1);

    try {
      playNotificationChime('default');
    } catch {
      void 0;
    }

    OTG_INIT_LINES.forEach((_, idx) => {
      if (idx === 0) return;
      const t = window.setTimeout(() => {
        setInitCount(idx + 1);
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
          PULL_ENTRIES.length,
          Math.max(1, Math.ceil((pct / 100) * PULL_ENTRIES.length)),
        );
        setPulledCount(visibleFiles);
        setPacketTick((prev) => prev + 1);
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
      setPulledCount(PULL_ENTRIES.length);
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
    }, 7850);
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

  const transferredMb = ((progress / 100) * TOTAL_MB).toFixed(1);
  const speedMb = phase === 'usb-dumping' ? (92 + ((packetTick * 13) % 34) + 0.6).toFixed(1) : '0.0';
  const packetRows = makePacketRows(packetTick);
  const isBlackscreen = phase === 'blackscreen';

  return (
    <div
      role="presentation"
      aria-label={isBlackscreen ? 'Simulated Lockscreen' : 'USB Device Imaging'}
      onClick={isBlackscreen ? handleBlackscreenTap : undefined}
      className={`fixed inset-0 z-[9999] bg-black select-none overflow-hidden ${
        isBlackscreen ? 'cursor-none' : ''
      }`}
    >
      {!isBlackscreen && (
        <div
          className={`absolute inset-0 bg-[#05080f] text-sky-300 font-mono flex flex-col justify-between p-4 sm:p-8 overflow-hidden transition-opacity duration-450 ${
            phase === 'usb-fade' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(56,189,248,0.08) 0px, rgba(56,189,248,0.08) 1px, transparent 1px, transparent 3px)',
            }}
          />

          <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-sky-500/25 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/40 flex items-center justify-center">
                <Usb className="w-4 h-4 text-sky-400 animate-pulse" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold tracking-wider text-sky-200">
                  OTG-BUS // SILENT DEVICE IMAGING
                </p>
                <p className="text-[11px] text-sky-400/80">
                  INTERFACE: USB-C DIRECT · SESSION: GHOST_PULL_09
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-sky-500/10 border border-sky-500/30 text-sky-200 font-bold">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />
                {phase === 'usb-success' || phase === 'usb-fade' ? 'SEALED' : 'MIRRORING'}
              </span>
              <span className="text-slate-400 tabular-nums hidden sm:inline">
                {simNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          </header>

          <main className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 py-5 min-h-0 overflow-hidden">
            <section className="lg:col-span-8 flex flex-col gap-4 min-h-0">
              <div className="rounded-xl border border-sky-500/25 bg-[#090f1b] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-sky-200 font-bold inline-flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-sky-400" />
                    {phase === 'usb-handshake'
                      ? 'MOUNTING LIVE HANDSET SNAPSHOT...'
                      : phase === 'usb-dumping'
                        ? 'PULLING ENCRYPTED APP & SESSION ARTIFACTS...'
                        : 'DEVICE MIRROR PACKAGE SEALED'}
                  </span>
                  <span className="tabular-nums text-white font-bold">
                    {progress}% ({transferredMb} / {TOTAL_MB.toFixed(1)} MB)
                  </span>
                </div>

                <div className="h-3.5 w-full rounded bg-slate-900 border border-sky-500/25 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-600 via-cyan-400 to-emerald-300 transition-all duration-100"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-400/80 tabular-nums">
                  <span>LINK RATE: {speedMb} MB/s</span>
                  <span>
                    OBJECTS: {pulledCount} / {PULL_ENTRIES.length}
                  </span>
                  <span>DEST: /media/otg_flash/mirror_09.bin</span>
                </div>
              </div>

              <div className="flex-1 rounded-xl border border-sky-500/20 bg-[#060a13] p-4 overflow-hidden flex flex-col gap-1.5 text-xs leading-relaxed">
                <div className="flex items-center gap-2 text-[11px] text-slate-400 pb-2 border-b border-sky-500/15">
                  <Terminal className="w-3.5 h-3.5 text-sky-400" />
                  <span>otg-shell:/ $ ghost_pull --mirror-device --stealth --seal</span>
                </div>

                <div className="space-y-1 pt-1 overflow-hidden">
                  {OTG_INIT_LINES.slice(0, initCount).map((line) => (
                    <p key={line} className="text-cyan-300/90 truncate">
                      {line}
                    </p>
                  ))}

                  {PULL_ENTRIES.slice(0, pulledCount).map((entry) => (
                    <div key={entry.artifact} className="flex items-center justify-between gap-3 text-slate-200">
                      <span className="truncate">
                        <span className="text-sky-400 font-bold mr-2">[{entry.tag}]</span>
                        {entry.artifact}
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
              <div className="rounded-xl border border-sky-500/20 bg-[#090f1b] p-4 space-y-2.5">
                <p className="text-[11px] font-bold tracking-wider text-cyan-300 inline-flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>LIVE PACKET HEX STREAM</span>
                </p>
                <div className="space-y-1 text-[11px] text-sky-300/80 tabular-nums">
                  {packetRows.map((row, idx) => (
                    <p key={idx} className="truncate">
                      {row}
                    </p>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-sky-500/20 bg-[#090f1b] p-4 space-y-2 text-xs">
                <p className="text-[11px] font-bold tracking-wider text-cyan-300">
                  BRIDGE TELEMETRY
                </p>
                <div className="flex justify-between text-slate-300">
                  <span>CHANNEL</span>
                  <span className="text-sky-300 font-bold">USB-C OTG DIRECT</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>ENVELOPE</span>
                  <span className="text-sky-300 font-bold">CHACHA20-POLY1305</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>AUDIT TRAIL</span>
                  <span className="text-emerald-300 font-bold">
                    {progress >= 95 ? 'SCRUBBED' : 'MASKED'}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>NEXT STATE</span>
                  <span className="text-amber-300 font-bold">DISPLAY SLEEP</span>
                </div>
              </div>
            </aside>
          </main>

          <footer className="relative z-10 flex items-center justify-between text-[11px] text-sky-400/70 border-t border-sky-500/20 pt-3">
            <span>GHOST_PULL MOBILE BRIDGE</span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>STEALTH IMAGING</span>
            </span>
          </footer>

          {(phase === 'usb-success' || phase === 'usb-fade') && (
            <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="max-w-md w-full rounded-2xl border border-emerald-400/60 bg-[#061310] p-6 sm:p-8 text-center space-y-4 shadow-[0_0_50px_rgba(16,185,129,0.28)]">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-bold tracking-widest text-emerald-400">
                    DEVICE MIRROR COMPLETE
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
                    SUCCESSFUL
                  </h2>
                  <p className="text-xs sm:text-sm text-emerald-200/85">
                    {TOTAL_MB.toFixed(1)} MB archived to flash drive · Activity log scrubbed · Ready to unplug
                  </p>
                </div>
                <p className="text-[11px] font-bold tracking-widest text-amber-300 pt-1 animate-pulse">
                  ENTERING BLACKOUT SLEEP...
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
