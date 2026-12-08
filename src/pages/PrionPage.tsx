import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  FolderLock,
  Heart,
  Inbox,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Search,
  Send,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  NotificationManager,
  NotificationPermissionIcon,
  fireOsNotification,
} from '../components/NotificationManager';
import { TicketDetailModal } from '../components/TicketDetailModal';
import {
  type HelpdeskTicket,
  type TicketStatus,
  buildInitialTickets,
  createAmbientTicket,
  createFloodTicket,
} from '../lib/helpdeskData';
import {
  type AppAccount,
  clearPrionAccount,
  deriveAccountFromEmail,
  emailsMatchAccount,
  loadPrionAccount,
  normalizeEmailInput,
  savePrionAccount,
} from '../lib/identity';
import { PRION_ILY_LINK, getSimulatedTimestamp, syncActions, useSimulatedNow, useSyncState } from '../lib/sync';

interface CorporateNotification {
  id: string;
  title: string;
  body: string;
  severity: 'info' | 'warning' | 'critical';
  time: string;
}

const INITIAL_TICKET_COUNT = 5;
const INITIAL_TICKET_IDS = new Set(['INC-4012', 'INC-4013', 'INC-4014', 'INC-4015', 'INC-4016']);
const MAX_BOT_FLOOD_TICKETS = 300;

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

const SPAM_EMAILS = [
  {
    id: 'spam-1',
    from: 'Rewards Center <promo@bonus-claim-ph.net>',
    subject: 'URGENT: Unclaimed ₱25,000 Employee Wellness Voucher Expiring Today',
    time: '09:12 AM',
    body: 'Congratulations! Your corporate email has been selected for a limited-time wellness rebate. Reply with your payroll bank code before midnight to claim.',
    isPhish: false,
  },
  {
    id: 'spam-2',
    from: 'Metro Prime Properties <sales@skylinecondo-deals.co>',
    subject: 'BGC Pre-Selling Loft Units — 0% Downpayment for Tech Staff',
    time: 'Yesterday',
    body: 'Exclusive corporate discount for IT & Operations employees near BGC and Makati. Reserve your showroom slot this weekend with zero reservation fee.',
    isPhish: false,
  },
  {
    id: 'spam-3',
    from: 'Cloud Billing Notice <billing@storage-renew-alert.org>',
    subject: 'Invoice #88412 Overdue — Enterprise Drive Quota Exceeded',
    time: 'Tue',
    body: 'Your cloud backup quota is 99.8% full. Immediate settlement is required to avoid automatic archival of shared workspace directories.',
    isPhish: false,
  },
];

type PrionTab = 'tickets' | 'mail' | 'notifications' | 'admin' | 'security';
type MailFolder = 'inbox' | 'sent' | 'outbox' | 'spam';

interface PrionMailDisplayItem {
  id: string;
  from: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  time: string;
  body: string;
  isPhish: boolean;
  isIly: boolean;
  sharedByName?: string;
  originalFromName?: string;
  originalFromEmail?: string;
  toLabel: string;
  isSending?: boolean;
}

