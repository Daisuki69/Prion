export type SocialPlatform = 'facebool' | 'xnet' | 'instaground' | 'tiktalk';

export interface SocialPlatformMeta {
  id: SocialPlatform;
  name: 'Facebool' | 'X-Net' | 'Instaground' | 'TikTalk';
  route: string;
  gabRoute: string;
  storageKey: string;
  directorThreadKey: string;
}

export const SOCIAL_PLATFORMS: Record<SocialPlatform, SocialPlatformMeta> = {
  facebool: {
    id: 'facebool',
    name: 'Facebool',
    route: '/facebool',
    gabRoute: '/facebool?as=gab',
    storageKey: 'facebool_app_account_v1',
    directorThreadKey: 'gab_paolo_post_facebool',
  },
  xnet: {
    id: 'xnet',
    name: 'X-Net',
    route: '/xnet',
    gabRoute: '/xnet?as=gab',
    storageKey: 'xnet_app_account_v1',
    directorThreadKey: 'gab_paolo_post_xnet',
  },
  instaground: {
    id: 'instaground',
    name: 'Instaground',
    route: '/instaground',
    gabRoute: '/instaground?as=gab',
    storageKey: 'instaground_app_account_v1',
    directorThreadKey: 'gab_paolo_post_instaground',
  },
  tiktalk: {
    id: 'tiktalk',
    name: 'TikTalk',
    route: '/tiktalk',
    gabRoute: '/tiktalk?as=gab',
    storageKey: 'tiktalk_app_account_v1',
    directorThreadKey: 'gab_paolo_post_tiktalk',
  },
};

export function encodePlatformHandle(platform: SocialPlatform, rawHandle: string): string {
  const clean = rawHandle.replace(/^(xnet|instaground|tiktalk|facebool)::/i, '').trim() || 'user';
  if (platform === 'facebool') return clean;
  return `${platform}::${clean}`;
}

export function parsePlatformHandle(rawHandle: string): { platform: SocialPlatform; handle: string } {
  const s = (rawHandle || '').trim();
  if (s.startsWith('xnet::')) return { platform: 'xnet', handle: s.slice(6) };
  if (s.startsWith('instaground::')) return { platform: 'instaground', handle: s.slice(13) };
  if (s.startsWith('tiktalk::')) return { platform: 'tiktalk', handle: s.slice(9) };
  if (s.startsWith('facebool::')) return { platform: 'facebool', handle: s.slice(10) };
  return { platform: 'facebool', handle: s || 'user' };
}

export function parseDirectorPostThread(thread: string): SocialPlatform | null {
  if (thread === 'gab_paolo_post_facebool') return 'facebool';
  if (thread === 'gab_paolo_post_xnet') return 'xnet';
  if (thread === 'gab_paolo_post_instaground') return 'instaground';
  if (thread === 'gab_paolo_post_tiktalk') return 'tiktalk';
  return null;
}
