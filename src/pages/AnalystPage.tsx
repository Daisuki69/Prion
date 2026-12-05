import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileKey2,
  Radar,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Smartphone,
  Usb,
  Video,
  X,
} from 'lucide-react';
import { SpywareVideoFeed } from '../components/SpywareVideoFeed';
import { StakeoutRadarMap } from '../components/VectorMaps';
import { playNotificationChime } from '../lib/audio';
import { getSimulatedTimestamp, syncActions, useSimulatedNow, useSyncState } from '../lib/sync';

interface StakeoutLogEntry {
  id: string;
  time: string;
  level: 'info' | 'amber' | 'crimson';
  message: string;
}

const DECOY_FILES = [
  {
    id: 'decoy-1',
    name: 'Admin_Credentials_2026.pdf',
    size: '1.4 MB',
    type: 'PDF + Embedded DNS Canary',
  },
  {
    id: 'decoy-2',
    name: 'Payroll_Database_2026.xlsx',
    size: '4.8 MB',
    type: 'XLSX + Active Macro Canary Token',
  },
  {
    id: 'decoy-3',
    name: 'Institution_Records_Masterlist.csv',
    size: '9.2 MB',
    type: 'CSV + Passive Tracking Metadata',
  },
];

export default function AnalystPage() {
  const state = useSyncState();
  const simNow = useSimulatedNow(1000);
  const [activeTab, setActiveTab] = useState<1 | 2 | 3>(1);
  const [showCameraFeed, setShowCameraFeed] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanComplete, setScanComplete] = useState(false);

  const [armedFiles, setArmedFiles] = useState<Record<string, boolean>>({
    'decoy-1': false,
    'decoy-2': false,
    'decoy-3': false,
  });
  const [usbLoggerArmed, setUsbLoggerArmed] = useState(false);

  const [stakeoutLogs, setStakeoutLogs] = useState<StakeoutLogEntry[]>([
    {
      id: 'init-log',
      time: new Date(getSimulatedTimestamp(state.events.simulatedTime)).toLocaleTimeString([], { hour12: false }),
      level: 'info',
      message: 'HONEYPOT TELEMETRY CHANNEL OPEN — MONITORING GOOBLE DECOY DEVICE.',
    },
  ]);

  useEffect(() => {
    setStakeoutLogs((prev) => {
      if (prev.length === 1 && prev[0].id === 'init-log') {
        return [
          {
            ...prev[0],
            time: new Date(getSimulatedTimestamp(state.events.simulatedTime)).toLocaleTimeString([], { hour12: false }),
          },
        ];
      }
      return prev;
    });
  }, [state.events.simulatedTime.enabled, state.events.simulatedTime.baseSimMs, state.events.simulatedTime.anchorRealMs]);

  const lastStakeoutStageRef = useRef<number>(state.events.stakeout.stage);
  const scanTimerRef = useRef<number | null>(null);

  const runDeepScan = useCallback(() => {
    if (scanning) return;
    if (scanTimerRef.current) window.clearInterval(scanTimerRef.current);
    setScanning(true);
    setScanComplete(false);
    setScanProgress(6);

    let progress = 6;
    scanTimerRef.current = window.setInterval(() => {
      progress += 12;
      if (progress >= 100) {
        if (scanTimerRef.current) window.clearInterval(scanTimerRef.current);
        setScanProgress(100);
        setScanning(false);
        setScanComplete(true);
        playNotificationChime('urgent');
      } else {
        setScanProgress(progress);
      }
    }, 220);
  }, [scanning]);

  useEffect(() => {
    return () => {
      if (scanTimerRef.current) window.clearInterval(scanTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const stage = state.events.stakeout.stage;
    if (stage === lastStakeoutStageRef.current) return;
    lastStakeoutStageRef.current = stage;

    const nowStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour12: false });
    if (stage === 0) {
      setStakeoutLogs([
        {
          id: `reset_${Date.now()}`,
          time: nowStr,
          level: 'info',
          message: 'MONITOR RESET — STANDBY FOR PASSIVE USB / CANARY SIGNALS.',
        },
      ]);
      return;
    }

    if (stage === 1) {
      playNotificationChime('default');
      setActiveTab(3);
      setStakeoutLogs((prev) => [
        {
          id: `st1_${Date.now()}`,
          time: nowStr,
          level: 'amber',
          message:
            'USB CONNECTION DETECTED — HARDWARE ID LOGGED | PASSIVE WI-FI / GPS LOCATION PIN LOCKED',
        },
        ...prev,
      ]);
      return;
    }

    if (stage === 2) {
      playNotificationChime('canary');
      setActiveTab(3);
      setStakeoutLogs((prev) => [
        {
          id: `st2_${Date.now()}`,
          time: nowStr,
          level: 'crimson',
          message:
            'CANARY TOKEN TRIGGERED: Payroll_Database_2026.xlsx OPENED — UNAUTHORIZED ACCESS CONFIRMED | LIVE SPYWARE STREAM: ACTIVE',
        },
        ...prev,
      ]);
    }
  }, [state.events.stakeout]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && ['1', '2', '3'].includes(e.key)) {
        e.preventDefault();
        setActiveTab(Number(e.key) as 1 | 2 | 3);
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space' && activeTab === 1) {
        e.preventDefault();
        runDeepScan();
      } else if (activeTab === 3 && !e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === '1') syncActions.setStakeoutStage(1);
        if (e.key === '2') syncActions.setStakeoutStage(2);
        if (e.key === '0') syncActions.setStakeoutStage(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, runDeepScan]);

  const stage = state.events.stakeout.stage;
  const allDecoysArmed = Object.values(armedFiles).some(Boolean);

  return (
    <div className="min-h-screen bg-[#0b1526] text-slate-100 flex flex-col">
      <header className="md:sticky md:top-0 z-40 bg-[#08101f] border-b border-sky-900/60 px-4 sm:px-5 py-3">
        <div className="max-w-[1600px] mx-auto flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-display font-extrabold tracking-tight text-white leading-snug">
                CYBERCRIME FORENSICS &amp; HONEYPOT OPERATIONS
              </h1>
              <p className="text-[11px] sm:text-xs font-mono text-sky-300/80 tabular-nums">
                CASE FILE #PRN-2026-884 · {simNow.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })} · {simNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })} PHST
              </p>
            </div>
          </div>

          <nav className="w-full sm:w-auto grid grid-cols-3 sm:flex items-center gap-1 bg-[#0d1b33] p-1 rounded-xl border border-sky-900/60">
            {(
              [
                { id: 1, shortLabel: 'Forensics', fullLabel: '1 · Mobile Forensics', icon: Smartphone },
                { id: 2, shortLabel: 'Honeypot', fullLabel: '2 · Honeypot Builder', icon: FileKey2 },
                { id: 3, shortLabel: 'Stakeout', fullLabel: '3 · Stakeout Monitor', icon: Radar },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] px-2 sm:px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-sky-200/80 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.fullLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-[1600px] w-full mx-auto p-5">
        {activeTab === 1 && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="bg-[#101f38] border border-sky-900/60 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-400/40 text-sky-300 flex items-center justify-center">
                  <Smartphone className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-xs font-mono font-bold text-sky-400">EVIDENCE DEVICE CONNECTED</p>
                  <h2 className="text-2xl font-display font-extrabold text-white mt-0.5">
                    TARGET: PAOLO_PHONE
                  </h2>
                  <p className="text-sm font-mono text-slate-300 mt-0.5">
                    USB-C Forensic Bridge · Partition Image Mounted Read-Only
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={runDeepScan}
                disabled={scanning}
                className="min-h-[54px] px-7 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-display text-base font-extrabold inline-flex items-center gap-2.5"
              >
                <ScanSearch className="w-5 h-5" />
                <span>{scanning ? 'SCANNING ARTIFACTS...' : 'RUN DEEP ARTIFACT SCAN'}</span>
              </button>
            </div>

            {(scanning || scanComplete) && (
              <div className="bg-[#101f38] border border-sky-900/60 rounded-2xl p-6 space-y-3">
                <div className="flex items-center justify-between font-mono text-sm">
                  <span className="text-sky-300 font-bold">
                    {scanning
                      ? 'ANALYZING KERNEL LOGS, MTP HISTORY & BACKGROUND DAEMONS...'
                      : 'FORENSIC ARTIFACT EXTRACTION COMPLETE — 2 CRITICAL FINDINGS'}
                  </span>
                  <span className="text-white font-extrabold tabular-nums">{scanProgress}%</span>
                </div>
                <div className="h-3.5 rounded-full bg-[#07101f] border border-sky-900/60 overflow-hidden">
                  <div
                    style={{ width: `${scanProgress}%` }}
                    className={`h-full transition-all duration-200 ${
                      scanComplete ? 'bg-red-500' : 'bg-sky-400'
                    }`}
                  />
                </div>
              </div>
            )}

            {scanComplete && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-2xl bg-red-950/65 border-2 border-red-500/80 p-7 space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-red-600 text-white flex items-center justify-center">
                    <ShieldAlert className="w-7 h-7" />
                  </div>
                  <p className="font-mono text-xs font-bold text-red-300 tracking-wider">
                    CRITICAL FINDING #01 • MALWARE IMPLANT
                  </p>
                  <h3 className="text-2xl font-display font-extrabold text-white leading-snug">
                    HIDDEN SPYWARE DETECTED (Cam/Mic/Keylogger RAT)
                  </h3>
                  <p className="text-base text-red-100 leading-relaxed">
                    Unsigned zero-day persistence daemon streaming live camera, microphone audio, and Facebool Messenger keystrokes to an external relay.
                  </p>
                </div>

                <div className="rounded-2xl bg-amber-950/60 border-2 border-amber-500/80 p-7 space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center">
                    <Usb className="w-7 h-7" />
                  </div>
                  <p className="font-mono text-xs font-bold text-amber-300 tracking-wider">
                    CRITICAL FINDING #02 • PHYSICAL EXFILTRATION
                  </p>
                  <h3 className="text-2xl font-display font-extrabold text-white leading-snug">
                    LAST UNAUTHORIZED USB DATA DUMP: 11:30 PM
                  </h3>
                  <p className="text-base text-amber-100 leading-relaxed">
                    Direct OTG / USB mass-copy event recorded at 23:30:14 PHST. Local folder PERSONAL FILES exfiltrated in 4.9 seconds while device was unattended.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 2 && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-display font-extrabold text-white">
                  GOOBLE HONEYPOT BUILDER
                </h2>
                <p className="text-sm text-sky-200/80">
                  Arm staged corporate decoy documents with active canary beacons and passive USB telemetry
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`px-4 py-2 rounded-xl font-mono text-xs font-extrabold border ${
                    allDecoysArmed
                      ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {allDecoysArmed ? 'CANARY TOKEN: ARMED' : 'CANARY TOKEN: STANDBY'}
                </span>
                <span
                  className={`px-4 py-2 rounded-xl font-mono text-xs font-extrabold border ${
                    usbLoggerArmed
                      ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {usbLoggerArmed
                    ? 'PASSIVE USB / LOCATION LOGGER: ACTIVE'
                    : 'PASSIVE USB LOGGER: OFF'}
                </span>
              </div>
            </div>

            <div className="bg-[#101f38] border border-sky-900/60 rounded-2xl divide-y divide-sky-900/50">
              {DECOY_FILES.map((file) => {
                const armed = armedFiles[file.id];
                return (
                  <div
                    key={file.id}
                    className="p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                          armed
                            ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                            : 'bg-sky-950 border border-sky-800 text-sky-300'
                        }`}
                      >
                        <FileKey2 className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-lg font-mono font-bold text-white">{file.name}</p>
                        <p className="text-xs font-mono text-sky-300/80">
                          {file.type} · {file.size}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setArmedFiles((prev) => ({ ...prev, [file.id]: !prev[file.id] }))
                      }
                      className={`min-h-[46px] px-5 py-2.5 rounded-xl font-mono text-xs font-extrabold transition-colors ${
                        armed
                          ? 'bg-emerald-600 text-white shadow-md'
                          : 'bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200'
                      }`}
                    >
                      {armed ? 'CANARY TOKEN: ARMED ✓' : 'ARM CANARY TOKEN'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="bg-[#101f38] border border-sky-900/60 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                    usbLoggerArmed
                      ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                      : 'bg-sky-950 border border-sky-800 text-sky-300'
                  }`}
                >
                  <Usb className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-display font-extrabold text-white">
                    Hardware USB Bus &amp; Passive Wi-Fi / GPS Location Logger
                  </h3>
                  <p className="text-sm text-sky-200/80">
                    Logs attacker USB device HWID and locks passive triangulation ping upon plug-in
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={usbLoggerArmed}
                onClick={() => setUsbLoggerArmed((v) => !v)}
                className={`min-h-[48px] px-6 py-2.5 rounded-xl font-mono text-xs font-extrabold transition-colors ${
                  usbLoggerArmed
                    ? 'bg-emerald-600 text-white'
                    : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                }`}
              >
                {usbLoggerArmed ? 'PASSIVE USB / LOCATION LOGGER: ACTIVE ✓' : 'ACTIVATE PASSIVE LOGGER'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 3 && (
          <div className="space-y-5">
            {stage === 2 && (
              <div className="rounded-2xl bg-red-600 border-2 border-red-300 px-6 py-5 flex flex-wrap items-center justify-between gap-4 animate-alarm shadow-2xl">
                <div className="flex items-center gap-4">
                  <Siren className="w-9 h-9 text-white shrink-0" />
                  <div>
                    <p className="text-xl sm:text-2xl font-display font-extrabold text-white tracking-tight">
                      RED CANARY ALARM — Payroll_Database_2026.xlsx OPENED
                    </p>
                    <p className="text-sm sm:text-base font-mono text-red-100 mt-0.5">
                      UNAUTHORIZED ACCESS CONFIRMED · LIVE SPYWARE STREAM: ACTIVE
                    </p>
                  </div>
                </div>
                <span className="font-mono text-sm font-extrabold bg-black/35 px-4 py-2 rounded-xl text-white">
                  ALARM LOCK
                </span>
              </div>
            )}

            {stage === 1 && (
              <div className="rounded-2xl bg-amber-500/20 border-2 border-amber-400 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <Radar className="w-7 h-7 text-amber-300 shrink-0" />
                  <div>
                    <p className="text-lg font-display font-extrabold text-amber-200">
                      PING #1 — USB CONNECTION DETECTED &amp; PASSIVE GPS LOCKED
                    </p>
                    <p className="text-sm font-mono text-amber-100/90">
                      Hardware ID logged on GOOBLE_DECOY · Triangulating live sector
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-extrabold text-amber-300">PING ACTIVE</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-display font-extrabold text-white tracking-tight">
                  STAKEOUT MONITOR
                </h2>
                <p className="text-xs font-mono text-sky-300/80">
                  Live passive GPS triangulation, canary telemetry &amp; remote target intercept
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCameraFeed((v) => !v)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                  showCameraFeed
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                }`}
              >
                {showCameraFeed ? <X className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                <span>{showCameraFeed ? 'Hide Target Camera Feed' : 'View Target Camera Feed'}</span>
              </button>
            </div>

            {showCameraFeed && (
              <div className="rounded-2xl overflow-hidden border border-sky-900/70">
                <SpywareVideoFeed
                  title="Target Camera Feed"
                  compact
                  showArchiveControls={false}
                />
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-7 bg-[#060c17] border border-sky-900/70 rounded-2xl overflow-hidden aspect-[760/520] flex items-center justify-center">
                <StakeoutRadarMap stage={stage} />
              </div>

              <div className="lg:col-span-5 bg-[#101f38] border border-sky-900/70 rounded-2xl flex flex-col overflow-hidden">
                <div className="px-5 py-3.5 border-b border-sky-900/60 bg-[#0b172c] flex items-center justify-between gap-2">
                  <h2 className="font-mono text-sm font-extrabold text-sky-300">
                    LIVE STAKEOUT TELEMETRY LOG
                  </h2>
                  <button
                    type="button"
                    onClick={() => syncActions.setStakeoutStage(0)}
                    title="Reset monitor (Key 0)"
                    className="px-2.5 py-1 rounded-lg bg-sky-950 hover:bg-sky-900 text-xs font-mono text-sky-200 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Standby</span>
                  </button>
                </div>

                <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[460px]">
                  {stakeoutLogs.map((entry) => (
                    <div
                      key={entry.id}
                      className={`rounded-xl border p-4 font-mono text-sm space-y-1.5 ${
                        entry.level === 'crimson'
                          ? 'bg-red-950/75 border-red-500 text-red-100'
                          : entry.level === 'amber'
                            ? 'bg-amber-950/65 border-amber-400 text-amber-100'
                            : 'bg-[#091324] border-sky-900/60 text-sky-100'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs opacity-75">
                        <span className="font-bold">
                          {entry.level === 'crimson'
                            ? 'CRITICAL CANARY ALERT'
                            : entry.level === 'amber'
                              ? 'HARDWARE / GPS PING'
                              : 'SYSTEM TELEMETRY'}
                        </span>
                        <span className="tabular-nums">{entry.time}</span>
                      </div>
                      <p className="font-bold leading-relaxed">{entry.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
