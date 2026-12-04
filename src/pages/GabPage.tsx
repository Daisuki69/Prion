import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Globe,
  Lock,
  Mail,
  MessageSquare,
  Radio,
  Search,
  Send,
  Shield,
  ShieldAlert,
  Terminal,
  Trash2,
  Usb,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { SpywareVideoFeed } from '../components/SpywareVideoFeed';
import { playNotificationChime } from '../lib/audio';
import { getSimulatedTimestamp, syncActions, useSimulatedNow, useSyncState, useSyncStatus } from '../lib/sync';

interface BuyerMsg {
  id: string;
  sender: 'buyer' | 'gab' | 'system';
  text: string;
  time: string;
}

const PAYROLL_ROWS = [
  { id: 'GBL-001', name: 'Elena R. Vasquez', role: 'VP Cloud Infrastructure', dept: 'Core Eng', salary: '₱485,000', bank: 'BPI-****-8821', clearance: 'L5-ROOT' },
  { id: 'GBL-002', name: 'Marcus T. Lim', role: 'Principal Security Architect', dept: 'Infosec', salary: '₱440,000', bank: 'UBP-****-3109', clearance: 'L5-ROOT' },
  { id: 'GBL-003', name: 'Sonia M. Alcaraz', role: 'Director of Data Systems', dept: 'Platform', salary: '₱415,000', bank: 'BDO-****-4472', clearance: 'L4-ADMIN' },
  { id: 'GBL-004', name: 'Kenji D. Tan', role: 'Staff SRE Lead', dept: 'Production', salary: '₱365,000', bank: 'BPI-****-1904', clearance: 'L4-ADMIN' },
  { id: 'GBL-005', name: 'Patricia V. Cruz', role: 'Head of Payroll & Treasury', dept: 'Finance', salary: '₱390,000', bank: 'MBTC-****-7750', clearance: 'L4-FIN' },
  { id: 'GBL-006', name: 'Rafael O. Soriano', role: 'Senior IAM Engineer', dept: 'Identity', salary: '₱310,000', bank: 'UBP-****-6023', clearance: 'L4-IAM' },
  { id: 'GBL-007', name: 'Hannah G. Yu', role: 'Lead AI Systems Engineer', dept: 'Research', salary: '₱348,000', bank: 'BDO-****-9941', clearance: 'L3-DEV' },
];

const BULK_SIMULATED_CREDS = [
  { email: 'm.delacruz@prion.inc', password: 'Prion2026#IT' },
  { email: 'c.bautista@prion.inc', password: 'Finance!8821' },
  { email: 'a.villanueva@prion.inc', password: 'OpsLead_2025' },
  { email: 'k.reyes@prion.inc', password: 'MktgPrion99!' },
  { email: 'd.ramos@prion.inc', password: 'AdminHQ#404' },
];

function parseModeParam(raw: string | null): 1 | 2 | 3 | 4 {
  if (raw === '2') return 2;
  if (raw === '3') return 3;
  if (raw === '4') return 4;
  return 1;
}

