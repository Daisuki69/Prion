import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  Eye,
  EyeOff,
  Globe,
  Home,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquare,
  PenLine,
  Phone,
  PhoneOff,
  Search,
  Send,
  Share2,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  NotificationManager,
  NotificationPermissionIcon,
  fireOsNotification,
} from '../components/NotificationManager';
import {
  AMBIENT_FEED_POSTS,
  PAOLO_AUTO_COMMENTS,
  type AmbientComment,
  type AmbientPost,
} from '../lib/faceboolAmbient';
import {
  type AppAccount,
  clearFaceboolAccount,
  deriveAccountFromEmail,
  isMessageFromAccount,
  loadFaceboolAccount,
  normalizeEmailInput,
  saveFaceboolAccount,
} from '../lib/identity';
import { parsePlatformHandle } from '../lib/socialPlatforms';
import { compressImageFile, getSimulatedTimestamp, syncActions, useSimulatedNow, useSyncState } from '../lib/sync';
import { useGabPaoloPostNotifier } from '../lib/useGabPaoloPostNotifier';
import type { FaceboolComment, FaceboolPost } from '../lib/types';

const GAB_ACCOUNT = deriveAccountFromEmail('gab.reyes@proton.me');

type FeedEntry =
  | { kind: 'live'; post: FaceboolPost; suggestedForGab?: boolean }
  | { kind: 'ambient'; post: AmbientPost };

type MessengerThreadId = 'parents' | 'staffGc' | 'coworker1' | 'selfChat';

interface MessengerBubble {
  id: string;
  sender: 'paolo' | 'other';
  senderName: string;
  initials: string;
  avatarBg: string;
  text: string;
  timestamp?: number;
  timeLabel?: string;
  urgent?: boolean;
  isNew?: boolean;
}

const INITIAL_PARENTS_MESSAGES: MessengerBubble[] = [
  {
    id: 'p-init-1',
    sender: 'other',
    senderName: 'Mama',
    initials: 'MA',
    avatarBg: 'bg-rose-500',
    text: 'Nak nakarating ka na sa office?',
    timeLabel: '8:42 AM',
  },
];

const INITIAL_GC_MESSAGES: MessengerBubble[] = [
  {
    id: 'gc-init-1',
    sender: 'other',
    senderName: 'IT Admin',
    initials: 'IT',
    avatarBg: 'bg-slate-700',
    text: 'Good morning team! Reminder to log all Q2 workstation tickets before 5 PM.',
    timeLabel: '8:30 AM',
  },
  {
    id: 'gc-init-2',
    sender: 'other',
    senderName: 'Mark (HR)',
    initials: 'MH',
    avatarBg: 'bg-indigo-600',
    text: 'Welcome aboard to our new IT Helpdesk intern @Paolo!',
    timeLabel: '8:45 AM',
  },
];

const GC_PANIC_SCRIPT: Omit<MessengerBubble, 'id' | 'timestamp' | 'timeLabel' | 'isNew'>[] = [
  {
    sender: 'other',
    senderName: 'Mark (HR)',
    initials: 'MH',
    avatarBg: 'bg-indigo-600',
    text: '@Paolo bro ano tong urgent re-verification link na sinend mo sa email?!',
    urgent: true,
  },
  {
    sender: 'other',
    senderName: 'Jessa (Ops)',
    initials: 'JO',
    avatarBg: 'bg-amber-600',
    text: 'Bakit na-lock out work account ko pagka-click ko?! @Paolo sumagot ka!!',
    urgent: true,
  },
  {
    sender: 'other',
    senderName: 'Ken (Dev)',
    initials: 'KD',
    avatarBg: 'bg-teal-600',
    text: 'Seryoso ba to?! Nagpalit bigla password ko pati payroll portal di ko mabuksan!',
    urgent: true,
  },
  {
    sender: 'other',
    senderName: 'Mark (HR)',
    initials: 'MH',
    avatarBg: 'bg-indigo-600',
    text: 'Jessa sabi ko wag muna i-click eh! @Paolo na-hack ba account mo o ikaw nagsend nito?!',
    urgent: true,
  },
  {
    sender: 'other',
    senderName: 'Jessa (Ops)',
    initials: 'JO',
    avatarBg: 'bg-amber-600',
    text: 'Naka-name kay @Paolo yung sender! Halos buong floor naka-lock out na ngayon!!',
    urgent: true,
  },
  {
    sender: 'other',
    senderName: 'IT Supervisor',
    initials: 'IS',
    avatarBg: 'bg-rose-600',
    text: '@Paolo report to IT Admin Office IMMEDIATELY. Freezing your credentials right now.',
    urgent: true,
  },
];

const QUICK_FILL_PARENTS = 'Opo Ma, nasa desk ko na po! First day ko na sa PRION Inc.';
const QUICK_FILL_GC = 'Hindi ako nagsend niyan!! Wait lang guys!';

