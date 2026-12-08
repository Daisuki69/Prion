import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PAOLO_AUTO_COMMENTS, type AmbientComment } from './faceboolAmbient';
import {
  type AppAccount,
  clearSocialAccount,
  deriveAccountFromEmail,
  loadSocialAccount,
  normalizeEmailInput,
  saveSocialAccount,
} from './identity';
import {
  type SocialPlatform,
  encodePlatformHandle,
  parsePlatformHandle,
} from './socialPlatforms';
import {
  compressImageFile,
  getSimulatedTimestamp,
  syncActions,
  useSimulatedNow,
  useSyncState,
} from './sync';
import type { FaceboolComment, FaceboolPost } from './types';
import { useGabPaoloPostNotifier } from './useGabPaoloPostNotifier';

const GAB_ACCOUNT = deriveAccountFromEmail('gab.reyes@proton.me');

export interface PlatformLivePost extends FaceboolPost {
  displayHandle: string;
}

export function formatSocialTime(ms: number, simNow: Date, simEnabled: boolean): string {
  const d = new Date(ms);
  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (!simEnabled && d.toDateString() === simNow.toDateString()) {
    return timeStr;
  }
  const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${dateStr} · ${timeStr}`;
}

export function formatCompactCount(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

export function useSocialFeed(platform: SocialPlatform, defaultLocation = 'Manila, PH') {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useSyncState();
  const simNow = useSimulatedNow(1000);
  const simEnabled = state.events.simulatedTime.enabled;
  const urlRoleParam = searchParams.get('as');

  const [account, setAccount] = useState<AppAccount | null>(() => {
    if (urlRoleParam === 'gab') return GAB_ACCOUNT;
    if (searchParams.get('login') === '1') return null;
    const saved = loadSocialAccount(platform);
    if (saved) return saved;
    if (urlRoleParam === 'paolo') return deriveAccountFromEmail('paolo.santos@gooble.com');
    return null;
  });

  const isGabViewer = Boolean(account?.isGab);
  useGabPaoloPostNotifier(isGabViewer);

  const [loginEmail, setLoginEmail] = useState(() => loadSocialAccount(platform)?.email || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [caption, setCaption] = useState('');
  const [locationTag, setLocationTag] = useState(defaultLocation);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [bookmarkedPostIds, setBookmarkedPostIds] = useState<Record<string, boolean>>({});
  const [openCommentsPostIds, setOpenCommentsPostIds] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [ambientExtraComments, setAmbientExtraComments] = useState<Record<string, AmbientComment[]>>({});

  const autoCommentTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const param = searchParams.get('as');
    if (param === 'gab') {
      setAccount(GAB_ACCOUNT);
    } else if (param === 'paolo' && !account && searchParams.get('login') !== '1') {
      const saved = loadSocialAccount(platform);
      setAccount(saved || deriveAccountFromEmail('paolo.santos@gooble.com'));
    }
  }, [searchParams, account, platform]);

  useEffect(() => {
    return () => {
      autoCommentTimersRef.current.forEach((id) => window.clearTimeout(id));
      autoCommentTimersRef.current = [];
    };
  }, []);

  const profile = account || GAB_ACCOUNT;

  const livePosts = useMemo<PlatformLivePost[]>(() => {
    return Object.values(state.facebool.posts)
      .map((post) => {
        const parsed = parsePlatformHandle(post.handle);
        return { post, parsed };
      })
      .filter(({ parsed }) => parsed.platform === platform)
      .sort((a, b) => b.post.createdAt - a.post.createdAt)
      .map(({ post, parsed }) => ({
        ...post,
        displayHandle: parsed.handle,
      }));
  }, [state.facebool.posts, platform]);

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

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeEmailInput(loginEmail);
    if (!cleaned) return;
    const derived = deriveAccountFromEmail(cleaned);
    saveSocialAccount(platform, derived);
    setAccount(derived);
    setSearchParams({}, { replace: true });
  };

  const handleLogout = () => {
    clearSocialAccount(platform);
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

  const handlePublishPost = async (e?: React.FormEvent, overrideLocation?: string): Promise<boolean> => {
    if (e) e.preventDefault();
    if (!account || (!caption.trim() && !previewPhoto) || publishing) return false;
    setPublishing(true);
    try {
      const postId = await syncActions.addFaceboolPost({
        author: account.name,
        handle: encodePlatformHandle(platform, account.handle),
        avatarInitials: account.initials,
        caption: caption.trim(),
        location: (overrideLocation ?? locationTag).trim(),
        privacy: 'Public',
        imageDataUrl: previewPhoto,
        isLanyardPreset: false,
      });
      setCaption('');
      setPreviewPhoto(null);
      setOpenCommentsPostIds((prev) => ({ ...prev, [postId]: true }));
      if (account.isPaolo) {
        scheduleAutomatedEngagement(postId);
      }
      return true;
    } finally {
      setPublishing(false);
    }
  };

  const toggleLikeLive = async (post: FaceboolPost) => {
    const alreadyLiked = Boolean(likedPostIds[post.id]);
    setLikedPostIds((prev) => ({ ...prev, [post.id]: !alreadyLiked }));
    const nextLikes = Math.max(0, post.likes + (alreadyLiked ? -1 : 1));
    await syncActions.updateFaceboolPostStats(post.id, nextLikes, post.comments);
  };

  const toggleLikeAmbient = (postId: string) => {
    setLikedPostIds((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const toggleBookmark = (postId: string) => {
    setBookmarkedPostIds((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const toggleComments = (postId: string) => {
    setOpenCommentsPostIds((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const setCommentDraft = (postId: string, value: string) => {
    setCommentDrafts((prev) => ({ ...prev, [postId]: value }));
  };

  const submitLiveComment = async (post: FaceboolPost) => {
    const text = (commentDrafts[post.id] || '').trim();
    if (!text) return;
    setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
    const syncedCount = (commentsByPostId[post.id] || []).length;
    await syncActions.addFaceboolComment(post.id, profile.name, profile.initials, text);
    await syncActions.updateFaceboolPostStats(post.id, post.likes, Math.max(post.comments, syncedCount) + 1);
  };

  const submitAmbientComment = (postId: string) => {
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

  return {
    account,
    profile,
    loggedIn: Boolean(account),
    isGabViewer,
    simNow,
    simEnabled,
    loginEmail,
    setLoginEmail,
    loginPassword,
    setLoginPassword,
    showPassword,
    setShowPassword,
    handleLogin,
    handleLogout,
    livePosts,
    commentsByPostId,
    caption,
    setCaption,
    locationTag,
    setLocationTag,
    previewPhoto,
    setPreviewPhoto,
    uploading,
    publishing,
    handlePhotoSelect,
    handlePublishPost,
    likedPostIds,
    toggleLikeLive,
    toggleLikeAmbient,
    bookmarkedPostIds,
    toggleBookmark,
    openCommentsPostIds,
    toggleComments,
    commentDrafts,
    setCommentDraft,
    submitLiveComment,
    submitAmbientComment,
    ambientExtraComments,
  };
}
