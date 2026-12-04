import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  FolderLock,
  Inbox,
  KeyRound,
  Lock,
  Mail,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  NotificationManager,
  NotificationPermissionIcon,
  fireOsNotification,
} from '../components/NotificationManager';
import { getSimulatedTimestamp, syncActions, useSimulatedNow, useSyncState } from '../lib/sync';

interface HelpdeskTicket {
  id: string;
  subject: string;
  requester: string;
  priority: 'Normal' | 'High' | 'CRITICAL';
  time: string;
}

interface CorporateNotification {
  id: string;
  title: string;
  body: string;
  severity: 'info' | 'warning' | 'critical';
  time: string;
}

const INITIAL_TICKET_SEED: Array<Omit<HelpdeskTicket, 'time'> & { offsetMin: number }> = [
  { id: 'INC-4012', subject: 'Conference Room B HDMI adapter replacement', requester: 'R. Mendoza (HR)', priority: 'Normal', offsetMin: 76 },
  { id: 'INC-4013', subject: 'VPN certificate renewal for remote finance laptop', requester: 'C. Bautista (Finance)', priority: 'Normal', offsetMin: 52 },
  { id: 'INC-4014', subject: 'Printer queue jammed on 4th Floor East Wing', requester: 'A. Villanueva (Ops)', priority: 'Normal', offsetMin: 33 },
  { id: 'INC-4015', subject: 'New intern onboarding mailbox alias request', requester: 'D. Ramos (Admin)', priority: 'Normal', offsetMin: 19 },
  { id: 'INC-4016', subject: 'SSO browser cache timeout on Marketing workstation', requester: 'K. Reyes (Marketing)', priority: 'High', offsetMin: 6 },
];

