import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  BarChart2,
  Bookmark,
  Eye,
  EyeOff,
  Heart,
  Home,
  ImagePlus,
  LogOut,
  MessageCircle,
  Repeat2,
  Search,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  NotificationManager,
  NotificationPermissionIcon,
} from '../components/NotificationManager';
import {
  XNET_AMBIENT_POSTS,
  XNET_TRENDING_TOPICS,
  type XNetAmbientPost,
} from '../lib/socialAmbientData';
import {
  type PlatformLivePost,
  formatSocialTime,
  useSocialFeed,
} from '../lib/useSocialFeed';

type XNetFeedItem =
  | { kind: 'live'; post: PlatformLivePost; suggestedForGab?: boolean }
  | { kind: 'ambient'; post: XNetAmbientPost };

const WHO_TO_FOLLOW = [
  { name: 'Manila InfoSec Wire', handle: 'mnl_infosec', initials: 'MI', bg: 'bg-sky-600', verified: true },
  { name: 'PH Cloud Status', handle: 'phcloudstatus', initials: 'PC', bg: 'bg-zinc-700', verified: true },
  { name: 'Clarise Tan', handle: 'clarisetan_ux', initials: 'CT', bg: 'bg-violet-600', verified: false },
];

export default function XNetPage() {
  const navigate = useNavigate();
  const feed = useSocialFeed('xnet', 'Metro Manila');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'foryou' | 'following'>('foryou');
  const [searchQuery, setSearchQuery] = useState('');
  const [repostedIds, setRepostedIds] = useState<Record<string, boolean>>({});
  const [followedHandles, setFollowedHandles] = useState<Record<string, boolean>>({});

  const feedItems = useMemo<XNetFeedItem[]>(() => {
    const ambient: XNetFeedItem[] = XNET_AMBIENT_POSTS.map((post) => ({ kind: 'ambient', post }));
    if (!feed.isGabViewer) {
      const live: XNetFeedItem[] = feed.livePosts.map((post) => ({ kind: 'live', post }));
      return [...live, ...ambient];
    }
    if (feed.livePosts.length === 0) return ambient;
    const liveOrganic: XNetFeedItem[] = feed.livePosts.map((post) => ({
      kind: 'live',
      post,
      suggestedForGab: true,
    }));
    return [...ambient.slice(0, 1), ...liveOrganic, ...ambient.slice(1)];
  }, [feed.isGabViewer, feed.livePosts]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tabFiltered =
      activeTab === 'following'
        ? feedItems.filter((item, idx) => item.kind === 'live' || idx % 2 === 0)
        : feedItems;
    if (!q) return tabFiltered;
    return tabFiltered.filter((item) => {
      if (item.kind === 'live') {
        return (
          item.post.caption.toLowerCase().includes(q) ||
          item.post.author.toLowerCase().includes(q) ||
          item.post.displayHandle.toLowerCase().includes(q)
        );
      }
      return (
        item.post.caption.toLowerCase().includes(q) ||
        item.post.author.toLowerCase().includes(q) ||
        item.post.handle.toLowerCase().includes(q)
      );
    });
  }, [feedItems, activeTab, searchQuery]);

  if (!feed.loggedIn) {
    return (
      <div className="min-h-screen bg-black text-zinc-100 flex flex-col">
        <NotificationManager theme="dark" />
        <header className="h-14 border-b border-zinc-800 px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/hub/paolo')}
            className="min-h-[40px] px-3 rounded-lg text-sm text-zinc-400 hover:text-white hover:bg-zinc-900 inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Staff / User</span>
          </button>
          <span className="font-display font-black tracking-tight text-lg text-white">X-Net</span>
          <div className="w-20" />
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-md border border-zinc-800 rounded-2xl bg-black p-7 sm:p-8 space-y-6">
            <div className="space-y-2">
              <div className="w-11 h-11 rounded-xl bg-white text-black font-display font-black text-2xl flex items-center justify-center tracking-tighter">
                X
              </div>
              <h1 className="text-2xl font-display font-bold tracking-tight text-white">
                Sign in to X-Net
              </h1>
              <p className="text-sm text-zinc-400">
                Enter any email to join the live X-Net timeline. Any password works.
              </p>
            </div>

            <form onSubmit={feed.handleLogin} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-400">Email or username</span>
                <input
                  type="text"
                  required
                  value={feed.loginEmail}
                  onChange={(e) => feed.setLoginEmail(e.target.value)}
                  placeholder="paolo.santos@gooble.com"
                  className="w-full min-h-[46px] rounded-xl bg-black border border-zinc-700 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#1d9bf0]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-400">Password</span>
                <div className="relative">
                  <input
                    type={feed.showPassword ? 'text' : 'password'}
                    value={feed.loginPassword}
                    onChange={(e) => feed.setLoginPassword(e.target.value)}
                    placeholder="Enter any password"
                    className="w-full min-h-[46px] rounded-xl bg-black border border-zinc-700 pl-3.5 pr-11 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#1d9bf0]"
                  />
                  <button
                    type="button"
                    onClick={() => feed.setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg text-zinc-400 hover:text-white inline-flex items-center justify-center"
                    aria-label={feed.showPassword ? 'Hide password' : 'Show password'}
                  >
                    {feed.showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-full bg-white hover:bg-zinc-200 text-black font-bold text-sm transition-colors"
              >
                Sign in
              </button>
            </form>

            <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-2 text-xs text-zinc-500">
              <span>Quick preset:</span>
              <button
                type="button"
                onClick={() => {
                  feed.setLoginEmail('paolo.santos@gooble.com');
                  feed.setLoginPassword('••••••••');
                }}
                className="text-[#1d9bf0] hover:underline font-medium"
              >
                paolo.santos@gooble.com
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const remainingChars = 280 - feed.caption.length;

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <NotificationManager theme="dark" />

      <header className="sticky top-0 z-30 h-14 bg-black/90 backdrop-blur-md border-b border-zinc-800">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(feed.isGabViewer ? '/hub/gab' : '/hub/paolo')}
              className="min-h-[40px] min-w-[40px] rounded-full hover:bg-zinc-900 text-zinc-300 hover:text-white inline-flex items-center justify-center transition-colors"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-white text-black font-display font-black text-base inline-flex items-center justify-center tracking-tighter">
                X
              </span>
              <span className="font-display font-bold tracking-tight text-white text-base">
                X-Net
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NotificationPermissionIcon dark />
            {!feed.isGabViewer && (
              <button
                type="button"
                onClick={feed.handleLogout}
                className="min-h-[38px] px-3 rounded-full border border-zinc-800 hover:bg-zinc-900 text-xs font-medium text-zinc-300 inline-flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden sm:inline">@{feed.profile.handle}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[220px_minmax(0,600px)_1fr] gap-0 lg:gap-6 px-0 lg:px-5">
        <aside className="hidden lg:flex flex-col justify-between sticky top-14 h-[calc(100vh-3.5rem)] py-4 pr-2">
          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setActiveTab('foryou')}
              className={`w-full min-h-[46px] px-3.5 rounded-full flex items-center gap-3.5 text-base font-medium transition-colors ${
                activeTab === 'foryou' ? 'text-white font-bold bg-zinc-900' : 'text-zinc-300 hover:bg-zinc-900/70'
              }`}
            >
              <Home className="w-5 h-5" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('following')}
              className={`w-full min-h-[46px] px-3.5 rounded-full flex items-center gap-3.5 text-base font-medium transition-colors ${
                activeTab === 'following' ? 'text-white font-bold bg-zinc-900' : 'text-zinc-300 hover:bg-zinc-900/70'
              }`}
            >
              <Sparkles className="w-5 h-5" />
              <span>Following</span>
            </button>
            <div className="w-full min-h-[46px] px-3.5 rounded-full flex items-center gap-3.5 text-base font-medium text-zinc-400">
              <Bookmark className="w-5 h-5" />
              <span>Bookmarks ({Object.values(feed.bookmarkedPostIds).filter(Boolean).length})</span>
            </div>
            <div className="w-full min-h-[46px] px-3.5 rounded-full flex items-center gap-3.5 text-base font-medium text-zinc-400">
              <User className="w-5 h-5" />
              <span className="truncate">{feed.profile.name}</span>
            </div>
          </nav>

          <div className="p-3 rounded-2xl border border-zinc-800/80 flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-full ${feed.profile.avatarBg} text-white font-bold text-xs flex items-center justify-center shrink-0`}
            >
              {feed.profile.initials}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">{feed.profile.name}</p>
              <p className="text-xs text-zinc-500 truncate">@{feed.profile.handle}</p>
            </div>
          </div>
        </aside>

        <main className="min-w-0 border-x border-zinc-800 min-h-[calc(100vh-3.5rem)]">
          <div className="grid grid-cols-2 border-b border-zinc-800 bg-black/85 sticky top-14 z-20 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setActiveTab('foryou')}
              className="min-h-[48px] text-sm font-bold relative hover:bg-zinc-900/60 transition-colors"
            >
              <span className={activeTab === 'foryou' ? 'text-white' : 'text-zinc-500'}>For you</span>
              {activeTab === 'foryou' && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-1 rounded-full bg-[#1d9bf0]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('following')}
              className="min-h-[48px] text-sm font-bold relative hover:bg-zinc-900/60 transition-colors"
            >
              <span className={activeTab === 'following' ? 'text-white' : 'text-zinc-500'}>Following</span>
              {activeTab === 'following' && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1 rounded-full bg-[#1d9bf0]" />
              )}
            </button>
          </div>

          {!feed.isGabViewer && (
            <form onSubmit={(e) => void feed.handlePublishPost(e)} className="p-4 border-b border-zinc-800 flex gap-3">
              <div
                className={`w-10 h-10 rounded-full ${feed.profile.avatarBg} text-white font-bold text-xs flex items-center justify-center shrink-0`}
              >
                {feed.profile.initials}
              </div>

              <div className="flex-1 min-w-0 space-y-3">
                <textarea
                  rows={2}
                  maxLength={280}
                  value={feed.caption}
                  onChange={(e) => feed.setCaption(e.target.value)}
                  placeholder="What is happening?!"
                  className="w-full bg-transparent text-base sm:text-lg text-white placeholder:text-zinc-500 resize-none focus:outline-none leading-snug"
                />

                {feed.previewPhoto && (
                  <div className="relative rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950">
                    <img
                      src={feed.previewPhoto}
                      alt="Attached post photo"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-72 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => feed.setPreviewPhoto(null)}
                      className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/80 text-white hover:bg-black inline-flex items-center justify-center"
                      aria-label="Remove image"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80 gap-2">
                  <div className="flex items-center gap-2">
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
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={feed.uploading}
                      className="min-h-[38px] px-3 rounded-full text-[#1d9bf0] hover:bg-[#1d9bf0]/10 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>{feed.uploading ? 'Uploading...' : 'Media'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        remainingChars < 30 ? 'text-amber-400' : 'text-zinc-500'
                      }`}
                    >
                      {remainingChars}
                    </span>
                    <button
                      type="submit"
                      disabled={feed.publishing || (!feed.caption.trim() && !feed.previewPhoto)}
                      className="min-h-[38px] px-5 rounded-full bg-[#1d9bf0] hover:bg-[#1a8cd8] disabled:opacity-45 text-white text-sm font-bold transition-colors"
                    >
                      {feed.publishing ? 'Posting...' : 'Post'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          <div className="divide-y divide-zinc-800">
            {filteredItems.map((item) => {
              const isLive = item.kind === 'live';
              const id = item.post.id;
              const author = item.post.author;
              const handle = isLive ? item.post.displayHandle : item.post.handle;
              const avatarInitials = item.post.avatarInitials;
              const avatarBg = isLive ? 'bg-[#1d9bf0]' : item.post.avatarBg;
              const verified = isLive ? false : Boolean(item.post.verified);
              const timeLabel = isLive
                ? formatSocialTime(item.post.createdAt, feed.simNow, feed.simEnabled)
                : item.post.timeAgo;
              const imageUrl = isLive ? item.post.imageDataUrl : item.post.imageUrl;
              const isLiked = Boolean(feed.likedPostIds[id]);
              const isReposted = Boolean(repostedIds[id]);
              const isBookmarked = Boolean(feed.bookmarkedPostIds[id]);
              const likeCount = isLive
                ? item.post.likes
                : item.post.likes + (isLiked ? 1 : 0);
              const repostCount = (isLive ? Math.max(0, Math.floor(item.post.likes / 3)) : item.post.reposts) + (isReposted ? 1 : 0);
              const viewsLabel = isLive ? `${Math.max(48, item.post.likes * 19 + 48)}` : item.post.views;

              const liveComments = isLive ? feed.commentsByPostId[id] || [] : [];
              const ambientComments = !isLive
                ? [...item.post.comments, ...(feed.ambientExtraComments[id] || [])]
                : [];
              const replyCount = isLive ? Math.max(item.post.comments, liveComments.length) : ambientComments.length;
              const repliesOpen = Boolean(feed.openCommentsPostIds[id]);

              return (
                <article key={id} className="px-4 py-3.5 hover:bg-zinc-950/60 transition-colors">
                  {isLive && item.suggestedForGab && (
                    <p className="text-xs font-medium text-zinc-500 mb-2 pl-12">
                      Trending in Manila · Public post
                    </p>
                  )}

                  <div className="flex gap-3">
                    <div
                      className={`w-10 h-10 rounded-full ${avatarBg} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                    >
                      {avatarInitials}
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-1.5 flex-wrap text-sm leading-tight">
                        <span className="font-bold text-zinc-100 truncate">{author}</span>
                        {verified && <BadgeCheck className="w-4 h-4 text-[#1d9bf0] shrink-0" />}
                        <span className="text-zinc-500 truncate">@{handle}</span>
                        <span className="text-zinc-600">·</span>
                        <span className="text-zinc-500 whitespace-nowrap">{timeLabel}</span>
                      </div>

                      {item.post.caption && (
                        <p className="text-[15px] text-zinc-100 leading-relaxed whitespace-pre-wrap break-words">
                          {item.post.caption}
                        </p>
                      )}

                      {imageUrl && (
                        <div className="rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950 mt-2">
                          <img
                            src={imageUrl}
                            alt={`${author} on X-Net`}
                            referrerPolicy="no-referrer"
                            className="w-full max-h-[380px] object-cover"
                          />
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1 max-w-md text-zinc-500">
                        <button
                          type="button"
                          onClick={() => feed.toggleComments(id)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 text-xs hover:text-[#1d9bf0] transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span className="tabular-nums">{replyCount}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setRepostedIds((prev) => ({ ...prev, [id]: !prev[id] }))
                          }
                          className={`min-h-[38px] inline-flex items-center gap-1.5 text-xs transition-colors ${
                            isReposted ? 'text-emerald-400' : 'hover:text-emerald-400'
                          }`}
                        >
                          <Repeat2 className="w-4 h-4" />
                          <span className="tabular-nums">{repostCount}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            isLive ? void feed.toggleLikeLive(item.post) : feed.toggleLikeAmbient(id)
                          }
                          className={`min-h-[38px] inline-flex items-center gap-1.5 text-xs transition-colors ${
                            isLiked ? 'text-rose-500' : 'hover:text-rose-500'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                          <span className="tabular-nums">{likeCount}</span>
                        </button>

                        <span className="min-h-[38px] inline-flex items-center gap-1.5 text-xs text-zinc-500">
                          <BarChart2 className="w-4 h-4" />
                          <span className="tabular-nums">{viewsLabel}</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => feed.toggleBookmark(id)}
                          className={`min-h-[38px] inline-flex items-center justify-center transition-colors ${
                            isBookmarked ? 'text-[#1d9bf0]' : 'hover:text-[#1d9bf0]'
                          }`}
                          aria-label="Bookmark"
                        >
                          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      {repliesOpen && (
                        <div className="pt-2.5 mt-2 border-t border-zinc-800/80 space-y-3">
                          {isLive
                            ? liveComments.map((c) => (
                                <div key={c.id} className="flex gap-2.5 text-xs">
                                  <div className="w-7 h-7 rounded-full bg-zinc-800 text-zinc-200 font-bold flex items-center justify-center shrink-0">
                                    {c.avatarInitials}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-zinc-400">
                                      <span className="font-bold text-zinc-100">{c.author}</span>{' '}
                                      <span>· {formatSocialTime(c.timestamp, feed.simNow, feed.simEnabled)}</span>
                                    </p>
                                    <p className="text-zinc-200 mt-0.5 leading-relaxed">{c.text}</p>
                                  </div>
                                </div>
                              ))
                            : ambientComments.map((c) => (
                                <div key={c.id} className="flex gap-2.5 text-xs">
                                  <div
                                    className={`w-7 h-7 rounded-full ${c.avatarBg} text-white font-bold flex items-center justify-center shrink-0`}
                                  >
                                    {c.avatarInitials}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-zinc-400">
                                      <span className="font-bold text-zinc-100">{c.author}</span>{' '}
                                      <span>· {c.timeAgo}</span>
                                    </p>
                                    <p className="text-zinc-200 mt-0.5 leading-relaxed">{c.text}</p>
                                  </div>
                                </div>
                              ))}

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (isLive) {
                                void feed.submitLiveComment(item.post);
                              } else {
                                feed.submitAmbientComment(id);
                              }
                            }}
                            className="flex items-center gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={feed.commentDrafts[id] || ''}
                              onChange={(e) => feed.setCommentDraft(id, e.target.value)}
                              placeholder="Post your reply"
                              className="flex-1 min-h-[38px] rounded-full bg-zinc-950 border border-zinc-800 px-3.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#1d9bf0]"
                            />
                            <button
                              type="submit"
                              className="min-h-[38px] px-3.5 rounded-full bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white text-xs font-bold inline-flex items-center gap-1"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Reply</span>
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </main>

        <aside className="hidden lg:block py-3 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search X-Net"
              className="w-full min-h-[42px] rounded-full bg-zinc-900 border border-zinc-800 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#1d9bf0]"
            />
          </div>

          <section className="rounded-2xl border border-zinc-800 bg-black p-4 space-y-3.5">
            <h2 className="text-base font-display font-bold text-white">What&apos;s happening</h2>
            <div className="space-y-3">
              {XNET_TRENDING_TOPICS.map((t) => (
                <button
                  key={t.topic}
                  type="button"
                  onClick={() => setSearchQuery(t.topic.replace('#', ''))}
                  className="w-full text-left group"
                >
                  <p className="text-xs text-zinc-500">{t.category}</p>
                  <p className="text-sm font-bold text-zinc-100 group-hover:text-[#1d9bf0] transition-colors">
                    {t.topic}
                  </p>
                  <p className="text-xs text-zinc-500">{t.posts}</p>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-black p-4 space-y-3.5">
            <h2 className="text-base font-display font-bold text-white">Who to follow</h2>
            <div className="space-y-3">
              {WHO_TO_FOLLOW.map((acct) => {
                const following = Boolean(followedHandles[acct.handle]);
                return (
                  <div key={acct.handle} className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full ${acct.bg} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                      >
                        {acct.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-100 truncate inline-flex items-center gap-1">
                          <span className="truncate">{acct.name}</span>
                          {acct.verified && <BadgeCheck className="w-3.5 h-3.5 text-[#1d9bf0] shrink-0" />}
                        </p>
                        <p className="text-xs text-zinc-500 truncate">@{acct.handle}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFollowedHandles((prev) => ({ ...prev, [acct.handle]: !prev[acct.handle] }))
                      }
                      className={`min-h-[32px] px-3.5 rounded-full text-xs font-bold shrink-0 transition-colors ${
                        following
                          ? 'border border-zinc-700 text-zinc-200 hover:bg-zinc-900'
                          : 'bg-white text-black hover:bg-zinc-200'
                      }`}
                    >
                      {following ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