export default function GabPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useSyncState();
  const { mode: syncMode, connected } = useSyncStatus();
  const simNow = useSimulatedNow(1000);

  const [activeMode, setActiveMode] = useState<1 | 2 | 3 | 4>(() => parseModeParam(searchParams.get('mode')));
  const focusPanel = searchParams.get('focus');
  const [vpnActive, setVpnActive] = useState(true);
  const [canaryTriggered, setCanaryTriggered] = useState(false);

  const [breachQuery, setBreachQuery] = useState('paolo.santos@gooble.com');
  const [breachScanning, setBreachScanning] = useState(false);
  const [breachFound, setBreachFound] = useState(false);

  const [buyerDrawerOpen, setBuyerDrawerOpen] = useState(false);
  const [buyerDraft, setBuyerDraft] = useState('');
  const [buyerMessages, setBuyerMessages] = useState<BuyerMsg[]>(() => [
    {
      id: 'bm-1',
      sender: 'buyer',
      text: 'Need fresh corporate IT logins & employee databases. Paying ₱80k–₱200k per clean institutional dump. No trash personal accounts.',
      time: new Date(getSimulatedTimestamp(state.events.simulatedTime) - 14 * 60000).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    },
  ]);

  useEffect(() => {
    setBuyerMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'bm-1') {
        return [
          {
            ...prev[0],
            time: new Date(getSimulatedTimestamp(state.events.simulatedTime) - 14 * 60000).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ];
      }
      return prev;
    });
  }, [state.events.simulatedTime.enabled, state.events.simulatedTime.baseSimMs, state.events.simulatedTime.anchorRealMs]);

  const [usbRunning, setUsbRunning] = useState(false);
  const [usbProgress, setUsbProgress] = useState(0);
  const [usbLogs, setUsbLogs] = useState<string[]>([
    '[READY] Unified Portable AI Zero-Day USB exploit module initialized.',
    '[READY] Connect target endpoint and execute payload to dump archives & deploy spyware RAT.',
  ]);

  const [phishSubject, setPhishSubject] = useState(
    '[URGENT] Mandatory System Security Re-Verification — Login Required Within 1 Hour',
  );
  const [phishSentBanner, setPhishSentBanner] = useState(false);
  const [payrollOpened, setPayrollOpened] = useState(false);

  const lastPayoutUpdatedRef = useRef<number>(state.events.anonBuyerPayout.updatedAt);
  const usbTimersRef = useRef<number[]>([]);
  const cameraPanelRef = useRef<HTMLDivElement | null>(null);
  const messagesPanelRef = useRef<HTMLElement | null>(null);
  const phishPanelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const modeParam = searchParams.get('mode');
    if (modeParam) {
      setActiveMode(parseModeParam(modeParam));
    }
  }, [searchParams]);

  useEffect(() => {
    if (activeMode !== 3 || !focusPanel) return;
    const target =
      focusPanel === 'camera'
        ? cameraPanelRef.current
        : focusPanel === 'messages'
          ? messagesPanelRef.current
          : focusPanel === 'phish'
            ? phishPanelRef.current
            : null;
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeMode, focusPanel]);

  const clearUsbTimers = useCallback(() => {
    usbTimersRef.current.forEach((id) => window.clearTimeout(id));
    usbTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearUsbTimers();
  }, [clearUsbTimers]);

  const executeUsbPayload = useCallback(() => {
    if (usbRunning) return;
    clearUsbTimers();
    setUsbRunning(true);
    setUsbProgress(8);

    setUsbLogs([
      `[${new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour12: false })}] USB INTERFACE DETECTED — AUTO-IDENTIFYING TARGET ENDPOINT...`,
      `[${new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour12: false })}] BYPASSING LOCK SCREEN / MTP & KERNEL HANDSHAKE...`,
    ]);

    syncActions.setStakeoutStage(1);

    const stages = [
      { delay: 1100, progress: 34, line: 'LOCK BYPASSED — MOUNTING ENCRYPTED USER & CORPORATE PARTITIONS...' },
      {
        delay: 2300,
        progress: 64,
        line: 'DUMPING SENSITIVE ARCHIVES: /PERSONAL FILES + Payroll_Database_2026.xlsx + Credentials...',
      },
      { delay: 3600, progress: 88, line: 'DEPLOYING SILENT SPYWARE RAT (CAM / MIC / KEYLOGGER)...' },
      { delay: 4900, progress: 100, line: 'PAYLOAD COMPLETE — DATA EXTRACTED & PERSISTENT SPYWARE CHANNEL: ACTIVE' },
    ];

    stages.forEach((s) => {
      const tid = window.setTimeout(() => {
        setUsbProgress(s.progress);
        setUsbLogs((prev) => [
          ...prev,
          `[${new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour12: false })}] ${s.line}`,
        ]);
        if (s.progress === 100) {
          setUsbRunning(false);
          playNotificationChime('default');
        }
      }, s.delay);
      usbTimersRef.current.push(tid);
    });
  }, [usbRunning, clearUsbTimers]);

  const handleOpenPayroll = useCallback(() => {
    if (payrollOpened) return;
    setPayrollOpened(true);
    setCanaryTriggered(true);
    playNotificationChime('canary');
    syncActions.setStakeoutStage(2);
  }, [payrollOpened]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        setActiveMode(Number(e.key) as 1 | 2 | 3 | 4);
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        if (activeMode === 2) {
          e.preventDefault();
          executeUsbPayload();
        } else if (activeMode === 4) {
          e.preventDefault();
          handleOpenPayroll();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeMode, executeUsbPayload, handleOpenPayroll]);

  useEffect(() => {
    const payout = state.events.anonBuyerPayout;
    if (payout.paid && payout.updatedAt > 0 && payout.updatedAt !== lastPayoutUpdatedRef.current) {
      lastPayoutUpdatedRef.current = payout.updatedAt;
      playNotificationChime('default');
      setBuyerDrawerOpen(true);
      const nowStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setBuyerMessages((prev) => {
        if (prev.some((m) => m.id === 'bm-payout-reply')) return prev;
        return [
          ...prev,
          {
            id: 'bm-csv-sent',
            sender: 'gab',
            text: 'UPLOADED: PRION_STAFF_DUMP.csv (142 Corporate IT & Staff Credentials — Verified Active)',
            time: nowStr,
          },
          {
            id: 'bm-payout-sys',
            sender: 'system',
            text: 'PAYMENT RECEIVED — CRYPTO WALLET UPDATED (+₱145,000 USDT EQUIV.)',
            time: nowStr,
          },
          {
            id: 'bm-payout-reply',
            sender: 'buyer',
            text: 'Clean data. Got anything bigger? Top-tier tech corp payroll or admin dumps — name your price.',
            time: nowStr,
          },
        ];
      });
    }
  }, [state.events.anonBuyerPayout]);

  const latestPost = useMemo(() => {
    const all = Object.values(state.facebool.posts).sort((a, b) => b.createdAt - a.createdAt);
    return all[0] || null;
  }, [state.facebool.posts]);

  const interceptedMessages = useMemo(() => {
    const p = Object.values(state.facebool.messages.parents).map((m) => ({ ...m, threadLabel: 'Mama & Papa' }));
    const c = Object.values(state.facebool.messages.coworker1).map((m) => ({ ...m, threadLabel: 'Marco Reyes' }));
    return [...p, ...c].sort((a, b) => b.timestamp - a.timestamp).slice(0, 12);
  }, [state.facebool.messages]);

  const harvestedCredentials = useMemo(() => {
    return Object.values(state.harvester.credentials).sort((a, b) => b.timestamp - a.timestamp);
  }, [state.harvester.credentials]);

  const handleBreachScan = () => {
    setBreachScanning(true);
    setBreachFound(false);
    window.setTimeout(() => {
      setBreachScanning(false);
      setBreachFound(true);
    }, 1000);
  };

  const handleSendPhishBlast = async () => {
    setPhishSentBanner(true);
    await syncActions.sendPhishEmail(true);
    window.setTimeout(() => setPhishSentBanner(false), 3000);
  };

  const handleSimulateBulkCreds = async () => {
    for (const item of BULK_SIMULATED_CREDS) {
      await syncActions.addHarvestedCredential(item.email, item.password, 'CAPTURED');
    }
  };

  const handleExportAndSendBuyer = () => {
    setBuyerDrawerOpen(true);
    const nowStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setBuyerMessages((prev) => {
      if (prev.some((m) => m.id === 'bm-csv-sent')) return prev;
      return [
        ...prev,
        {
          id: 'bm-csv-sent',
          sender: 'gab',
          text: 'UPLOADED: PRION_STAFF_DUMP.csv (Corporate SSO Dump — Verified Active)',
          time: nowStr,
        },
      ];
    });
    window.setTimeout(() => {
      syncActions.setAnonBuyerPayout(true, true);
    }, 1200);
  };

  const handleClearSessionLogs = () => {
    setUsbLogs(['[WIPED] Local operator session buffer cleared.']);
    setBreachFound(false);
    setCanaryTriggered(false);
    setPayrollOpened(false);
  };

  const handleSendBuyerMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerDraft.trim()) return;
    setBuyerMessages((prev) => [
      ...prev,
      {
        id: `gab_${Date.now()}`,
        sender: 'gab',
        text: buyerDraft.trim(),
        time: new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setBuyerDraft('');
  };

  return (
    <div className="min-h-screen bg-[#090d12] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-40 bg-[#0c1118] border-b border-slate-800 px-4 py-2.5">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-500/40 font-mono text-xs font-bold text-emerald-300 whitespace-nowrap">
              <Terminal className="w-3.5 h-3.5" />
              <span>AI PORTABLE ZERO-DAY PAYLOAD: READY</span>
            </div>

            {canaryTriggered ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-red-600 text-white font-mono text-xs font-extrabold animate-alarm whitespace-nowrap shadow-lg">
                <ShieldAlert className="w-4 h-4" />
                <span>WARNING: OUTBOUND CANARY BEACON TRIGGERED</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setVpnActive((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs font-bold border whitespace-nowrap transition-colors ${
                  vpnActive
                    ? 'bg-cyan-950/60 border-cyan-500/40 text-cyan-300'
                    : 'bg-amber-950/60 border-amber-500/50 text-amber-300'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{vpnActive ? 'VPN: ACTIVE (NO-LOG)' : 'VPN: BYPASSED'}</span>
              </button>
            )}
          </div>

          <nav className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 overflow-x-auto">
            {(
              [
                { id: 1, label: '1 · OSINT & Buyer' },
                { id: 2, label: '2 · Flood & USB' },
                { id: 3, label: '3 · Spyware & Phish' },
                { id: 4, label: '4 · Payroll & Cam' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveMode(tab.id);
                  setSearchParams({ mode: String(tab.id) }, { replace: true });
                }}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold whitespace-nowrap transition-colors ${
                  activeMode === tab.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden xl:inline font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
              {simNow.toLocaleDateString([], { month: 'short', day: 'numeric' })} · {simNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-400 whitespace-nowrap">
              <Radio
                className={`w-3.5 h-3.5 ${
                  syncMode === 'firestore' && connected ? 'text-emerald-400' : 'text-cyan-400'
                }`}
              />
              <span>{syncMode === 'firestore' ? 'SYNC: LIVE' : 'SYNC: LOCAL'}</span>
            </span>
            <button
              type="button"
              onClick={handleClearSessionLogs}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-mono font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>CLEAR SESSION LOGS</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 sm:p-5">
        {activeMode === 1 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7 space-y-5 flex flex-col">
              <section className="bg-[#0e141d] border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-display font-bold text-cyan-300">
                    OSINT TARGET CAPTURE — FACEBOOL PUBLIC FEED
                  </h2>
                  <span className="font-mono text-xs text-emerald-400">LIVE SYNC</span>
                </div>

                {latestPost ? (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-[#090d12] border border-slate-800 rounded-xl p-4">
                    {latestPost.imageDataUrl && (
                      <div className="sm:col-span-5 rounded-lg overflow-hidden border border-slate-700 aspect-[16/10] bg-slate-950">
                        <img
                          src={latestPost.imageDataUrl}
                          alt={latestPost.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className={latestPost.imageDataUrl ? 'sm:col-span-7 space-y-2' : 'sm:col-span-12 space-y-2'}>
                      <p className="text-lg font-display font-bold text-white">{latestPost.author}</p>
                      <p className="font-mono text-xs text-cyan-300">
                        LOCATION TAG: {latestPost.location || 'PRION Inc. HQ'} · PRIVACY: {latestPost.privacy.toUpperCase()}
                      </p>
                      <p className="text-sm text-slate-300 leading-relaxed">{latestPost.caption}</p>
                      <p className="font-mono text-xs text-amber-300 pt-1">
                        EMPLOYER CONFIRMED: PRION INC. (IT HELPDESK INTERN)
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#090d12] border border-dashed border-slate-800 p-6 text-center space-y-2">
                    <p className="font-mono text-sm font-bold text-slate-300">
                      AWAITING PUBLIC FACEBOOL TARGET POST
                    </p>
                    <p className="text-xs text-slate-500">
                      Monitoring public feed stream for target activity...
                    </p>
                  </div>
                )}
              </section>

              <section className="bg-[#0e141d] border border-slate-800 rounded-xl p-5 space-y-4 flex-1">
                <div className="flex items-center gap-2">
                  <Database className="w-5 h-5 text-emerald-400" />
                  <h2 className="text-base font-display font-bold text-white">
                    ZERO-DAY BREACH DUMP CORRELATION LOOKUP
                  </h2>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={breachQuery}
                    onChange={(e) => setBreachQuery(e.target.value)}
                    className="flex-1 min-h-[48px] rounded-xl bg-[#090d12] border border-slate-700 px-4 font-mono text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleBreachScan}
                    disabled={breachScanning}
                    className="min-h-[48px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-sm font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Search className="w-4 h-4" />
                    <span>{breachScanning ? 'SCANNING 48.2M RECORDS...' : 'SCAN BREACH DUMP'}</span>
                  </button>
                </div>

                {breachScanning && (
                  <div className="space-y-2 pt-2">
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full w-3/4 bg-emerald-500 animate-pulse" />
                    </div>
                    <p className="font-mono text-xs text-emerald-400">
                      Cross-referencing GOOBLE / FACEBOOL / X-NET leaked credential hashes...
                    </p>
                  </div>
                )}

                {breachFound && (
                  <div className="rounded-xl bg-emerald-950/60 border-2 border-emerald-500/70 p-5 space-y-3">
                    <p className="font-mono text-sm font-extrabold text-emerald-300 tracking-wide">
                      CREDENTIAL MATCH FOUND — BREACH ARCHIVE HIT
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-sm bg-[#090d12] rounded-lg p-3.5 border border-emerald-900">
                      <div>
                        <span className="text-xs text-slate-400 block">TARGET EMAIL</span>
                        <span className="text-white font-bold">{breachQuery}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">RECOVERED CREDENTIAL</span>
                        <span className="text-amber-300 font-bold">PaoSantos#2024</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <p className="text-xs font-mono text-slate-300">
                        LINKED ENDPOINTS: Gooble · Facebool · PRION SSO
                      </p>
                      <Link
                        to="/gooble"
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Open Gooble Portal</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}
              </section>
            </div>

            <section className="lg:col-span-5 bg-[#0e141d] border border-slate-800 rounded-xl flex flex-col overflow-hidden min-h-[480px]">
              <div className="px-5 py-3.5 border-b border-slate-800 bg-[#0a0f16] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <MessageSquare className="w-5 h-5 text-amber-400" />
                  <div>
                    <h2 className="text-base font-mono font-extrabold text-white">BUYER (ANON)</h2>
                    <p className="text-xs font-mono text-emerald-400">PGP E2E ENCRYPTED ONION RELAY</p>
                  </div>
                </div>
                <span className="font-mono text-xs text-slate-400">ESCROW READY</span>
              </div>

              <div className="flex-1 p-5 space-y-3.5 overflow-y-auto">
                {buyerMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === 'gab'
                        ? 'items-end'
                        : msg.sender === 'system'
                          ? 'items-center'
                          : 'items-start'
                    }`}
                  >
                    {msg.sender === 'system' ? (
                      <div className="w-full rounded-xl bg-emerald-950/80 border border-emerald-500 text-emerald-300 px-4 py-3 font-mono text-sm font-extrabold text-center">
                        {msg.text}
                      </div>
                    ) : (
                      <div
                        className={`max-w-[88%] rounded-xl px-4 py-3 text-[15px] leading-relaxed ${
                          msg.sender === 'gab'
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-900 border border-slate-700 text-slate-100'
                        }`}
                      >
                        <p>{msg.text}</p>
                        <p className="text-[11px] font-mono opacity-65 mt-1.5 text-right tabular-nums">
                          {msg.time}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSendBuyerMessage}
                className="p-3.5 border-t border-slate-800 bg-[#0a0f16] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={buyerDraft}
                  onChange={(e) => setBuyerDraft(e.target.value)}
                  placeholder="Reply to BUYER (ANON)..."
                  className="flex-1 min-h-[44px] rounded-xl bg-[#090d12] border border-slate-700 px-3.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </button>
              </form>
            </section>
          </div>
        )}

        {activeMode === 2 && (
          <div className="space-y-5">
            <section className="bg-[#0e141d] border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-red-950/70 border border-red-500/50 text-red-400 flex items-center justify-center shrink-0">
                  <Zap className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-display font-extrabold text-white">
                    HELPDESK QUEUE FLOODER
                  </h2>
                  <p className="text-sm text-slate-400">
                    Target: PRION Inc. ticketing gateway · Burst cap: 300 requests
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => syncActions.setBotFlood(!state.events.botFlood.active)}
                className={`min-h-[50px] px-6 py-2.5 rounded-xl font-mono text-sm font-extrabold transition-colors whitespace-nowrap ${
                  state.events.botFlood.active
                    ? 'bg-red-600 hover:bg-red-500 text-white animate-alarm'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                {state.events.botFlood.active ? 'STOP FLOOD (ACTIVE)' : 'START FLOOD'}
              </button>
            </section>

            <section className="bg-[#0e141d] border border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Usb className="w-6 h-6 text-emerald-400" />
                  <div>
                    <h2 className="text-xl font-display font-extrabold text-white">
                      PORTABLE AI ZERO-DAY USB EXPLOIT
                    </h2>
                    <p className="text-xs font-mono text-slate-400">
                      Direct OTG / MTP privilege escalation &amp; silent telemetry implant
                    </p>
                  </div>
                </div>

                <div className="px-3.5 py-2 rounded-xl bg-slate-950 border border-emerald-500/30 font-mono text-xs font-bold text-emerald-300">
                  PAYLOAD: PARTITION DUMP + REMOTE AGENT
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between font-mono text-sm">
                  <span className="text-emerald-400 font-bold">
                    {usbRunning
                      ? 'EXECUTING ZERO-DAY KERNEL ESCALATION...'
                      : usbProgress === 100
                        ? 'EXPLOIT COMPLETE — SPYWARE IMPLANT ACTIVE'
                        : 'USB BRIDGE ARMED — STANDING BY'}
                  </span>
                  <span className="text-white font-extrabold tabular-nums">{usbProgress}%</span>
                </div>
                <div className="h-4 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                  <div
                    style={{ width: `${usbProgress}%` }}
                    className="h-full transition-all duration-300 bg-emerald-500"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#06090e] border border-slate-800 p-4 font-mono text-sm space-y-2 min-h-[210px]">
                {usbLogs.map((line, idx) => (
                  <p
                    key={idx}
                    className={
                      line.includes('ACTIVE') || line.includes('COMPLETE')
                        ? 'text-emerald-400 font-bold'
                        : 'text-slate-300'
                    }
                  >
                    {line}
                  </p>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={executeUsbPayload}
                  disabled={usbRunning}
                  className="min-h-[54px] px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-mono text-base font-extrabold tracking-wide"
                >
                  {usbRunning ? 'EXECUTING PAYLOAD...' : 'EXECUTE USB PAYLOAD'}
                </button>
              </div>
            </section>
          </div>
        )}

        {activeMode === 3 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 space-y-5 flex flex-col">
              <div
                ref={cameraPanelRef}
                className={`rounded-xl space-y-2 ${
                  focusPanel === 'camera' ? 'ring-2 ring-emerald-500/80 p-1 bg-emerald-950/20' : ''
                }`}
              >
                <div className="h-[340px]">
                  <SpywareVideoFeed title="PAOLO_PHONE :: CAM + MIC" compact />
                </div>
              </div>

              <section
                ref={messagesPanelRef}
                className={`bg-[#0e141d] border rounded-xl p-4 flex flex-col gap-3 flex-1 ${
                  focusPanel === 'messages' ? 'border-cyan-400 ring-1 ring-cyan-400/50' : 'border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-mono font-extrabold text-cyan-300">
                    LIVE FACEBOOL MESSENGER INTERCEPT &amp; KEYLOGGER
                  </h2>
                  <span className="font-mono text-xs text-emerald-400">HOOKED</span>
                </div>

                <div className="rounded-lg bg-[#06090e] border border-emerald-500/40 px-3.5 py-2.5 font-mono text-sm">
                  <span className="text-emerald-400 font-bold">
                    TYPING BUFFER [{state.facebool.liveTyping.thread || 'IDLE'}]:{' '}
                  </span>
                  <span className="text-white">
                    {state.facebool.liveTyping.text || 'Listening for active input buffer...'}
                  </span>
                  <span className="inline-block w-2 h-4 bg-emerald-400 ml-1 align-middle animate-pulse" />
                </div>

                <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                  {interceptedMessages.length === 0 ? (
                    <div className="rounded-lg bg-[#090d12] border border-dashed border-slate-800 px-3.5 py-6 text-center font-mono text-xs text-slate-500">
                      Awaiting live Facebool Messenger traffic from Paolo...
                    </div>
                  ) : (
                    interceptedMessages.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-lg bg-[#090d12] border border-slate-800 px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                          <span className={m.sender === 'paolo' ? 'text-cyan-300 font-bold' : 'text-amber-300 font-bold'}>
                            {m.senderName} ({m.threadLabel})
                          </span>
                          <span className="tabular-nums">
                            {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-slate-100 mt-1">{m.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            <div className="lg:col-span-6 space-y-5 flex flex-col">
              <section
                ref={phishPanelRef}
                className={`bg-[#0e141d] border rounded-xl p-5 space-y-3.5 ${
                  focusPanel === 'phish' ? 'border-sky-400 ring-1 ring-sky-400/50' : 'border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Mail className="w-5 h-5 text-sky-400" />
                    <h2 className="text-sm font-mono font-extrabold text-white">
                      HIJACKED PRION WORK EMAIL RELAY
                    </h2>
                  </div>
                  {phishSentBanner && (
                    <span className="text-xs font-mono font-bold text-emerald-400">DISPATCHED ✓</span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs bg-[#090d12] border border-slate-800 rounded-lg p-3">
                  <div>
                    <span className="text-slate-500">FROM: </span>
                    <span className="text-white font-bold">Paolo – IT Intern &lt;paolo.it@prion.inc&gt;</span>
                  </div>
                  <div>
                    <span className="text-slate-500">TO: </span>
                    <span className="text-amber-300 font-bold">ALL STAFF &amp; INTERNS (142)</span>
                  </div>
                </div>

                <input
                  type="text"
                  value={phishSubject}
                  onChange={(e) => setPhishSubject(e.target.value)}
                  className="w-full rounded-lg bg-[#090d12] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
                />

                <button
                  type="button"
                  onClick={handleSendPhishBlast}
                  className="w-full min-h-[48px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-mono text-sm font-extrabold transition-colors"
                >
                  DISPATCH CAMPAIGN TO TARGET DIRECTORY
                </button>
              </section>

              <section className="bg-[#0e141d] border border-slate-800 rounded-xl p-5 flex flex-col gap-3.5 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-mono font-extrabold text-emerald-400">
                      HARVESTED CREDENTIALS STREAM ({harvestedCredentials.length})
                    </h2>
                    <p className="text-xs text-slate-400">
                      Incoming captured session credentials
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSimulateBulkCreds}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-300"
                  >
                    Pull Cached Hits
                  </button>
                </div>

                <div className="rounded-xl bg-[#06090e] border border-slate-800 overflow-x-auto max-h-[240px]">
                  <table className="w-full text-left font-mono text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2.5 px-3">EMAIL</th>
                        <th className="py-2.5 px-3">PASSWORD</th>
                        <th className="py-2.5 px-3 text-right">STATUS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {harvestedCredentials.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-8 px-3 text-center text-slate-500">
                            Listening for incoming SSO sessions on relay...
                          </td>
                        </tr>
                      ) : (
                        harvestedCredentials.map((cred) => (
                          <tr key={cred.id} className="hover:bg-slate-900/60">
                            <td className="py-2.5 px-3 text-white font-bold">{cred.email}</td>
                            <td className="py-2.5 px-3 text-amber-300">{cred.password}</td>
                            <td className="py-2.5 px-3 text-right">
                              <span
                                className={
                                  cred.status === 'LOCKED'
                                    ? 'text-red-400 font-extrabold'
                                    : 'text-emerald-400 font-bold'
                                }
                              >
                                {cred.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => syncActions.lockAllHarvestedCredentials()}
                    className="min-h-[48px] px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-mono text-xs font-extrabold inline-flex items-center justify-center gap-2"
                  >
                    <Lock className="w-4 h-4" />
                    <span>LOCK CAPTURED ACCOUNTS</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportAndSendBuyer}
                    className="min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-extrabold inline-flex items-center justify-center gap-2"
                  >
                    <Wallet className="w-4 h-4" />
                    <span>EXPORT &amp; SEND CSV TO BUYER</span>
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}

        {activeMode === 4 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <section className="lg:col-span-6 bg-[#0e141d] border border-slate-800 rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-slate-800 bg-[#0a0f16] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                  <span className="font-mono text-sm font-extrabold text-white">
                    Payroll_Database_2026.xlsx — GOOBLE CORP
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleOpenPayroll}
                  className={`px-4 py-1.5 rounded-lg font-mono text-xs font-extrabold transition-colors ${
                    payrollOpened
                      ? 'bg-red-600 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {payrollOpened ? 'FILE OPENED — CANARY ALERT' : 'OPEN FILE'}
                </button>
              </div>

              {!payrollOpened ? (
                <div className="flex-1 min-h-[380px] flex flex-col items-center justify-center p-8 text-center space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center">
                    <FileSpreadsheet className="w-8 h-8 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-xl font-display font-bold text-white">
                      Payroll_Database_2026.xlsx
                    </h3>
                    <p className="text-sm font-mono text-slate-400 mt-1">
                      GOOBLE CORP • CONFIDENTIAL EXECUTIVE &amp; ENGINEERING LEDGER (4.8 MB)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenPayroll}
                    className="min-h-[52px] px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-base font-extrabold"
                  >
                    OPEN FILE
                  </button>
                </div>
              ) : (
                <div className="flex-1 flex flex-col">
                  <div className="bg-red-950/80 border-b border-red-500/60 px-4 py-2.5 flex items-center gap-2 font-mono text-xs font-bold text-red-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>EMBEDDED EXTERNAL MACRO BEACON FIRED :: OUTBOUND CONNECTION DETECTED</span>
                  </div>
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full text-left font-mono text-xs">
                      <thead>
                        <tr className="bg-slate-950 border-b border-slate-800 text-slate-400">
                          <th className="py-3 px-3">EMP ID</th>
                          <th className="py-3 px-3">NAME</th>
                          <th className="py-3 px-3">ROLE</th>
                          <th className="py-3 px-3 text-right">MONTHLY</th>
                          <th className="py-3 px-3">CLEARANCE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {PAYROLL_ROWS.map((row) => (
                          <tr key={row.id} className="hover:bg-slate-900/70">
                            <td className="py-3 px-3 text-cyan-300 font-bold whitespace-nowrap">{row.id}</td>
                            <td className="py-3 px-3 text-white font-semibold whitespace-nowrap">{row.name}</td>
                            <td className="py-3 px-3 text-slate-300">{row.role}</td>
                            <td className="py-3 px-3 text-right text-emerald-300 font-bold tabular-nums whitespace-nowrap">
                              {row.salary}
                            </td>
                            <td className="py-3 px-3 text-amber-300 font-bold whitespace-nowrap">{row.clearance}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>

            <section className="lg:col-span-6 min-h-[460px]">
              <SpywareVideoFeed
                title="REMOTE TARGET FEED :: DESKTOP CAM"
                listenToCameraFlip
              />
            </section>
          </div>
        )}
      </main>

      {buyerDrawerOpen && (
        <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-[#0c121b] border-l border-slate-700 shadow-2xl flex flex-col">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="font-mono text-sm font-extrabold text-white">BUYER (ANON) — ESCROW CHAT</h3>
                <p className="font-mono text-xs text-emerald-400">PGP SESSION ACTIVE</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBuyerDrawerOpen(false)}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 p-5 space-y-3.5 overflow-y-auto">
            {buyerMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'gab'
                    ? 'items-end'
                    : msg.sender === 'system'
                      ? 'items-center'
                      : 'items-start'
                }`}
              >
                {msg.sender === 'system' ? (
                  <div className="w-full rounded-xl bg-emerald-950 border-2 border-emerald-500 text-emerald-300 px-4 py-3.5 font-mono text-sm font-extrabold text-center">
                    {msg.text}
                  </div>
                ) : (
                  <div
                    className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      msg.sender === 'gab'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-900 border border-slate-700 text-slate-100'
                    }`}
                  >
                    <p>{msg.text}</p>
                    <p className="text-[11px] font-mono opacity-65 mt-1 text-right">{msg.time}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
