import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Camera,
  Eye,
  EyeOff,
  Globe,
  Home,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquare,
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
import { compressImageFile, getSimulatedTimestamp, syncActions, useSimulatedNow, useSyncState } from '../lib/sync';
import type { FaceboolComment, FaceboolPost } from '../lib/types';

type ProfileRole = 'paolo' | 'gab';

interface ProfileMeta {
  role: ProfileRole;
  name: string;
  initials: string;
  email: string;
  avatarBg: string;
}

const PROFILES: Record<ProfileRole, ProfileMeta> = {
  paolo: {
    role: 'paolo',
    name: 'Paolo Santos',
    initials: 'PS',
    email: 'paolo.santos@gooble.com',
    avatarBg: 'bg-[#1877f2]',
  },
  gab: {
    role: 'gab',
    name: 'Gab Reyes',
    initials: 'GR',
    email: 'gab.reyes@proton.me',
    avatarBg: 'bg-slate-800',
  },
};

type FeedEntry =
  | { kind: 'live'; post: FaceboolPost; suggestedForGab?: boolean }
  | { kind: 'ambient'; post: AmbientPost };

function formatSimTimestamp(ms: number, simNow: Date, simEnabled: boolean): string {
  const d = new Date(ms);
  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (!simEnabled && d.toDateString() === simNow.toDateString()) {
    return timeStr;
  }
  const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${dateStr} · ${timeStr}`;
}

export default function FaceboolPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useSyncState();
  const simNow = useSimulatedNow(1000);
  const simEnabled = state.events.simulatedTime.enabled;

  const urlRoleParam = searchParams.get('as');
  const initialRole: ProfileRole = urlRoleParam === 'gab' ? 'gab' : 'paolo';

  const [activeRole, setActiveRole] = useState<ProfileRole>(initialRole);
  const [loggedIn, setLoggedIn] = useState<boolean>(searchParams.get('login') !== '1');
  const [loginEmail, setLoginEmail] = useState(PROFILES[initialRole].email);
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

  const [activeThread, setActiveThread] = useState<'parents' | 'coworker1'>('parents');
  const [draftMessage, setDraftMessage] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastGooblePingRef = useRef<number>(state.events.goobleAlert.pingedAt);
  const lastParentMsgCountRef = useRef<number>(Object.keys(state.facebool.messages.parents).length);
  const lastCoworkerMsgCountRef = useRef<number>(Object.keys(state.facebool.messages.coworker1).length);
  const typingTimerRef = useRef<number | null>(null);
  const autoCommentTimersRef = useRef<number[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const profile = PROFILES[activeRole];

  useEffect(() => {
    const param = searchParams.get('as');
    if (param === 'paolo' || param === 'gab') {
      setActiveRole(param);
      setLoginEmail(PROFILES[param].email);
      if (searchParams.get('login') !== '1') {
        setLoggedIn(true);
      }
      if (param === 'gab') {
        setActiveView('feed');
      }
    }
  }, [searchParams]);

  useEffect(() => {
    return () => {
      autoCommentTimersRef.current.forEach((id) => window.clearTimeout(id));
      autoCommentTimersRef.current = [];
    };
  }, []);

  const livePosts = useMemo(() => {
    return Object.values(state.facebool.posts).sort((a, b) => b.createdAt - a.createdAt);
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
    if (activeRole === 'paolo') {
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
  }, [activeRole, livePosts]);

  const parentMessages = useMemo(() => {
    return Object.values(state.facebool.messages.parents).sort((a, b) => a.timestamp - b.timestamp);
  }, [state.facebool.messages.parents]);

  const coworkerMessages = useMemo(() => {
    return Object.values(state.facebool.messages.coworker1).sort((a, b) => a.timestamp - b.timestamp);
  }, [state.facebool.messages.coworker1]);

  const activeMessages = activeThread === 'parents' ? parentMessages : coworkerMessages;

  useEffect(() => {
    if (activeRole !== 'paolo') return;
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
  }, [state.events.goobleAlert, activeRole]);

  useEffect(() => {
    if (activeRole === 'paolo' && parentMessages.length > lastParentMsgCountRef.current) {
      const latest = parentMessages[parentMessages.length - 1];
      if (latest && latest.sender === 'other') {
        fireOsNotification({
          app: 'Facebool',
          title: latest.senderName,
          body: latest.text,
          variant: 'default',
          onClick: () => {
            setLoggedIn(true);
            setActiveView('messenger');
            setActiveThread('parents');
          },
        });
      }
    }
    lastParentMsgCountRef.current = parentMessages.length;
  }, [parentMessages, activeRole]);

  useEffect(() => {
    if (activeRole === 'paolo' && coworkerMessages.length > lastCoworkerMsgCountRef.current) {
      const latest = coworkerMessages[coworkerMessages.length - 1];
      if (latest && latest.sender === 'other') {
        fireOsNotification({
          app: 'Facebool',
          title: latest.senderName,
          body: latest.text,
          variant: 'urgent',
          onClick: () => {
            setLoggedIn(true);
            setActiveView('messenger');
            setActiveThread('coworker1');
          },
        });
      }
    }
    lastCoworkerMsgCountRef.current = coworkerMessages.length;
  }, [coworkerMessages, activeRole]);

  useEffect(() => {
    if (activeView === 'messenger') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMessages.length, activeView, activeThread]);

  const enterAsProfile = (role: ProfileRole) => {
    setActiveRole(role);
    setLoginEmail(PROFILES[role].email);
    setLoggedIn(true);
    if (role === 'gab') {
      setActiveView('feed');
    }
    setSearchParams({ as: role }, { replace: true });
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
    if ((!caption.trim() && !previewPhoto) || publishing) return;
    setPublishing(true);
    try {
      const postId = await syncActions.addFaceboolPost({
        author: 'Paolo Santos',
        handle: 'paolo.santos.it',
        avatarInitials: 'PS',
        caption: caption.trim(),
        location: locationTag,
        privacy,
        imageDataUrl: previewPhoto,
        isLanyardPreset: false,
      });
      setCaption('');
      setPreviewPhoto(null);
      setOpenCommentsPostIds((prev) => ({ ...prev, [postId]: true }));
      scheduleAutomatedEngagement(postId);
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

  const handleDraftChange = (value: string) => {
    setDraftMessage(value);
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      syncActions.setLiveTyping(activeThread === 'parents' ? 'Mama & Papa' : 'Marco Reyes', value);
    }, 90);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftMessage.trim()) return;
    const text = draftMessage.trim();
    setDraftMessage('');
    await syncActions.setLiveTyping(activeThread === 'parents' ? 'Mama & Papa' : 'Marco Reyes', '');
    await syncActions.sendFaceboolMessage(activeThread, 'paolo', 'Paolo Santos', text);
  };

  if (!loggedIn) {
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
            onSubmit={(e) => {
              e.preventDefault();
              const inferred: ProfileRole = loginEmail.toLowerCase().includes('gab') ? 'gab' : 'paolo';
              enterAsProfile(inferred);
            }}
            className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-4"
          >
            <div>
              <input
                type="text"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Email or phone number"
                className="w-full min-h-[52px] rounded-xl border border-slate-300 px-4 text-base text-slate-900 focus:outline-none focus:border-[#1877f2]"
              />
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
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

          {activeRole === 'paolo' && (
            <button
              type="button"
              onClick={() => setActiveView('messenger')}
              className={`min-h-[42px] px-3 sm:px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors ${
                activeView === 'messenger'
                  ? 'bg-blue-50 text-[#1877f2]'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <MessageCircle className="w-5 h-5" />
              <span className="hidden xs:inline">Messenger</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <NotificationPermissionIcon />
          <button
            type="button"
            onClick={() => setLoggedIn(false)}
            title="Log out"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {activeView === 'feed' ? (
        <main className="max-w-xl w-full mx-auto px-3 sm:px-4 py-4 space-y-4">
          {activeRole === 'paolo' && (
            <form
              onSubmit={handlePublishPost}
              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3.5 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#1877f2] text-white font-display font-bold flex items-center justify-center shrink-0">
                  PS
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-900 text-base leading-tight">Paolo Santos</p>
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
                placeholder="What's on your mind, Paolo?"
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
        <main className="flex-1 max-w-3xl w-full mx-auto flex flex-col bg-white border-x border-slate-200">
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={() => setActiveThread('parents')}
              className={`min-h-[54px] px-4 py-3 text-left transition-colors border-b-2 ${
                activeThread === 'parents'
                  ? 'border-[#1877f2] bg-white text-[#1877f2]'
                  : 'border-transparent text-slate-600 hover:bg-slate-100'
              }`}
            >
              <p className="font-bold text-base">Mama &amp; Papa</p>
              <p className="text-xs opacity-75 truncate">
                {parentMessages[parentMessages.length - 1]?.text || 'No messages yet'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveThread('coworker1')}
              className={`min-h-[54px] px-4 py-3 text-left transition-colors border-b-2 ${
                activeThread === 'coworker1'
                  ? 'border-[#1877f2] bg-white text-[#1877f2]'
                  : 'border-transparent text-slate-600 hover:bg-slate-100'
              }`}
            >
              <p className="font-bold text-base">Marco Reyes</p>
              <p className="text-xs opacity-75 truncate">
                {coworkerMessages[coworkerMessages.length - 1]?.text || 'No messages yet'}
              </p>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
            {activeMessages.length === 0 ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center text-slate-400 px-6">
                <MessageCircle className="w-10 h-10 mb-2 opacity-40" />
                <p className="text-sm font-semibold text-slate-600">
                  {activeThread === 'parents' ? 'Mama & Papa' : 'Marco Reyes'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Start typing below to send a message.
                </p>
              </div>
            ) : (
              activeMessages.map((msg) => {
                const isPaolo = msg.sender === 'paolo';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isPaolo ? 'items-end' : 'items-start'}`}
                  >
                    {!isPaolo && (
                      <span className="text-xs font-semibold text-slate-500 mb-1 ml-1">
                        {msg.senderName}
                      </span>
                    )}
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-[16px] leading-snug ${
                        isPaolo
                          ? 'bg-[#1877f2] text-white rounded-br-sm'
                          : 'bg-slate-100 text-slate-900 rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[11px] text-slate-400 mt-1 mx-1 tabular-nums">
                      {formatSimTimestamp(msg.timestamp, simNow, simEnabled)}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSendMessage}
            className="sticky bottom-0 p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={draftMessage}
              onChange={(e) => handleDraftChange(e.target.value)}
              placeholder={`Message ${activeThread === 'parents' ? 'Mama & Papa' : 'Marco Reyes'}...`}
              className="flex-1 min-h-[48px] rounded-full bg-slate-100 px-4 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1877f2]/30"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="min-h-[48px] min-w-[48px] rounded-full bg-[#1877f2] hover:bg-[#166fe5] text-white flex items-center justify-center shrink-0"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </main>
      )}
    </div>
  );
}
