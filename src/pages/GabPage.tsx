import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AtSign,
  Camera,
  ChevronRight,
  Cpu,
  FileSpreadsheet,
  Heart,
  LayoutGrid,
  MailWarning,
  Menu,
  MessageSquare,
  Music2,
  Search,
  ShieldAlert,
  Terminal,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { NotificationManager } from '../components/NotificationManager';
import { playNotificationChime } from '../lib/audio';
import { getSimulatedTimestamp, syncActions, useSimulatedNow, useSyncState } from '../lib/sync';
import { useGabPaoloPostNotifier } from '../lib/useGabPaoloPostNotifier';
import { GabIlyMailView } from './gab/GabIlyMailView';
import {
  GabAiView,
  GabBuyerView,
  GabCameraView,
  GabMessagesView,
  GabOsintView,
  GabPayrollView,
  GabPhishingView,
  GabWorkbenchView,
} from './gab/GabViews';
import type { BuyerMsg, GabSectionId } from './gab/types';

const BULK_SIMULATED_CREDS = [
  { email: 'm.delacruz@prion.inc', password: 'Prion2026#IT' },
  { email: 'c.bautista@prion.inc', password: 'Finance!8821' },
  { email: 'a.villanueva@prion.inc', password: 'OpsLead_2025' },
  { email: 'k.reyes@prion.inc', password: 'MktgPrion99!' },
  { email: 'd.ramos@prion.inc', password: 'AdminHQ#404' },
];

interface NavItem {
  id: GabSectionId;
  label: string;
  group: string;
  icon: typeof Camera;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Spyware',
    items: [
      { id: 'camera', label: 'Camera', group: 'Spyware', icon: Camera },
      { id: 'messages', label: 'Messages', group: 'Spyware', icon: MessageSquare },
      { id: 'phishing', label: 'Phishing', group: 'Spyware', icon: MailWarning },
      { id: 'ily', label: 'Email ILY', group: 'Spyware', icon: Heart },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { id: 'osint', label: 'OSINT', group: 'Intelligence', icon: Search },
      { id: 'buyer', label: 'Buyer Chat', group: 'Intelligence', icon: Wallet },
    ],
  },
  {
    title: 'Operations',
    items: [
      { id: 'ai', label: 'AI', group: 'Operations', icon: Cpu },
      { id: 'workbench', label: 'Workbench', group: 'Operations', icon: Terminal },
      { id: 'payroll', label: 'Payroll', group: 'Operations', icon: FileSpreadsheet },
    ],
  },
];

const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

const VALID_SECTIONS = new Set<GabSectionId>([
  'camera',
  'messages',
  'phishing',
  'ily',
  'osint',
  'buyer',
  'ai',
  'workbench',
  'payroll',
]);

function resolveLegacyTarget(searchParams: URLSearchParams): GabSectionId {
  const mode = searchParams.get('mode');
  const focus = searchParams.get('focus');
  if (mode === '2') return 'workbench';
  if (mode === '4') return 'payroll';
  if (mode === '3') {
    if (focus === 'messages') return 'messages';
    if (focus === 'phish') return 'phishing';
    return 'camera';
  }
  return 'osint';
}

