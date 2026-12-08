import { SOCIAL_PLATFORMS, type SocialPlatform } from './socialPlatforms';

export interface AppAccount {
  email: string;
  name: string;
  initials: string;
  handle: string;
  avatarBg: string;
  isPaolo: boolean;
  isGab: boolean;
}

const PRION_ACCOUNT_KEY = 'prion_app_account_v1';
const FACEBOOL_ACCOUNT_KEY = 'facebool_app_account_v1';
export const ACCOUNT_CHANGE_EVENT = 'prion-account-change';

const AVATAR_PALETTE = [
  'bg-indigo-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-teal-600',
  'bg-violet-600',
  'bg-sky-600',
];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

function titleCase(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

export function normalizeEmailInput(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned.includes('@')) return cleaned;
  return `${cleaned.replace(/\s+/g, '.')}@prion.inc`;
}

export function deriveAccountFromEmail(rawInput: string): AppAccount {
  const email = normalizeEmailInput(rawInput) || 'user@prion.inc';
  const localPart = email.split('@')[0] || 'user';
  const normalizedLocal = localPart.toLowerCase();

  if (
    normalizedLocal === 'paolo' ||
    normalizedLocal === 'paolo.it' ||
    normalizedLocal === 'paolo.santos' ||
    normalizedLocal === 'paolo.santos.it'
  ) {
    return {
      email,
      name: 'Paolo Santos',
      initials: 'PS',
      handle: 'paolo.santos.it',
      avatarBg: 'bg-[#1877f2]',
      isPaolo: true,
      isGab: false,
    };
  }

  if (normalizedLocal === 'gab' || normalizedLocal === 'gab.reyes') {
    return {
      email,
      name: 'Gab Reyes',
      initials: 'GR',
      handle: 'gab.reyes',
      avatarBg: 'bg-slate-800',
      isPaolo: false,
      isGab: true,
    };
  }

  const tokens = localPart
    .split(/[._\-+]+/)
    .map((t) => t.replace(/[^a-z0-9]/gi, ''))
    .filter(Boolean);

  const name =
    tokens.length > 0
      ? tokens.slice(0, 3).map(titleCase).join(' ')
      : titleCase(localPart.slice(0, 20)) || 'Staff User';

  const initials =
    tokens.length >= 2
      ? `${tokens[0][0]}${tokens[1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();

  const avatarBg = AVATAR_PALETTE[hashString(email) % AVATAR_PALETTE.length];

  return {
    email,
    name,
    initials,
    handle: localPart,
    avatarBg,
    isPaolo: false,
    isGab: false,
  };
}

export function emailsMatchAccount(targetEmail: string, account: AppAccount): boolean {
  const normTarget = normalizeEmailInput(targetEmail);
  if (!normTarget) return false;
  if (normTarget === account.email) return true;
  if (account.isPaolo) {
    const targetLocal = normTarget.split('@')[0];
    if (
      targetLocal === 'paolo' ||
      targetLocal === 'paolo.it' ||
      targetLocal === 'paolo.santos' ||
      targetLocal === 'paolo.santos.it'
    ) {
      return true;
    }
  }
  const targetLocal = normTarget.split('@')[0];
  const accountLocal = account.email.split('@')[0];
  return Boolean(targetLocal && accountLocal && targetLocal === accountLocal);
}

export function isMessageFromAccount(
  senderName: string,
  legacySender: 'paolo' | 'other',
  account: AppAccount,
): boolean {
  const normSender = senderName.trim().toLowerCase();
  const normAccName = account.name.trim().toLowerCase();
  if (normSender && normSender === normAccName) return true;
  if (account.isPaolo && (legacySender === 'paolo' || normSender.startsWith('paolo'))) {
    return true;
  }
  if (normSender && normSender === account.email.split('@')[0].toLowerCase()) {
    return true;
  }
  return false;
}

function readStoredAccount(key: string): AppAccount | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppAccount>;
    if (!parsed || typeof parsed.email !== 'string' || !parsed.email.trim()) return null;
    return deriveAccountFromEmail(parsed.email);
  } catch {
    return null;
  }
}

function writeStoredAccount(key: string, account: AppAccount | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (account) {
      window.localStorage.setItem(key, JSON.stringify(account));
    } else {
      window.localStorage.removeItem(key);
    }
    window.dispatchEvent(new CustomEvent(ACCOUNT_CHANGE_EVENT));
  } catch {
    return;
  }
}

export function loadPrionAccount(): AppAccount | null {
  return readStoredAccount(PRION_ACCOUNT_KEY);
}

export function savePrionAccount(account: AppAccount): void {
  writeStoredAccount(PRION_ACCOUNT_KEY, account);
}

export function clearPrionAccount(): void {
  writeStoredAccount(PRION_ACCOUNT_KEY, null);
}

export function loadFaceboolAccount(): AppAccount | null {
  return readStoredAccount(FACEBOOL_ACCOUNT_KEY);
}

export function saveFaceboolAccount(account: AppAccount): void {
  writeStoredAccount(FACEBOOL_ACCOUNT_KEY, account);
}

export function clearFaceboolAccount(): void {
  writeStoredAccount(FACEBOOL_ACCOUNT_KEY, null);
}

export function loadSocialAccount(platform: SocialPlatform): AppAccount | null {
  return readStoredAccount(SOCIAL_PLATFORMS[platform].storageKey);
}

export function saveSocialAccount(platform: SocialPlatform, account: AppAccount): void {
  writeStoredAccount(SOCIAL_PLATFORMS[platform].storageKey, account);
}

export function clearSocialAccount(platform: SocialPlatform): void {
  writeStoredAccount(SOCIAL_PLATFORMS[platform].storageKey, null);
}