export default function PrionPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const syncState = useSyncState();
  const simNow = useSimulatedNow(1000);

  const fromPhish = searchParams.get('fromPhish') === '1';
  const [account, setAccount] = useState<AppAccount | null>(() => {
    const saved = loadPrionAccount();
    if (saved) return saved;
    if (fromPhish) return deriveAccountFromEmail('paolo@prion.inc');
    return null;
  });
  const [loginEmail, setLoginEmail] = useState(() => loadPrionAccount()?.email || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [activeTab, setActiveTab] = useState<PrionTab>(fromPhish ? 'notifications' : 'tickets');
  const loggedIn = Boolean(account);

  const [tickets, setTickets] = useState<HelpdeskTicket[]>(() =>
    buildInitialTickets(getSimulatedTimestamp(syncState.events.simulatedTime)),
  );
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketFilter, setTicketFilter] = useState<'all' | 'open' | 'critical' | 'resolved'>('all');
  const [ticketSearch, setTicketSearch] = useState<string>('');
  const [localFloodOverride, setLocalFloodOverride] = useState<boolean>(false);
  const [queueSurgeAlert, setQueueSurgeAlert] = useState<boolean>(false);

  const [mailFolder, setMailFolder] = useState<MailFolder>('inbox');
  const [outboxItems, setOutboxItems] = useState<PrionMailDisplayItem[]>([]);
  const [selectedMailId, setSelectedMailId] = useState<string>('mail-1');
  const [shareModalMailId, setShareModalMailId] = useState<string | null>(null);
  const [shareChannel, setShareChannel] = useState<'email' | 'messenger'>('email');
  const [customShareEmail, setCustomShareEmail] = useState('');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [sharingBusy, setSharingBusy] = useState(false);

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
  const seenPrionMailIdsRef = useRef<Set<string>>(new Set(Object.keys(syncState.prionMails || {})));
  const mailNotifArmedRef = useRef<boolean>(false);
  const ticketCounterRef = useRef<number>(INITIAL_TICKET_COUNT);
  const nextTicketNumRef = useRef<number>(4017);
  const ambientTimerRef = useRef<number | null>(null);
  const ambientDeliveredRef = useRef<number>(0);
  const floodTimerRef = useRef<number | null>(null);
  const floodStepRef = useRef<number>(0);
  const floodAddedRef = useRef<number>(0);
  const floodNotifPhaseRef = useRef<number>(0);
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
      if (selectedTicketId) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space' && activeTab === 'tickets') {
        e.preventDefault();
        setLocalFloodOverride((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loggedIn, activeTab, selectedTicketId]);

  useEffect(() => {
    const baseMs = getSimulatedTimestamp(syncState.events.simulatedTime);
    setTickets((prev) => {
      if (prev.length === INITIAL_TICKET_COUNT && prev.every((t) => INITIAL_TICKET_IDS.has(t.id))) {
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
      if (ambientTimerRef.current !== null) {
        window.clearTimeout(ambientTimerRef.current);
        ambientTimerRef.current = null;
      }
      if (floodTimerRef.current !== null) {
        window.clearTimeout(floodTimerRef.current);
        floodTimerRef.current = null;
      }
      setLocalFloodOverride(false);
      setQueueSurgeAlert(false);
      ambientDeliveredRef.current = 0;
      floodStepRef.current = 0;
      floodAddedRef.current = 0;
      floodNotifPhaseRef.current = 0;
      ticketCounterRef.current = INITIAL_TICKET_COUNT;
      nextTicketNumRef.current = 4017;
      setSelectedTicketId(null);
      setTicketFilter('all');
      setTicketSearch('');
      setTickets(buildInitialTickets(getSimulatedTimestamp(syncState.events.simulatedTime)));
    }
  }, [syncState.events.botFlood.updatedAt, syncState.events.botFlood.active, syncState.events.simulatedTime]);

  useEffect(() => {
    if (!loggedIn || floodActive) {
      if (ambientTimerRef.current !== null) {
        window.clearTimeout(ambientTimerRef.current);
        ambientTimerRef.current = null;
      }
      return;
    }

    if (ticketCounterRef.current >= 24) return;

    let cancelled = false;

    const scheduleAmbient = () => {
      if (cancelled || ticketCounterRef.current >= 24) return;
      const isFirst = ambientDeliveredRef.current === 0;
      const delayMs = isFirst
        ? Math.round(4800 + Math.random() * 1400)
        : Math.round(14000 + Math.random() * 12000);

      ambientTimerRef.current = window.setTimeout(() => {
        if (cancelled || ticketCounterRef.current >= 24) return;
        const ticketNum = nextTicketNumRef.current++;
        const nextTicket = createAmbientTicket(ticketNum, getSimulatedTimestamp());
        ticketCounterRef.current += 1;
        ambientDeliveredRef.current += 1;
        setTickets((prev) => [nextTicket, ...prev].slice(0, MAX_BOT_FLOOD_TICKETS));
        scheduleAmbient();
      }, delayMs);
    };

    scheduleAmbient();

    return () => {
      cancelled = true;
      if (ambientTimerRef.current !== null) {
        window.clearTimeout(ambientTimerRef.current);
        ambientTimerRef.current = null;
      }
    };
  }, [loggedIn, floodActive]);

  useEffect(() => {
    if (!floodActive) {
      if (floodTimerRef.current !== null) {
        window.clearTimeout(floodTimerRef.current);
        floodTimerRef.current = null;
      }
      floodStepRef.current = 0;
      return;
    }

    if (ticketCounterRef.current >= MAX_BOT_FLOOD_TICKETS) {
      setLocalFloodOverride(false);
      if (syncState.events.botFlood.active) {
        syncActions.setBotFlood(false, MAX_BOT_FLOOD_TICKETS);
      }
      return;
    }

    let cancelled = false;

    const scheduleNextWave = () => {
      if (cancelled) return;
      const currentTotal = ticketCounterRef.current;
      const remaining = MAX_BOT_FLOOD_TICKETS - currentTotal;
      if (remaining <= 0) {
        setLocalFloodOverride(false);
        if (syncState.events.botFlood.active) {
          syncActions.setBotFlood(false, MAX_BOT_FLOOD_TICKETS);
        }
        return;
      }

      const step = floodStepRef.current;
      const jitter = 0.9 + Math.random() * 0.2;
      const delayMs = Math.max(190, Math.round(5000 * Math.pow(0.75, step) * jitter));

      let wave: 1 | 2 | 3 = 1;
      let plannedBatch = 1;

      if (step < 4) {
        wave = 1;
        plannedBatch = 1;
      } else if (step < 9) {
        wave = 2;
        plannedBatch = step >= 7 ? 2 : Math.random() < 0.4 ? 2 : 1;
      } else {
        wave = 3;
        plannedBatch = 2 + Math.floor(Math.random() * 3);
      }

      floodTimerRef.current = window.setTimeout(() => {
        if (cancelled) return;
        const left = MAX_BOT_FLOOD_TICKETS - ticketCounterRef.current;
        if (left <= 0) {
          setLocalFloodOverride(false);
          if (syncState.events.botFlood.active) {
            syncActions.setBotFlood(false, MAX_BOT_FLOOD_TICKETS);
          }
          return;
        }

        const batchSize = Math.min(left, plannedBatch);
        const baseNow = getSimulatedTimestamp();
        const newRows: HelpdeskTicket[] = [];

        for (let i = 0; i < batchSize; i++) {
          const ticketNum = nextTicketNumRef.current++;
          newRows.push(createFloodTicket(ticketNum, baseNow + i * 100, wave));
        }

        floodStepRef.current += 1;
        floodAddedRef.current += batchSize;
        ticketCounterRef.current += batchSize;
        const addedAfter = floodAddedRef.current;
        const nowStr = new Date(baseNow).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });

        setTickets((prev) => [...newRows.reverse(), ...prev].slice(0, MAX_BOT_FLOOD_TICKETS));

        if (addedAfter >= 5 && floodNotifPhaseRef.current < 1) {
          floodNotifPhaseRef.current = 1;
          setQueueSurgeAlert(true);
          setNotifications((prev) => [
            {
              id: `flood_warn_${Date.now()}`,
              title: 'High Ticket Volume',
              body: 'Elevated helpdesk activity across corporate departments.',
              severity: 'warning',
              time: nowStr,
            },
            ...prev,
          ]);
        }

        if (addedAfter >= 22 && floodNotifPhaseRef.current < 2) {
          floodNotifPhaseRef.current = 2;
          setQueueSurgeAlert(true);
          setNotifications((prev) => [
            {
              id: `flood_crit_${Date.now()}`,
              title: 'Automated Flood Signature Detected',
              body: 'Ingress monitor flagged repetitive proxy requests targeting Helpdesk API.',
              severity: 'critical',
              time: nowStr,
            },
            ...prev,
          ]);
          fireOsNotification({
            app: 'PRION Inc.',
            title: 'High Ticket Volume — Flood Signature',
            body: 'Ingress monitor flagged automated helpdesk queue saturation.',
            variant: 'urgent',
            onClick: () => setActiveTab('tickets'),
          });
        }

        if (ticketCounterRef.current >= MAX_BOT_FLOOD_TICKETS) {
          setLocalFloodOverride(false);
          if (syncState.events.botFlood.active) {
            syncActions.setBotFlood(false, MAX_BOT_FLOOD_TICKETS);
          }
          return;
        }

        scheduleNextWave();
      }, delayMs);
    };

    scheduleNextWave();

    return () => {
      cancelled = true;
      if (floodTimerRef.current !== null) {
        window.clearTimeout(floodTimerRef.current);
        floodTimerRef.current = null;
      }
    };
  }, [floodActive, syncState.events.botFlood.active]);

  useEffect(() => {
    const tid = window.setTimeout(() => {
      seenPrionMailIdsRef.current = new Set(Object.keys(syncState.prionMails || {}));
      mailNotifArmedRef.current = true;
    }, 550);
    return () => window.clearTimeout(tid);
  }, []);

  useEffect(() => {
    if (!account) return;
    const allSynced = Object.values(syncState.prionMails || {}).sort((a, b) => a.timestamp - b.timestamp);
    if (!mailNotifArmedRef.current) {
      allSynced.forEach((m) => seenPrionMailIdsRef.current.add(m.id));
      return;
    }

    const incoming = allSynced.filter((m) => {
      if (seenPrionMailIdsRef.current.has(m.id)) return false;
      seenPrionMailIdsRef.current.add(m.id);
      const addressedToMe = m.toEmail === 'everyone' || emailsMatchAccount(m.toEmail, account);
      const sentByMe =
        Boolean(m.sharedByEmail && emailsMatchAccount(m.sharedByEmail, account)) ||
        (!m.isIly && emailsMatchAccount(m.fromEmail, account));
      return addressedToMe && !sentByMe;
    });

    if (incoming.length === 0) return;
    const latest = incoming[incoming.length - 1];
    setSelectedMailId(latest.id);
    fireOsNotification({
      app: 'PRION Inc.',
      title: `New Email — ${latest.fromName}`,
      body: latest.subject,
      variant: 'default',
      onClick: () => {
        setActiveTab('mail');
        setSelectedMailId(latest.id);
      },
    });
  }, [syncState.prionMails, account]);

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
          setAccount((prev) => prev || deriveAccountFromEmail(loginEmail || 'paolo@prion.inc'));
          setActiveTab('mail');
          setSelectedMailId('mail-phish');
        },
      });
    }
  }, [syncState.events.phishEmailSent, loginEmail]);

  useEffect(() => {
    const triggeredAt = syncState.events.victimLockout.triggeredAt;
    if (syncState.events.victimLockout.active && triggeredAt > 0 && triggeredAt !== lastLockoutRef.current) {
      lastLockoutRef.current = triggeredAt;
      setAccount((prev) => prev || deriveAccountFromEmail(loginEmail || 'paolo@prion.inc'));
      runLockoutSequence();
    } else if (!syncState.events.victimLockout.active && sessionLockedOverlay) {
      setSessionLockedOverlay(false);
    }
  }, [syncState.events.victimLockout, runLockoutSequence, sessionLockedOverlay, loginEmail]);

  useEffect(() => {
    if (!fromPhish) return;
    const tid = window.setTimeout(() => {
      runLockoutSequence();
    }, 3000);
    return () => window.clearTimeout(tid);
  }, [fromPhish, runLockoutSequence]);

  const inboxItems = useMemo<PrionMailDisplayItem[]>(() => {
    const baseMs = getSimulatedTimestamp(syncState.events.simulatedTime);
    const routine: PrionMailDisplayItem[] = ROUTINE_EMAILS.map((m, idx) => ({
      ...m,
      time:
        idx === 0
          ? new Date(baseMs - 85 * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : m.time,
      fromName: m.from.split('<')[0].trim(),
      fromEmail: m.from.match(/<([^>]+)>/)?.[1] || 'hr@prion.inc',
      isIly: false,
      toLabel: account ? `${account.name} <${account.email}>` : 'All Staff',
    }));

    const syncedVisible: PrionMailDisplayItem[] = Object.values(syncState.prionMails || {})
      .filter((m) => {
        if (!account) return false;
        const sentByMe = Boolean(m.sharedByEmail && emailsMatchAccount(m.sharedByEmail, account));
        if (sentByMe) return false;
        if (m.toEmail === 'everyone') return true;
        return emailsMatchAccount(m.toEmail, account);
      })
      .sort((a, b) => b.timestamp - a.timestamp)
      .map((m) => ({
        id: m.id,
        from: `${m.fromName} <${m.fromEmail}>`,
        fromName: m.fromName,
        fromEmail: m.fromEmail,
        subject: m.subject,
        time: new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        body: m.body,
        isPhish: false,
        isIly: Boolean(m.isIly),
        sharedByName: m.sharedByName,
        originalFromName: m.originalFromName,
        originalFromEmail: m.originalFromEmail,
        toLabel: m.toLabel,
      }));

    const phishList: PrionMailDisplayItem[] = syncState.events.phishEmailSent.active
      ? [
          {
            id: 'mail-phish',
            from: 'Paolo – IT Intern <paolo.it@prion.inc>',
            fromName: 'Paolo – IT Intern',
            fromEmail: 'paolo.it@prion.inc',
            subject: '[URGENT] Mandatory System Security Re-Verification — Login Required Within 1 Hour',
            time: new Date(baseMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            body: 'All PRION Inc. staff and interns are required to re-verify their corporate SSO session immediately following today’s security patch. Accounts not verified within 60 minutes will be temporarily suspended from workplace systems.',
            isPhish: true,
            isIly: false,
            toLabel: 'All PRION Staff',
          },
        ]
      : [];

    return [...syncedVisible, ...phishList, ...routine];
  }, [syncState.events.phishEmailSent.active, syncState.events.simulatedTime, syncState.prionMails, account]);

  const sentItems = useMemo<PrionMailDisplayItem[]>(() => {
    if (!account) return [];
    const baseMs = getSimulatedTimestamp(syncState.events.simulatedTime);
    const syncedSent: PrionMailDisplayItem[] = Object.values(syncState.prionMails || {})
      .filter(
        (m) =>
          emailsMatchAccount(m.fromEmail, account) ||
          Boolean(m.sharedByEmail && emailsMatchAccount(m.sharedByEmail, account)),
      )
      .sort((a, b) => b.timestamp - a.timestamp)
      .map((m) => ({
        id: `sent_${m.id}`,
        from: `${m.fromName} <${m.fromEmail}>`,
        fromName: m.fromName,
        fromEmail: m.fromEmail,
        subject: m.subject,
        time: new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        body: m.body,
        isPhish: false,
        isIly: Boolean(m.isIly),
        sharedByName: m.sharedByName,
        originalFromName: m.originalFromName,
        originalFromEmail: m.originalFromEmail,
        toLabel: m.toLabel,
      }));

    const phishSent: PrionMailDisplayItem[] =
      syncState.events.phishEmailSent.active && account.isPaolo
        ? [
            {
              id: 'sent-mail-phish',
              from: 'Paolo – IT Intern <paolo.it@prion.inc>',
              fromName: 'Paolo – IT Intern',
              fromEmail: 'paolo.it@prion.inc',
              subject: '[URGENT] Mandatory System Security Re-Verification — Login Required Within 1 Hour',
              time: new Date(baseMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              body: 'All PRION Inc. staff and interns are required to re-verify their corporate SSO session immediately following today’s security patch. Accounts not verified within 60 minutes will be temporarily suspended from workplace systems.',
              isPhish: true,
              isIly: false,
              toLabel: 'All PRION Staff (142 recipients)',
            },
          ]
        : [];

    return [...syncedSent, ...phishSent];
  }, [account, syncState.prionMails, syncState.events.phishEmailSent.active, syncState.events.simulatedTime]);

  const spamItems = useMemo<PrionMailDisplayItem[]>(() => {
    return SPAM_EMAILS.map((m) => ({
      ...m,
      fromName: m.from.split('<')[0].trim(),
      fromEmail: m.from.match(/<([^>]+)>/)?.[1] || 'promo@external.net',
      isIly: false,
      toLabel: account ? `${account.name} <${account.email}>` : 'All Staff',
    }));
  }, [account]);

  const mailItems = useMemo<PrionMailDisplayItem[]>(() => {
    if (mailFolder === 'sent') return sentItems;
    if (mailFolder === 'outbox') return outboxItems;
    if (mailFolder === 'spam') return spamItems;
    return inboxItems;
  }, [mailFolder, inboxItems, sentItems, outboxItems, spamItems]);

  const allShareableMails = useMemo<PrionMailDisplayItem[]>(
    () => [...inboxItems, ...sentItems, ...outboxItems, ...spamItems],
    [inboxItems, sentItems, outboxItems, spamItems],
  );

  const activeMail = mailItems.find((m) => m.id === selectedMailId) || mailItems[0] || null;
  const shareModalMail = allShareableMails.find((m) => m.id === shareModalMailId) || null;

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

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || null,
    [tickets, selectedTicketId],
  );

  const ticketMetrics = useMemo(() => {
    let open = 0;
    let critical = 0;
    let resolved = 0;
    for (const t of tickets) {
      if (t.status === 'Resolved') {
        resolved += 1;
      } else {
        open += 1;
      }
      if (t.priority === 'CRITICAL') {
        critical += 1;
      }
    }
    return { total: tickets.length, open, critical, resolved };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim().toLowerCase();
    return tickets.filter((t) => {
      if (ticketFilter === 'open' && t.status === 'Resolved') return false;
      if (ticketFilter === 'critical' && t.priority !== 'CRITICAL') return false;
      if (ticketFilter === 'resolved' && t.status !== 'Resolved') return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.requester.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.affectedService.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [tickets, ticketFilter, ticketSearch]);

  const handleUpdateTicketStatus = useCallback(
    (ticketId: string, status: TicketStatus) => {
      const actorName = account?.name || 'Staff User';
      const timeStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          return {
            ...t,
            status,
            assignee: t.assignee === 'Unassigned' ? actorName : t.assignee,
            workNotes: [
              ...t.workNotes,
              {
                id: `${ticketId}-st-${Date.now()}`,
                author: actorName,
                role: 'IT Operations Desk',
                time: timeStr,
                body: `Updated ticket status to ${status}.`,
                kind: 'tech',
              },
            ],
          };
        }),
      );
    },
    [account],
  );

  const handleAssignTicketToMe = useCallback(
    (ticketId: string) => {
      const actorName = account?.name || 'Staff User';
      const timeStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          return {
            ...t,
            assignee: actorName,
            workNotes: [
              ...t.workNotes,
              {
                id: `${ticketId}-as-${Date.now()}`,
                author: actorName,
                role: 'IT Operations Desk',
                time: timeStr,
                body: 'Claimed ticket assignment from IT Operations queue.',
                kind: 'tech',
              },
            ],
          };
        }),
      );
    },
    [account],
  );

  const handleAddTicketNote = useCallback(
    (ticketId: string, body: string) => {
      const actorName = account?.name || 'Staff User';
      const timeStr = new Date(getSimulatedTimestamp()).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          return {
            ...t,
            workNotes: [
              ...t.workNotes,
              {
                id: `${ticketId}-wn-${Date.now()}`,
                author: actorName,
                role: 'IT Operations Desk',
                time: timeStr,
                body,
                kind: 'tech',
              },
            ],
          };
        }),
      );
    },
    [account],
  );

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

  const handleOpenShareModal = (mailId: string) => {
    setShareModalMailId(mailId);
    setShareChannel('email');
    setCustomShareEmail('');
    setShareFeedback(null);
  };

  const handleShareViaEmail = async (target: 'everyone' | string) => {
    if (!account || !shareModalMail || sharingBusy) return;
    const isEveryone = target === 'everyone';
    const resolvedEmail = isEveryone ? 'everyone' : normalizeEmailInput(target);
    if (!resolvedEmail) return;
    const recipient = isEveryone ? null : deriveAccountFromEmail(resolvedEmail);

    const fwdSubject = shareModalMail.subject.startsWith('Fwd:')
      ? shareModalMail.subject
      : `Fwd: ${shareModalMail.subject}`;
    const toLabel = isEveryone ? 'Everyone (All PRION Staff)' : `${recipient?.name} <${resolvedEmail}>`;
    const queuedId = `outbox_${Date.now()}`;
    const queuedItem: PrionMailDisplayItem = {
      id: queuedId,
      from: `${account.name} <${account.email}>`,
      fromName: account.name,
      fromEmail: account.email,
      subject: fwdSubject,
      time: new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      body: shareModalMail.body,
      isPhish: false,
      isIly: shareModalMail.isIly,
      sharedByName: account.name,
      originalFromName: shareModalMail.originalFromName || shareModalMail.fromName,
      originalFromEmail: shareModalMail.originalFromEmail || shareModalMail.fromEmail,
      toLabel,
      isSending: true,
    };

    setOutboxItems((prev) => [queuedItem, ...prev]);
    setSharingBusy(true);
    try {
      await syncActions.sendPrionMail({
        fromName: account.name,
        fromEmail: account.email,
        toEmail: resolvedEmail,
        toLabel,
        subject: fwdSubject,
        body: shareModalMail.body,
        sharedByName: account.name,
        sharedByEmail: account.email,
        originalFromName: shareModalMail.originalFromName || shareModalMail.fromName,
        originalFromEmail: shareModalMail.originalFromEmail || shareModalMail.fromEmail,
        isIly: shareModalMail.isIly,
      });
      setShareFeedback(
        isEveryone
          ? `Shared via PRION Email as ${account.name} to Everyone (All PRION Staff)`
          : `Shared via PRION Email as ${account.name} to ${resolvedEmail}`,
      );
      setCustomShareEmail('');
    } finally {
      setSharingBusy(false);
      window.setTimeout(() => {
        setOutboxItems((prev) => prev.filter((item) => item.id !== queuedId));
      }, 1200);
    }
  };

  const handleShareViaMessenger = async (targetThread: 'staffGc' | 'coworker1') => {
    if (!account || !shareModalMail || sharingBusy) return;
    setSharingBusy(true);
    try {
      const origSender = shareModalMail.originalFromName || shareModalMail.fromName;
      const shareText = `[Shared Email from ${origSender} — "${shareModalMail.subject}"]\n${shareModalMail.body}`;
      await syncActions.sendFaceboolMessage(
        targetThread,
        account.isPaolo ? 'paolo' : 'other',
        account.name,
        shareText,
      );
      setShareFeedback(
        targetThread === 'staffGc'
          ? `Shared to Facebool Messenger (Everyone · All Staff GC) as ${account.name}`
          : `Shared to Facebool Messenger (Coworker Chat) as ${account.name}`,
      );
    } finally {
      setSharingBusy(false);
    }
  };

  const handlePrionSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeEmailInput(loginEmail);
    if (!cleaned) return;
    const nextAcc = deriveAccountFromEmail(cleaned);
    savePrionAccount(nextAcc);
    setAccount(nextAcc);
    setLoginEmail(nextAcc.email);
    setLoginPassword('');
  };

  const handlePrionLogout = () => {
    clearPrionAccount();
    setAccount(null);
    setLoginPassword('');
    setShareModalMailId(null);
  };

  if (!loggedIn || !account) {
    const previewAcc = loginEmail.trim() ? deriveAccountFromEmail(loginEmail) : null;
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

          <form onSubmit={handlePrionSignIn} className="p-7 space-y-5">
            <div>
              <h2 className="text-xl font-display font-bold text-slate-900">Workplace Sign In</h2>
              <p className="text-sm text-slate-600 mt-1">
                Sign in with your PRION corporate email to open your personal workspace.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Corporate Email</label>
                <input
                  type="text"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="e.g. paolo@prion.inc or chris@prion.inc"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f2942] focus:ring-2 focus:ring-[#0f2942]/15"
                />
                {previewAcc && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    Signing in as <span className="font-semibold text-slate-800">{previewAcc.name}</span> ({previewAcc.email})
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Password</label>
                <input
                  type="password"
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

  const unreadMailCount =
    (syncState.events.phishEmailSent.active ? 1 : 0) +
    inboxItems.filter((m) => m.isIly || Boolean(m.sharedByName)).length;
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
                { id: 'tickets', label: 'Tickets', icon: Ticket, badge: queueSurgeAlert ? ticketMetrics.open : 0 },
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

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden lg:inline font-mono text-xs text-sky-200/80 tabular-nums whitespace-nowrap">
              {simNow.toLocaleDateString([], { month: 'short', day: 'numeric' })} · {simNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            <NotificationPermissionIcon dark />
            <div className="hidden sm:flex items-center gap-2 pl-1">
              <div className={`w-7 h-7 rounded-full ${account.avatarBg} text-white text-xs font-bold flex items-center justify-center shrink-0`}>
                {account.initials}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-bold text-white whitespace-nowrap">{account.name}</p>
                <p className="text-[11px] font-mono text-sky-200/80 whitespace-nowrap">{account.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handlePrionLogout}
              title="Log out / Switch account"
              aria-label="Log out"
              className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'tickets' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-display font-bold text-slate-900">IT Support Queue</h2>
                <p className="text-sm text-slate-600">
                  Live corporate service tickets · Assigned to IT Operations Desk · Click any ticket to inspect
                </p>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5">
                  <span className="text-slate-500">Open Tickets: </span>
                  <span
                    className={`font-mono text-lg font-extrabold tabular-nums ${
                      queueSurgeAlert ? 'text-red-600' : 'text-[#0f2942]'
                    }`}
                  >
                    {ticketMetrics.open}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex flex-wrap items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
                {(
                  [
                    { id: 'all', label: 'All', count: ticketMetrics.total },
                    { id: 'open', label: 'Open', count: ticketMetrics.open },
                    { id: 'critical', label: 'Critical', count: ticketMetrics.critical },
                    { id: 'resolved', label: 'Resolved', count: ticketMetrics.resolved },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTicketFilter(f.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      ticketFilter === f.id
                        ? 'bg-[#0f2942] text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span>{f.label}</span>
                    <span
                      className={`font-mono tabular-nums ${
                        ticketFilter === f.id ? 'text-sky-200' : 'text-slate-400'
                      }`}
                    >
                      {f.count}
                    </span>
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  placeholder="Search ID, subject, department..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f2942]"
                />
              </div>
            </div>

            <div className="md:hidden space-y-2.5">
              {filteredTickets.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                  No tickets match the current filter.
                </div>
              ) : (
                filteredTickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTicketId(t.id)}
                    className={`w-full text-left rounded-xl border p-4 transition-colors active:scale-[0.99] ${
                      t.status === 'Resolved'
                        ? 'bg-slate-50 border-slate-200 opacity-75'
                        : t.priority === 'CRITICAL'
                          ? 'bg-red-50/70 border-red-200 hover:bg-red-50'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-extrabold text-[#0f2942] tabular-nums">
                          {t.id}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">· {t.status}</span>
                      </div>
                      <span
                        className={`text-xs font-extrabold shrink-0 ${
                          t.priority === 'CRITICAL'
                            ? 'text-red-600'
                            : t.priority === 'High'
                              ? 'text-amber-600'
                              : 'text-slate-600'
                        }`}
                      >
                        {t.priority}
                      </span>
                    </div>

                    <p className="font-semibold text-[15px] text-slate-900 mt-1.5 leading-snug">
                      {t.subject}
                    </p>

                    <div className="flex items-center justify-between gap-2 mt-2.5 text-xs text-slate-500">
                      <span className="truncate">
                        {t.requester} · {t.affectedService}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                        {t.time}
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3.5 px-4">Ticket ID</th>
                      <th className="py-3.5 px-4">Incident Subject</th>
                      <th className="py-3.5 px-4">Requester</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Priority</th>
                      <th className="py-3.5 px-4 text-right">Logged</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[15px]">
                    {filteredTickets.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 px-4 text-center text-sm text-slate-500">
                          No tickets match the current filter.
                        </td>
                      </tr>
                    ) : (
                      filteredTickets.map((t) => (
                        <tr
                          key={t.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedTicketId(t.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedTicketId(t.id);
                            }
                          }}
                          className={`group cursor-pointer transition-colors focus:outline-none focus:bg-sky-50 ${
                            t.status === 'Resolved'
                              ? 'bg-slate-50/70 text-slate-500 hover:bg-slate-100/70'
                              : t.priority === 'CRITICAL'
                                ? 'bg-red-50/70 hover:bg-red-100/70'
                                : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3.5 px-4 font-mono text-sm font-bold text-[#0f2942] whitespace-nowrap tabular-nums">
                            {t.id}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-slate-900 group-hover:text-[#0f2942] leading-snug">
                              {t.subject}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {t.category} · {t.affectedService} · <span className="font-mono">{t.workstationId}</span>
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-sm text-slate-600 whitespace-nowrap">
                            {t.requester}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-block text-xs font-bold px-2 py-0.5 rounded border ${
                                t.status === 'Escalated'
                                  ? 'bg-red-600 text-white border-red-600'
                                  : t.status === 'In Progress'
                                    ? 'bg-sky-50 text-sky-800 border-sky-200'
                                    : t.status === 'Resolved'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>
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
                            <span className="inline-flex items-center justify-end gap-2">
                              <span>{t.time}</span>
                              <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#0f2942] transition-colors" />
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'mail' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'inbox', label: 'Inbox', icon: Inbox, count: inboxItems.length },
                  { id: 'sent', label: 'Sent', icon: Send, count: sentItems.length },
                  { id: 'outbox', label: 'Outbox', icon: Clock, count: outboxItems.length },
                  { id: 'spam', label: 'Spam', icon: ShieldAlert, count: spamItems.length },
                ] as const
              ).map((folder) => {
                const FolderIcon = folder.icon;
                const isSelected = mailFolder === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setMailFolder(folder.id)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#0f2942] text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <FolderIcon className="w-4 h-4 shrink-0" />
                    <span>{folder.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums ${
                        isSelected ? 'bg-white/15 text-sky-100' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {folder.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-display font-bold text-slate-900 min-w-0">
                    <Inbox className="w-4 h-4 text-[#0f2942] shrink-0" />
                    <span className="truncate">
                      {account.name}&apos;s{' '}
                      {mailFolder === 'inbox'
                        ? 'Inbox'
                        : mailFolder === 'sent'
                          ? 'Sent'
                          : mailFolder === 'outbox'
                            ? 'Outbox'
                            : 'Spam'}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                    {mailItems.length} {mailItems.length === 1 ? 'message' : 'messages'}
                  </span>
                </div>
                {mailItems.length === 0 ? (
                  <div className="p-10 text-center space-y-1.5">
                    <p className="text-sm font-semibold text-slate-700">
                      {mailFolder === 'outbox'
                        ? 'No messages queued in Outbox'
                        : mailFolder === 'sent'
                          ? 'No sent messages yet'
                          : 'Folder is empty'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {mailFolder === 'outbox'
                        ? 'Outgoing forwards and messages pass through here while dispatching.'
                        : mailFolder === 'sent'
                          ? 'Emails sent or forwarded from your corporate account appear here.'
                          : 'No messages to display.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {mailItems.map((mail) => (
                      <div
                        key={mail.id}
                        className={`flex items-start gap-2 p-4 transition-colors ${
                          activeMail?.id === mail.id
                            ? 'bg-sky-50'
                            : mail.isIly
                              ? 'bg-rose-50/70 hover:bg-rose-50'
                              : mail.isPhish
                                ? 'bg-amber-50/70 hover:bg-amber-50'
                                : 'hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedMailId(mail.id)}
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-sm truncate inline-flex items-center gap-1.5 ${
                                mail.isIly || mail.isPhish ? 'font-extrabold text-[#0f2942]' : 'font-semibold text-slate-800'
                              }`}
                            >
                              {mail.isIly && <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0 fill-rose-500" />}
                              <span className="truncate">
                                {mailFolder === 'sent' || mailFolder === 'outbox'
                                  ? `To: ${mail.toLabel}`
                                  : mail.fromName}
                              </span>
                            </span>
                            <span className="text-xs font-mono text-slate-500 shrink-0 tabular-nums">
                              {mail.isSending ? 'Sending...' : mail.time}
                            </span>
                          </div>
                          <p
                            className={`text-sm mt-1 line-clamp-2 ${
                              mail.isIly
                                ? 'font-bold text-rose-700'
                                : mail.isPhish
                                  ? 'font-bold text-red-700'
                                  : 'text-slate-700'
                            }`}
                          >
                            {mail.subject}
                          </p>
                          {mail.sharedByName && (
                            <p className="text-[11px] text-slate-500 mt-1">
                              Shared by {mail.sharedByName} → {mail.toLabel}
                            </p>
                          )}
                        </button>

                        {(mail.isIly || mail.isPhish) && mailFolder !== 'outbox' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMailId(mail.id);
                              handleOpenShareModal(mail.id);
                            }}
                            title="Share email"
                            aria-label={`Share ${mail.subject}`}
                            className="shrink-0 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#0f2942] hover:bg-[#163a5c] text-white text-xs font-bold inline-flex items-center gap-1 transition-colors"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Share</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                {!activeMail ? (
                  <div className="min-h-[260px] flex flex-col items-center justify-center text-center text-slate-500">
                    <Mail className="w-8 h-8 text-slate-300 mb-2" />
                    <p className="text-sm font-semibold text-slate-700">No message selected</p>
                    <p className="text-xs text-slate-500 mt-1">Select a message from the list to read it.</p>
                  </div>
                ) : (
                  <>
                    <div className="border-b border-slate-200 pb-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          {activeMail.isPhish && (
                            <p className="text-xs font-extrabold text-red-600 tracking-wide">
                              HIGH PRIORITY • INTERNAL IT SECURITY NOTICE
                            </p>
                          )}
                          {activeMail.isIly && (
                            <p className="text-xs font-extrabold text-rose-600 tracking-wide inline-flex items-center gap-1.5">
                              <Heart className="w-3.5 h-3.5 fill-rose-500" />
                              <span>
                                {activeMail.sharedByName
                                  ? `FORWARDED BY ${activeMail.sharedByName.toUpperCase()} · ${activeMail.toLabel.toUpperCase()}`
                                  : 'PERSONAL MESSAGE • PRION CORPORATE MAIL'}
                              </span>
                            </p>
                          )}
                          {mailFolder === 'spam' && (
                            <p className="text-xs font-extrabold text-amber-600 tracking-wide">
                              FLAGGED AS SPAM • EXTERNAL SENDER
                            </p>
                          )}
                          <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 leading-snug">
                            {activeMail.subject}
                          </h2>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenShareModal(activeMail.id)}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163a5c] text-white text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-xs transition-colors"
                        >
                          <Share2 className="w-4 h-4" />
                          <span>Share</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                        <div>
                          <p className="font-semibold text-slate-800">{activeMail.from}</p>
                          <p className="text-xs text-slate-500">To: {activeMail.toLabel}</p>
                          {activeMail.originalFromName && activeMail.sharedByName && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              Original sender: {activeMail.originalFromName} &lt;{activeMail.originalFromEmail}&gt;
                            </p>
                          )}
                        </div>
                        <span className="font-mono text-xs tabular-nums">
                          {activeMail.isSending ? 'Queued in Outbox...' : activeMail.time}
                        </span>
                      </div>
                    </div>

                    <div className="text-base text-slate-800 leading-relaxed space-y-4">
                      <div className="whitespace-pre-wrap break-words">
                        {activeMail.body.split(/(https?:\/\/\S+)/g).map((part, idx) =>
                          part.startsWith('http://') || part.startsWith('https://') ? (
                            <button
                              key={idx}
                              type="button"
                              onClick={() =>
                                navigate(
                                  part.includes('love-letter-for-you') || activeMail.isIly
                                    ? '/ily-link'
                                    : '/phish',
                                )
                              }
                              className="text-blue-600 hover:text-blue-800 underline font-mono text-sm break-all text-left"
                            >
                              {part}
                            </button>
                          ) : (
                            <span key={idx}>{part}</span>
                          ),
                        )}
                      </div>

                      {activeMail.isIly && activeMail.body.includes(PRION_ILY_LINK) && (
                        <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-rose-700">ATTACHED LINK</p>
                            <p className="text-xs font-mono text-slate-600 truncate mt-0.5">{PRION_ILY_LINK}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('/ily-link')}
                            className="min-h-[40px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 transition-colors"
                          >
                            Open Link
                          </button>
                        </div>
                      )}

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
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {shareModalMail && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-slate-900">
              <div className="px-5 py-4 bg-[#0f2942] text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Share2 className="w-4 h-4 text-sky-300 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-base font-display font-bold truncate">Share Email</h3>
                    <p className="text-xs text-sky-200 truncate">
                      Sharing as {account.name} ({account.email})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShareModalMailId(null)}
                  aria-label="Close share modal"
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                  <p className="text-xs font-bold text-slate-900 truncate">{shareModalMail.subject}</p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">From {shareModalMail.from}</p>
                </div>

                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setShareChannel('email');
                      setShareFeedback(null);
                    }}
                    className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      shareChannel === 'email'
                        ? 'bg-white text-[#0f2942] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Mail className="w-4 h-4" />
                    <span>PRION Email</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShareChannel('messenger');
                      setShareFeedback(null);
                    }}
                    className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      shareChannel === 'messenger'
                        ? 'bg-[#1877f2] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Facebool Messenger</span>
                  </button>
                </div>

                {shareChannel === 'email' ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={sharingBusy}
                      onClick={() => void handleShareViaEmail('everyone')}
                      className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-left flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                          <Users className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold">Everyone</p>
                          <p className="text-xs text-rose-100 truncate">Forward to all PRION staff (142 employees)</p>
                        </div>
                      </div>
                      <Send className="w-4 h-4 shrink-0" />
                    </button>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleShareViaEmail(customShareEmail);
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={customShareEmail}
                        onChange={(e) => setCustomShareEmail(e.target.value)}
                        placeholder="Or send to specific email..."
                        className="flex-1 min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:outline-none focus:border-[#0f2942]"
                      />
                      <button
                        type="submit"
                        disabled={sharingBusy || !customShareEmail.trim()}
                        className="min-h-[42px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold shrink-0"
                      >
                        Send
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={sharingBusy}
                      onClick={() => void handleShareViaMessenger('staffGc')}
                      className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-[#1877f2] hover:bg-[#166fe5] disabled:opacity-50 text-white text-left flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                          <Users className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold">Everyone (PRION Staff GC)</p>
                          <p className="text-xs text-blue-100 truncate">Share as {account.name} to All Staff Group Chat</p>
                        </div>
                      </div>
                      <Send className="w-4 h-4 shrink-0" />
                    </button>

                    <button
                      type="button"
                      disabled={sharingBusy}
                      onClick={() => void handleShareViaMessenger('coworker1')}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-left flex items-center justify-between gap-3 transition-colors"
                    >
                      <span className="text-sm font-bold">Coworker Direct Chat</span>
                      <Send className="w-4 h-4 text-slate-500" />
                    </button>
                  </div>
                )}

                {shareFeedback && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{shareFeedback}</span>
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

      <TicketDetailModal
        ticket={selectedTicket}
        onClose={() => setSelectedTicketId(null)}
        onUpdateStatus={handleUpdateTicketStatus}
        onAssignToMe={handleAssignTicketToMe}
        onAddWorkNote={handleAddTicketNote}
      />
    </div>
  );
}