function buildInitialTickets(baseMs: number): HelpdeskTicket[] {
  return INITIAL_TICKET_SEED.map((t) => ({
    id: t.id,
    subject: t.subject,
    requester: t.requester,
    priority: t.priority,
    time: new Date(baseMs - t.offsetMin * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  }));
}

const MAX_BOT_FLOOD_TICKETS = 300;

const FLOOD_TEMPLATES = [
  'Core Auth Gateway timeout on node #04',
  'SSO session token invalidation on workstation',
  'Unable to reach internal payroll portal',
  'VPN client handshake failing repeatedly',
  'Corporate email sync stalled on desktop',
  'Shared network drive access denied (Floor 3)',
  'ERP dashboard returning 503 Service Unavailable',
  'Password reset verification code never arrived',
  'Multi-factor prompt looping on HR portal',
  'Conference room display proxy disconnected',
];

const FLOOD_REQUESTERS = [
  'J. Alvarez (Finance)',
  'M. Pascual (HR)',
  'L. Gonzales (Ops)',
  'S. Navarro (Marketing)',
  'R. Tolentino (Legal)',
  'E. Domingo (Sales)',
  'K. Mercado (Admin)',
  'P. Castillo (Engineering)',
  'N. Soriano (Procurement)',
  'T. Aquino (Compliance)',
  'G. Salazar (Treasury)',
  'D. Morales (Product)',
  'A. Tan (Operations)',
  'C. Lim (Payroll)',
  'V. Manalo (Facilities)',
  'B. Cruz (Customer Ops)',
  'H. Rivera (Analytics)',
  'F. Santiago (Audit)',
];

const FLOOD_PRIORITIES: Array<HelpdeskTicket['priority']> = ['CRITICAL', 'High', 'Normal'];

const ROUTINE_EMAILS = [
  {
    id: 'mail-1',
    from: 'HR Operations <hr@prion.inc>',
    subject: 'Q2 Company Townhall Schedule & Attendance Reminder',
    time: '08:30 AM',
    body: 'Hi team, please remember to confirm your department headcount for Friday’s Q2 Townhall at the Main Auditorium. Light refreshments will be served starting at 2:30 PM.',
    isPhish: false,
  },
  {
    id: 'mail-2',
    from: 'Facilities Desk <facilities@prion.inc>',
    subject: '4th Floor HVAC Maintenance Window — Saturday 10AM',
    time: 'Yesterday',
    body: 'Scheduled air-conditioning maintenance will take place on the 4th floor server corridor this Saturday from 10:00 AM to 1:00 PM. Standard workstation power remains unaffected.',
    isPhish: false,
  },
  {
    id: 'mail-3',
    from: 'IT Weekly Digest <it-ops@prion.inc>',
    subject: 'Monthly Workstation Patch Rollout Completed',
    time: 'Mon',
    body: 'All corporate endpoints have been updated to security baseline build 2026.04. Please reboot your laptop before leaving the office if prompted.',
    isPhish: false,
  },
];

type PrionTab = 'tickets' | 'mail' | 'notifications' | 'admin' | 'security';

export default function PrionPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const syncState = useSyncState();
  const simNow = useSimulatedNow(1000);

  const fromPhish = searchParams.get('fromPhish') === '1';
  const [loggedIn, setLoggedIn] = useState<boolean>(fromPhish);
  const [loginEmail, setLoginEmail] = useState('paolo@prion.inc');
  const [loginPassword, setLoginPassword] = useState('');
  const [activeTab, setActiveTab] = useState<PrionTab>(fromPhish ? 'notifications' : 'tickets');

  const [tickets, setTickets] = useState<HelpdeskTicket[]>(() =>
    buildInitialTickets(getSimulatedTimestamp(syncState.events.simulatedTime)),
  );
  const [ticketCount, setTicketCount] = useState<number>(INITIAL_TICKET_SEED.length);
  const [localFloodOverride, setLocalFloodOverride] = useState<boolean>(false);

  const [selectedMailId, setSelectedMailId] = useState<string>('mail-1');
  const [notifications, setNotifications] = useState<CorporateNotification[]>(() => [
    {
      id: 'init-n1',
      title: 'Workspace Session Active',
      body: 'Signed in to PRION Inc. Enterprise SSO from Manila HQ.',
      severity: 'info',
      time: new Date(getSimulatedTimestamp(syncState.events.simulatedTime) - 30 * 60000).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    },
  ]);
  const [sessionLockedOverlay, setSessionLockedOverlay] = useState<boolean>(false);

  const [folderDeleted, setFolderDeleted] = useState<boolean>(false);
  const [newPassword, setNewPassword] = useState<string>('');
  const [passwordSaved, setPasswordSaved] = useState<boolean>(false);
  const [twoFaEnabled, setTwoFaEnabled] = useState<boolean>(false);

  const lastPhishSentRef = useRef<number>(0);
  const lastLockoutRef = useRef<number>(0);
  const lastBotFloodUpdatedRef = useRef<number>(syncState.events.botFlood.updatedAt);
  const ticketCounterRef = useRef<number>(5);
  const nextTicketNumRef = useRef<number>(4017);
  const lockoutTimersRef = useRef<number[]>([]);
  const floodActive = syncState.events.botFlood.active || localFloodOverride;

  const clearLockoutTimers = useCallback(() => {
    lockoutTimersRef.current.forEach((id) => window.clearTimeout(id));
    lockoutTimersRef.current = [];
  }, []);

  const runLockoutSequence = useCallback(() => {
    clearLockoutTimers();
    setActiveTab('notifications');

    const steps: Array<{ delay: number; title: string; body: string }> = [
      {
        delay: 150,
        title: 'PASSWORD CHANGED',
        body: 'Your PRION Inc. password was changed just now.',
      },
      {
        delay: 1350,
        title: 'UNAUTHORIZED LOGIN DETECTED',
        body: 'New session from Unknown Linux Device (VPN Proxy)',
      },
      {
        delay: 2550,
        title: 'ACCOUNT LOCKED',
        body: 'Suspicious activity detected. Access suspended.',
      },
    ];

    steps.forEach((step) => {
      const tid = window.setTimeout(() => {
        const nowStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setNotifications((prev) => [
          {
            id: `lock_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            title: step.title,
            body: step.body,
            severity: 'critical',
            time: nowStr,
          },
          ...prev,
        ]);
        fireOsNotification({
          app: 'PRION Inc.',
          title: step.title,
          body: step.body,
          variant: 'urgent',
          onClick: () => setActiveTab('notifications'),
        });
      }, step.delay);
      lockoutTimersRef.current.push(tid);
    });

    const lockOverlayId = window.setTimeout(() => {
      setSessionLockedOverlay(true);
    }, 3650);
    lockoutTimersRef.current.push(lockOverlayId);
  }, [clearLockoutTimers]);

  useEffect(() => {
    return () => clearLockoutTimers();
  }, [clearLockoutTimers]);

  useEffect(() => {
    if (!loggedIn) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space' && activeTab === 'tickets') {
        e.preventDefault();
        setLocalFloodOverride((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loggedIn, activeTab]);

  useEffect(() => {
    const baseMs = getSimulatedTimestamp(syncState.events.simulatedTime);
    setTickets((prev) => {
      if (prev.length === INITIAL_TICKET_SEED.length && prev.every((t) => INITIAL_TICKET_SEED.some((s) => s.id === t.id))) {
        return buildInitialTickets(baseMs);
      }
      return prev;
    });
    setNotifications((prev) => {
      if (prev.length === 1 && prev[0].id === 'init-n1') {
        return [
          {
            ...prev[0],
            time: new Date(baseMs - 30 * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      }
      return prev;
    });
  }, [syncState.events.simulatedTime.enabled, syncState.events.simulatedTime.baseSimMs, syncState.events.simulatedTime.anchorRealMs]);

  useEffect(() => {
    const prevUpdated = lastBotFloodUpdatedRef.current;
    const currUpdated = syncState.events.botFlood.updatedAt;
    lastBotFloodUpdatedRef.current = currUpdated;
    if (prevUpdated > 0 && currUpdated === 0 && !syncState.events.botFlood.active) {
      setLocalFloodOverride(false);
      ticketCounterRef.current = INITIAL_TICKET_SEED.length;
      nextTicketNumRef.current = 4017;
      setTicketCount(INITIAL_TICKET_SEED.length);
      setTickets(buildInitialTickets(getSimulatedTimestamp(syncState.events.simulatedTime)));
    }
  }, [syncState.events.botFlood.updatedAt, syncState.events.botFlood.active, syncState.events.simulatedTime]);

  useEffect(() => {
    if (!floodActive) return;

    if (ticketCounterRef.current >= MAX_BOT_FLOOD_TICKETS) {
      setLocalFloodOverride(false);
      if (syncState.events.botFlood.active) {
        syncActions.setBotFlood(false, MAX_BOT_FLOOD_TICKETS);
      }
      return;
    }

    let ticks = 0;
    const interval = window.setInterval(() => {
      ticks += 1;
      const remaining = MAX_BOT_FLOOD_TICKETS - ticketCounterRef.current;
      if (remaining <= 0) {
        window.clearInterval(interval);
        setLocalFloodOverride(false);
        if (syncState.events.botFlood.active) {
          syncActions.setBotFlood(false, MAX_BOT_FLOOD_TICKETS);
        }
        return;
      }

      const batchSize = Math.min(remaining, 4 + Math.floor(Math.random() * 4));
      const nowStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const newRows: HelpdeskTicket[] = [];

      for (let i = 0; i < batchSize; i++) {
        const ticketNum = nextTicketNumRef.current++;
        const tpl = FLOOD_TEMPLATES[Math.floor(Math.random() * FLOOD_TEMPLATES.length)];
        const requester = FLOOD_REQUESTERS[Math.floor(Math.random() * FLOOD_REQUESTERS.length)];
        const priority = FLOOD_PRIORITIES[Math.floor(Math.random() * FLOOD_PRIORITIES.length)];
        newRows.push({
          id: `INC-${ticketNum}`,
          subject: tpl,
          requester,
          priority,
          time: nowStr,
        });
      }

      ticketCounterRef.current += batchSize;
      const nextCount = ticketCounterRef.current;
      setTicketCount(nextCount);
      setTickets((prev) => [...newRows.reverse(), ...prev].slice(0, MAX_BOT_FLOOD_TICKETS));

      if (ticks === 2) {
        setNotifications((prev) => [
          {
            id: `flood_n_${Date.now()}_${ticks}`,
            title: 'High Ticket Volume',
            body: 'Elevated helpdesk activity across corporate departments.',
            severity: 'warning',
            time: nowStr,
          },
          ...prev,
        ]);
      }

      if (nextCount >= MAX_BOT_FLOOD_TICKETS) {
        window.clearInterval(interval);
        setLocalFloodOverride(false);
        if (syncState.events.botFlood.active) {
          syncActions.setBotFlood(false, MAX_BOT_FLOOD_TICKETS);
        }
      }
    }, 120);

    return () => window.clearInterval(interval);
  }, [floodActive, syncState.events.botFlood.active]);

  useEffect(() => {
    const sentAt = syncState.events.phishEmailSent.sentAt;
    if (syncState.events.phishEmailSent.active && sentAt > 0 && sentAt !== lastPhishSentRef.current) {
      lastPhishSentRef.current = sentAt;
      setSelectedMailId('mail-phish');
      fireOsNotification({
        app: 'PRION Inc.',
        title: 'New Urgent Email — Paolo – IT Intern',
        body: '[URGENT] Mandatory System Security Re-Verification — Login Required Within 1 Hour',
        variant: 'default',
        onClick: () => {
          setLoggedIn(true);
          setActiveTab('mail');
          setSelectedMailId('mail-phish');
        },
      });
    }
  }, [syncState.events.phishEmailSent]);

  useEffect(() => {
    const triggeredAt = syncState.events.victimLockout.triggeredAt;
    if (syncState.events.victimLockout.active && triggeredAt > 0 && triggeredAt !== lastLockoutRef.current) {
      lastLockoutRef.current = triggeredAt;
      setLoggedIn(true);
      runLockoutSequence();
    } else if (!syncState.events.victimLockout.active && sessionLockedOverlay) {
      setSessionLockedOverlay(false);
    }
  }, [syncState.events.victimLockout, runLockoutSequence, sessionLockedOverlay]);

  useEffect(() => {
    if (!fromPhish) return;
    const tid = window.setTimeout(() => {
      runLockoutSequence();
    }, 3000);
    return () => window.clearTimeout(tid);
  }, [fromPhish, runLockoutSequence]);

  const mailItems = useMemo(() => {
    const baseMs = getSimulatedTimestamp(syncState.events.simulatedTime);
    const routine = ROUTINE_EMAILS.map((m, idx) =>
      idx === 0
        ? {
            ...m,
            time: new Date(baseMs - 85 * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          }
        : m,
    );
    if (!syncState.events.phishEmailSent.active) return routine;
    return [
      {
        id: 'mail-phish',
        from: 'Paolo – IT Intern <paolo.it@prion.inc>',
        subject: '[URGENT] Mandatory System Security Re-Verification — Login Required Within 1 Hour',
        time: new Date(baseMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        body: 'All PRION Inc. staff and interns are required to re-verify their corporate SSO session immediately following today’s security patch. Accounts not verified within 60 minutes will be temporarily suspended from workplace systems.',
        isPhish: true,
      },
      ...routine,
    ];
  }, [syncState.events.phishEmailSent.active, syncState.events.simulatedTime]);

  const activeMail = mailItems.find((m) => m.id === selectedMailId) || mailItems[0];

  const passwordStrength = useMemo(() => {
    const p = newPassword;
    if (!p) return { level: 0, label: 'ENTER NEW PASSWORD', barClass: 'w-0 bg-slate-300', textClass: 'text-slate-500' };
    let score = 0;
    if (p.length >= 8) score += 1;
    if (p.length >= 12) score += 1;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score += 1;
    if (/\d/.test(p)) score += 1;
    if (/[^A-Za-z0-9]/.test(p)) score += 1;
    if (score <= 2) {
      return { level: 1, label: 'WEAK', barClass: 'w-1/3 bg-red-600', textClass: 'text-red-600' };
    }
    if (score <= 3) {
      return { level: 2, label: 'MEDIUM', barClass: 'w-2/3 bg-amber-500', textClass: 'text-amber-600' };
    }
    return {
      level: 3,
      label: 'STRONG — UNIQUE PASSWORD',
      barClass: 'w-full bg-emerald-600',
      textClass: 'text-emerald-700',
    };
  }, [newPassword]);

  const handleResetVictimTake = () => {
    clearLockoutTimers();
    setSessionLockedOverlay(false);
    setNotifications([
      {
        id: `reset_${Date.now()}`,
        title: 'Workspace Session Active',
        body: 'Signed in to PRION Inc. Enterprise SSO from Manila HQ.',
        severity: 'info',
        time: new Date(getSimulatedTimestamp() - 30 * 60000).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);
    if (searchParams.has('fromPhish')) {
      searchParams.delete('fromPhish');
      setSearchParams(searchParams, { replace: true });
    }
    setActiveTab('mail');
  };

  if (!loggedIn) {
    return (
      <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col justify-center items-center p-4">
        <NotificationManager theme="light" />
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
          <div className="bg-[#0f2942] text-white px-7 py-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white text-[#0f2942] font-display font-extrabold text-xl flex items-center justify-center">
                  P
                </div>
                <div>
                  <h1 className="text-xl font-display font-extrabold tracking-tight">PRION Inc.</h1>
                  <p className="text-xs text-sky-200">Enterprise Single Sign-On</p>
                </div>
              </div>
              <NotificationPermissionIcon dark />
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setLoggedIn(true);
            }}
            className="p-7 space-y-5"
          >
            <div>
              <h2 className="text-xl font-display font-bold text-slate-900">Workplace Sign In</h2>
              <p className="text-sm text-slate-600 mt-1">
                Sign in with your PRION corporate account to continue.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Corporate Email</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:outline-none focus:border-[#0f2942] focus:ring-2 focus:ring-[#0f2942]/15"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter corporate password"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:outline-none focus:border-[#0f2942] focus:ring-2 focus:ring-[#0f2942]/15"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] rounded-xl bg-[#0f2942] hover:bg-[#163a5c] text-white text-base font-bold transition-colors"
            >
              Sign In to Workspace
            </button>

            <p className="text-xs text-center text-slate-500">
              PRION Inc. Internal Systems • Authorized Personnel Only
            </p>
          </form>
        </div>
      </div>
    );
  }

  const unreadMailCount = syncState.events.phishEmailSent.active ? 1 : 0;
  const criticalNotifCount = notifications.filter((n) => n.severity === 'critical').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <NotificationManager theme="light" />

      {sessionLockedOverlay && (
        <div className="fixed inset-0 z-[80] bg-[#0f2942]/96 text-white flex flex-col items-center justify-center p-6 text-center">
          <button
            type="button"
            onClick={handleResetVictimTake}
            title="Reset take"
            className="fixed top-4 right-4 w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white/60 hover:text-white font-mono text-xs font-bold flex items-center justify-center"
          >
            R
          </button>

          <div className="w-20 h-20 rounded-2xl bg-red-600/20 border-2 border-red-500 flex items-center justify-center mb-6">
            <Lock className="w-10 h-10 text-red-400" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight text-white max-w-xl">
            SESSION REVOKED — ACCOUNT LOCKED
          </h1>
          <p className="text-lg text-slate-200 mt-4 max-w-lg leading-relaxed">
            Your PRION Inc. credentials were changed from an unrecognized device. Corporate workspace access has been suspended immediately.
          </p>
          <div className="mt-7 rounded-xl bg-red-950/70 border border-red-500/60 px-6 py-4 text-left max-w-md w-full space-y-1.5 font-mono text-sm">
            <p className="text-red-300 font-bold">SECURITY INCIDENT CODE: PRN-LOCK-409</p>
            <p className="text-slate-200">ORIGIN: Unknown Linux Device (VPN Proxy)</p>
            <p className="text-slate-200">ACTION: Contact IT Security Desk immediately</p>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-[#0f2942] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-white text-[#0f2942] font-display font-extrabold text-base flex items-center justify-center">
              P
            </div>
            <span className="font-display font-extrabold text-lg tracking-tight whitespace-nowrap">
              PRION Inc.
            </span>
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'tickets', label: 'Tickets', icon: Ticket, badge: ticketCount > INITIAL_TICKET_SEED.length ? ticketCount : 0 },
                { id: 'mail', label: 'Mail', icon: Mail, badge: unreadMailCount },
                { id: 'notifications', label: 'Notifications', icon: Bell, badge: criticalNotifCount },
                { id: 'admin', label: 'Admin', icon: UserCheck, badge: 0 },
                { id: 'security', label: 'Security', icon: Shield, badge: 0 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[40px] px-3 sm:px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-white text-[#0f2942]'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-red-600 text-white text-xs font-bold tabular-nums">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <span className="font-mono text-xs text-sky-200/80 tabular-nums whitespace-nowrap">
              {simNow.toLocaleDateString([], { month: 'short', day: 'numeric' })} · {simNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            <NotificationPermissionIcon dark />
            <span className="text-sm font-medium text-sky-100 whitespace-nowrap">
              {loginEmail}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'tickets' && (
          <div className="space-y-5">

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-display font-bold text-slate-900">IT Support Queue</h2>
                <p className="text-sm text-slate-600">
                  Live corporate service tickets · Assigned to IT Operations Desk
                </p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5">
                  <span className="text-slate-500">Open Tickets: </span>
                  <span
                    className={`font-mono text-lg font-extrabold tabular-nums ${
                      floodActive || ticketCount > INITIAL_TICKET_SEED.length ? 'text-red-600' : 'text-[#0f2942]'
                    }`}
                  >
                    {ticketCount}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3.5 px-4">Ticket ID</th>
                      <th className="py-3.5 px-4">Incident Subject</th>
                      <th className="py-3.5 px-4">Requester</th>
                      <th className="py-3.5 px-4">Priority</th>
                      <th className="py-3.5 px-4 text-right">Logged</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[15px]">
                    {tickets.map((t) => (
                      <tr
                        key={t.id}
                        className={t.priority === 'CRITICAL' ? 'bg-red-50/70' : 'hover:bg-slate-50'}
                      >
                        <td className="py-3.5 px-4 font-mono text-sm font-bold text-[#0f2942] whitespace-nowrap">
                          {t.id}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">{t.subject}</td>
                        <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">{t.requester}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-extrabold ${
                              t.priority === 'CRITICAL'
                                ? 'text-red-600'
                                : t.priority === 'High'
                                  ? 'text-amber-600'
                                  : 'text-slate-600'
                            }`}
                          >
                            {t.priority}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-sm text-slate-500 tabular-nums whitespace-nowrap">
                          {t.time}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'mail' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-bold text-slate-900">
                  <Inbox className="w-4 h-4 text-[#0f2942]" />
                  <span>Corporate Inbox</span>
                </div>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {mailItems.length} messages
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {mailItems.map((mail) => (
                  <button
                    key={mail.id}
                    type="button"
                    onClick={() => setSelectedMailId(mail.id)}
                    className={`w-full text-left p-4 transition-colors ${
                      activeMail.id === mail.id
                        ? 'bg-sky-50'
                        : mail.isPhish
                          ? 'bg-amber-50/70 hover:bg-amber-50'
                          : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm truncate ${mail.isPhish ? 'font-extrabold text-[#0f2942]' : 'font-semibold text-slate-800'}`}>
                        {mail.from.split('<')[0].trim()}
                      </span>
                      <span className="text-xs font-mono text-slate-500 shrink-0 tabular-nums">{mail.time}</span>
                    </div>
                    <p className={`text-sm mt-1 line-clamp-2 ${mail.isPhish ? 'font-bold text-red-700' : 'text-slate-700'}`}>
                      {mail.subject}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="border-b border-slate-200 pb-4 space-y-2">
                {activeMail.isPhish && (
                  <p className="text-xs font-extrabold text-red-600 tracking-wide">
                    HIGH PRIORITY • INTERNAL IT SECURITY NOTICE
                  </p>
                )}
                <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 leading-snug">
                  {activeMail.subject}
                </h2>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                  <span className="font-semibold text-slate-800">{activeMail.from}</span>
                  <span className="font-mono text-xs tabular-nums">{activeMail.time}</span>
                </div>
              </div>

              <div className="text-base text-slate-800 leading-relaxed space-y-4">
                <p>{activeMail.body}</p>
                {activeMail.isPhish && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 space-y-4">
                    <p className="text-sm font-semibold text-slate-700">
                      Click the verified PRION SSO portal button below to confirm your corporate credentials:
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/phish')}
                      className="w-full sm:w-auto min-h-[52px] px-7 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-base font-extrabold tracking-tight shadow-sm transition-colors"
                    >
                      VERIFY ACCOUNT NOW
                    </button>
                    <p className="text-xs font-mono text-slate-500">
                      Portal link: https://prion-security-verify.net/sso/verify
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-display font-bold text-slate-900">
                  PRION Security &amp; System Notifications
                </h2>
                <p className="text-sm text-slate-600">
                  Real-time account activity and corporate security alerts
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-2xl border p-5 flex items-start gap-4 ${
                    n.severity === 'critical'
                      ? 'bg-red-50 border-red-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                      n.severity === 'critical' ? 'bg-red-600 text-white' : 'bg-[#0f2942] text-white'
                    }`}
                  >
                    {n.severity === 'critical' ? (
                      <ShieldAlert className="w-6 h-6" />
                    ) : (
                      <Bell className="w-5 h-5" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3
                        className={`text-lg font-display font-extrabold ${
                          n.severity === 'critical' ? 'text-red-700' : 'text-slate-900'
                        }`}
                      >
                        {n.title}
                      </h3>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">{n.time}</span>
                    </div>
                    <p className="text-base text-slate-800 mt-1">{n.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'admin' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="relative bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 overflow-hidden">
              {syncState.events.paoloFrozen.frozen && (
                <div className="animate-stamp pointer-events-none absolute top-6 right-6 z-20 border-4 border-red-600 bg-red-50/95 text-red-700 px-5 py-3 rounded-xl shadow-lg max-w-xs text-center">
                  <p className="text-sm sm:text-base font-display font-extrabold tracking-tight leading-tight">
                    CREDENTIALS FROZEN — UNDER SECURITY INVESTIGATION
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#0f2942] text-white font-display font-extrabold text-2xl flex items-center justify-center">
                    PS
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500">IT SUPERVISOR DIRECTORY</p>
                    <h2 className="text-2xl font-display font-extrabold text-slate-900 mt-0.5">
                      Paolo — Part-Time IT Assistant Intern
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                      paolo@prion.inc · Employee ID: PRN-2026-0418 · Floor 4 Helpdesk
                    </p>
                  </div>
                </div>
              </div>

              <div className="py-6 space-y-4">
                <h3 className="text-sm font-display font-bold text-slate-500 uppercase tracking-wider">
                  Security Audit Log
                </h3>
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-red-700">
                      SEVERITY: CRITICAL • OUTBOUND MAIL ANOMALY
                    </span>
                    <span className="font-mono text-xs text-red-600 tabular-nums">
                      {simNow.toLocaleDateString([], { month: 'short', day: 'numeric' }).toUpperCase()} • {simNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-lg font-display font-bold text-red-900">
                    Mass Outbound Phishing Email Sent to All Staff &amp; Interns
                  </p>
                  <p className="text-sm text-red-800">
                    Authenticated SMTP relay originated using Paolo’s active PRION SSO session token. 142 internal recipients targeted with external verification domain.
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-slate-600">
                  Status:{' '}
                  <strong className={syncState.events.paoloFrozen.frozen ? 'text-red-700' : 'text-emerald-700'}>
                    {syncState.events.paoloFrozen.frozen
                      ? 'FROZEN / SUSPENDED'
                      : 'ACTIVE CORPORATE ACCESS'}
                  </strong>
                </p>

                <button
                  type="button"
                  onClick={() => syncActions.setPaoloFrozen(!syncState.events.paoloFrozen.frozen)}
                  className={`min-h-[52px] px-7 py-3 rounded-xl text-base font-extrabold tracking-tight transition-colors ${
                    syncState.events.paoloFrozen.frozen
                      ? 'bg-slate-800 hover:bg-slate-700 text-white'
                      : 'bg-red-600 hover:bg-red-700 text-white shadow-md'
                  }`}
                >
                  {syncState.events.paoloFrozen.frozen ? 'UNFREEZE CREDENTIALS' : 'FREEZE CREDENTIALS'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="max-w-3xl mx-auto space-y-5">
            <div>
              <h2 className="text-2xl font-display font-bold text-slate-900">
                Personal Device &amp; Account Security
              </h2>
              <p className="text-sm text-slate-600">
                Hardening checklist for PRION Inc. staff endpoints
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    folderDeleted ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {folderDeleted ? <CheckCircle2 className="w-6 h-6" /> : <FolderLock className="w-6 h-6" />}
                </div>
                <div>
                  <h3 className="text-lg font-display font-bold text-slate-900">
                    Unencrypted Local Folder: PERSONAL FILES
                  </h3>
                  <p className="text-sm text-slate-600 mt-0.5">
                    IDs, Medical_Records, Work_Credentials
                  </p>
                </div>
              </div>

              {folderDeleted ? (
                <span className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-extrabold">
                  PERMANENTLY DELETED
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setFolderDeleted(true)}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold inline-flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Permanently Delete
                </button>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0f2942] flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-display font-bold text-slate-900">Update Password</h3>
                  <p className="text-sm text-slate-600">
                    Update corporate account passphrase
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPasswordSaved(false);
                  }}
                  placeholder="Enter new password..."
                  className="flex-1 min-h-[48px] rounded-xl border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:outline-none focus:border-[#0f2942]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newPassword.trim()) setPasswordSaved(true);
                  }}
                  className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0f2942] hover:bg-[#163a5c] text-white text-sm font-bold whitespace-nowrap"
                >
                  {passwordSaved ? 'Password Updated ✓' : 'Save Password'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div className={`h-full transition-all duration-300 ${passwordStrength.barClass}`} />
                </div>
                <p className={`text-sm font-extrabold ${passwordStrength.textClass}`}>
                  {passwordStrength.label}
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    twoFaEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}
                >
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-lg font-display font-bold text-slate-900">
                    Two-Factor Authentication (2FA)
                  </h3>
                  <p className={`text-base font-extrabold mt-0.5 ${twoFaEnabled ? 'text-emerald-700' : 'text-red-600'}`}>
                    {twoFaEnabled ? '2FA: ON (PROTECTED)' : '2FA: OFF (VULNERABLE)'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={twoFaEnabled}
                onClick={() => setTwoFaEnabled((v) => !v)}
                className={`relative w-24 h-12 rounded-full transition-colors duration-300 p-1.5 ${
                  twoFaEnabled ? 'bg-emerald-600' : 'bg-red-600'
                }`}
              >
                <span
                  className={`block w-9 h-9 rounded-full bg-white shadow-md transition-transform duration-300 ${
                    twoFaEnabled ? 'translate-x-12' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