export default function GabPage() {
  const { section } = useParams<{ section?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const state = useSyncState();
  const simNow = useSimulatedNow(1000);

  useGabPaoloPostNotifier(true);

  const activeSection: GabSectionId | null =
    section && VALID_SECTIONS.has(section as GabSectionId) ? (section as GabSectionId) : null;

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openCrumbMenu, setOpenCrumbMenu] = useState<'root' | 'group' | null>(null);
  const [canaryTriggered, setCanaryTriggered] = useState(false);
  const [unreadBuyer, setUnreadBuyer] = useState(false);

  const [breachQuery, setBreachQuery] = useState('paolo.santos@gooble.com');
  const [breachScanning, setBreachScanning] = useState(false);
  const [breachFound, setBreachFound] = useState(false);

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

  const [aiPrompt, setAiPrompt] = useState('Mobile Implant Telemetry Bridge');
  const [aiRunning, setAiRunning] = useState(false);
  const [aiProgress, setAiProgress] = useState(0);
  const [aiLogs, setAiLogs] = useState<string[]>([
    '[SANDBOX] Neural compiler v4.2 ready.',
    '[SANDBOX] Select a preset or enter a target specification.',
  ]);
  const [aiSnippet, setAiSnippet] = useState<string>(
    '// Waiting for synthesis trigger...\nmodule PRION_STAGE_PROP {\n  target: "UNBOUND"\n}',
  );

  const [usbRunning, setUsbRunning] = useState(false);
  const [usbProgress, setUsbProgress] = useState(0);
  const [usbLogs, setUsbLogs] = useState<string[]>([
    '[READY] Portable USB zero-day module initialized.',
    '[READY] Connect target endpoint and execute payload to extract archives and deploy implant.',
  ]);

  const [phishSubject, setPhishSubject] = useState(
    '[URGENT] Mandatory System Security Re-Verification — Login Required Within 1 Hour',
  );
  const [phishSentBanner, setPhishSentBanner] = useState(false);
  const [payrollOpened, setPayrollOpened] = useState(false);

  const lastPayoutUpdatedRef = useRef<number>(state.events.anonBuyerPayout.updatedAt);
  const aiTimersRef = useRef<number[]>([]);
  const usbTimersRef = useRef<number[]>([]);
  const breadcrumbRef = useRef<HTMLElement | null>(null);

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
  }, [
    state.events.simulatedTime.enabled,
    state.events.simulatedTime.baseSimMs,
    state.events.simulatedTime.anchorRealMs,
  ]);

  useEffect(() => {
    if (activeSection === 'buyer') {
      setUnreadBuyer(false);
    }
    setMobileNavOpen(false);
    setOpenCrumbMenu(null);
  }, [activeSection]);

  useEffect(() => {
    if (!openCrumbMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (breadcrumbRef.current && !breadcrumbRef.current.contains(e.target as Node)) {
        setOpenCrumbMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenCrumbMenu(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openCrumbMenu]);

  const clearAiTimers = useCallback(() => {
    aiTimersRef.current.forEach((id) => window.clearTimeout(id));
    aiTimersRef.current = [];
  }, []);

  const clearUsbTimers = useCallback(() => {
    usbTimersRef.current.forEach((id) => window.clearTimeout(id));
    usbTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearAiTimers();
      clearUsbTimers();
    };
  }, [clearAiTimers, clearUsbTimers]);

  const generateAiModule = useCallback(() => {
    if (aiRunning || !aiPrompt.trim()) return;
    clearAiTimers();
    const spec = aiPrompt.trim();
    setAiRunning(true);
    setAiProgress(12);
    setAiLogs([
      `[${new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour12: false })}] PARSING SPEC: "${spec}"`,
      `[${new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour12: false })}] ALLOCATING LOCAL SYNTHESIS SANDBOX...`,
    ]);
    setAiSnippet(
      `// Synthesizing module...\nconst spec = ${JSON.stringify(spec)};\nconst status = "BUILDING";`,
    );

    const steps = [
      {
        delay: 850,
        progress: 38,
        line: 'RESOLVING TARGET TELEMETRY PROFILE & INTERFACE HOOKS...',
        code: `const moduleConfig = {\n  name: "PRION_STAGE_PROP",\n  profile: ${JSON.stringify(spec)},\n  transport: "wss://relay.internal",\n};`,
      },
      {
        delay: 1800,
        progress: 72,
        line: 'GENERATING ENCRYPTED WRAPPER & UI SILENT DISPATCHER...',
        code: `const moduleConfig = {\n  name: "PRION_STAGE_PROP",\n  profile: ${JSON.stringify(spec)},\n  transport: "wss://relay.internal",\n  channels: ["camera", "audio", "messenger"],\n  stealthFlag: true,\n};`,
      },
      {
        delay: 2800,
        progress: 100,
        line: 'PACKAGE COMPLETE — SHA256 VERIFIED (PASS) · READY FOR USB WORKBENCH',
        code: `export const compiledPackage = {\n  id: "PRION-USB-STAGE2",\n  profile: ${JSON.stringify(spec)},\n  channels: ["camera", "audio", "messenger"],\n  stealthFlag: true,\n  checksum: "8f4a9c21d04e",\n  status: "READY",\n};`,
      },
    ];

    steps.forEach((s) => {
      const tid = window.setTimeout(() => {
        setAiProgress(s.progress);
        setAiLogs((prev) => [
          ...prev,
          `[${new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour12: false })}] ${s.line}`,
        ]);
        setAiSnippet(s.code);
        if (s.progress === 100) {
          setAiRunning(false);
          playNotificationChime('default');
        }
      }, s.delay);
      aiTimersRef.current.push(tid);
    });
  }, [aiRunning, aiPrompt, clearAiTimers]);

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
    if (activeSection === 'payroll' && searchParams.get('open') === '1') {
      handleOpenPayroll();
      navigate('/gab/payroll', { replace: true });
    }
  }, [activeSection, searchParams, handleOpenPayroll, navigate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        if (activeSection === 'ai') {
          e.preventDefault();
          generateAiModule();
        } else if (activeSection === 'workbench') {
          e.preventDefault();
          executeUsbPayload();
        } else if (activeSection === 'payroll') {
          e.preventDefault();
          handleOpenPayroll();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSection, generateAiModule, executeUsbPayload, handleOpenPayroll]);

  useEffect(() => {
    const payout = state.events.anonBuyerPayout;
    if (payout.paid && payout.updatedAt > 0 && payout.updatedAt !== lastPayoutUpdatedRef.current) {
      lastPayoutUpdatedRef.current = payout.updatedAt;
      playNotificationChime('default');
      if (activeSection !== 'buyer') {
        setUnreadBuyer(true);
      }
      const nowStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setBuyerMessages((prev) => {
        if (prev.some((m) => m.id === 'bm-payout-reply')) return prev;
        const next = [...prev];
        if (!prev.some((m) => m.id === 'bm-csv-sent' || m.id.startsWith('bm-sell-'))) {
          next.push({
            id: 'bm-csv-sent',
            sender: 'gab',
            text: 'UPLOADED: PRION_STAFF_DUMP.csv (142 Corporate IT & Staff Credentials — Verified Active)',
            time: nowStr,
          });
        }
        if (!prev.some((m) => m.id === 'bm-payout-sys')) {
          next.push({
            id: 'bm-payout-sys',
            sender: 'system',
            text: 'PAYMENT RECEIVED — CRYPTO WALLET UPDATED (+₱145,000 USDT EQUIV.)',
            time: nowStr,
          });
        }
        next.push({
          id: 'bm-payout-reply',
          sender: 'buyer',
          text: 'Clean data. Got anything bigger? Top-tier tech corp payroll or admin dumps — name your price.',
          time: nowStr,
        });
        return next;
      });
    }
  }, [state.events.anonBuyerPayout, activeSection]);

  if (!activeSection) {
    const target = resolveLegacyTarget(searchParams);
    return <Navigate to={`/gab/${target}`} replace />;
  }

  const activeMeta = ALL_NAV_ITEMS.find((item) => item.id === activeSection) || ALL_NAV_ITEMS[0];

  const handleBreachScan = () => {
    setBreachScanning(true);
    setBreachFound(false);
    window.setTimeout(() => {
      setBreachScanning(false);
      setBreachFound(true);
    }, 900);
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

  const handleExportAndSendBuyer = (customText?: string) => {
    const nowStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const text =
      customText || 'UPLOADED: PRION_STAFF_DUMP.csv (Corporate SSO Dump — Verified Active)';
    setBuyerMessages((prev) => {
      if (!customText && prev.some((m) => m.id === 'bm-csv-sent')) return prev;
      return [
        ...prev,
        {
          id: customText
            ? `bm-sell-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
            : 'bm-csv-sent',
          sender: 'gab',
          text,
          time: nowStr,
        },
      ];
    });
    navigate('/gab/buyer');
    window.setTimeout(() => {
      syncActions.setAnonBuyerPayout(true, true);
    }, 1200);
  };

  const handleClearSessionLogs = () => {
    clearAiTimers();
    clearUsbTimers();
    setAiRunning(false);
    setAiProgress(0);
    setAiLogs(['[WIPED] Neural compiler sandbox cleared.']);
    setAiSnippet('// Waiting for synthesis trigger...\nmodule PRION_STAGE_PROP {\n  target: "UNBOUND"\n}');
    setUsbRunning(false);
    setUsbProgress(0);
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
        time: new Date(getSimulatedTimestamp()).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);
    setBuyerDraft('');
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 border-b border-white/[0.07] flex items-center justify-between shrink-0">
        <Link
          to="/hub/gab"
          className="flex items-center gap-2.5 text-sm font-display font-semibold tracking-tight text-zinc-100 whitespace-nowrap"
        >
          <span className="w-6 h-6 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 inline-flex items-center justify-center font-mono text-xs font-bold">
            G
          </span>
          <span>Gab Workspace</span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] inline-flex items-center justify-center"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-2.5 pb-1 text-xs font-medium text-zinc-500">{group.title}</p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <Link
                  key={item.id}
                  to={`/gab/${item.id}`}
                  className={`min-h-[38px] px-2.5 py-2 rounded-lg text-sm font-medium flex items-center justify-between gap-2.5 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-white/[0.08] text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-emerald-400' : 'text-zinc-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'buyer' && unreadBuyer && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/[0.07] space-y-1 shrink-0">
        <Link
          to="/facebool?as=gab"
          className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] flex items-center gap-2.5 whitespace-nowrap transition-colors"
        >
          <Users className="w-4 h-4 text-zinc-500 shrink-0" />
          <span>Facebool</span>
        </Link>
        <Link
          to="/xnet?as=gab"
          className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] flex items-center gap-2.5 whitespace-nowrap transition-colors"
        >
          <AtSign className="w-4 h-4 text-sky-400/80 shrink-0" />
          <span>X-Net</span>
        </Link>
        <Link
          to="/instaground?as=gab"
          className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] flex items-center gap-2.5 whitespace-nowrap transition-colors"
        >
          <Camera className="w-4 h-4 text-rose-400/80 shrink-0" />
          <span>Instaground</span>
        </Link>
        <Link
          to="/tiktalk?as=gab"
          className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] flex items-center gap-2.5 whitespace-nowrap transition-colors"
        >
          <Music2 className="w-4 h-4 text-pink-400/80 shrink-0" />
          <span>TikTalk</span>
        </Link>
        <Link
          to="/hub/gab"
          className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] flex items-center gap-2.5 whitespace-nowrap transition-colors"
        >
          <LayoutGrid className="w-4 h-4 text-zinc-500 shrink-0" />
          <span>Gab Hub</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090A0D] text-zinc-100 flex">
      <NotificationManager theme="dark" />
      <aside className="hidden lg:block w-[248px] shrink-0 bg-[#0D0F13] border-r border-white/[0.07] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] bg-[#0D0F13] border-r border-white/[0.08] h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 bg-[#090A0D]/90 backdrop-blur-md border-b border-white/[0.07] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden w-9 h-9 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] inline-flex items-center justify-center shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav
              ref={breadcrumbRef}
              aria-label="Breadcrumb"
              className="relative flex items-center gap-0.5 text-sm min-w-0"
            >
              <Link
                to="/hub/gab"
                className="px-2 py-1 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
              >
                Gab
              </Link>

              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenCrumbMenu((m) => (m === 'root' ? null : 'root'))}
                  className={`w-6 h-7 rounded-md inline-flex items-center justify-center transition-colors ${
                    openCrumbMenu === 'root'
                      ? 'bg-white/[0.1] text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06]'
                  }`}
                  aria-label="Browse Gab sections"
                  aria-expanded={openCrumbMenu === 'root'}
                >
                  <ChevronRight
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      openCrumbMenu === 'root' ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                {openCrumbMenu === 'root' && (
                  <div className="absolute left-0 top-full mt-1.5 w-48 rounded-lg bg-[#111318] border border-white/[0.1] shadow-2xl py-1.5 z-50">
                    {NAV_GROUPS.map((group) => {
                      const firstItem = group.items[0];
                      const isCurrentGroup = group.title === activeMeta.group;
                      return (
                        <button
                          key={group.title}
                          type="button"
                          onClick={() => {
                            setOpenCrumbMenu(null);
                            navigate(
                              group.title === 'Spyware' ? '/hub/gab/spyware' : `/gab/${firstItem.id}`,
                            );
                          }}
                          className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                            isCurrentGroup
                              ? 'bg-white/[0.08] text-zinc-100'
                              : 'text-zinc-300 hover:bg-white/[0.05] hover:text-zinc-100'
                          }`}
                        >
                          <span>{group.title}</span>
                          <span className="font-mono text-[11px] text-zinc-500">
                            {group.items.length}
                          </span>
                        </button>
                      );
                    })}
                    <div className="my-1 border-t border-white/[0.07]" />
                    <Link
                      to="/facebool?as=gab"
                      onClick={() => setOpenCrumbMenu(null)}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100 flex items-center gap-2 transition-colors"
                    >
                      <Users className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Facebool</span>
                    </Link>
                    <Link
                      to="/xnet?as=gab"
                      onClick={() => setOpenCrumbMenu(null)}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100 flex items-center gap-2 transition-colors"
                    >
                      <AtSign className="w-3.5 h-3.5 text-sky-400/80" />
                      <span>X-Net</span>
                    </Link>
                    <Link
                      to="/instaground?as=gab"
                      onClick={() => setOpenCrumbMenu(null)}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100 flex items-center gap-2 transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5 text-rose-400/80" />
                      <span>Instaground</span>
                    </Link>
                    <Link
                      to="/tiktalk?as=gab"
                      onClick={() => setOpenCrumbMenu(null)}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100 flex items-center gap-2 transition-colors"
                    >
                      <Music2 className="w-3.5 h-3.5 text-pink-400/80" />
                      <span>TikTalk</span>
                    </Link>
                  </div>
                )}
              </div>

              {activeMeta.group === 'Spyware' ? (
                <Link
                  to="/hub/gab/spyware"
                  className="px-2 py-1 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
                >
                  {activeMeta.group}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setOpenCrumbMenu((m) => (m === 'group' ? null : 'group'))}
                  className="px-2 py-1 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
                >
                  {activeMeta.group}
                </button>
              )}

              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenCrumbMenu((m) => (m === 'group' ? null : 'group'))}
                  className={`w-6 h-7 rounded-md inline-flex items-center justify-center transition-colors ${
                    openCrumbMenu === 'group'
                      ? 'bg-white/[0.1] text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06]'
                  }`}
                  aria-label={`Browse ${activeMeta.group} pages`}
                  aria-expanded={openCrumbMenu === 'group'}
                >
                  <ChevronRight
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      openCrumbMenu === 'group' ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                {openCrumbMenu === 'group' && (
                  <div className="absolute left-0 top-full mt-1.5 w-48 rounded-lg bg-[#111318] border border-white/[0.1] shadow-2xl py-1.5 z-50">
                    {(
                      NAV_GROUPS.find((g) => g.title === activeMeta.group)?.items || []
                    ).map((item) => {
                      const Icon = item.icon;
                      const isCurrent = item.id === activeSection;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setOpenCrumbMenu(null);
                            navigate(`/gab/${item.id}`);
                          }}
                          className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center gap-2.5 transition-colors ${
                            isCurrent
                              ? 'bg-white/[0.08] text-zinc-100'
                              : 'text-zinc-300 hover:bg-white/[0.05] hover:text-zinc-100'
                          }`}
                        >
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isCurrent ? 'text-emerald-400' : 'text-zinc-500'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setOpenCrumbMenu((m) => (m === 'group' ? null : 'group'))}
                className="px-2 py-1 rounded-md text-zinc-100 font-medium hover:bg-white/[0.06] transition-colors truncate"
              >
                {activeMeta.label}
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {canaryTriggered && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600/20 border border-rose-500/40 text-xs font-medium text-rose-300 whitespace-nowrap">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Canary Triggered</span>
              </span>
            )}

            <span className="hidden md:inline font-mono text-xs text-zinc-500 tabular-nums whitespace-nowrap">
              {simNow.toLocaleDateString([], { month: 'short', day: 'numeric' })} ·{' '}
              {simNow.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              })}
            </span>

            <button
              type="button"
              onClick={handleClearSessionLogs}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 text-zinc-400" />
              <span>Clear Session</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeSection === 'camera' && <GabCameraView />}
          {activeSection === 'messages' && <GabMessagesView />}
          {activeSection === 'phishing' && (
            <GabPhishingView
              phishSubject={phishSubject}
              setPhishSubject={setPhishSubject}
              phishSentBanner={phishSentBanner}
              onSendPhishBlast={handleSendPhishBlast}
              onSimulateBulkCreds={handleSimulateBulkCreds}
              onExportAndSendBuyer={() => handleExportAndSendBuyer()}
              onSellCredential={handleExportAndSendBuyer}
            />
          )}
          {activeSection === 'ily' && (
            <GabIlyMailView
              onSimulateBulkCreds={handleSimulateBulkCreds}
              onExportAndSendBuyer={() => handleExportAndSendBuyer()}
              onSellCredential={handleExportAndSendBuyer}
            />
          )}
          {activeSection === 'osint' && (
            <GabOsintView
              breachQuery={breachQuery}
              setBreachQuery={setBreachQuery}
              breachScanning={breachScanning}
              breachFound={breachFound}
              onBreachScan={handleBreachScan}
              onSellDump={handleExportAndSendBuyer}
            />
          )}
          {activeSection === 'buyer' && (
            <GabBuyerView
              buyerMessages={buyerMessages}
              buyerDraft={buyerDraft}
              setBuyerDraft={setBuyerDraft}
              onSendBuyerMessage={handleSendBuyerMessage}
            />
          )}
          {activeSection === 'ai' && (
            <GabAiView
              aiPrompt={aiPrompt}
              setAiPrompt={setAiPrompt}
              aiRunning={aiRunning}
              aiProgress={aiProgress}
              aiLogs={aiLogs}
              aiSnippet={aiSnippet}
              onGenerateModule={generateAiModule}
            />
          )}
          {activeSection === 'workbench' && (
            <GabWorkbenchView
              usbRunning={usbRunning}
              usbProgress={usbProgress}
              usbLogs={usbLogs}
              onExecuteUsbPayload={executeUsbPayload}
            />
          )}
          {activeSection === 'payroll' && (
            <GabPayrollView
              payrollOpened={payrollOpened}
              onOpenPayroll={handleOpenPayroll}
            />
          )}
        </main>
      </div>
    </div>
  );
}