function formatSimTimestamp(ms: number, simNow: Date, simEnabled: boolean): string {
  const d = new Date(ms);
  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (!simEnabled && d.toDateString() === simNow.toDateString()) {
    return timeStr;
  }
  const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${dateStr} · ${timeStr}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function FaceboolPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useSyncState();
  const simNow = useSimulatedNow(1000);
  const simEnabled = state.events.simulatedTime.enabled;
  const urlRoleParam = searchParams.get('as');

  const [account, setAccount] = useState<AppAccount | null>(() => {
    if (urlRoleParam === 'gab') return GAB_ACCOUNT;
    if (searchParams.get('login') === '1') return null;
    const saved = loadFaceboolAccount();
    if (saved) return saved;
    if (urlRoleParam === 'paolo') return deriveAccountFromEmail('paolo.santos@gooble.com');
    return null;
  });
  const isGabViewer = Boolean(account?.isGab);
  useGabPaoloPostNotifier(isGabViewer);
  const loggedIn = Boolean(account);
  const [loginEmail, setLoginEmail] = useState(() => loadFaceboolAccount()?.email || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [activeView, setActiveView] = useState<'feed' | 'messenger'>('feed');
  const [caption, setCaption] = useState('');
  const [locationTag, setLocationTag] = useState('PRION Inc. HQ');
  const [privacy, setPrivacy] = useState<'Public' | 'Friends'>('Public');
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [openCommentsPostIds, setOpenCommentsPostIds] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [ambientExtraComments, setAmbientExtraComments] = useState<Record<string, AmbientComment[]>>({});

  const [activeThread, setActiveThread] = useState<MessengerThreadId>(() =>
    account && !account.isPaolo ? 'staffGc' : 'parents',
  );
  const [mobileChatOpen, setMobileChatOpen] = useState(true);
  const [messengerQuery, setMessengerQuery] = useState('');
  const [draftMessage, setDraftMessage] = useState('');

  const [localParentsMessages, setLocalParentsMessages] = useState<MessengerBubble[]>(INITIAL_PARENTS_MESSAGES);
  const [gcMessages, setGcMessages] = useState<MessengerBubble[]>(INITIAL_GC_MESSAGES);
  const [mamaTyping, setMamaTyping] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState<Record<MessengerThreadId, number>>({
    parents: 0,
    staffGc: 0,
    coworker1: 0,
    selfChat: 0,
  });
  const [callState, setCallState] = useState<'idle' | 'ringing' | 'connected'>('idle');
  const [callSeconds, setCallSeconds] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastGooblePingRef = useRef<number>(state.events.goobleAlert.pingedAt);
  const lastParentMsgCountRef = useRef<number>(Object.keys(state.facebool.messages.parents).length);
  const lastCoworkerMsgCountRef = useRef<number>(Object.keys(state.facebool.messages.coworker1).length);
  const lastStaffGcMsgCountRef = useRef<number>(Object.keys(state.facebool.messages.staffGc || {}).length);
  const lastSelfChatMsgCountRef = useRef<number>(Object.keys(state.facebool.messages.selfChat || {}).length);
  const lastChatResetAtRef = useRef<number>(
    state.facebool.liveTyping.thread === '' && state.facebool.liveTyping.text === ''
      ? state.facebool.liveTyping.updatedAt
      : 0,
  );
  const lastGcFightAtRef = useRef<number>(
    state.facebool.liveTyping.thread === 'staffGc' && state.facebool.liveTyping.text === ''
      ? state.facebool.liveTyping.updatedAt
      : 0,
  );
  const gcFightHydratedRef = useRef<boolean>(false);
  const typingTimerRef = useRef<number | null>(null);
  const autoCommentTimersRef = useRef<number[]>([]);
  const scriptTimersRef = useRef<number[]>([]);
  const parentsReplyFiredRef = useRef(false);
  const gcCascadeFiredRef = useRef(false);
  const activeThreadRef = useRef<MessengerThreadId>(activeThread);
  const mobileChatOpenRef = useRef<boolean>(mobileChatOpen);
  const activeViewRef = useRef<'feed' | 'messenger'>(activeView);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  activeThreadRef.current = activeThread;
  mobileChatOpenRef.current = mobileChatOpen;
  activeViewRef.current = activeView;

  const profile = account || GAB_ACCOUNT;

  const clearScriptTimers = useCallback(() => {
    scriptTimersRef.current.forEach((id) => window.clearTimeout(id));
    scriptTimersRef.current = [];
  }, []);

  const resetScriptedMessenger = useCallback(() => {
    clearScriptTimers();
    parentsReplyFiredRef.current = false;
    gcCascadeFiredRef.current = false;
    setLocalParentsMessages(INITIAL_PARENTS_MESSAGES);
    setGcMessages(INITIAL_GC_MESSAGES);
    setMamaTyping(false);
    setUnreadCounts({ parents: 0, staffGc: 0, coworker1: 0, selfChat: 0 });
    setCallState('idle');
    setCallSeconds(0);
    setDraftMessage('');
  }, [clearScriptTimers]);

  useEffect(() => {
    const param = searchParams.get('as');
    if (param === 'gab') {
      setAccount(GAB_ACCOUNT);
      setActiveView('feed');
    } else if (param === 'paolo' && !account && searchParams.get('login') !== '1') {
      const saved = loadFaceboolAccount();
      setAccount(saved || deriveAccountFromEmail('paolo.santos@gooble.com'));
    }
  }, [searchParams, account]);

  useEffect(() => {
    return () => {
      autoCommentTimersRef.current.forEach((id) => window.clearTimeout(id));
      autoCommentTimersRef.current = [];
      clearScriptTimers();
    };
  }, [clearScriptTimers]);

  useEffect(() => {
    if (callState !== 'connected') return;
    const id = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [callState]);

  useEffect(() => {
    const lt = state.facebool.liveTyping;
    if (lt.thread === '' && lt.text === '' && lt.updatedAt > 0 && lt.updatedAt !== lastChatResetAtRef.current) {
      lastChatResetAtRef.current = lt.updatedAt;
      resetScriptedMessenger();
    }
  }, [state.facebool.liveTyping, resetScriptedMessenger]);

  const livePosts = useMemo(() => {
    return Object.values(state.facebool.posts)
      .filter((p) => parsePlatformHandle(p.handle).platform === 'facebool')
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [state.facebool.posts]);

  const commentsByPostId = useMemo(() => {
    const map: Record<string, FaceboolComment[]> = {};
    Object.values(state.facebool.postComments || {})
      .sort((a, b) => a.timestamp - b.timestamp)
      .forEach((c) => {
        if (!map[c.postId]) map[c.postId] = [];
        map[c.postId].push(c);
      });
    return map;
  }, [state.facebool.postComments]);

  const feedEntries = useMemo<FeedEntry[]>(() => {
    const ambientEntries: FeedEntry[] = AMBIENT_FEED_POSTS.map((post) => ({ kind: 'ambient', post }));
    if (!isGabViewer) {
      const liveEntries: FeedEntry[] = livePosts.map((post) => ({ kind: 'live', post }));
      return [...liveEntries, ...ambientEntries];
    }

    const publicLivePosts = livePosts.filter((p) => p.privacy === 'Public');
    if (publicLivePosts.length === 0) {
      return ambientEntries;
    }

    const before = ambientEntries.slice(0, 3);
    const after = ambientEntries.slice(3);
    const organicLiveEntries: FeedEntry[] = publicLivePosts.map((post) => ({
      kind: 'live',
      post,
      suggestedForGab: true,
    }));
    return [...before, ...organicLiveEntries, ...after];
  }, [isGabViewer, livePosts]);

  const syncedParentMessages = useMemo(() => {
    return Object.values(state.facebool.messages.parents).sort((a, b) => a.timestamp - b.timestamp);
  }, [state.facebool.messages.parents]);

  const parentBubbles = useMemo<MessengerBubble[]>(() => {
    const extraSynced: MessengerBubble[] = syncedParentMessages
      .filter(
        (m) =>
          !(
            localParentsMessages.some(
              (lm) =>
                lm.senderName.toLowerCase() === m.senderName.toLowerCase() &&
                lm.text === m.text &&
                Math.abs((lm.timestamp ?? 0) - m.timestamp) < 15000,
            )
          ),
      )
      .map((m) => {
        const senderAcc = deriveAccountFromEmail(m.senderName);
        return {
          id: m.id,
          sender: m.sender,
          senderName: m.senderName,
          initials: m.sender === 'paolo' ? 'PS' : getInitials(m.senderName),
          avatarBg: m.sender === 'paolo' ? 'bg-[#1877f2]' : senderAcc.avatarBg,
          text: m.text,
          timestamp: m.timestamp,
        };
      });
    return [...localParentsMessages, ...extraSynced];
  }, [localParentsMessages, syncedParentMessages]);

  const coworkerMessages = useMemo(() => {
    return Object.values(state.facebool.messages.coworker1).sort((a, b) => a.timestamp - b.timestamp);
  }, [state.facebool.messages.coworker1]);

  const coworkerBubbles = useMemo<MessengerBubble[]>(() => {
    return coworkerMessages.map((m) => {
      const senderAcc = deriveAccountFromEmail(m.senderName);
      return {
        id: m.id,
        sender: m.sender,
        senderName: m.senderName,
        initials: m.sender === 'paolo' ? 'PS' : getInitials(m.senderName),
        avatarBg: m.sender === 'paolo' ? 'bg-[#1877f2]' : senderAcc.avatarBg,
        text: m.text,
        timestamp: m.timestamp,
      };
    });
  }, [coworkerMessages]);

  const syncedStaffGcMessages = useMemo(() => {
    return Object.values(state.facebool.messages.staffGc || {}).sort((a, b) => a.timestamp - b.timestamp);
  }, [state.facebool.messages.staffGc]);

  const combinedGcBubbles = useMemo<MessengerBubble[]>(() => {
    const syncedBubbles: MessengerBubble[] = syncedStaffGcMessages.map((m) => {
      const senderAcc = deriveAccountFromEmail(m.senderName);
      return {
        id: m.id,
        sender: m.sender,
        senderName: m.senderName,
        initials: m.sender === 'paolo' ? 'PS' : getInitials(m.senderName),
        avatarBg: m.sender === 'paolo' ? 'bg-[#1877f2]' : senderAcc.avatarBg,
        text: m.text,
        timestamp: m.timestamp,
        urgent: m.text.includes('ILOVEYOU') || m.text.includes('[Shared Email'),
      };
    });
    return [...gcMessages, ...syncedBubbles];
  }, [gcMessages, syncedStaffGcMessages]);

  const syncedSelfChatMessages = useMemo(() => {
    return Object.values(state.facebool.messages.selfChat || {}).sort((a, b) => a.timestamp - b.timestamp);
  }, [state.facebool.messages.selfChat]);

  const selfChatBubbles = useMemo<MessengerBubble[]>(() => {
    return syncedSelfChatMessages.map((m) => ({
      id: m.id,
      sender: 'paolo',
      senderName: m.senderName || 'Paolo Santos',
      initials: 'PS',
      avatarBg: 'bg-[#1877f2]',
      text: m.text,
      timestamp: m.timestamp,
    }));
  }, [syncedSelfChatMessages]);

  const activeMessages =
    activeThread === 'parents'
      ? parentBubbles
      : activeThread === 'staffGc'
        ? combinedGcBubbles
        : activeThread === 'selfChat'
          ? selfChatBubbles
          : coworkerBubbles;

  useEffect(() => {
    if (!account?.isPaolo) return;
    const pingedAt = state.events.goobleAlert.pingedAt;
    if (pingedAt > 0 && pingedAt !== lastGooblePingRef.current) {
      lastGooblePingRef.current = pingedAt;
      fireOsNotification({
        app: 'Gooble Security',
        title: 'Gooble Find My Device Login Alert',
        body:
          state.events.goobleAlert.message ||
          'New sign-in on Gooble Find My Device from Linux Proxy (Metro Manila)',
        variant: 'urgent',
      });
    }
  }, [state.events.goobleAlert, account]);

  useEffect(() => {
    if (account?.isPaolo && syncedParentMessages.length > lastParentMsgCountRef.current) {
      const latest = syncedParentMessages[syncedParentMessages.length - 1];
      if (latest && !isMessageFromAccount(latest.senderName, latest.sender, account)) {
        fireOsNotification({
          app: 'Facebool',
          title: latest.senderName,
          body: latest.text,
          variant: 'default',
          onClick: () => {
            setActiveView('messenger');
            setActiveThread('parents');
            setMobileChatOpen(true);
            setUnreadCounts((prev) => ({ ...prev, parents: 0 }));
          },
        });
      }
    }
    lastParentMsgCountRef.current = syncedParentMessages.length;
  }, [syncedParentMessages, account]);

  useEffect(() => {
    if (account && !account.isGab && coworkerMessages.length > lastCoworkerMsgCountRef.current) {
      const latest = coworkerMessages[coworkerMessages.length - 1];
      if (latest && !isMessageFromAccount(latest.senderName, latest.sender, account)) {
        if (activeViewRef.current !== 'messenger' || activeThreadRef.current !== 'coworker1' || !mobileChatOpenRef.current) {
          setUnreadCounts((prev) => ({ ...prev, coworker1: prev.coworker1 + 1 }));
        }
        fireOsNotification({
          app: 'Facebool',
          title: latest.senderName,
          body: latest.text,
          variant: 'urgent',
          onClick: () => {
            setActiveView('messenger');
            setActiveThread('coworker1');
            setMobileChatOpen(true);
            setUnreadCounts((prev) => ({ ...prev, coworker1: 0 }));
          },
        });
      }
    }
    lastCoworkerMsgCountRef.current = coworkerMessages.length;
  }, [coworkerMessages, account]);

  useEffect(() => {
    if (account && !account.isGab && syncedStaffGcMessages.length > lastStaffGcMsgCountRef.current) {
      const latest = syncedStaffGcMessages[syncedStaffGcMessages.length - 1];
      if (latest && !isMessageFromAccount(latest.senderName, latest.sender, account)) {
        if (activeViewRef.current !== 'messenger' || activeThreadRef.current !== 'staffGc' || !mobileChatOpenRef.current) {
          setUnreadCounts((prev) => ({ ...prev, staffGc: prev.staffGc + 1 }));
        }
        fireOsNotification({
          app: 'Facebool',
          title: `PRION Staff GC · ${latest.senderName}`,
          body: latest.text,
          variant: 'default',
          onClick: () => {
            setActiveView('messenger');
            setActiveThread('staffGc');
            setMobileChatOpen(true);
            setUnreadCounts((prev) => ({ ...prev, staffGc: 0 }));
          },
        });
      }
    }
    lastStaffGcMsgCountRef.current = syncedStaffGcMessages.length;
  }, [syncedStaffGcMessages, account]);

  useEffect(() => {
    if (account?.isPaolo && syncedSelfChatMessages.length > lastSelfChatMsgCountRef.current) {
      if (
        activeViewRef.current !== 'messenger' ||
        activeThreadRef.current !== 'selfChat' ||
        !mobileChatOpenRef.current
      ) {
        setUnreadCounts((prev) => ({ ...prev, selfChat: prev.selfChat + 1 }));
      }
    }
    lastSelfChatMsgCountRef.current = syncedSelfChatMessages.length;
  }, [syncedSelfChatMessages, account]);

  useEffect(() => {
    if (activeView === 'messenger') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMessages.length, mamaTyping, activeView, activeThread, mobileChatOpen]);

  const triggerGcCascade = useCallback((forceReplay = false) => {
    if (gcCascadeFiredRef.current && !forceReplay) return;
    if (forceReplay) {
      clearScriptTimers();
      setGcMessages(INITIAL_GC_MESSAGES);
      setCallState('idle');
      setCallSeconds(0);
    }
    gcCascadeFiredRef.current = true;

    GC_PANIC_SCRIPT.forEach((step, idx) => {
      const tid = window.setTimeout(() => {
        const msg: MessengerBubble = {
          ...step,
          id: `gc-panic-${idx}-${Date.now()}`,
          timestamp: getSimulatedTimestamp(),
          isNew: true,
        };
        setGcMessages((prev) => [...prev, msg]);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(55);
          } catch {}
        }
        const viewingGc =
          activeViewRef.current === 'messenger' &&
          activeThreadRef.current === 'staffGc' &&
          mobileChatOpenRef.current;
        if (!viewingGc) {
          setUnreadCounts((prev) => ({ ...prev, staffGc: prev.staffGc + 1 }));
          if (idx === 0 || idx === 3 || idx === GC_PANIC_SCRIPT.length - 1) {
            fireOsNotification({
              app: 'Facebool',
              title: `PRION Staff GC · ${step.senderName}`,
              body: step.text,
              variant: 'urgent',
              onClick: () => {
                setActiveView('messenger');
                setActiveThread('staffGc');
                setMobileChatOpen(true);
                setUnreadCounts((prev) => ({ ...prev, staffGc: 0 }));
              },
            });
          }
        }
      }, idx * 850);
      scriptTimersRef.current.push(tid);
    });

    const callTid = window.setTimeout(() => {
      setCallState('ringing');
      setCallSeconds(0);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([120, 80, 120]);
        } catch {}
      }
    }, (GC_PANIC_SCRIPT.length - 1) * 850 + 1500);
    scriptTimersRef.current.push(callTid);
  }, [clearScriptTimers]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      gcFightHydratedRef.current = true;
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!account || account.isGab) return;
    const lt = state.facebool.liveTyping;
    if (lt.thread === 'staffGc' && lt.text === '' && lt.updatedAt > 0 && lt.updatedAt !== lastGcFightAtRef.current) {
      lastGcFightAtRef.current = lt.updatedAt;
      if (!gcFightHydratedRef.current) return;
      triggerGcCascade(true);
    }
  }, [account, state.facebool.liveTyping, triggerGcCascade]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (
        e.code === 'Space' &&
        activeViewRef.current === 'messenger' &&
        activeThreadRef.current === 'staffGc'
      ) {
        e.preventDefault();
        triggerGcCascade();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerGcCascade]);

  const handleFaceboolSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeEmailInput(loginEmail);
    if (!cleaned) return;
    const nextAcc = deriveAccountFromEmail(cleaned);
    saveFaceboolAccount(nextAcc);
    setAccount(nextAcc);
    setLoginEmail(nextAcc.email);
    setLoginPassword('');
    if (nextAcc.isGab) {
      setActiveView('feed');
      setSearchParams({ as: 'gab' }, { replace: true });
    } else {
      if (!nextAcc.isPaolo) {
        setActiveThread('staffGc');
      }
      setSearchParams({}, { replace: true });
    }
  };

  const handleFaceboolLogout = () => {
    clearFaceboolAccount();
    setAccount(null);
    setLoginPassword('');
    setSearchParams({ login: '1' }, { replace: true });
  };

  const handlePhotoSelect = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImageFile(file, 768, 0.78);
      setPreviewPhoto(compressed);
    } catch {
      setPreviewPhoto(null);
    } finally {
      setUploading(false);
    }
  };

  const scheduleAutomatedEngagement = (postId: string) => {
    let runningLikes = 1;
    let runningComments = 0;

    PAOLO_AUTO_COMMENTS.forEach((step) => {
      const tid = window.setTimeout(async () => {
        runningLikes += step.likeIncrement;
        runningComments += 1;
        await syncActions.addFaceboolComment(postId, step.author, step.avatarInitials, step.text);
        await syncActions.updateFaceboolPostStats(postId, runningLikes, runningComments);
      }, step.delayMs);
      autoCommentTimersRef.current.push(tid);
    });
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || (!caption.trim() && !previewPhoto) || publishing) return;
    setPublishing(true);
    try {
      const postId = await syncActions.addFaceboolPost({
        author: account.name,
        handle: account.handle,
        avatarInitials: account.initials,
        caption: caption.trim(),
        location: locationTag,
        privacy,
        imageDataUrl: previewPhoto,
        isLanyardPreset: false,
      });
      setCaption('');
      setPreviewPhoto(null);
      setOpenCommentsPostIds((prev) => ({ ...prev, [postId]: true }));
      if (account.isPaolo) {
        scheduleAutomatedEngagement(postId);
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleToggleLikeLive = async (post: FaceboolPost) => {
    const alreadyLiked = Boolean(likedPostIds[post.id]);
    setLikedPostIds((prev) => ({ ...prev, [post.id]: !alreadyLiked }));
    const nextLikes = Math.max(0, post.likes + (alreadyLiked ? -1 : 1));
    await syncActions.updateFaceboolPostStats(post.id, nextLikes, post.comments);
  };

  const handleSubmitLiveComment = async (post: FaceboolPost) => {
    const text = (commentDrafts[post.id] || '').trim();
    if (!text) return;
    setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
    const syncedCount = (commentsByPostId[post.id] || []).length;
    await syncActions.addFaceboolComment(post.id, profile.name, profile.initials, text);
    await syncActions.updateFaceboolPostStats(post.id, post.likes, Math.max(post.comments, syncedCount) + 1);
  };

  const handleSubmitAmbientComment = (postId: string) => {
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setAmbientExtraComments((prev) => ({
      ...prev,
      [postId]: [
        ...(prev[postId] || []),
        {
          id: `loc_${Date.now()}`,
          author: profile.name,
          avatarInitials: profile.initials,
          avatarBg: profile.avatarBg,
          text,
          timeAgo: new Date(getSimulatedTimestamp()).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ],
    }));
  };

  const getThreadTypingLabel = (thread: MessengerThreadId): string => {
    if (thread === 'parents') return 'Mama & Papa';
    if (thread === 'staffGc') return 'PRION Inc. – All Staff GC';
    if (thread === 'selfChat') return 'Paolo Santos (You)';
    return 'Marco Reyes';
  };

  const handleDraftChange = (value: string) => {
    setDraftMessage(value);
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
    }
    const label = getThreadTypingLabel(activeThread);
    typingTimerRef.current = window.setTimeout(() => {
      void syncActions.setLiveTyping(label, value).catch(() => {});
    }, 90);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draftMessage.trim();
    if (!text || !account) return;

    const nowTs = getSimulatedTimestamp();
    const label = getThreadTypingLabel(activeThread);
    const senderTag: 'paolo' | 'other' = account.isPaolo ? 'paolo' : 'other';
    setDraftMessage('');
    void syncActions.setLiveTyping(label, '').catch(() => {});

    if (activeThread === 'parents') {
      setLocalParentsMessages((prev) => [
        ...prev,
        {
          id: `p-local-${nowTs}`,
          sender: senderTag,
          senderName: account.name,
          initials: account.initials,
          avatarBg: account.avatarBg,
          text,
          timestamp: nowTs,
          isNew: true,
        },
      ]);
      void syncActions.sendFaceboolMessage('parents', senderTag, account.name, text).catch(() => {});

      if (account.isPaolo && !parentsReplyFiredRef.current) {
        parentsReplyFiredRef.current = true;

        const t1 = window.setTimeout(() => {
          setMamaTyping(true);
        }, 800);

        const t2 = window.setTimeout(() => {
          setMamaTyping(false);
          setLocalParentsMessages((prev) => [
            ...prev,
            {
              id: `mama-reply-${Date.now()}`,
              sender: 'other',
              senderName: 'Mama',
              initials: 'MA',
              avatarBg: 'bg-rose-500',
              text: "Proud kami sa'yo nak!! Galingan mo sa PRION Inc. ha, wag magpapagutom.",
              timestamp: getSimulatedTimestamp(),
              isNew: true,
            },
          ]);
          if (
            activeViewRef.current !== 'messenger' ||
            activeThreadRef.current !== 'parents' ||
            !mobileChatOpenRef.current
          ) {
            setUnreadCounts((prev) => ({ ...prev, parents: prev.parents + 1 }));
          }
        }, 2000);

        const t3 = window.setTimeout(() => {
          setLocalParentsMessages((prev) => [
            ...prev,
            {
              id: `papa-reply-${Date.now()}`,
              sender: 'other',
              senderName: 'Papa',
              initials: 'PA',
              avatarBg: 'bg-sky-600',
              text: 'Congrats nak! Ingat palagi.',
              timestamp: getSimulatedTimestamp(),
              isNew: true,
            },
          ]);
          if (
            activeViewRef.current !== 'messenger' ||
            activeThreadRef.current !== 'parents' ||
            !mobileChatOpenRef.current
          ) {
            setUnreadCounts((prev) => ({ ...prev, parents: prev.parents + 1 }));
          }
        }, 2700);

        scriptTimersRef.current.push(t1, t2, t3);
      }
      return;
    }

    if (activeThread === 'staffGc') {
      void syncActions.sendFaceboolMessage('staffGc', senderTag, account.name, text).catch(() => {});
      return;
    }

    if (activeThread === 'selfChat') {
      void syncActions.sendFaceboolMessage('selfChat', 'paolo', account.name, text).catch(() => {});
      return;
    }

    void syncActions.sendFaceboolMessage('coworker1', senderTag, account.name, text).catch(() => {});
  };

  const totalUnread =
    unreadCounts.parents + unreadCounts.staffGc + unreadCounts.coworker1 + unreadCounts.selfChat;
  const totalOtherUnread = totalUnread - unreadCounts[activeThread];
  const formattedCallDuration = `${String(Math.floor(callSeconds / 60)).padStart(2, '0')}:${String(
    callSeconds % 60,
  ).padStart(2, '0')}`;

  const selfChatThread = account?.isPaolo
    ? {
        id: 'selfChat' as MessengerThreadId,
        name: 'Paolo Santos (You)',
        subtitle: 'Message yourself · Private notes',
        initials: 'PS',
        avatarBg: 'bg-[#1877f2]',
        messages: selfChatBubbles,
      }
    : null;

  const baseMessengerThreads: Array<{
    id: MessengerThreadId;
    name: string;
    subtitle: string;
    initials: string;
    avatarBg: string;
    messages: MessengerBubble[];
  }> = [
    {
      id: 'parents',
      name: 'Mama & Papa',
      subtitle: 'Active now',
      initials: 'MP',
      avatarBg: 'bg-rose-500',
      messages: parentBubbles,
    },
    {
      id: 'staffGc',
      name: 'PRION Inc. – All Staff GC',
      subtitle: '142 members · Active now',
      initials: 'PR',
      avatarBg: 'bg-[#1877f2]',
      messages: combinedGcBubbles,
    },
    {
      id: 'coworker1',
      name: account?.isPaolo ? 'Marco Reyes' : 'Coworker Chat',
      subtitle: 'Active now',
      initials: account?.isPaolo ? 'MR' : 'CC',
      avatarBg: 'bg-indigo-600',
      messages: coworkerBubbles,
    },
  ];

  const messengerThreads = selfChatThread
    ? selfChatBubbles.length > 0
      ? [selfChatThread, ...baseMessengerThreads]
      : [...baseMessengerThreads, selfChatThread]
    : baseMessengerThreads;

  const activeThreadMeta =
    messengerThreads.find((t) => t.id === activeThread) || messengerThreads[0];

  if (!loggedIn || !account) {
    const previewAcc = loginEmail.trim() ? deriveAccountFromEmail(loginEmail) : null;
    return (
      <div className="min-h-screen bg-[#f0f2f5] text-slate-900 flex flex-col justify-center items-center p-4">
        <NotificationManager theme="light" />
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <h1 className="text-5xl font-display font-extrabold tracking-tight text-[#1877f2]">
              facebool
            </h1>
            <p className="text-base text-slate-600 mt-2">
              Connect with friends, family, and your workplace community.
            </p>
          </div>

          <form
            onSubmit={handleFaceboolSignIn}
            className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-4"
          >
            <div>
              <input
                type="text"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Email (e.g. paolo@prion.inc or chris@prion.inc)"
                className="w-full min-h-[52px] rounded-xl border border-slate-300 px-4 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1877f2]"
              />
              {previewAcc && (
                <p className="text-xs text-slate-500 mt-1.5 px-1">
                  Signing in as <span className="font-bold text-slate-800">{previewAcc.name}</span> ({previewAcc.email})
                </p>
              )}
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Password"
                className="w-full min-h-[52px] rounded-xl border border-slate-300 pl-4 pr-12 text-base text-slate-900 focus:outline-none focus:border-[#1877f2]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-800"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            <button
              type="submit"
              className="w-full min-h-[52px] rounded-xl bg-[#1877f2] hover:bg-[#166fe5] text-white text-lg font-extrabold transition-colors"
            >
              Log In
            </button>

            <div className="text-center pt-1">
              <span className="text-sm font-medium text-[#1877f2]">Forgot password?</span>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f0f2f5] text-slate-900 flex flex-col">
      <NotificationManager theme="light" />

      {callState !== 'idle' && (
        <div className="fixed top-3 inset-x-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-md z-50 animate-slide-down">
          <div className="rounded-2xl bg-[#111318]/95 backdrop-blur-md text-white shadow-2xl border border-white/15 px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-indigo-500 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                MR
              </div>
              <div className="min-w-0">
                <p className="text-xs text-zinc-400">
                  {callState === 'ringing'
                    ? 'Incoming Facebool Call'
                    : `Connected · ${formattedCallDuration}`}
                </p>
                <p className="text-base font-display font-semibold text-white truncate">
                  Coworker 1 — {callState === 'ringing' ? 'Calling...' : 'On Call'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCallState('idle');
                  setCallSeconds(0);
                }}
                aria-label="Decline call"
                className="w-11 h-11 rounded-full bg-rose-600 hover:bg-rose-500 text-white inline-flex items-center justify-center transition-colors"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
              {callState === 'ringing' && (
                <button
                  type="button"
                  onClick={() => {
                    setCallState('connected');
                    setCallSeconds(0);
                  }}
                  aria-label="Accept call"
                  className="w-11 h-11 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white inline-flex items-center justify-center transition-colors"
                >
                  <Phone className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
        <span className="text-2xl font-display font-extrabold tracking-tight text-[#1877f2] whitespace-nowrap">
          facebool
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveView('feed')}
            className={`min-h-[42px] px-3 sm:px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              activeView === 'feed'
                ? 'bg-blue-50 text-[#1877f2]'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="hidden xs:inline">Feed</span>
          </button>

          {!isGabViewer && (
            <button
              type="button"
              onClick={() => {
                setActiveView('messenger');
                setUnreadCounts((prev) => ({ ...prev, [activeThread]: 0 }));
              }}
              className={`relative min-h-[42px] px-3 sm:px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors ${
                activeView === 'messenger'
                  ? 'bg-blue-50 text-[#1877f2]'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <MessageCircle className="w-5 h-5" />
              <span className="hidden xs:inline">Messenger</span>
              {activeView !== 'messenger' && totalUnread > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold tabular-nums inline-flex items-center justify-center">
                  {totalUnread}
                </span>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 pr-1">
            <div className={`w-7 h-7 rounded-full ${account.avatarBg} text-white text-[11px] font-bold flex items-center justify-center`}>
              {account.initials}
            </div>
            <span className="text-xs font-bold text-slate-700 max-w-[120px] truncate">
              {account.name}
            </span>
          </div>
          <NotificationPermissionIcon />
          <button
            type="button"
            onClick={handleFaceboolLogout}
            title="Log out / Switch account"
            aria-label="Log out"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {activeView === 'feed' ? (
        <main className="max-w-xl w-full mx-auto px-3 sm:px-4 py-4 space-y-4">
          {!isGabViewer && (
            <form
              onSubmit={handlePublishPost}
              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3.5 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className={`w-11 h-11 rounded-full ${account.avatarBg} text-white font-display font-bold flex items-center justify-center shrink-0`}>
                  {account.initials}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-900 text-base leading-tight">{account.name}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => setPrivacy((p) => (p === 'Public' ? 'Friends' : 'Public'))}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#1877f2]" />
                      <span>{privacy} 🌐</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLocationTag((loc) =>
                          loc === 'PRION Inc. HQ' ? 'Manila, PH' : loc === 'Manila, PH' ? '' : 'PRION Inc. HQ',
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg"
                    >
                      <MapPin className="w-3.5 h-3.5 text-rose-600" />
                      <span>{locationTag || 'Add Location'}</span>
                    </button>
                  </div>
                </div>
              </div>

              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={`What's on your mind, ${account.name.split(' ')[0]}?`}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-base text-slate-900 focus:outline-none focus:border-[#1877f2]"
              />

              {previewPhoto && (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                  <img
                    src={previewPhoto}
                    alt="Selected upload"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-80 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPreviewPhoto(null)}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handlePhotoSelect(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold inline-flex items-center gap-2"
                >
                  <Camera className="w-4 h-4 text-emerald-600" />
                  <span>{uploading ? 'Optimizing WebP...' : 'Photo / Video'}</span>
                </button>

                <button
                  type="submit"
                  disabled={publishing || (!caption.trim() && !previewPhoto)}
                  className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1877f2] hover:bg-[#166fe5] disabled:opacity-50 text-white text-sm font-extrabold"
                >
                  {publishing ? 'Posting...' : 'Post'}
                </button>
              </div>
            </form>
          )}

          {feedEntries.map((entry) => {
            if (entry.kind === 'live') {
              const post = entry.post;
              const postComments = commentsByPostId[post.id] || [];
              const commentsOpen = openCommentsPostIds[post.id] ?? postComments.length > 0;
              const isLiked = Boolean(likedPostIds[post.id]);
              const commentCount = Math.max(post.comments, postComments.length);

              return (
                <article
                  key={post.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
                >
                  {entry.suggestedForGab && (
                    <div className="px-4 pt-2.5 pb-1 text-xs font-semibold text-slate-500 border-b border-slate-100">
                      Suggested for you
                    </div>
                  )}

                  <div className="p-4 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-[#1877f2] text-white font-display font-bold flex items-center justify-center shrink-0">
                      {post.avatarInitials}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-base leading-snug">
                        {post.author}
                        {post.location ? <span className="font-normal text-slate-600"> at </span> : null}
                        {post.location ? <span className="font-bold text-slate-900">{post.location}</span> : null}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatSimTimestamp(post.createdAt, simNow, simEnabled)} · {post.privacy} 🌐
                      </p>
                    </div>
                  </div>

                  {post.caption && (
                    <p className="px-4 pb-3 text-[16px] text-slate-900 leading-relaxed whitespace-pre-wrap">
                      {post.caption}
                    </p>
                  )}

                  {post.imageDataUrl && (
                    <img
                      src={post.imageDataUrl}
                      alt={post.caption || 'Uploaded photo'}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[460px] object-cover bg-slate-900"
                    />
                  )}

                  <div className="px-4 py-2 flex items-center justify-between text-xs font-semibold text-slate-500 border-t border-slate-100 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-[#1877f2] text-white inline-flex items-center justify-center">
                        <ThumbsUp className="w-3 h-3" />
                      </span>
                      <span>{post.likes}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCommentsPostIds((prev) => ({ ...prev, [post.id]: !commentsOpen }))
                      }
                      className="hover:underline"
                    >
                      {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
                    </button>
                  </div>

                  <div className="px-2 py-1 border-t border-slate-100 grid grid-cols-3 text-sm font-semibold text-slate-600">
                    <button
                      type="button"
                      onClick={() => handleToggleLikeLive(post)}
                      className={`min-h-[42px] flex items-center justify-center gap-1.5 hover:bg-slate-50 rounded-lg transition-colors ${
                        isLiked ? 'text-[#1877f2] font-bold' : ''
                      }`}
                    >
                      <ThumbsUp className="w-4 h-4" />
                      <span>Like</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCommentsPostIds((prev) => ({ ...prev, [post.id]: true }))
                      }
                      className="min-h-[42px] flex items-center justify-center gap-1.5 hover:bg-slate-50 rounded-lg"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Comment</span>
                    </button>
                    <button
                      type="button"
                      className="min-h-[42px] flex items-center justify-center gap-1.5 hover:bg-slate-50 rounded-lg"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share</span>
                    </button>
                  </div>

                  {commentsOpen && (
                    <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-100 space-y-2.5">
                      {postComments.map((cmt) => (
                        <div key={cmt.id} className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-700 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {cmt.avatarInitials}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="inline-block rounded-2xl bg-slate-200/80 px-3.5 py-2 max-w-full">
                              <p className="text-xs font-bold text-slate-900">{cmt.author}</p>
                              <p className="text-sm text-slate-800 leading-snug">{cmt.text}</p>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5 ml-2 tabular-nums">
                              {formatSimTimestamp(cmt.timestamp, simNow, simEnabled)}
                            </p>
                          </div>
                        </div>
                      ))}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSubmitLiveComment(post);
                        }}
                        className="flex items-center gap-2 pt-1"
                      >
                        <div
                          className={`w-8 h-8 rounded-full ${profile.avatarBg} text-white text-xs font-bold flex items-center justify-center shrink-0`}
                        >
                          {profile.initials}
                        </div>
                        <input
                          type="text"
                          value={commentDrafts[post.id] || ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder={`Comment as ${profile.name}...`}
                          className="flex-1 min-h-[40px] rounded-full bg-white border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:border-[#1877f2]"
                        />
                        <button
                          type="submit"
                          aria-label="Send comment"
                          className="min-h-[40px] min-w-[40px] rounded-full bg-[#1877f2] hover:bg-[#166fe5] text-white flex items-center justify-center shrink-0"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              );
            }

            const amb = entry.post;
            const isLiked = Boolean(likedPostIds[amb.id]);
            const allAmbComments = [...amb.comments, ...(ambientExtraComments[amb.id] || [])];
            const commentsOpen = Boolean(openCommentsPostIds[amb.id]);
            const displayLikes = amb.likes + (isLiked ? 1 : 0);

            return (
              <article
                key={amb.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
              >
                <div className="p-4 flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-full ${amb.avatarBg} text-white font-display font-bold flex items-center justify-center shrink-0`}
                  >
                    {amb.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 text-base leading-snug">
                      {amb.author}
                      {amb.location ? <span className="font-normal text-slate-600"> at </span> : null}
                      {amb.location ? <span className="font-bold text-slate-900">{amb.location}</span> : null}
                    </p>
                    <p className="text-xs text-slate-500">
                      {amb.timeAgo} · {amb.privacy} 🌐
                    </p>
                  </div>
                </div>

                <p className="px-4 pb-3 text-[16px] text-slate-900 leading-relaxed">{amb.caption}</p>

                {amb.imageUrl && (
                  <img
                    src={amb.imageUrl}
                    alt={amb.caption}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[420px] object-cover bg-slate-900"
                  />
                )}

                <div className="px-4 py-2 flex items-center justify-between text-xs font-semibold text-slate-500 border-t border-slate-100 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-[#1877f2] text-white inline-flex items-center justify-center">
                      <ThumbsUp className="w-3 h-3" />
                    </span>
                    <span>{displayLikes}</span>
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCommentsPostIds((prev) => ({ ...prev, [amb.id]: !commentsOpen }))
                      }
                      className="hover:underline"
                    >
                      {allAmbComments.length} {allAmbComments.length === 1 ? 'comment' : 'comments'}
                    </button>
                    {amb.shares > 0 && <span>{amb.shares} shares</span>}
                  </div>
                </div>

                <div className="px-2 py-1 border-t border-slate-100 grid grid-cols-3 text-sm font-semibold text-slate-600">
                  <button
                    type="button"
                    onClick={() =>
                      setLikedPostIds((prev) => ({ ...prev, [amb.id]: !prev[amb.id] }))
                    }
                    className={`min-h-[42px] flex items-center justify-center gap-1.5 hover:bg-slate-50 rounded-lg transition-colors ${
                      isLiked ? 'text-[#1877f2] font-bold' : ''
                    }`}
                  >
                    <ThumbsUp className="w-4 h-4" />
                    <span>Like</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenCommentsPostIds((prev) => ({ ...prev, [amb.id]: !commentsOpen }))
                    }
                    className="min-h-[42px] flex items-center justify-center gap-1.5 hover:bg-slate-50 rounded-lg"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Comment</span>
                  </button>
                  <button
                    type="button"
                    className="min-h-[42px] flex items-center justify-center gap-1.5 hover:bg-slate-50 rounded-lg"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share</span>
                  </button>
                </div>

                {commentsOpen && (
                  <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-100 space-y-2.5">
                    {allAmbComments.map((cmt) => (
                      <div key={cmt.id} className="flex items-start gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-full ${cmt.avatarBg} text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5`}
                        >
                          {cmt.avatarInitials}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="inline-block rounded-2xl bg-slate-200/80 px-3.5 py-2 max-w-full">
                            <p className="text-xs font-bold text-slate-900">{cmt.author}</p>
                            <p className="text-sm text-slate-800 leading-snug">{cmt.text}</p>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 ml-2">{cmt.timeAgo}</p>
                        </div>
                      </div>
                    ))}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSubmitAmbientComment(amb.id);
                      }}
                      className="flex items-center gap-2 pt-1"
                    >
                      <div
                        className={`w-8 h-8 rounded-full ${profile.avatarBg} text-white text-xs font-bold flex items-center justify-center shrink-0`}
                      >
                        {profile.initials}
                      </div>
                      <input
                        type="text"
                        value={commentDrafts[amb.id] || ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [amb.id]: e.target.value }))
                        }
                        placeholder={`Comment as ${profile.name}...`}
                        className="flex-1 min-h-[40px] rounded-full bg-white border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:border-[#1877f2]"
                      />
                      <button
                        type="submit"
                        aria-label="Send comment"
                        className="min-h-[40px] min-w-[40px] rounded-full bg-[#1877f2] hover:bg-[#166fe5] text-white flex items-center justify-center shrink-0"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </main>
      ) : (
        <main className="flex-1 w-full max-w-6xl mx-auto flex bg-white border-x border-slate-200 h-[calc(100dvh-3.5rem)] overflow-hidden">
          <aside
            className={`${
              mobileChatOpen ? 'hidden' : 'flex'
            } md:flex flex-col w-full md:w-[310px] lg:w-[340px] shrink-0 border-r border-slate-200 bg-white`}
          >
            <div className="px-4 pt-4 pb-3 space-y-3 shrink-0">
              <h2 className="text-xl font-display font-extrabold tracking-tight text-slate-900">
                Chats
              </h2>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={messengerQuery}
                  onChange={(e) => setMessengerQuery(e.target.value)}
                  placeholder="Search Messenger"
                  className="w-full min-h-[40px] rounded-full bg-[#f0f2f5] pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1877f2]/25"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1">
              {messengerThreads
                .filter((item) => {
                  const q = messengerQuery.trim().toLowerCase();
                  if (!q) return true;
                  const lastText = item.messages[item.messages.length - 1]?.text || '';
                  return (
                    item.name.toLowerCase().includes(q) || lastText.toLowerCase().includes(q)
                  );
                })
                .map((item) => {
                  const lastMsg = item.messages[item.messages.length - 1];
                  const isActive = activeThread === item.id;
                  const unread = unreadCounts[item.id];
                  const lastTime = lastMsg
                    ? lastMsg.timestamp !== undefined
                      ? formatSimTimestamp(lastMsg.timestamp, simNow, simEnabled)
                      : lastMsg.timeLabel || ''
                    : '';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveThread(item.id);
                        setMobileChatOpen(true);
                        setUnreadCounts((prev) => ({ ...prev, [item.id]: 0 }));
                      }}
                      className={`w-full min-h-[66px] px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left transition-colors ${
                        isActive ? 'bg-[#e7f3ff]' : 'hover:bg-slate-100'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div
                          className={`w-12 h-12 rounded-full ${item.avatarBg} text-white font-display font-bold text-sm flex items-center justify-center`}
                        >
                          {item.initials}
                        </div>
                        <span className="w-3 h-3 rounded-full bg-emerald-500 border-2 border-white absolute bottom-0 right-0" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`text-[15px] text-slate-900 truncate ${
                              unread > 0 ? 'font-extrabold' : 'font-semibold'
                            }`}
                          >
                            {item.name}
                          </p>
                          {lastTime && (
                            <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                              {lastTime}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-[13px] truncate ${
                              unread > 0 ? 'font-semibold text-slate-900' : 'text-slate-500'
                            }`}
                          >
                            {lastMsg
                              ? isMessageFromAccount(lastMsg.senderName, lastMsg.sender, account)
                                ? `You: ${lastMsg.text}`
                                : item.id === 'staffGc'
                                  ? `${lastMsg.senderName}: ${lastMsg.text}`
                                  : lastMsg.text
                              : 'No messages yet'}
                          </p>
                          {unread > 0 && (
                            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold tabular-nums inline-flex items-center justify-center shrink-0">
                              {unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
            </div>
          </aside>

          <section
            className={`${
              mobileChatOpen ? 'flex' : 'hidden'
            } md:flex flex-1 flex-col min-w-0 bg-white`}
          >
            <div className="h-14 px-3 sm:px-5 border-b border-slate-200 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileChatOpen(false)}
                aria-label="Back to chats"
                className="md:hidden relative min-w-[44px] min-h-[44px] rounded-full text-[#1877f2] hover:bg-slate-100 inline-flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
                {totalOtherUnread > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold tabular-nums inline-flex items-center justify-center absolute top-1 right-1">
                    {totalOtherUnread}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeThread === 'staffGc') {
                    triggerGcCascade();
                  }
                }}
                className="flex items-center gap-2.5 min-w-0 text-left rounded-xl py-1 pr-2 hover:bg-slate-50 transition-colors"
              >
                <div className="relative shrink-0">
                  <div
                    className={`w-9 h-9 rounded-full ${activeThreadMeta.avatarBg} text-white font-display font-bold text-xs flex items-center justify-center`}
                  >
                    {activeThreadMeta.initials}
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white absolute bottom-0 right-0" />
                </div>
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm sm:text-base text-slate-900 leading-tight truncate">
                    {activeThreadMeta.name}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{activeThreadMeta.subtitle}</p>
                </div>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-white">
              {activeMessages.length === 0 ? (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center text-slate-400 px-6">
                  <MessageCircle className="w-10 h-10 mb-2 opacity-40" />
                  <p className="text-sm font-semibold text-slate-600">
                    {activeThreadMeta.name}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Start typing below to send a message.
                  </p>
                </div>
              ) : (
                activeMessages.map((msg) => {
                  const isMine = isMessageFromAccount(msg.senderName, msg.sender, account);
                  const timeText =
                    msg.timestamp !== undefined
                      ? formatSimTimestamp(msg.timestamp, simNow, simEnabled)
                      : msg.timeLabel || '';
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'} ${
                        msg.isNew ? 'animate-slide-down' : ''
                      }`}
                    >
                      {!isMine && (
                        <div
                          className={`w-8 h-8 rounded-full ${msg.avatarBg} text-white font-display font-bold text-xs flex items-center justify-center shrink-0 mb-5`}
                        >
                          {msg.initials}
                        </div>
                      )}
                      <div
                        className={`flex flex-col max-w-[80%] sm:max-w-[70%] ${
                          isMine ? 'items-end' : 'items-start'
                        }`}
                      >
                        {!isMine && (
                          <span className="text-xs font-semibold text-slate-500 mb-1 ml-1">
                            {msg.senderName}
                          </span>
                        )}
                        <div
                          className={`rounded-2xl px-4 py-2.5 leading-snug whitespace-pre-wrap break-words ${
                            msg.text.startsWith('PRION STAFF LOGINS')
                              ? 'font-mono text-xs sm:text-[13px] leading-relaxed'
                              : 'text-[16px]'
                          } ${
                            isMine
                              ? 'bg-[#1877f2] text-white rounded-br-sm'
                              : msg.urgent
                                ? 'bg-rose-50 border border-rose-200 text-slate-900 rounded-bl-sm'
                                : 'bg-[#f0f2f5] text-slate-900 rounded-bl-sm'
                          }`}
                        >
                          {msg.text.split(/(https?:\/\/\S+)/g).map((part, idx) =>
                            part.startsWith('http://') || part.startsWith('https://') ? (
                              <button
                                key={idx}
                                type="button"
                                onClick={() =>
                                  navigate(
                                    part.includes('love-letter-for-you')
                                      ? '/ily-link?from=facebool'
                                      : '/phish',
                                  )
                                }
                                className={`underline font-mono text-sm break-all text-left ${
                                  isMine ? 'text-blue-100 hover:text-white' : 'text-blue-600 hover:text-blue-800'
                                }`}
                              >
                                {part}
                              </button>
                            ) : (
                              <span key={idx}>{part}</span>
                            ),
                          )}
                        </div>
                        {timeText && (
                          <span className="text-[11px] text-slate-400 mt-1 mx-1 tabular-nums">
                            {timeText}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {activeThread === 'parents' && mamaTyping && (
                <div className="flex items-end gap-2 justify-start">
                  <div className="w-8 h-8 rounded-full bg-rose-500 text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                    MA
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-xs font-semibold text-slate-500 mb-1 ml-1">
                      Mama is typing...
                    </span>
                    <div className="rounded-2xl rounded-bl-sm bg-[#f0f2f5] px-4 py-3 inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:0ms]" />
                      <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />
                      <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              className="p-3 sm:px-5 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
            >
              {(activeThread === 'parents' || activeThread === 'staffGc') && (
                <button
                  type="button"
                  onClick={() =>
                    handleDraftChange(
                      activeThread === 'parents' ? QUICK_FILL_PARENTS : QUICK_FILL_GC,
                    )
                  }
                  title="Auto-fill line"
                  aria-label="Auto-fill line"
                  className="min-w-[44px] min-h-[44px] rounded-full bg-[#f0f2f5] hover:bg-slate-200 text-slate-600 inline-flex items-center justify-center shrink-0 transition-colors"
                >
                  <PenLine className="w-4 h-4" />
                </button>
              )}
              <input
                type="text"
                value={draftMessage}
                onChange={(e) => handleDraftChange(e.target.value)}
                placeholder={`Message ${activeThreadMeta.name}...`}
                className="flex-1 min-h-[46px] rounded-full bg-[#f0f2f5] px-4 text-base text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1877f2]/30"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="min-h-[46px] min-w-[46px] rounded-full bg-[#1877f2] hover:bg-[#166fe5] text-white flex items-center justify-center shrink-0"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
          </section>
        </main>
      )}
    </div>
  );
}
