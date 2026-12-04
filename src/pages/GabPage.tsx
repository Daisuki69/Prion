import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Camera,
  ChevronRight,
  FileSpreadsheet,
  LayoutGrid,
  MailWarning,
  Menu,
  MessageSquare,
  Search,
  ShieldAlert,
  Terminal,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { playNotificationChime } from '../lib/audio';
import { getSimulatedTimestamp, syncActions, useSimulatedNow, useSyncState } from '../lib/sync';
import {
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
  'osint',
  'buyer',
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

  const activeSection: GabSectionId | null =
    section && VALID_SECTIONS.has(section as GabSectionId) ? (section as GabSectionId) : null;

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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
  const usbTimersRef = useRef<number[]>([]);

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
  }, [activeSection]);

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
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        if (activeSection === 'workbench') {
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
  }, [activeSection, executeUsbPayload, handleOpenPayroll]);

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

  const handleExportAndSendBuyer = () => {
    const nowStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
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
    navigate('/gab/buyer');
    window.setTimeout(() => {
      syncActions.setAnonBuyerPayout(true, true);
    }, 1200);
  };

  const handleClearSessionLogs = () => {
    clearUsbTimers();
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
          className="min-h-[38px] px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] flex items-center gap-2.5 whitespace-nowrap transition-colors"
        >
          <Users className="w-4 h-4 text-zinc-500 shrink-0" />
          <span>Facebool (Gab)</span>
        </Link>
        <Link
          to="/hub/gab"
          className="min-h-[38px] px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] flex items-center gap-2.5 whitespace-nowrap transition-colors"
        >
          <LayoutGrid className="w-4 h-4 text-zinc-500 shrink-0" />
          <span>Gab Hub</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090A0D] text-zinc-100 flex">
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

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              <span className="text-zinc-500 hidden sm:inline whitespace-nowrap">Gab</span>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600 hidden sm:inline shrink-0" />
              <span className="text-zinc-400 whitespace-nowrap">{activeMeta.group}</span>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
              <span className="text-zinc-100 font-medium truncate">{activeMeta.label}</span>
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
              onExportAndSendBuyer={handleExportAndSendBuyer}
            />
          )}
          {activeSection === 'osint' && (
            <GabOsintView
              breachQuery={breachQuery}
              setBreachQuery={setBreachQuery}
              breachScanning={breachScanning}
              breachFound={breachFound}
              onBreachScan={handleBreachScan}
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
