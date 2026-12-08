import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Camera,
  Eye,
  EyeOff,
  Heart,
  LogOut,
  MapPin,
  MessageCircle,
  PlusSquare,
  Send,
  X,
} from 'lucide-react';
import {
  NotificationManager,
  NotificationPermissionIcon,
} from '../components/NotificationManager';
import {
  INSTAGROUND_AMBIENT_POSTS,
  INSTAGROUND_STORIES,
  type InstagroundAmbientPost,
  type InstagroundStory,
} from '../lib/socialAmbientData';
import {
  type PlatformLivePost,
  formatSocialTime,
  useSocialFeed,
} from '../lib/useSocialFeed';

type InstagroundFeedItem =
  | { kind: 'live'; post: PlatformLivePost; suggestedForGab?: boolean }
  | { kind: 'ambient'; post: InstagroundAmbientPost };

const SUGGESTED_CREATORS = [
  { handle: 'camille.v', name: 'Camille Vergara', initials: 'CV', bg: 'bg-rose-500' },
  { handle: 'mika.eats', name: 'Mikaela Sy', initials: 'ME', bg: 'bg-emerald-600' },
  { handle: 'enzo.film', name: 'Enzo Morales', initials: 'EF', bg: 'bg-amber-600' },
];

export default function InstagroundPage() {
  const navigate = useNavigate();
  const feed = useSocialFeed('instaground', 'BGC, Taguig');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [activeStory, setActiveStory] = useState<InstagroundStory | null>(null);
  const [followedCreators, setFollowedCreators] = useState<Record<string, boolean>>({});

  const feedItems = useMemo<InstagroundFeedItem[]>(() => {
    const ambient: InstagroundFeedItem[] = INSTAGROUND_AMBIENT_POSTS.map((post) => ({
      kind: 'ambient',
      post,
    }));
    if (!feed.isGabViewer) {
      const live: InstagroundFeedItem[] = feed.livePosts.map((post) => ({ kind: 'live', post }));
      return [...live, ...ambient];
    }
    if (feed.livePosts.length === 0) return ambient;
    const liveOrganic: InstagroundFeedItem[] = feed.livePosts.map((post) => ({
      kind: 'live',
      post,
      suggestedForGab: true,
    }));
    return [...ambient.slice(0, 1), ...liveOrganic, ...ambient.slice(1)];
  }, [feed.isGabViewer, feed.livePosts]);

  if (!feed.loggedIn) {
    return (
      <div className="min-h-screen bg-[#fafafa] text-zinc-900 flex flex-col">
        <NotificationManager theme="light" />
        <header className="h-14 border-b border-zinc-200 bg-white px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/hub/paolo')}
            className="min-h-[40px] px-3 rounded-lg text-sm text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Staff / User</span>
          </button>
          <span className="font-display font-bold tracking-tight text-lg bg-gradient-to-r from-amber-500 via-rose-500 to-fuchsia-600 bg-clip-text text-transparent">
            Instaground
          </span>
          <div className="w-20" />
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-sm bg-white border border-zinc-200 rounded-2xl p-7 shadow-xs space-y-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600 text-white flex items-center justify-center shadow-sm">
                <Camera className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-display font-bold tracking-tight text-zinc-900">
                Instaground
              </h1>
              <p className="text-xs text-zinc-500">
                Sign in with any email to share photos and stories. Any password works.
              </p>
            </div>

            <form onSubmit={feed.handleLogin} className="space-y-3.5">
              <input
                type="text"
                required
                value={feed.loginEmail}
                onChange={(e) => feed.setLoginEmail(e.target.value)}
                placeholder="Email or username"
                className="w-full min-h-[44px] rounded-xl bg-zinc-50 border border-zinc-300 px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-rose-500"
              />

              <div className="relative">
                <input
                  type={feed.showPassword ? 'text' : 'password'}
                  value={feed.loginPassword}
                  onChange={(e) => feed.setLoginPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full min-h-[44px] rounded-xl bg-zinc-50 border border-zinc-300 pl-3.5 pr-11 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-rose-500"
                />
                <button
                  type="button"
                  onClick={() => feed.setShowPassword((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg text-zinc-500 hover:text-zinc-900 inline-flex items-center justify-center"
                  aria-label={feed.showPassword ? 'Hide password' : 'Show password'}
                >
                  {feed.showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-fuchsia-600 hover:opacity-95 text-white font-semibold text-sm transition-opacity"
              >
                Log in
              </button>
            </form>

            <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2 text-xs text-zinc-500">
              <span>Quick preset:</span>
              <button
                type="button"
                onClick={() => {
                  feed.setLoginEmail('paolo.santos@gooble.com');
                  feed.setLoginPassword('••••••••');
                }}
                className="text-rose-600 hover:underline font-medium"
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
    <div className="min-h-screen bg-[#fafafa] text-zinc-900 pb-12">
      <NotificationManager theme="light" />

      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-zinc-200">
        <div className="max-w-5xl mx-auto px-4 h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(feed.isGabViewer ? '/hub/gab' : '/hub/paolo')}
              className="min-h-[40px] min-w-[40px] rounded-full hover:bg-zinc-100 text-zinc-700 inline-flex items-center justify-center transition-colors"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600 text-white inline-flex items-center justify-center">
                <Camera className="w-4 h-4" />
              </span>
              <span className="font-display font-bold tracking-tight text-lg text-zinc-900">
                Instaground
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!feed.isGabViewer && (
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="min-h-[38px] px-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <PlusSquare className="w-4 h-4" />
                <span>Create</span>
              </button>
            )}
            <NotificationPermissionIcon dark={false} />
            {!feed.isGabViewer && (
              <button
                type="button"
                onClick={feed.handleLogout}
                className="min-h-[38px] px-3 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{feed.profile.handle}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-3 sm:px-4 pt-5 grid grid-cols-1 lg:grid-cols-[minmax(0,560px)_310px] justify-center gap-8">
        <main className="min-w-0 space-y-5">
          <section className="bg-white border border-zinc-200 rounded-2xl px-4 py-3.5 overflow-x-auto">
            <div className="flex items-center gap-4 min-w-max">
              {!feed.isGabViewer && (
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="flex flex-col items-center gap-1.5 w-16 group"
                >
                  <div className="p-[2px] rounded-full bg-zinc-200 group-hover:bg-rose-400 transition-colors">
                    <div
                      className={`w-14 h-14 rounded-full ${feed.profile.avatarBg} text-white font-bold text-sm flex items-center justify-center border-2 border-white`}
                    >
                      {feed.profile.initials}
                    </div>
                  </div>
                  <span className="text-[11px] text-zinc-600 truncate w-full text-center">
                    Your post
                  </span>
                </button>
              )}

              {INSTAGROUND_STORIES.map((story) => (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => setActiveStory(story)}
                  className="flex flex-col items-center gap-1.5 w-16"
                >
                  <div
                    className={`p-[2.5px] rounded-full ${
                      story.ringSeen
                        ? 'bg-zinc-300'
                        : 'bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600'
                    }`}
                  >
                    <div
                      className={`w-14 h-14 rounded-full ${story.avatarBg} text-white font-bold text-sm flex items-center justify-center border-2 border-white`}
                    >
                      {story.initials}
                    </div>
                  </div>
                  <span className="text-[11px] text-zinc-700 truncate w-full text-center">
                    {story.handle}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <div className="space-y-6">
            {feedItems.map((item) => {
              const isLive = item.kind === 'live';
              const id = item.post.id;
              const handle = isLive ? item.post.displayHandle : item.post.handle;
              const author = item.post.author;
              const avatarInitials = item.post.avatarInitials;
              const avatarBg = isLive ? 'bg-rose-500' : item.post.avatarBg;
              const location = item.post.location || 'Metro Manila';
              const timeLabel = isLive
                ? formatSocialTime(item.post.createdAt, feed.simNow, feed.simEnabled)
                : item.post.timeAgo;
              const imageUrl = isLive ? item.post.imageDataUrl : item.post.imageUrl;
              const isLiked = Boolean(feed.likedPostIds[id]);
              const isBookmarked = Boolean(feed.bookmarkedPostIds[id]);
              const likeCount = isLive ? item.post.likes : item.post.likes + (isLiked ? 1 : 0);

              const liveComments = isLive ? feed.commentsByPostId[id] || [] : [];
              const ambientComments = !isLive
                ? [...item.post.comments, ...(feed.ambientExtraComments[id] || [])]
                : [];
              const totalComments = isLive
                ? Math.max(item.post.comments, liveComments.length)
                : ambientComments.length;
              const commentsExpanded = Boolean(feed.openCommentsPostIds[id]);

              return (
                <article
                  key={id}
                  className="bg-white border border-zinc-200 rounded-2xl overflow-hidden"
                >
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-[2px] rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600 shrink-0">
                        <div
                          className={`w-8 h-8 rounded-full ${avatarBg} text-white font-bold text-xs flex items-center justify-center border border-white`}
                        >
                          {avatarInitials}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-zinc-900 truncate">
                          {handle}{' '}
                          <span className="font-normal text-zinc-400">· {timeLabel}</span>
                        </p>
                        <p className="text-xs text-zinc-500 truncate">{location}</p>
                      </div>
                    </div>

                    {isLive && item.suggestedForGab && (
                      <span className="text-xs font-medium text-rose-600 shrink-0">Suggested</span>
                    )}
                  </div>

                  {imageUrl ? (
                    <div className="bg-zinc-100 aspect-square w-full overflow-hidden">
                      <img
                        src={imageUrl}
                        alt={`${author} on Instaground`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[4/3] w-full bg-gradient-to-br from-amber-500 via-rose-500 to-fuchsia-700 p-8 flex flex-col justify-center items-center text-center text-white">
                      <p className="text-xl sm:text-2xl font-display font-bold leading-snug max-w-md">
                        {item.post.caption}
                      </p>
                      <p className="text-xs text-white/80 mt-4 font-medium">@{handle}</p>
                    </div>
                  )}

                  <div className="px-4 pt-3 pb-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() =>
                            isLive ? void feed.toggleLikeLive(item.post) : feed.toggleLikeAmbient(id)
                          }
                          className={`min-h-[40px] min-w-[36px] inline-flex items-center justify-center transition-transform active:scale-90 ${
                            isLiked ? 'text-rose-500' : 'text-zinc-800 hover:text-zinc-500'
                          }`}
                          aria-label="Like post"
                        >
                          <Heart className={`w-6 h-6 ${isLiked ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => feed.toggleComments(id)}
                          className="min-h-[40px] min-w-[36px] inline-flex items-center justify-center text-zinc-800 hover:text-zinc-500 transition-colors"
                          aria-label="Toggle comments"
                        >
                          <MessageCircle className="w-6 h-6" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => feed.toggleBookmark(id)}
                        className={`min-h-[40px] min-w-[36px] inline-flex items-center justify-center transition-colors ${
                          isBookmarked ? 'text-zinc-900' : 'text-zinc-700 hover:text-zinc-500'
                        }`}
                        aria-label="Save post"
                      >
                        <Bookmark className={`w-6 h-6 ${isBookmarked ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                      {likeCount.toLocaleString()} likes
                    </p>

                    {item.post.caption && (
                      <p className="text-sm text-zinc-800 leading-relaxed break-words">
                        <span className="font-semibold text-zinc-900 mr-1.5">{handle}</span>
                        {item.post.caption}
                      </p>
                    )}

                    {totalComments > 0 && (
                      <button
                        type="button"
                        onClick={() => feed.toggleComments(id)}
                        className="text-xs font-medium text-zinc-500 hover:text-zinc-700"
                      >
                        {commentsExpanded
                          ? 'Hide comments'
                          : `View all ${totalComments} comment${totalComments === 1 ? '' : 's'}`}
                      </button>
                    )}

                    {commentsExpanded && (
                      <div className="space-y-2 pt-1">
                        {isLive
                          ? liveComments.map((c) => (
                              <p key={c.id} className="text-xs text-zinc-700 leading-relaxed">
                                <span className="font-semibold text-zinc-900 mr-1.5">{c.author}</span>
                                {c.text}
                              </p>
                            ))
                          : ambientComments.map((c) => (
                              <p key={c.id} className="text-xs text-zinc-700 leading-relaxed">
                                <span className="font-semibold text-zinc-900 mr-1.5">{c.author}</span>
                                {c.text}
                              </p>
                            ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (isLive) {
                          void feed.submitLiveComment(item.post);
                        } else {
                          feed.submitAmbientComment(id);
                        }
                      }}
                      className="pt-2.5 mt-1 border-t border-zinc-100 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={feed.commentDrafts[id] || ''}
                        onChange={(e) => feed.setCommentDraft(id, e.target.value)}
                        placeholder="Add a comment..."
                        className="flex-1 min-h-[38px] bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!(feed.commentDrafts[id] || '').trim()}
                        className="text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-40 inline-flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Post</span>
                      </button>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        </main>

        <aside className="hidden lg:block space-y-6 pt-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-full ${feed.profile.avatarBg} text-white font-bold text-sm flex items-center justify-center shrink-0`}
              >
                {feed.profile.initials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900 truncate">{feed.profile.handle}</p>
                <p className="text-xs text-zinc-500 truncate">{feed.profile.name}</p>
              </div>
            </div>
            {!feed.isGabViewer && (
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 shrink-0"
              >
                New post
              </button>
            )}
          </div>

          <section className="space-y-3.5">
            <h2 className="text-xs font-semibold text-zinc-500">Suggested for you</h2>
            <div className="space-y-3">
              {SUGGESTED_CREATORS.map((creator) => {
                const following = Boolean(followedCreators[creator.handle]);
                return (
                  <div key={creator.handle} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full ${creator.bg} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                      >
                        {creator.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 truncate">{creator.handle}</p>
                        <p className="text-[11px] text-zinc-500 truncate">{creator.name}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFollowedCreators((prev) => ({
                          ...prev,
                          [creator.handle]: !prev[creator.handle],
                        }))
                      }
                      className={`text-xs font-semibold shrink-0 ${
                        following ? 'text-zinc-500' : 'text-rose-600 hover:text-rose-700'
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

      {composerOpen && !feed.isGabViewer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setComposerOpen(false)}
          />
          <form
            onSubmit={async (e) => {
              const ok = await feed.handlePublishPost(e);
              if (ok) setComposerOpen(false);
            }}
            className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3.5 border-b border-zinc-200 flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-zinc-900">Create new post</h2>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-zinc-100 text-zinc-500 inline-flex items-center justify-center"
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
                <div className="relative rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200">
                  <img
                    src={feed.previewPhoto}
                    alt="Post preview"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-64 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => feed.setPreviewPhoto(null)}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/75 text-white inline-flex items-center justify-center"
                    aria-label="Remove photo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={feed.uploading}
                  className="w-full py-8 rounded-xl border-2 border-dashed border-zinc-300 hover:border-rose-400 bg-zinc-50 text-zinc-600 flex flex-col items-center justify-center gap-2 transition-colors"
                >
                  <Camera className="w-6 h-6 text-rose-500" />
                  <span className="text-xs font-semibold">
                    {feed.uploading ? 'Compressing photo...' : 'Upload photo from device'}
                  </span>
                </button>
              )}

              <textarea
                rows={3}
                value={feed.caption}
                onChange={(e) => feed.setCaption(e.target.value)}
                placeholder="Write a caption..."
                className="w-full rounded-xl bg-zinc-50 border border-zinc-200 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 resize-none focus:outline-none focus:border-rose-500"
              />

              <div className="relative">
                <MapPin className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={feed.locationTag}
                  onChange={(e) => feed.setLocationTag(e.target.value)}
                  placeholder="Add location"
                  className="w-full min-h-[42px] rounded-xl bg-zinc-50 border border-zinc-200 pl-9 pr-3 text-xs text-zinc-800 focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <div className="px-4 py-3 border-t border-zinc-100 bg-zinc-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-zinc-200 bg-white text-xs font-semibold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={feed.publishing || (!feed.caption.trim() && !feed.previewPhoto)}
                className="min-h-[40px] px-5 rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-fuchsia-600 disabled:opacity-45 text-white text-xs font-semibold"
              >
                {feed.publishing ? 'Sharing...' : 'Share'}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeStory && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="relative w-full max-w-sm aspect-[9/16] rounded-3xl overflow-hidden bg-gradient-to-br from-amber-500 via-rose-600 to-fuchsia-800 p-5 flex flex-col justify-between text-white shadow-2xl">
            <div className="space-y-3">
              <div className="h-1 rounded-full bg-white/30 overflow-hidden">
                <div className="h-full w-2/3 bg-white rounded-full" />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-full ${activeStory.avatarBg} font-bold text-xs flex items-center justify-center border border-white/60`}
                  >
                    {activeStory.initials}
                  </div>
                  <span className="text-sm font-semibold">{activeStory.handle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveStory(null)}
                  className="w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 inline-flex items-center justify-center"
                  aria-label="Close story"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-lg font-display font-bold leading-snug">
                Out and about in Metro Manila today ✨
              </p>
              <p className="text-xs text-white/80">Instaground Story · 14m ago</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
