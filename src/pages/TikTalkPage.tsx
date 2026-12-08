import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Compass,
  Disc3,
  Eye,
  EyeOff,
  Heart,
  Home,
  ImagePlus,
  LogOut,
  MessageCircle,
  Music2,
  Play,
  Plus,
  Send,
  Share2,
  Users,
  X,
} from 'lucide-react';
import {
  NotificationManager,
  NotificationPermissionIcon,
} from '../components/NotificationManager';
import {
  TIKTALK_AMBIENT_POSTS,
  type TikTalkAmbientPost,
} from '../lib/socialAmbientData';
import {
  type PlatformLivePost,
  formatCompactCount,
  formatSocialTime,
  useSocialFeed,
} from '../lib/useSocialFeed';

type TikTalkFeedItem =
  | { kind: 'live'; post: PlatformLivePost; suggestedForGab?: boolean }
  | { kind: 'ambient'; post: TikTalkAmbientPost };

export default function TikTalkPage() {
  const navigate = useNavigate();
  const feed = useSocialFeed('tiktalk', 'Original Sound · Manila');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'foryou' | 'following'>('foryou');
  const [composerOpen, setComposerOpen] = useState(false);
  const [drawerPostId, setDrawerPostId] = useState<string | null>(null);
  const [pausedIds, setPausedIds] = useState<Record<string, boolean>>({});
  const [followedAuthors, setFollowedAuthors] = useState<Record<string, boolean>>({});
  const [sharedCounts, setSharedCounts] = useState<Record<string, number>>({});

  const feedItems = useMemo<TikTalkFeedItem[]>(() => {
    const ambient: TikTalkFeedItem[] = TIKTALK_AMBIENT_POSTS.map((post) => ({
      kind: 'ambient',
      post,
    }));
    if (!feed.isGabViewer) {
      const live: TikTalkFeedItem[] = feed.livePosts.map((post) => ({ kind: 'live', post }));
      return [...live, ...ambient];
    }
    if (feed.livePosts.length === 0) return ambient;
    const liveOrganic: TikTalkFeedItem[] = feed.livePosts.map((post) => ({
      kind: 'live',
      post,
      suggestedForGab: true,
    }));
    return [...ambient.slice(0, 1), ...liveOrganic, ...ambient.slice(1)];
  }, [feed.isGabViewer, feed.livePosts]);

  const visibleItems = useMemo(() => {
    if (activeTab === 'following') {
      return feedItems.filter((item, idx) => item.kind === 'live' || idx === 0);
    }
    return feedItems;
  }, [feedItems, activeTab]);

  const activeDrawerItem = useMemo(
    () => feedItems.find((item) => item.post.id === drawerPostId) || null,
    [feedItems, drawerPostId],
  );

  if (!feed.loggedIn) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
        <NotificationManager theme="dark" />
        <header className="h-14 border-b border-white/[0.08] px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/hub/paolo')}
            className="min-h-[40px] px-3 rounded-lg text-sm text-zinc-400 hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Staff / User</span>
          </button>
          <span className="font-display font-black tracking-tight text-lg text-white">
            Tik<span className="text-[#fe2c55]">Talk</span>
          </span>
          <div className="w-20" />
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-sm rounded-2xl bg-[#111115] border border-white/[0.1] p-7 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#fe2c55] text-white flex items-center justify-center shadow-[3px_3px_0_0_#25f4ee]">
                <Music2 className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-display font-extrabold tracking-tight text-white">
                Log in to TikTalk
              </h1>
              <p className="text-xs text-zinc-400">
                Sign in with any email to watch and upload short clips. Any password works.
              </p>
            </div>

            <form onSubmit={feed.handleLogin} className="space-y-3.5">
              <input
                type="text"
                required
                value={feed.loginEmail}
                onChange={(e) => feed.setLoginEmail(e.target.value)}
                placeholder="Email or username"
                className="w-full min-h-[46px] rounded-xl bg-black border border-zinc-800 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55]"
              />

              <div className="relative">
                <input
                  type={feed.showPassword ? 'text' : 'password'}
                  value={feed.loginPassword}
                  onChange={(e) => feed.setLoginPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full min-h-[46px] rounded-xl bg-black border border-zinc-800 pl-3.5 pr-11 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55]"
                />
                <button
                  type="button"
                  onClick={() => feed.setShowPassword((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg text-zinc-400 hover:text-white inline-flex items-center justify-center"
                  aria-label={feed.showPassword ? 'Hide password' : 'Show password'}
                >
                  {feed.showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#fe2c55] hover:bg-[#e5254b] text-white font-bold text-sm transition-colors"
              >
                Log in
              </button>
            </form>

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs text-zinc-500">
              <span>Quick preset:</span>
              <button
                type="button"
                onClick={() => {
                  feed.setLoginEmail('paolo.santos@gooble.com');
                  feed.setLoginPassword('••••••••');
                }}
                className="text-[#25f4ee] hover:underline font-medium"
              >
                paolo.santos@gooble.com
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <NotificationManager theme="dark" />

      <header className="sticky top-0 z-30 h-14 bg-[#09090b]/95 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(feed.isGabViewer ? '/hub/gab' : '/hub/paolo')}
              className="min-h-[40px] min-w-[40px] rounded-full hover:bg-white/[0.07] text-zinc-300 hover:text-white inline-flex items-center justify-center transition-colors"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#fe2c55] text-white inline-flex items-center justify-center shadow-[2px_2px_0_0_#25f4ee]">
                <Music2 className="w-4 h-4" />
              </span>
              <span className="font-display font-black tracking-tight text-base text-white">
                Tik<span className="text-[#fe2c55]">Talk</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-sm font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('following')}
              className={`min-h-[40px] px-1 relative transition-colors ${
                activeTab === 'following' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Following
              {activeTab === 'following' && (
                <span className="absolute bottom-1 left-0 right-0 h-0.5 rounded-full bg-white" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('foryou')}
              className={`min-h-[40px] px-1 relative transition-colors ${
                activeTab === 'foryou' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              For You
              {activeTab === 'foryou' && (
                <span className="absolute bottom-1 left-0 right-0 h-0.5 rounded-full bg-[#fe2c55]" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {!feed.isGabViewer && (
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="min-h-[36px] px-3 rounded-lg bg-[#fe2c55] hover:bg-[#e5254b] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Upload</span>
              </button>
            )}
            <NotificationPermissionIcon dark />
            {!feed.isGabViewer && (
              <button
                type="button"
                onClick={feed.handleLogout}
                className="min-h-[36px] px-2.5 rounded-lg border border-white/[0.1] hover:bg-white/[0.06] text-xs font-medium text-zinc-300 inline-flex items-center gap-1.5 transition-colors"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">@{feed.profile.handle}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-3 sm:px-5 py-5 grid grid-cols-1 lg:grid-cols-[220px_1fr_220px] gap-6 items-start">
        <aside className="hidden lg:flex flex-col gap-2 sticky top-20">
          <button
            type="button"
            onClick={() => setActiveTab('foryou')}
            className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-bold transition-colors ${
              activeTab === 'foryou'
                ? 'bg-white/[0.08] text-[#fe2c55]'
                : 'text-zinc-300 hover:bg-white/[0.05]'
            }`}
          >
            <Home className="w-5 h-5" />
            <span>For You</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('following')}
            className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-bold transition-colors ${
              activeTab === 'following'
                ? 'bg-white/[0.08] text-[#25f4ee]'
                : 'text-zinc-300 hover:bg-white/[0.05]'
            }`}
          >
            <Users className="w-5 h-5" />
            <span>Following</span>
          </button>
          <div className="min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-zinc-400">
            <Compass className="w-5 h-5" />
            <span>Explore Manila</span>
          </div>

          <div className="mt-4 pt-4 border-t border-white/[0.08] flex items-center gap-3 px-2">
            <div
              className={`w-9 h-9 rounded-full ${feed.profile.avatarBg} text-white font-bold text-xs flex items-center justify-center shrink-0`}
            >
              {feed.profile.initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{feed.profile.name}</p>
              <p className="text-[11px] text-zinc-500 truncate">@{feed.profile.handle}</p>
            </div>
          </div>
        </aside>

        <main className="mx-auto w-full max-w-[430px] space-y-6 pb-10">
          {visibleItems.map((item) => {
            const isLive = item.kind === 'live';
            const id = item.post.id;
            const handle = isLive ? item.post.displayHandle : item.post.handle;
            const avatarInitials = item.post.avatarInitials;
            const avatarBg = isLive ? 'bg-[#fe2c55]' : item.post.avatarBg;
            const timeLabel = isLive
              ? formatSocialTime(item.post.createdAt, feed.simNow, feed.simEnabled)
              : item.post.timeAgo;
            const imageUrl = isLive ? item.post.imageDataUrl : item.post.imageUrl;
            const gradientBg = isLive
              ? 'from-zinc-900 via-rose-950/70 to-black'
              : item.post.gradientBg;
            const audioTrack = isLive
              ? item.post.location || `Original Sound · ${handle}`
              : item.post.audioTrack;
            const hashtags = isLive ? ['#tiktalk', '#manila', '#fyp'] : item.post.hashtags;
            const isPaused = Boolean(pausedIds[id]);
            const isLiked = Boolean(feed.likedPostIds[id]);
            const isBookmarked = Boolean(feed.bookmarkedPostIds[id]);
            const isFollowed = Boolean(followedAuthors[handle]);

            const likeCount = isLive ? item.post.likes : item.post.likes + (isLiked ? 1 : 0);
            const bookmarkCount =
              (isLive ? Math.max(0, Math.floor(item.post.likes / 4)) : item.post.bookmarks) +
              (isBookmarked ? 1 : 0);
            const shareCount =
              (isLive ? Math.max(0, Math.floor(item.post.likes / 5)) : item.post.shares) +
              (sharedCounts[id] || 0);

            const liveComments = isLive ? feed.commentsByPostId[id] || [] : [];
            const ambientComments = !isLive
              ? [...item.post.comments, ...(feed.ambientExtraComments[id] || [])]
              : [];
            const commentCount = isLive
              ? Math.max(item.post.comments, liveComments.length)
              : ambientComments.length;

            return (
              <article
                key={id}
                className="relative w-full h-[76vh] min-h-[540px] max-h-[760px] rounded-3xl overflow-hidden border border-white/[0.1] bg-zinc-950 shadow-2xl select-none"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setPausedIds((prev) => ({ ...prev, [id]: !prev[id] }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setPausedIds((prev) => ({ ...prev, [id]: !prev[id] }));
                    }
                  }}
                  className={`absolute inset-0 bg-gradient-to-b ${gradientBg} cursor-pointer`}
                >
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={`${handle} TikTalk clip`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center px-8 text-center">
                      <p className="text-2xl font-display font-extrabold text-white/95 leading-snug drop-shadow">
                        {item.post.caption}
                      </p>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/85" />
                </div>

                {isPaused && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-xs flex items-center justify-center text-white">
                      <Play className="w-8 h-8 fill-white ml-1" />
                    </div>
                  </div>
                )}

                {isLive && item.suggestedForGab && (
                  <div className="absolute top-4 left-4 z-10 text-xs font-semibold text-[#25f4ee] drop-shadow">
                    For You · Public clip
                  </div>
                )}

                <div className="absolute right-3 bottom-20 z-10 flex flex-col items-center gap-4">
                  <div className="relative mb-1">
                    <div
                      className={`w-12 h-12 rounded-full ${avatarBg} text-white font-bold text-sm flex items-center justify-center border-2 border-white shadow-lg`}
                    >
                      {avatarInitials}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFollowedAuthors((prev) => ({ ...prev, [handle]: !prev[handle] }));
                      }}
                      className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full inline-flex items-center justify-center text-white shadow ${
                        isFollowed ? 'bg-zinc-800 border border-white/40' : 'bg-[#fe2c55]'
                      }`}
                      aria-label={isFollowed ? 'Following' : 'Follow creator'}
                    >
                      {isFollowed ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isLive) {
                        void feed.toggleLikeLive(item.post);
                      } else {
                        feed.toggleLikeAmbient(id);
                      }
                    }}
                    className="flex flex-col items-center gap-1 min-w-[44px]"
                  >
                    <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-xs flex items-center justify-center">
                      <Heart
                        className={`w-6 h-6 ${
                          isLiked ? 'text-[#fe2c55] fill-[#fe2c55]' : 'text-white'
                        }`}
                      />
                    </span>
                    <span className="text-xs font-bold text-white drop-shadow tabular-nums">
                      {formatCompactCount(likeCount)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDrawerPostId(id);
                    }}
                    className="flex flex-col items-center gap-1 min-w-[44px]"
                  >
                    <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-xs flex items-center justify-center text-white">
                      <MessageCircle className="w-6 h-6" />
                    </span>
                    <span className="text-xs font-bold text-white drop-shadow tabular-nums">
                      {formatCompactCount(commentCount)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      feed.toggleBookmark(id);
                    }}
                    className="flex flex-col items-center gap-1 min-w-[44px]"
                  >
                    <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-xs flex items-center justify-center">
                      <Bookmark
                        className={`w-6 h-6 ${
                          isBookmarked ? 'text-amber-400 fill-amber-400' : 'text-white'
                        }`}
                      />
                    </span>
                    <span className="text-xs font-bold text-white drop-shadow tabular-nums">
                      {formatCompactCount(bookmarkCount)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSharedCounts((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
                    }}
                    className="flex flex-col items-center gap-1 min-w-[44px]"
                  >
                    <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-xs flex items-center justify-center text-white">
                      <Share2 className="w-6 h-6" />
                    </span>
                    <span className="text-xs font-bold text-white drop-shadow tabular-nums">
                      {formatCompactCount(shareCount)}
                    </span>
                  </button>

                  <div
                    className={`w-10 h-10 rounded-full bg-zinc-900 border-2 border-zinc-700 flex items-center justify-center text-zinc-200 ${
                      isPaused ? '' : 'animate-spin'
                    }`}
                    style={{ animationDuration: '6s' }}
                  >
                    <Disc3 className="w-5 h-5" />
                  </div>
                </div>

                <div className="absolute left-4 right-20 bottom-6 z-10 space-y-2 pointer-events-none">
                  <p className="text-sm font-bold text-white drop-shadow">
                    @{handle}{' '}
                    <span className="font-normal text-zinc-300 text-xs">· {timeLabel}</span>
                  </p>
                  {item.post.caption && (
                    <p className="text-sm text-zinc-100 leading-snug line-clamp-3 drop-shadow">
                      {item.post.caption}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-[#25f4ee] truncate drop-shadow">
                    {hashtags.join(' ')}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-200 truncate">
                    <Music2 className="w-3.5 h-3.5 shrink-0 text-[#fe2c55]" />
                    <span className="truncate">{audioTrack}</span>
                  </div>
                </div>

                <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                  <div className="h-full w-2/5 bg-[#fe2c55]" />
                </div>
              </article>
            );
          })}
        </main>

        <div className="hidden lg:block" />
      </div>

      {activeDrawerItem && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setDrawerPostId(null)}
          />
          <div className="relative z-10 w-full sm:max-w-md max-h-[75vh] bg-[#141418] border border-white/[0.1] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-white">Comments</h2>
              <button
                type="button"
                onClick={() => setDrawerPostId(null)}
                className="w-8 h-8 rounded-full hover:bg-white/[0.08] text-zinc-400 hover:text-white inline-flex items-center justify-center"
                aria-label="Close comments"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {activeDrawerItem.kind === 'live'
                ? (feed.commentsByPostId[activeDrawerItem.post.id] || []).map((c) => (
                    <div key={c.id} className="flex gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-zinc-800 text-zinc-100 font-bold text-xs flex items-center justify-center shrink-0">
                        {c.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-400">
                          {c.author} · {formatSocialTime(c.timestamp, feed.simNow, feed.simEnabled)}
                        </p>
                        <p className="text-sm text-zinc-100 mt-0.5 leading-snug">{c.text}</p>
                      </div>
                    </div>
                  ))
                : [
                    ...activeDrawerItem.post.comments,
                    ...(feed.ambientExtraComments[activeDrawerItem.post.id] || []),
                  ].map((c) => (
                    <div key={c.id} className="flex gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-full ${c.avatarBg} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                      >
                        {c.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-400">
                          {c.author} · {c.timeAgo}
                        </p>
                        <p className="text-sm text-zinc-100 mt-0.5 leading-snug">{c.text}</p>
                      </div>
                    </div>
                  ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (activeDrawerItem.kind === 'live') {
                  void feed.submitLiveComment(activeDrawerItem.post);
                } else {
                  feed.submitAmbientComment(activeDrawerItem.post.id);
                }
              }}
              className="p-3 border-t border-white/[0.08] bg-[#0e0e12] flex items-center gap-2"
            >
              <input
                type="text"
                value={feed.commentDrafts[activeDrawerItem.post.id] || ''}
                onChange={(e) => feed.setCommentDraft(activeDrawerItem.post.id, e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 min-h-[42px] rounded-full bg-zinc-900 border border-white/[0.1] px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55]"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-full bg-[#fe2c55] hover:bg-[#e5254b] text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {composerOpen && !feed.isGabViewer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setComposerOpen(false)}
          />
          <form
            onSubmit={async (e) => {
              const ok = await feed.handlePublishPost(e);
              if (ok) setComposerOpen(false);
            }}
            className="relative z-10 w-full max-w-md rounded-2xl bg-[#141418] border border-white/[0.1] shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-white">Post new TikTalk</h2>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-white/[0.08] text-zinc-400 inline-flex items-center justify-center"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void feed.handlePhotoSelect(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              {feed.previewPhoto ? (
                <div className="relative rounded-xl overflow-hidden bg-black border border-white/[0.1]">
                  <img
                    src={feed.previewPhoto}
                    alt="Reel cover preview"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-64 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => feed.setPreviewPhoto(null)}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/75 text-white inline-flex items-center justify-center"
                    aria-label="Remove cover"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={feed.uploading}
                  className="w-full py-8 rounded-xl border-2 border-dashed border-zinc-700 hover:border-[#fe2c55] bg-black/50 text-zinc-300 flex flex-col items-center justify-center gap-2 transition-colors"
                >
                  <ImagePlus className="w-6 h-6 text-[#25f4ee]" />
                  <span className="text-xs font-semibold">
                    {feed.uploading ? 'Processing frame...' : 'Upload vertical photo / clip frame'}
                  </span>
                </button>
              )}

              <textarea
                rows={3}
                value={feed.caption}
                onChange={(e) => feed.setCaption(e.target.value)}
                placeholder="Describe your clip... #fyp #manila"
                className="w-full rounded-xl bg-black border border-zinc-800 p-3 text-sm text-white placeholder:text-zinc-500 resize-none focus:outline-none focus:border-[#fe2c55]"
              />

              <div className="relative">
                <Music2 className="w-4 h-4 text-[#fe2c55] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={feed.locationTag}
                  onChange={(e) => feed.setLocationTag(e.target.value)}
                  placeholder="Audio track label"
                  className="w-full min-h-[42px] rounded-xl bg-black border border-zinc-800 pl-9 pr-3 text-xs text-zinc-200 focus:outline-none focus:border-[#fe2c55]"
                />
              </div>
            </div>

            <div className="px-4 py-3 border-t border-white/[0.08] bg-[#0e0e12] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-white/[0.1] text-xs font-semibold text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={feed.publishing || (!feed.caption.trim() && !feed.previewPhoto)}
                className="min-h-[40px] px-5 rounded-xl bg-[#fe2c55] hover:bg-[#e5254b] disabled:opacity-45 text-white text-xs font-bold"
              >
                {feed.publishing ? 'Posting...' : 'Post Clip'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
