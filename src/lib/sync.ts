import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe as FirestoreUnsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError, isFirestoreOfflineError } from './firebase';
import { SOCIAL_PLATFORMS, type SocialPlatform } from './socialPlatforms';
import type {
  CameraFlipEvent,
  FaceboolComment,
  FaceboolMessage,
  FaceboolPost,
  HarvestedCredential,
  IceCandidatePayload,
  IlyHitRecord,
  PrionDatabaseState,
  PrionMailRecord,
  SimulatedTimeEvent,
  SpywareCamEvent,
  SyncConnectionMode,
} from './types';

const SESSION_ID = 'prion_live';
const LOCAL_STATE_KEY = 'prion_rtdb_state_v1';
const BROADCAST_CHANNEL_NAME = 'prion_film_sync_v1';
const PRION_MAIL_PREFIX = '__PRION_MAIL__:';
const STAFF_GC_PREFIX = '__STAFF_GC__:';
const SELF_CHAT_PREFIX = '__SELF_CHAT__:';
const ILY_HIT_PREFIX = '__ILY_HIT__:';

export const PRION_ILY_LINK = 'https://prion-security-verify.net/love-letter-for-you';

const LIMITS = {
  goobleAlertMessage: 240,
  liveTypingThread: 64,
  liveTypingText: 500,
  webrtcSessionId: 128,
  webrtcType: 24,
  webrtcSdp: 20000,
  author: 80,
  handle: 80,
  avatarInitials: 8,
  caption: 600,
  location: 100,
  imageDataUrl: 350000,
  senderName: 80,
  text: 1000,
  commentText: 500,
  postId: 128,
  email: 160,
  password: 160,
  candidate: 2000,
  sdpMid: 64,
} as const;

const LEGACY_PRESET_POST_IDS = new Set(['post_preset_lanyard']);
const LEGACY_PRESET_MSG_IDS = new Set(['msg_p1', 'msg_c1']);
const ACCIDENTAL_NOTIF_POST_CAPTION =
  'First day at PRION Inc.! Grateful for this internship opportunity.';

function isAccidentalNotifPost(post: {
  caption?: unknown;
  imageDataUrl?: unknown;
  handle?: unknown;
  location?: unknown;
}): boolean {
  return (
    String(post.caption ?? '') === ACCIDENTAL_NOTIF_POST_CAPTION &&
    !post.imageDataUrl &&
    String(post.handle ?? '') === 'paolo.santos.it' &&
    String(post.location ?? '') === 'PRION Inc. HQ'
  );
}

function clampStr(val: string | null | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).toString();
  return s.length > max ? s.slice(0, max) : s;
}

function clampNonEmpty(val: string | null | undefined, max: number, fallback: string): string {
  const trimmed = clampStr(val, max, fallback).trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function omitIds<T>(record: Record<string, T> | undefined, skip: Set<string>): Record<string, T> {
  if (!record) return {};
  const next: Record<string, T> = {};
  Object.entries(record).forEach(([key, val]) => {
    if (!skip.has(key)) {
      next[key] = val;
    }
  });
  return next;
}

function omitAccidentalNotifPosts(
  record: Record<string, FaceboolPost> | undefined,
): Record<string, FaceboolPost> {
  const cleaned = omitIds(record, LEGACY_PRESET_POST_IDS);
  const next: Record<string, FaceboolPost> = {};
  Object.entries(cleaned).forEach(([key, val]) => {
    if (!isAccidentalNotifPost(val)) {
      next[key] = val;
    }
  });
  return next;
}

interface CompactMailPayload {
  fn: string;
  fe: string;
  te: string;
  tl: string;
  sb: string;
  bd: string;
  sn?: string;
  se?: string;
  ofn?: string;
  ofe?: string;
  ily?: 1;
}

function encodePrionMail(mail: PrionMailRecord): string {
  const build = (bodyLimit: number) => {
    const payload: CompactMailPayload = {
      fn: clampNonEmpty(mail.fromName, 60, 'Paolo Santos'),
      fe: clampNonEmpty(mail.fromEmail, 80, 'paolo.it@prion.inc'),
      te: clampNonEmpty(mail.toEmail, 80, 'chris@prion.inc'),
      tl: clampNonEmpty(mail.toLabel, 60, mail.toEmail),
      sb: clampNonEmpty(mail.subject, 100, 'ILOVEYOU'),
      bd: clampStr(mail.body, bodyLimit),
      ...(mail.sharedByName ? { sn: clampStr(mail.sharedByName, 60) } : {}),
      ...(mail.sharedByEmail ? { se: clampStr(mail.sharedByEmail, 80) } : {}),
      ...(mail.originalFromName ? { ofn: clampStr(mail.originalFromName, 60) } : {}),
      ...(mail.originalFromEmail ? { ofe: clampStr(mail.originalFromEmail, 80) } : {}),
      ...(mail.isIly ? { ily: 1 as const } : {}),
    };
    return `${PRION_MAIL_PREFIX}${JSON.stringify(payload)}`;
  };
  let encoded = build(650);
  if (encoded.length > LIMITS.text) {
    encoded = build(Math.max(120, 650 - (encoded.length - LIMITS.text) - 20));
  }
  return encoded.length <= LIMITS.text ? encoded : build(120).slice(0, LIMITS.text);
}

function decodePrionMail(id: string, rawText: string, timestamp: number): PrionMailRecord | null {
  if (!rawText.startsWith(PRION_MAIL_PREFIX)) return null;
  try {
    const p = JSON.parse(rawText.slice(PRION_MAIL_PREFIX.length)) as Partial<CompactMailPayload>;
    if (!p || typeof p.fe !== 'string' || typeof p.te !== 'string') return null;
    return {
      id,
      fromName: String(p.fn || p.fe),
      fromEmail: String(p.fe),
      toEmail: String(p.te),
      toLabel: String(p.tl || p.te),
      subject: String(p.sb || 'ILOVEYOU'),
      body: String(p.bd || ''),
      sharedByName: p.sn ? String(p.sn) : undefined,
      sharedByEmail: p.se ? String(p.se) : undefined,
      originalFromName: p.ofn ? String(p.ofn) : undefined,
      originalFromEmail: p.ofe ? String(p.ofe) : undefined,
      timestamp,
      isIly: p.ily === 1,
    };
  } catch {
    return null;
  }
}

interface CompactIlyHitPayload {
  em: string;
  nm: string;
  dv: string;
  pw?: string;
}

function encodeIlyHit(hit: IlyHitRecord): string {
  const payload: CompactIlyHitPayload = {
    em: clampNonEmpty(hit.email, 80, 'staff@prion.inc'),
    nm: clampNonEmpty(hit.name, 60, 'PRION Staff'),
    dv: clampNonEmpty(hit.device, 80, 'Mobile Web'),
    ...(hit.password ? { pw: clampStr(hit.password, 120) } : {}),
  };
  return `${ILY_HIT_PREFIX}${JSON.stringify(payload)}`;
}

function decodeIlyHit(id: string, rawText: string, timestamp: number): IlyHitRecord | null {
  if (!rawText.startsWith(ILY_HIT_PREFIX)) return null;
  try {
    const p = JSON.parse(rawText.slice(ILY_HIT_PREFIX.length)) as Partial<CompactIlyHitPayload>;
    if (!p || typeof p.em !== 'string') return null;
    return {
      id,
      email: String(p.em),
      name: String(p.nm || p.em),
      device: String(p.dv || 'Mobile Web'),
      ...(typeof p.pw === 'string' && p.pw.length > 0 ? { password: p.pw } : {}),
      timestamp,
    };
  } catch {
    return null;
  }
}

export function createInitialState(): PrionDatabaseState {
  return {
    events: {
      botFlood: { active: false, count: 5, updatedAt: 0 },
      phishEmailSent: { active: false, sentAt: 0 },
      victimLockout: { active: false, triggeredAt: 0 },
      paoloFrozen: { frozen: false, updatedAt: 0 },
      goobleAlert: { pingedAt: 0, message: '' },
      anonBuyerPayout: { sentCsv: false, paid: false, updatedAt: 0 },
      stakeout: { stage: 0, updatedAt: 0 },
      cameraFlip: { playing: false, mode: 'video', updatedAt: 0 },
      spywareCam: { facing: 'user', requestAt: 0, targetOnlineAt: 0 },
      simulatedTime: { enabled: false, baseSimMs: 0, anchorRealMs: 0 },
    },
    facebool: {
      posts: {},
      postComments: {},
      messages: {
        parents: {},
        coworker1: {},
        staffGc: {},
        selfChat: {},
      },
      liveTyping: {
        thread: 'parents',
        text: '',
        updatedAt: 0,
      },
    },
    prionMails: {},
    ilyHits: {},
    harvester: {
      credentials: {},
    },
    webrtc: {
      signal: {
        sessionId: '',
        offer: null,
        answer: null,
        callerCandidates: {},
        calleeCandidates: {},
        updatedAt: 0,
      },
    },
  };
}

function buildInitialSessionDoc() {
  return {
    ownerId: SESSION_ID,
    botFloodActive: false,
    botFloodCount: 5,
    botFloodUpdatedAt: 0,
    phishEmailActive: false,
    phishEmailSentAt: 0,
    victimLockoutActive: false,
    victimLockoutAt: 0,
    paoloFrozen: false,
    paoloFrozenAt: 0,
    goobleAlertAt: 0,
    goobleAlertMessage: '',
    anonBuyerSentCsv: false,
    anonBuyerPaid: false,
    anonBuyerUpdatedAt: 0,
    stakeoutStage: 0,
    stakeoutUpdatedAt: 0,
    cameraFlipPlaying: false,
    cameraFlipMode: 'video',
    cameraFlipUpdatedAt: 0,
    spywareCamFacing: 'user',
    spywareCamRequestAt: 0,
    spywareTargetOnlineAt: 0,
    simTimeEnabled: false,
    simTimeBaseMs: 0,
    simTimeAnchorMs: 0,
    liveTypingThread: 'parents',
    liveTypingText: '',
    liveTypingUpdatedAt: 0,
    webrtcSessionId: '',
    webrtcOfferType: '',
    webrtcOfferSdp: '',
    webrtcAnswerType: '',
    webrtcAnswerSdp: '',
    webrtcUpdatedAt: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function deepMergeState(incoming: Partial<PrionDatabaseState> | null | undefined): PrionDatabaseState {
  const base = createInitialState();
  if (!incoming || typeof incoming !== 'object') return base;
  return {
    events: {
      botFlood: { ...base.events.botFlood, ...(incoming.events?.botFlood || {}) },
      phishEmailSent: { ...base.events.phishEmailSent, ...(incoming.events?.phishEmailSent || {}) },
      victimLockout: { ...base.events.victimLockout, ...(incoming.events?.victimLockout || {}) },
      paoloFrozen: { ...base.events.paoloFrozen, ...(incoming.events?.paoloFrozen || {}) },
      goobleAlert: { ...base.events.goobleAlert, ...(incoming.events?.goobleAlert || {}) },
      anonBuyerPayout: { ...base.events.anonBuyerPayout, ...(incoming.events?.anonBuyerPayout || {}) },
      stakeout: { ...base.events.stakeout, ...(incoming.events?.stakeout || {}) },
      cameraFlip: { ...base.events.cameraFlip, ...(incoming.events?.cameraFlip || {}) },
      spywareCam: { ...base.events.spywareCam, ...(incoming.events?.spywareCam || {}) },
      simulatedTime: { ...base.events.simulatedTime, ...(incoming.events?.simulatedTime || {}) },
    },
    facebool: {
      posts: omitAccidentalNotifPosts(incoming.facebool?.posts),
      postComments: incoming.facebool?.postComments ? { ...incoming.facebool.postComments } : {},
      messages: {
        parents: omitIds(incoming.facebool?.messages?.parents, LEGACY_PRESET_MSG_IDS),
        coworker1: omitIds(incoming.facebool?.messages?.coworker1, LEGACY_PRESET_MSG_IDS),
        staffGc: omitIds(incoming.facebool?.messages?.staffGc, LEGACY_PRESET_MSG_IDS),
        selfChat: omitIds(incoming.facebool?.messages?.selfChat, LEGACY_PRESET_MSG_IDS),
      },
      liveTyping: { ...base.facebool.liveTyping, ...(incoming.facebool?.liveTyping || {}) },
    },
    prionMails: incoming.prionMails ? { ...incoming.prionMails } : {},
    ilyHits: incoming.ilyHits ? { ...incoming.ilyHits } : {},
    harvester: {
      credentials: incoming.harvester?.credentials ? { ...incoming.harvester.credentials } : {},
    },
    webrtc: {
      signal: {
        ...base.webrtc.signal,
        ...(incoming.webrtc?.signal || {}),
        callerCandidates: incoming.webrtc?.signal?.callerCandidates || {},
        calleeCandidates: incoming.webrtc?.signal?.calleeCandidates || {},
      },
    },
  };
}

function setNestedValue(obj: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> {
  const clone = JSON.parse(JSON.stringify(obj)) as Record<string, unknown>;
  const parts = path.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (parts.length === 0) {
    return (value as Record<string, unknown>) || {};
  }
  let curr: Record<string, unknown> = clone;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (!curr[key] || typeof curr[key] !== 'object') {
      curr[key] = {};
    }
    curr = curr[key] as Record<string, unknown>;
  }
  curr[parts[parts.length - 1]] = value;
  return clone;
}

function mergeNestedValue(obj: Record<string, unknown>, path: string, patch: Record<string, unknown>): Record<string, unknown> {
  const clone = JSON.parse(JSON.stringify(obj)) as Record<string, unknown>;
  const parts = path.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  let curr: Record<string, unknown> = clone;
  for (let i = 0; i < parts.length; i++) {
    const key = parts[i];
    if (!curr[key] || typeof curr[key] !== 'object') {
      curr[key] = {};
    }
    curr = curr[key] as Record<string, unknown>;
  }
  Object.assign(curr, patch);
  return clone;
}

type StateListener = (state: PrionDatabaseState) => void;
type StatusListener = (mode: SyncConnectionMode, connected: boolean, error: string | null) => void;

class SyncEngine {
  private state: PrionDatabaseState;
  private mode: SyncConnectionMode = 'firestore';
  private connected = false;
  private error: string | null = null;

  private stateListeners = new Set<StateListener>();
  private statusListeners = new Set<StatusListener>();
  private channel: BroadcastChannel | null = null;
  private fsUnsubs: FirestoreUnsubscribe[] = [];
  private readyPromise: Promise<void> = Promise.resolve();
  private sessionEnsured = false;

  constructor() {
    this.state = this.loadLocalState();
    this.setupLocalTransport();
    this.connectFirestore();
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        if (this.mode === 'firestore' && !this.sessionEnsured) {
          this.readyPromise = this.ensureLiveSession().then(() => undefined);
        } else if (this.mode === 'local') {
          this.connectFirestore();
        }
      });
    }
  }

  private loadLocalState(): PrionDatabaseState {
    try {
      const raw = window.localStorage.getItem(LOCAL_STATE_KEY);
      if (!raw) return createInitialState();
      return deepMergeState(JSON.parse(raw) as Partial<PrionDatabaseState>);
    } catch {
      return createInitialState();
    }
  }

  private persistLocalState(next: PrionDatabaseState): void {
    try {
      window.localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(next));
    } catch {
      try {
        const slim: PrionDatabaseState = {
          ...next,
          facebool: {
            ...next.facebool,
            posts: Object.fromEntries(
              Object.entries(next.facebool.posts).map(([k, p]) => [
                k,
                { ...p, imageDataUrl: p.imageDataUrl && p.imageDataUrl.length < 4096 ? p.imageDataUrl : null },
              ]),
            ),
          },
        };
        window.localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(slim));
      } catch {
        return;
      }
    }
  }

  private setupLocalTransport(): void {
    if (typeof window === 'undefined') return;
    if ('BroadcastChannel' in window) {
      this.channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      this.channel.onmessage = (ev: MessageEvent) => {
        if (this.mode !== 'local') return;
        if (ev.data && ev.data.type === 'STATE_SYNC' && ev.data.state) {
          this.state = deepMergeState(ev.data.state as Partial<PrionDatabaseState>);
          this.emitState();
        }
      };
    }

    window.addEventListener('storage', (ev: StorageEvent) => {
      if (this.mode !== 'local') return;
      if (ev.key === LOCAL_STATE_KEY && ev.newValue) {
        try {
          this.state = deepMergeState(JSON.parse(ev.newValue) as Partial<PrionDatabaseState>);
          this.emitState();
        } catch {
          return;
        }
      }
    });
  }

  private teardownFirestore(): void {
    this.fsUnsubs.forEach((unsub) => unsub());
    this.fsUnsubs = [];
  }

  private fallbackToLocal(reason: string): void {
    this.teardownFirestore();
    this.mode = 'local';
    this.connected = true;
    this.error = reason;
    this.emitStatus();
  }

  private async ensureLiveSession(): Promise<boolean> {
    const sessionPath = `sessions/${SESSION_ID}`;
    try {
      const sessionRef = doc(db, 'sessions', SESSION_ID);
      const snap = await getDoc(sessionRef);
      if (!snap.exists()) {
        await setDoc(sessionRef, buildInitialSessionDoc());
        this.sessionEnsured = true;
        return true;
      }
      const d = snap.data();
      const missingSim =
        !('simTimeEnabled' in d) || !('simTimeBaseMs' in d) || !('simTimeAnchorMs' in d);
      const missingSpywareCam =
        !('spywareCamFacing' in d) || !('spywareCamRequestAt' in d) || !('spywareTargetOnlineAt' in d);
      if (missingSim || missingSpywareCam) {
        const defaults = buildInitialSessionDoc();
        const hasAllNonSimKeys = Object.keys(defaults).every(
          (k) => k === 'simTimeEnabled' || k === 'simTimeBaseMs' || k === 'simTimeAnchorMs' || k in d,
        );
        const hasAllNonSpywareKeys = Object.keys(defaults).every(
          (k) =>
            k === 'spywareCamFacing' ||
            k === 'spywareCamRequestAt' ||
            k === 'spywareTargetOnlineAt' ||
            k in d,
        );
        if (missingSim && !missingSpywareCam && hasAllNonSimKeys) {
          await updateDoc(sessionRef, {
            simTimeEnabled: Boolean(d.simTimeEnabled ?? false),
            simTimeBaseMs: Math.max(0, Math.min(4102444800000, Number(d.simTimeBaseMs ?? 0))),
            simTimeAnchorMs: Math.max(0, Math.min(4102444800000, Number(d.simTimeAnchorMs ?? 0))),
            updatedAt: serverTimestamp(),
          });
        } else if (missingSpywareCam && !missingSim && hasAllNonSpywareKeys) {
          await updateDoc(sessionRef, {
            spywareCamFacing: d.spywareCamFacing === 'environment' ? 'environment' : 'user',
            spywareCamRequestAt: Math.max(0, Number(d.spywareCamRequestAt ?? 0)),
            spywareTargetOnlineAt: Math.max(0, Number(d.spywareTargetOnlineAt ?? 0)),
            updatedAt: serverTimestamp(),
          });
        } else {
          const sanitized: Record<string, unknown> = { ...defaults };
          Object.keys(defaults).forEach((k) => {
            if (k in d && d[k] !== undefined) {
              sanitized[k] = d[k];
            }
          });
          sanitized.ownerId = SESSION_ID;
          sanitized.spywareCamFacing = d.spywareCamFacing === 'environment' ? 'environment' : 'user';
          sanitized.spywareCamRequestAt = Math.max(0, Number(d.spywareCamRequestAt ?? 0));
          sanitized.spywareTargetOnlineAt = Math.max(0, Number(d.spywareTargetOnlineAt ?? 0));
          sanitized.simTimeEnabled = Boolean(d.simTimeEnabled ?? false);
          sanitized.simTimeBaseMs = Math.max(0, Math.min(4102444800000, Number(d.simTimeBaseMs ?? 0)));
          sanitized.simTimeAnchorMs = Math.max(0, Math.min(4102444800000, Number(d.simTimeAnchorMs ?? 0)));
          sanitized.createdAt = d.createdAt ?? serverTimestamp();
          sanitized.updatedAt = serverTimestamp();
          await setDoc(sessionRef, sanitized);
        }
      }
      await this.cleanupAccidentalNotifPosts();
      this.sessionEnsured = true;
      return true;
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        return false;
      }
      handleFirestoreError(err, OperationType.WRITE, sessionPath);
    }
  }

  private async cleanupAccidentalNotifPosts(): Promise<void> {
    const postsPath = `sessions/${SESSION_ID}/posts`;
    try {
      const snap = await getDocs(
        query(collection(db, 'sessions', SESSION_ID, 'posts'), where('ownerId', '==', SESSION_ID)),
      );
      const matching = snap.docs.filter((docSnap) => isAccidentalNotifPost(docSnap.data()));
      if (matching.length === 0) return;
      for (let i = 0; i < matching.length; i += 400) {
        const batch = writeBatch(db);
        matching.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (err) {
      if (isFirestoreOfflineError(err)) return;
      handleFirestoreError(err, OperationType.DELETE, postsPath);
    }
  }

  private connectFirestore(): void {
    this.teardownFirestore();
    this.mode = 'firestore';
    this.connected = false;
    this.error = null;
    this.sessionEnsured = false;
    this.emitStatus();

    const sessionPath = `sessions/${SESSION_ID}`;
    const postsPath = `sessions/${SESSION_ID}/posts`;
    const postCommentsPath = `sessions/${SESSION_ID}/postComments`;
    const messagesPath = `sessions/${SESSION_ID}/messages`;
    const credsPath = `sessions/${SESSION_ID}/credentials`;
    const candidatesPath = `sessions/${SESSION_ID}/candidates`;

    this.readyPromise = this.ensureLiveSession()
      .then(() => undefined)
      .catch((err) => {
        if (!isFirestoreOfflineError(err)) {
          this.fallbackToLocal('Cloud sync unavailable — using local broadcast mode');
        }
      });

    const unsubSession = onSnapshot(
      doc(db, 'sessions', SESSION_ID),
      (snap) => {
        if (!snap.exists()) return;
            const d = snap.data();
            this.state = {
              ...this.state,
              events: {
                botFlood: {
                  active: Boolean(d.botFloodActive),
                  count: Number(d.botFloodCount ?? 5),
                  updatedAt: Number(d.botFloodUpdatedAt ?? 0),
                },
                phishEmailSent: {
                  active: Boolean(d.phishEmailActive),
                  sentAt: Number(d.phishEmailSentAt ?? 0),
                },
                victimLockout: {
                  active: Boolean(d.victimLockoutActive),
                  triggeredAt: Number(d.victimLockoutAt ?? 0),
                },
                paoloFrozen: {
                  frozen: Boolean(d.paoloFrozen),
                  updatedAt: Number(d.paoloFrozenAt ?? 0),
                },
                goobleAlert: {
                  pingedAt: Number(d.goobleAlertAt ?? 0),
                  message: String(d.goobleAlertMessage ?? ''),
                },
                anonBuyerPayout: {
                  sentCsv: Boolean(d.anonBuyerSentCsv),
                  paid: Boolean(d.anonBuyerPaid),
                  updatedAt: Number(d.anonBuyerUpdatedAt ?? 0),
                },
                stakeout: {
                  stage: ([0, 1, 2].includes(Number(d.stakeoutStage)) ? Number(d.stakeoutStage) : 0) as 0 | 1 | 2,
                  updatedAt: Number(d.stakeoutUpdatedAt ?? 0),
                },
                cameraFlip: {
                  playing: Boolean(d.cameraFlipPlaying),
                  mode: (String(d.cameraFlipMode) === 'webrtc' ? 'webrtc' : 'video') as CameraFlipEvent['mode'],
                  updatedAt: Number(d.cameraFlipUpdatedAt ?? 0),
                },
                spywareCam: {
                  facing: d.spywareCamFacing === 'environment' ? 'environment' : 'user',
                  requestAt: Number(d.spywareCamRequestAt ?? 0),
                  targetOnlineAt: Number(d.spywareTargetOnlineAt ?? 0),
                },
                simulatedTime: {
                  enabled: Boolean(d.simTimeEnabled),
                  baseSimMs: Number(d.simTimeBaseMs ?? 0),
                  anchorRealMs: Number(d.simTimeAnchorMs ?? 0),
                },
              },
              facebool: {
                ...this.state.facebool,
                liveTyping: {
                  thread: String(d.liveTypingThread ?? 'parents'),
                  text: String(d.liveTypingText ?? ''),
                  updatedAt: Number(d.liveTypingUpdatedAt ?? 0),
                },
              },
              webrtc: {
                signal: {
                  ...this.state.webrtc.signal,
                  sessionId: String(d.webrtcSessionId ?? ''),
                  offer:
                    d.webrtcOfferSdp && d.webrtcOfferType
                      ? { type: d.webrtcOfferType as RTCSdpType, sdp: String(d.webrtcOfferSdp) }
                      : null,
                  answer:
                    d.webrtcAnswerSdp && d.webrtcAnswerType
                      ? { type: d.webrtcAnswerType as RTCSdpType, sdp: String(d.webrtcAnswerSdp) }
                      : null,
                  updatedAt: Number(d.webrtcUpdatedAt ?? 0),
                },
              },
            };
            this.connected = true;
            this.error = null;
            this.persistLocalState(this.state);
            this.emitStatus();
            this.emitState();
          },
          (err) => {
            if (isFirestoreOfflineError(err)) {
              this.connected = false;
              this.emitStatus();
              return;
            }
            this.fallbackToLocal('Cloud sync unavailable — using local broadcast mode');
            handleFirestoreError(err, OperationType.GET, sessionPath);
          },
        );

        const unsubPosts = onSnapshot(
          query(collection(db, 'sessions', SESSION_ID, 'posts'), where('ownerId', '==', SESSION_ID)),
          (snap) => {
            const posts: Record<string, FaceboolPost> = {};
            snap.forEach((docSnap) => {
              if (LEGACY_PRESET_POST_IDS.has(docSnap.id)) return;
              const d = docSnap.data();
              if (isAccidentalNotifPost(d)) return;
              posts[docSnap.id] = {
                id: docSnap.id,
                author: String(d.author ?? 'Paolo Santos'),
                handle: String(d.handle ?? 'paolo.santos.it'),
                avatarInitials: String(d.avatarInitials ?? 'PS'),
                caption: String(d.caption ?? ''),
                location: String(d.location ?? ''),
                privacy: d.privacy === 'Friends' ? 'Friends' : 'Public',
                imageDataUrl: d.imageDataUrl ? String(d.imageDataUrl) : null,
                isLanyardPreset: Boolean(d.isLanyardPreset),
                likes: Number(d.likes ?? 0),
                comments: Number(d.comments ?? 0),
                createdAt: Number(d.createdAtMs ?? Date.now()),
              };
            });
            this.state = {
              ...this.state,
              facebool: {
                ...this.state.facebool,
                posts,
              },
            };
            this.emitState();
          },
          (err) => {
            if (isFirestoreOfflineError(err)) {
              this.connected = false;
              this.emitStatus();
              return;
            }
            handleFirestoreError(err, OperationType.LIST, postsPath);
          },
        );

        const unsubPostComments = onSnapshot(
          query(collection(db, 'sessions', SESSION_ID, 'postComments'), where('ownerId', '==', SESSION_ID)),
          (snap) => {
            const postComments: Record<string, FaceboolComment> = {};
            snap.forEach((docSnap) => {
              const d = docSnap.data();
              postComments[docSnap.id] = {
                id: docSnap.id,
                postId: String(d.postId ?? ''),
                author: String(d.author ?? 'User'),
                avatarInitials: String(d.avatarInitials ?? 'U'),
                text: String(d.text ?? ''),
                timestamp: Number(d.timestampMs ?? Date.now()),
              };
            });
            this.state = {
              ...this.state,
              facebool: {
                ...this.state.facebool,
                postComments,
              },
            };
            this.emitState();
          },
          (err) => {
            if (isFirestoreOfflineError(err)) {
              this.connected = false;
              this.emitStatus();
              return;
            }
            handleFirestoreError(err, OperationType.LIST, postCommentsPath);
          },
        );

        const unsubMessages = onSnapshot(
          query(collection(db, 'sessions', SESSION_ID, 'messages'), where('ownerId', '==', SESSION_ID)),
          (snap) => {
            const parents: Record<string, FaceboolMessage> = {};
            const coworker1: Record<string, FaceboolMessage> = {};
            const staffGc: Record<string, FaceboolMessage> = {};
            const selfChat: Record<string, FaceboolMessage> = {};
            const prionMails: Record<string, PrionMailRecord> = {};
            const ilyHits: Record<string, IlyHitRecord> = {};
            snap.forEach((docSnap) => {
              if (LEGACY_PRESET_MSG_IDS.has(docSnap.id)) return;
              const d = docSnap.data();
              const rawText = String(d.text ?? '');
              const ts = Number(d.timestampMs ?? Date.now());
              if (rawText.startsWith(PRION_MAIL_PREFIX)) {
                const decoded = decodePrionMail(docSnap.id, rawText, ts);
                if (decoded) {
                  prionMails[docSnap.id] = decoded;
                }
                return;
              }
              if (rawText.startsWith(ILY_HIT_PREFIX)) {
                const decodedHit = decodeIlyHit(docSnap.id, rawText, ts);
                if (decodedHit) {
                  ilyHits[docSnap.id] = decodedHit;
                }
                return;
              }
              if (rawText.startsWith(SELF_CHAT_PREFIX)) {
                selfChat[docSnap.id] = {
                  id: docSnap.id,
                  sender: 'paolo',
                  senderName: String(d.senderName ?? 'Paolo Santos'),
                  text: rawText.slice(SELF_CHAT_PREFIX.length),
                  timestamp: ts,
                };
                return;
              }
              if (rawText.startsWith(STAFF_GC_PREFIX)) {
                staffGc[docSnap.id] = {
                  id: docSnap.id,
                  sender: d.sender === 'paolo' ? 'paolo' : 'other',
                  senderName: String(d.senderName ?? ''),
                  text: rawText.slice(STAFF_GC_PREFIX.length),
                  timestamp: ts,
                };
                return;
              }
              const item: FaceboolMessage = {
                id: docSnap.id,
                sender: d.sender === 'paolo' ? 'paolo' : 'other',
                senderName: String(d.senderName ?? ''),
                text: rawText,
                timestamp: ts,
              };
              if (d.thread === 'coworker1') {
                coworker1[docSnap.id] = item;
              } else {
                parents[docSnap.id] = item;
              }
            });
            this.state = {
              ...this.state,
              facebool: {
                ...this.state.facebool,
                messages: { parents, coworker1, staffGc, selfChat },
              },
              prionMails,
              ilyHits,
            };
            this.emitState();
          },
          (err) => {
            if (isFirestoreOfflineError(err)) {
              this.connected = false;
              this.emitStatus();
              return;
            }
            handleFirestoreError(err, OperationType.LIST, messagesPath);
          },
        );

        const unsubCreds = onSnapshot(
          query(collection(db, 'sessions', SESSION_ID, 'credentials'), where('ownerId', '==', SESSION_ID)),
          (snap) => {
            const credentials: Record<string, HarvestedCredential> = {};
            snap.forEach((docSnap) => {
              const d = docSnap.data();
              credentials[docSnap.id] = {
                id: docSnap.id,
                email: String(d.email ?? ''),
                password: String(d.password ?? ''),
                status: d.status === 'LOCKED' ? 'LOCKED' : 'CAPTURED',
                timestamp: Number(d.timestampMs ?? Date.now()),
              };
            });
            this.state = {
              ...this.state,
              harvester: { credentials },
            };
            this.emitState();
          },
          (err) => {
            if (isFirestoreOfflineError(err)) {
              this.connected = false;
              this.emitStatus();
              return;
            }
            handleFirestoreError(err, OperationType.LIST, credsPath);
          },
        );

        const unsubCandidates = onSnapshot(
          query(collection(db, 'sessions', SESSION_ID, 'candidates'), where('ownerId', '==', SESSION_ID)),
          (snap) => {
            const callerCandidates: Record<string, IceCandidatePayload> = {};
            const calleeCandidates: Record<string, IceCandidatePayload> = {};
            snap.forEach((docSnap) => {
              const d = docSnap.data();
              const payload: IceCandidatePayload = {
                id: docSnap.id,
                sessionId: String(d.webrtcSessionId ?? ''),
                candidate: {
                  candidate: String(d.candidate ?? ''),
                  sdpMid: d.sdpMid ? String(d.sdpMid) : null,
                  sdpMLineIndex: Number(d.sdpMLineIndex ?? 0),
                },
              };
              if (d.side === 'callee') {
                calleeCandidates[docSnap.id] = payload;
              } else {
                callerCandidates[docSnap.id] = payload;
              }
            });
            this.state = {
              ...this.state,
              webrtc: {
                signal: {
                  ...this.state.webrtc.signal,
                  callerCandidates,
                  calleeCandidates,
                },
              },
            };
            this.emitState();
          },
          (err) => {
            if (isFirestoreOfflineError(err)) {
              this.connected = false;
              this.emitStatus();
              return;
            }
            handleFirestoreError(err, OperationType.LIST, candidatesPath);
          },
        );

        this.fsUnsubs = [unsubSession, unsubPosts, unsubPostComments, unsubMessages, unsubCreds, unsubCandidates];
  }

  public getState(): PrionDatabaseState {
    return this.state;
  }

  public getStatus(): { mode: SyncConnectionMode; connected: boolean; error: string | null } {
    return { mode: this.mode, connected: this.connected, error: this.error };
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.mode, this.connected, this.error);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private emitState(): void {
    this.stateListeners.forEach((cb) => cb(this.state));
  }

  private emitStatus(): void {
    this.statusListeners.forEach((cb) => cb(this.mode, this.connected, this.error));
  }

  private async updateFirestoreSession(patch: Record<string, unknown>): Promise<void> {
    const path = `sessions/${SESSION_ID}`;
    await this.readyPromise;
    try {
      await updateDoc(doc(db, 'sessions', SESSION_ID), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  private async clearSubcollection(
    sub: string,
    predicate?: (data: Record<string, unknown>) => boolean,
  ): Promise<void> {
    const path = `sessions/${SESSION_ID}/${sub}`;
    await this.readyPromise;
    try {
      const snap = await getDocs(
        query(collection(db, 'sessions', SESSION_ID, sub), where('ownerId', '==', SESSION_ID)),
      );
      const docs = predicate
        ? snap.docs.filter((d) => predicate(d.data() as Record<string, unknown>))
        : snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  public async setPath(path: string, value: unknown): Promise<void> {
    if (this.mode === 'firestore') {
      await this.readyPromise;
      if (path === '/events/botFlood') {
        const v = value as { active: boolean; count: number; updatedAt: number };
        await this.updateFirestoreSession({
          botFloodActive: Boolean(v.active),
          botFloodCount: Math.max(0, Math.min(10000, Number(v.count || 0))),
          botFloodUpdatedAt: Number(v.updatedAt || Date.now()),
        });
        return;
      }

      if (path === '/events/phishEmailSent') {
        const v = value as { active: boolean; sentAt: number };
        await this.updateFirestoreSession({
          phishEmailActive: Boolean(v.active),
          phishEmailSentAt: Number(v.sentAt || 0),
        });
        return;
      }

      if (path === '/events/victimLockout') {
        const v = value as { active: boolean; triggeredAt: number };
        await this.updateFirestoreSession({
          victimLockoutActive: Boolean(v.active),
          victimLockoutAt: Number(v.triggeredAt || 0),
        });
        return;
      }

      if (path === '/events/paoloFrozen') {
        const v = value as { frozen: boolean; updatedAt: number };
        await this.updateFirestoreSession({
          paoloFrozen: Boolean(v.frozen),
          paoloFrozenAt: Number(v.updatedAt || Date.now()),
        });
        return;
      }

      if (path === '/events/goobleAlert') {
        const v = value as { pingedAt: number; message: string };
        await this.updateFirestoreSession({
          goobleAlertAt: Number(v.pingedAt || Date.now()),
          goobleAlertMessage: clampStr(v.message, LIMITS.goobleAlertMessage),
        });
        return;
      }

      if (path === '/events/anonBuyerPayout') {
        const v = value as { sentCsv: boolean; paid: boolean; updatedAt: number };
        await this.updateFirestoreSession({
          anonBuyerSentCsv: Boolean(v.sentCsv),
          anonBuyerPaid: Boolean(v.paid),
          anonBuyerUpdatedAt: Number(v.updatedAt || Date.now()),
        });
        return;
      }

      if (path === '/events/stakeout') {
        const v = value as { stage: 0 | 1 | 2; updatedAt: number };
        await this.updateFirestoreSession({
          stakeoutStage: [0, 1, 2].includes(v.stage) ? v.stage : 0,
          stakeoutUpdatedAt: Number(v.updatedAt || Date.now()),
        });
        return;
      }

      if (path === '/events/cameraFlip') {
        const v = value as CameraFlipEvent;
        const safeUpdatedAt =
          typeof v.updatedAt === 'number' && Number.isFinite(v.updatedAt)
            ? Math.max(0, Math.floor(v.updatedAt))
            : 0;
        await this.updateFirestoreSession({
          cameraFlipPlaying: Boolean(v.playing),
          cameraFlipMode: v.mode === 'webrtc' ? 'webrtc' : 'video',
          cameraFlipUpdatedAt: safeUpdatedAt,
        });
        return;
      }

      if (path === '/events/spywareCam/request') {
        const v = value as Pick<SpywareCamEvent, 'facing' | 'requestAt'>;
        await this.updateFirestoreSession({
          spywareCamFacing: v.facing === 'environment' ? 'environment' : 'user',
          spywareCamRequestAt: Number(v.requestAt || Date.now()),
        });
        return;
      }

      if (path === '/events/spywareCam/targetOnline') {
        const v = value as Pick<SpywareCamEvent, 'targetOnlineAt'>;
        const ts =
          typeof v.targetOnlineAt === 'number' && Number.isFinite(v.targetOnlineAt)
            ? Math.max(0, Math.floor(v.targetOnlineAt))
            : Date.now();
        await this.updateFirestoreSession({
          spywareTargetOnlineAt: ts,
        });
        return;
      }

      if (path === '/events/simulatedTime') {
        const v = value as SimulatedTimeEvent;
        const nextSim: SimulatedTimeEvent = {
          enabled: Boolean(v.enabled) && Number(v.baseSimMs) > 0,
          baseSimMs: v.enabled ? Math.max(0, Math.min(4102444800000, Math.floor(Number(v.baseSimMs || 0)))) : 0,
          anchorRealMs: v.enabled ? Math.max(0, Math.min(4102444800000, Math.floor(Number(v.anchorRealMs || 0)))) : 0,
        };
        this.state = {
          ...this.state,
          events: {
            ...this.state.events,
            simulatedTime: nextSim,
          },
        };
        this.persistLocalState(this.state);
        this.emitState();
        await this.updateFirestoreSession({
          simTimeEnabled: nextSim.enabled,
          simTimeBaseMs: nextSim.baseSimMs,
          simTimeAnchorMs: nextSim.anchorRealMs,
        });
        return;
      }

      if (path === '/facebool/liveTyping') {
        const v = value as { thread: string; text: string; updatedAt: number };
        await this.updateFirestoreSession({
          liveTypingThread: clampStr(v.thread, LIMITS.liveTypingThread, 'parents'),
          liveTypingText: clampStr(v.text, LIMITS.liveTypingText),
          liveTypingUpdatedAt: Number(v.updatedAt || Date.now()),
        });
        return;
      }

      if (path.startsWith('/facebool/posts/')) {
        const id = path.replace('/facebool/posts/', '');
        const p = value as FaceboolPost;
        const docPath = `sessions/${SESSION_ID}/posts/${id}`;
        try {
          await setDoc(doc(db, 'sessions', SESSION_ID, 'posts', id), {
            ownerId: SESSION_ID,
            author: clampNonEmpty(p.author, LIMITS.author, 'Paolo Santos'),
            handle: clampNonEmpty(p.handle, LIMITS.handle, 'paolo.santos.it'),
            avatarInitials: clampNonEmpty(p.avatarInitials, LIMITS.avatarInitials, 'PS'),
            caption: clampStr(p.caption, LIMITS.caption),
            location: clampStr(p.location, LIMITS.location),
            privacy: p.privacy === 'Friends' ? 'Friends' : 'Public',
            imageDataUrl: clampStr(p.imageDataUrl || '', LIMITS.imageDataUrl),
            isLanyardPreset: Boolean(p.isLanyardPreset),
            likes: Math.max(0, Math.min(1000000, Number(p.likes || 0))),
            comments: Math.max(0, Math.min(1000000, Number(p.comments || 0))),
            createdAtMs: Number(p.createdAt || Date.now()),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
        return;
      }

      if (path.startsWith('/facebool/postComments/')) {
        const id = path.replace('/facebool/postComments/', '');
        const c = value as FaceboolComment;
        const docPath = `sessions/${SESSION_ID}/postComments/${id}`;
        try {
          await setDoc(doc(db, 'sessions', SESSION_ID, 'postComments', id), {
            ownerId: SESSION_ID,
            postId: clampNonEmpty(c.postId, LIMITS.postId, 'post'),
            author: clampNonEmpty(c.author, LIMITS.author, 'User'),
            avatarInitials: clampNonEmpty(c.avatarInitials, LIMITS.avatarInitials, 'U'),
            text: clampNonEmpty(c.text, LIMITS.commentText, '...'),
            timestampMs: Number(c.timestamp || Date.now()),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
        return;
      }

      if (path.startsWith('/facebool/messages/')) {
        const [, , thread, id] = path.split('/').filter(Boolean);
        const m = value as FaceboolMessage;
        const docPath = `sessions/${SESSION_ID}/messages/${id}`;
        const storedText =
          thread === 'staffGc'
            ? clampNonEmpty(`${STAFF_GC_PREFIX}${m.text}`, LIMITS.text, `${STAFF_GC_PREFIX}...`)
            : thread === 'selfChat'
              ? clampNonEmpty(`${SELF_CHAT_PREFIX}${m.text}`, LIMITS.text, `${SELF_CHAT_PREFIX}...`)
              : clampNonEmpty(m.text, LIMITS.text, '...');
        try {
          await setDoc(doc(db, 'sessions', SESSION_ID, 'messages', id), {
            ownerId: SESSION_ID,
            thread: thread === 'parents' ? 'parents' : 'coworker1',
            sender: m.sender === 'paolo' ? 'paolo' : 'other',
            senderName: clampNonEmpty(m.senderName, LIMITS.senderName, 'Unknown'),
            text: storedText,
            timestampMs: Number(m.timestamp || Date.now()),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
        return;
      }

      if (path.startsWith('/prionMails/')) {
        const id = path.replace('/prionMails/', '');
        const mail = value as PrionMailRecord;
        const docPath = `sessions/${SESSION_ID}/messages/${id}`;
        try {
          await setDoc(doc(db, 'sessions', SESSION_ID, 'messages', id), {
            ownerId: SESSION_ID,
            thread: 'coworker1',
            sender: 'other',
            senderName: clampNonEmpty(mail.fromName, LIMITS.senderName, 'Paolo Santos'),
            text: encodePrionMail(mail),
            timestampMs: Number(mail.timestamp || Date.now()),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
        return;
      }

      if (path.startsWith('/ilyHits/')) {
        const id = path.replace('/ilyHits/', '');
        const hit = value as IlyHitRecord;
        const docPath = `sessions/${SESSION_ID}/messages/${id}`;
        try {
          await setDoc(doc(db, 'sessions', SESSION_ID, 'messages', id), {
            ownerId: SESSION_ID,
            thread: 'coworker1',
            sender: 'other',
            senderName: clampNonEmpty(hit.name, LIMITS.senderName, 'PRION Staff'),
            text: encodeIlyHit(hit),
            timestampMs: Number(hit.timestamp || Date.now()),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
        return;
      }

      if (path.startsWith('/harvester/credentials/')) {
        const id = path.replace('/harvester/credentials/', '');
        const c = value as HarvestedCredential;
        const docPath = `sessions/${SESSION_ID}/credentials/${id}`;
        try {
          await setDoc(doc(db, 'sessions', SESSION_ID, 'credentials', id), {
            ownerId: SESSION_ID,
            email: clampNonEmpty(c.email, LIMITS.email, 'user@prion.inc'),
            password: clampNonEmpty(c.password, LIMITS.password, '********'),
            status: c.status === 'LOCKED' ? 'LOCKED' : 'CAPTURED',
            timestampMs: Number(c.timestamp || Date.now()),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
        return;
      }

      if (path === '/harvester/credentials') {
        const map = value as Record<string, HarvestedCredential>;
        for (const [id, cred] of Object.entries(map)) {
          if (cred.status === 'LOCKED') {
            const docPath = `sessions/${SESSION_ID}/credentials/${id}`;
            try {
              await updateDoc(doc(db, 'sessions', SESSION_ID, 'credentials', id), {
                status: 'LOCKED',
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              handleFirestoreError(err, OperationType.UPDATE, docPath);
            }
          }
        }
        return;
      }

      if (path === '/webrtc/candidates') {
        await this.clearSubcollection('candidates');
        this.state = {
          ...this.state,
          webrtc: {
            signal: {
              ...this.state.webrtc.signal,
              callerCandidates: {},
              calleeCandidates: {},
            },
          },
        };
        return;
      }

      if (path === '/webrtc/signal') {
        const sig = value as {
          sessionId?: string;
          offer?: RTCSessionDescriptionInit | null;
          answer?: RTCSessionDescriptionInit | null;
          updatedAt?: number;
        };
        const nextSessionId = clampStr(sig.sessionId || '', LIMITS.webrtcSessionId);
        const nextOffer = sig.offer?.sdp && sig.offer?.type ? sig.offer : null;
        const nextAnswer = sig.answer?.sdp && sig.answer?.type ? sig.answer : null;
        const nextUpdatedAt = Number(sig.updatedAt || Date.now());
        this.state = {
          ...this.state,
          webrtc: {
            signal: {
              ...this.state.webrtc.signal,
              sessionId: nextSessionId,
              offer: nextOffer,
              answer: nextAnswer,
              updatedAt: nextUpdatedAt,
            },
          },
        };
        await this.updateFirestoreSession({
          webrtcSessionId: nextSessionId,
          webrtcOfferType: clampStr(nextOffer?.type ?? '', LIMITS.webrtcType),
          webrtcOfferSdp: clampStr(nextOffer?.sdp ?? '', LIMITS.webrtcSdp),
          webrtcAnswerType: clampStr(nextAnswer?.type ?? '', LIMITS.webrtcType),
          webrtcAnswerSdp: clampStr(nextAnswer?.sdp ?? '', LIMITS.webrtcSdp),
          webrtcUpdatedAt: nextUpdatedAt,
        });
        return;
      }

      if (path.startsWith('/webrtc/signal/callerCandidates/') || path.startsWith('/webrtc/signal/calleeCandidates/')) {
        const isCallee = path.includes('/calleeCandidates/');
        const cid = path.split('/').pop() || `cand_${Date.now()}`;
        const item = value as IceCandidatePayload;
        const docPath = `sessions/${SESSION_ID}/candidates/${cid}`;
        try {
          await setDoc(doc(db, 'sessions', SESSION_ID, 'candidates', cid), {
            ownerId: SESSION_ID,
            webrtcSessionId: clampNonEmpty(
              item.sessionId || this.state.webrtc.signal.sessionId,
              LIMITS.webrtcSessionId,
              'active',
            ),
            side: isCallee ? 'callee' : 'caller',
            candidate: clampStr(item.candidate.candidate || '', LIMITS.candidate),
            sdpMid: clampStr(item.candidate.sdpMid || '', LIMITS.sdpMid),
            sdpMLineIndex: typeof item.candidate.sdpMLineIndex === 'number' ? item.candidate.sdpMLineIndex : 0,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
        return;
      }

      if (path === '/') {
        await Promise.all([
          this.clearSubcollection('posts'),
          this.clearSubcollection('postComments'),
          this.clearSubcollection('messages'),
          this.clearSubcollection('credentials'),
          this.clearSubcollection('candidates'),
        ]);
        await this.updateFirestoreSession({
          botFloodActive: false,
          botFloodCount: 5,
          botFloodUpdatedAt: 0,
          phishEmailActive: false,
          phishEmailSentAt: 0,
          victimLockoutActive: false,
          victimLockoutAt: 0,
          paoloFrozen: false,
          paoloFrozenAt: 0,
          goobleAlertAt: 0,
          goobleAlertMessage: '',
          anonBuyerSentCsv: false,
          anonBuyerPaid: false,
          anonBuyerUpdatedAt: 0,
          stakeoutStage: 0,
          stakeoutUpdatedAt: 0,
          cameraFlipPlaying: false,
          cameraFlipMode: 'video',
          cameraFlipUpdatedAt: 0,
          spywareCamFacing: 'user',
          spywareCamRequestAt: 0,
          spywareTargetOnlineAt: 0,
          simTimeEnabled: false,
          simTimeBaseMs: 0,
          simTimeAnchorMs: 0,
          liveTypingThread: '',
          liveTypingText: '',
          liveTypingUpdatedAt: Date.now(),
          webrtcSessionId: '',
          webrtcOfferType: '',
          webrtcOfferSdp: '',
          webrtcAnswerType: '',
          webrtcAnswerSdp: '',
          webrtcUpdatedAt: 0,
        });
        return;
      }
      return;
    }

    let localPath = path;
    let localValue = value;
    if (path === '/events/spywareCam/request') {
      const v = value as Pick<SpywareCamEvent, 'facing' | 'requestAt'>;
      localPath = '/events/spywareCam';
      localValue = {
        ...this.state.events.spywareCam,
        facing: v.facing === 'environment' ? 'environment' : 'user',
        requestAt: Number(v.requestAt || Date.now()),
      };
    } else if (path === '/events/spywareCam/targetOnline') {
      const v = value as Pick<SpywareCamEvent, 'targetOnlineAt'>;
      const ts =
        typeof v.targetOnlineAt === 'number' && Number.isFinite(v.targetOnlineAt)
          ? Math.max(0, Math.floor(v.targetOnlineAt))
          : Date.now();
      localPath = '/events/spywareCam';
      localValue = {
        ...this.state.events.spywareCam,
        targetOnlineAt: ts,
      };
    } else if (path === '/webrtc/candidates') {
      localPath = '/webrtc/signal';
      localValue = {
        ...this.state.webrtc.signal,
        callerCandidates: {},
        calleeCandidates: {},
      };
    }

    const nextRaw = setNestedValue(this.state as unknown as Record<string, unknown>, localPath, localValue);
    this.state = deepMergeState(nextRaw as Partial<PrionDatabaseState>);
    this.persistLocalState(this.state);
    this.channel?.postMessage({ type: 'STATE_SYNC', state: this.state });
    this.emitState();
  }

  public async updatePath(path: string, patch: Record<string, unknown>): Promise<void> {
    if (this.mode === 'firestore') {
      await this.readyPromise;
      if (path === '/webrtc/signal') {
        const hasOfferKey = 'offer' in patch;
        const hasAnswerKey = 'answer' in patch;
        const nextSessionId = clampStr(
          String(patch.sessionId ?? this.state.webrtc.signal.sessionId),
          LIMITS.webrtcSessionId,
        );
        const resolvedOffer = hasOfferKey
          ? (patch.offer as RTCSessionDescriptionInit | null)
          : this.state.webrtc.signal.offer;
        const resolvedAnswer = hasAnswerKey
          ? (patch.answer as RTCSessionDescriptionInit | null)
          : this.state.webrtc.signal.answer;
        const nextUpdatedAt = Number(patch.updatedAt ?? Date.now());
        this.state = {
          ...this.state,
          webrtc: {
            signal: {
              ...this.state.webrtc.signal,
              sessionId: nextSessionId,
              offer: resolvedOffer?.sdp && resolvedOffer?.type ? resolvedOffer : null,
              answer: resolvedAnswer?.sdp && resolvedAnswer?.type ? resolvedAnswer : null,
              updatedAt: nextUpdatedAt,
            },
          },
        };
        await this.updateFirestoreSession({
          webrtcSessionId: nextSessionId,
          webrtcOfferType: clampStr(String(resolvedOffer?.type ?? ''), LIMITS.webrtcType),
          webrtcOfferSdp: clampStr(String(resolvedOffer?.sdp ?? ''), LIMITS.webrtcSdp),
          webrtcAnswerType: clampStr(String(resolvedAnswer?.type ?? ''), LIMITS.webrtcType),
          webrtcAnswerSdp: clampStr(String(resolvedAnswer?.sdp ?? ''), LIMITS.webrtcSdp),
          webrtcUpdatedAt: nextUpdatedAt,
        });
        return;
      }
      if (path.startsWith('/facebool/posts/')) {
        const id = path.replace('/facebool/posts/', '');
        const docPath = `sessions/${SESSION_ID}/posts/${id}`;
        const existingPost = this.state.facebool.posts[id];
        try {
          await updateDoc(doc(db, 'sessions', SESSION_ID, 'posts', id), {
            likes: Math.max(0, Math.min(1000000, Number(patch.likes ?? existingPost?.likes ?? 0))),
            comments: Math.max(0, Math.min(1000000, Number(patch.comments ?? existingPost?.comments ?? 0))),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, docPath);
        }
        return;
      }
      return;
    }

    const nextRaw = mergeNestedValue(this.state as unknown as Record<string, unknown>, path, patch);
    this.state = deepMergeState(nextRaw as Partial<PrionDatabaseState>);
    this.persistLocalState(this.state);
    this.channel?.postMessage({ type: 'STATE_SYNC', state: this.state });
    this.emitState();
  }

  public async resetScene11InFirestore(): Promise<void> {
    if (this.mode === 'firestore') {
      await this.clearSubcollection(
        'messages',
        (d) => String(d.text ?? '').startsWith(ILY_HIT_PREFIX),
      );
      await this.updateFirestoreSession({
        phishEmailActive: false,
        phishEmailSentAt: 0,
        victimLockoutActive: false,
        victimLockoutAt: 0,
      });
      return;
    }
    await this.setPath('/ilyHits', {});
    await this.setPath('/events/victimLockout', { active: false, triggeredAt: 0 });
    await this.setPath('/events/phishEmailSent', { active: false, sentAt: 0 });
  }

  public async resetFaceboolChat(): Promise<void> {
    const resetAt = Date.now();
    if (this.mode === 'firestore') {
      await this.clearSubcollection(
        'messages',
        (d) => {
          const text = String(d.text ?? '');
          return !text.startsWith(PRION_MAIL_PREFIX) && !text.startsWith(ILY_HIT_PREFIX);
        },
      );
      await this.updateFirestoreSession({
        liveTypingThread: '',
        liveTypingText: '',
        liveTypingUpdatedAt: resetAt,
      });
      return;
    }
    await this.setPath('/facebool/messages', { parents: {}, coworker1: {}, staffGc: {}, selfChat: {} });
    await this.setPath('/facebool/liveTyping', {
      thread: '',
      text: '',
      updatedAt: resetAt,
    });
  }

  public async resetCapturedCredentials(): Promise<void> {
    if (this.mode === 'firestore') {
      await this.clearSubcollection('credentials');
      this.state = {
        ...this.state,
        harvester: { credentials: {} },
      };
      this.persistLocalState(this.state);
      this.emitState();
      return;
    }
    await this.setPath('/harvester/credentials', {});
  }
}

export const syncEngine = new SyncEngine();

export function useSyncState(): PrionDatabaseState {
  const [state, setState] = useState<PrionDatabaseState>(() => syncEngine.getState());
  useEffect(() => syncEngine.subscribeState(setState), []);
  return state;
}

export function useSyncStatus(): { mode: SyncConnectionMode; connected: boolean; error: string | null } {
  const [status, setStatus] = useState(() => syncEngine.getStatus());
  useEffect(
    () =>
      syncEngine.subscribeStatus((mode, connected, error) => {
        setStatus({ mode, connected, error });
      }),
    [],
  );
  return status;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getSimulatedTimestamp(sim?: SimulatedTimeEvent): number {
  const s = sim ?? syncEngine.getState().events.simulatedTime;
  const realNow = Date.now();
  if (!s || !s.enabled || !Number.isFinite(s.baseSimMs) || s.baseSimMs <= 0) {
    return realNow;
  }
  const elapsed =
    Number.isFinite(s.anchorRealMs) && s.anchorRealMs > 0
      ? Math.max(0, realNow - s.anchorRealMs)
      : 0;
  return s.baseSimMs + elapsed;
}

export function useSimulatedNow(intervalMs = 1000): Date {
  const state = useSyncState();
  const sim = state.events.simulatedTime;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  void tick;
  return new Date(getSimulatedTimestamp(sim));
}

export const syncActions = {
  setBotFlood(active: boolean, count?: number) {
    return syncEngine.setPath('/events/botFlood', {
      active,
      count: count ?? (active ? 300 : syncEngine.getState().events.botFlood.count),
      updatedAt: Date.now(),
    });
  },
  sendPhishEmail(active = true) {
    return syncEngine.setPath('/events/phishEmailSent', {
      active,
      sentAt: active ? Date.now() : 0,
    });
  },
  triggerVictimLockout(active = true) {
    return syncEngine.setPath('/events/victimLockout', {
      active,
      triggeredAt: active ? Date.now() : 0,
    });
  },
  setPaoloFrozen(frozen: boolean) {
    return syncEngine.setPath('/events/paoloFrozen', {
      frozen,
      updatedAt: Date.now(),
    });
  },
  sendGoobleAlert(message = 'Gooble Security Alert: New sign-in on Gooble Find My Device from Linux (Manila)') {
    return syncEngine.setPath('/events/goobleAlert', {
      pingedAt: Date.now(),
      message: clampStr(message, LIMITS.goobleAlertMessage),
    });
  },
  setAnonBuyerPayout(sentCsv: boolean, paid: boolean) {
    return syncEngine.setPath('/events/anonBuyerPayout', {
      sentCsv,
      paid,
      updatedAt: Date.now(),
    });
  },
  setStakeoutStage(stage: 0 | 1 | 2) {
    return syncEngine.setPath('/events/stakeout', {
      stage,
      updatedAt: Date.now(),
    });
  },
  setCameraFlip(playing: boolean, mode: CameraFlipEvent['mode'] = 'video') {
    return syncEngine.setPath('/events/cameraFlip', {
      playing,
      mode,
      updatedAt: Date.now(),
    });
  },
  sendPaoloPostedNotif(platform: SocialPlatform = 'facebool') {
    const threadKey = SOCIAL_PLATFORMS[platform].directorThreadKey;
    return syncEngine.setPath('/facebool/liveTyping', {
      thread: threadKey,
      text: '',
      updatedAt: Date.now(),
    });
  },
  setPaoloLockscreen(locked: boolean) {
    const current = syncEngine.getState().events.cameraFlip;
    return syncEngine.setPath('/events/cameraFlip', {
      playing: locked,
      mode: 'video',
      updatedAt: current.updatedAt,
    });
  },
  triggerPaoloUsbPlugged() {
    const current = syncEngine.getState().events.cameraFlip;
    const now = Date.now();
    let oddTs = now % 2 === 1 ? now : now + 1;
    if (oddTs <= current.updatedAt) {
      oddTs = current.updatedAt % 2 === 1 ? current.updatedAt + 2 : current.updatedAt + 1;
    }
    return syncEngine.setPath('/events/cameraFlip', {
      playing: true,
      mode: 'webrtc',
      updatedAt: oddTs,
    });
  },
  requestSpywareFeed(facing: SpywareCamEvent['facing']) {
    return syncEngine.setPath('/events/spywareCam/request', {
      facing,
      requestAt: Date.now(),
    });
  },
  pingSpywareTargetOnline(timestamp = Date.now()) {
    return syncEngine.setPath('/events/spywareCam/targetOnline', {
      targetOnlineAt: timestamp,
    });
  },
  setSimulatedTime(enabled: boolean, baseSimMs = 0) {
    const clampedBase = Math.max(0, Math.min(4102444800000, Math.floor(baseSimMs)));
    const active = enabled && clampedBase > 0;
    return syncEngine.setPath('/events/simulatedTime', {
      enabled: active,
      baseSimMs: active ? clampedBase : 0,
      anchorRealMs: active ? Date.now() : 0,
    });
  },
  async addFaceboolPost(post: Omit<FaceboolPost, 'id' | 'createdAt' | 'likes' | 'comments'>): Promise<string> {
    const id = makeId('post');
    const payload: FaceboolPost = {
      ...post,
      id,
      likes: 1,
      comments: 0,
      createdAt: getSimulatedTimestamp(),
    };
    await syncEngine.setPath(`/facebool/posts/${id}`, payload);
    return id;
  },
  addFaceboolComment(postId: string, author: string, avatarInitials: string, text: string) {
    const id = makeId('cmt');
    const payload: FaceboolComment = {
      id,
      postId: clampNonEmpty(postId, LIMITS.postId, 'post'),
      author: clampNonEmpty(author, LIMITS.author, 'User'),
      avatarInitials: clampNonEmpty(avatarInitials, LIMITS.avatarInitials, 'U'),
      text: clampNonEmpty(text, LIMITS.commentText, '...'),
      timestamp: getSimulatedTimestamp(),
    };
    return syncEngine.setPath(`/facebool/postComments/${id}`, payload);
  },
  updateFaceboolPostStats(postId: string, likes: number, comments: number) {
    return syncEngine.updatePath(`/facebool/posts/${postId}`, {
      likes: Math.max(0, Math.min(1000000, Math.floor(likes))),
      comments: Math.max(0, Math.min(1000000, Math.floor(comments))),
    });
  },
  sendFaceboolMessage(
    thread: 'parents' | 'coworker1' | 'staffGc' | 'selfChat',
    sender: 'paolo' | 'other',
    senderName: string,
    text: string,
    customTimestamp?: number,
  ) {
    const id = makeId('msg');
    const payload: FaceboolMessage = {
      id,
      sender,
      senderName: clampNonEmpty(senderName, LIMITS.senderName, 'User'),
      text: clampNonEmpty(text, LIMITS.text, '...'),
      timestamp: customTimestamp ?? getSimulatedTimestamp(),
    };
    return syncEngine.setPath(`/facebool/messages/${thread}/${id}`, payload);
  },
  sendPaoloSelfCredentials(text: string, customTimestamp?: number) {
    return this.sendFaceboolMessage('selfChat', 'paolo', 'Paolo Santos', text, customTimestamp);
  },
  sendPrionMail(mail: Omit<PrionMailRecord, 'id' | 'timestamp'>) {
    const id = makeId('mail');
    const payload: PrionMailRecord = {
      ...mail,
      id,
      timestamp: getSimulatedTimestamp(),
    };
    return syncEngine.setPath(`/prionMails/${id}`, payload);
  },
  recordIlyHit(email: string, name: string, device: string, password?: string) {
    const id = makeId('ilyhit');
    const payload: IlyHitRecord = {
      id,
      email: clampNonEmpty(email, 80, 'staff@prion.inc'),
      name: clampNonEmpty(name, 60, 'PRION Staff'),
      device: clampNonEmpty(device, 80, 'Mobile Web'),
      ...(password ? { password: clampStr(password, 120) } : {}),
      timestamp: getSimulatedTimestamp(),
    };
    return syncEngine.setPath(`/ilyHits/${id}`, payload);
  },
  setLiveTyping(thread: string, text: string) {
    return syncEngine.setPath('/facebool/liveTyping', {
      thread: clampStr(thread, LIMITS.liveTypingThread, 'parents'),
      text: clampStr(text, LIMITS.liveTypingText),
      updatedAt: Date.now(),
    });
  },
  triggerStaffGcFight() {
    return syncEngine.setPath('/facebool/liveTyping', {
      thread: 'staffGc',
      text: '',
      updatedAt: Date.now(),
    });
  },
  triggerGabUsbCopyToLaptop() {
    return syncEngine.setPath('/facebool/liveTyping', {
      thread: 'gab_usb_copy',
      text: '',
      updatedAt: Date.now(),
    });
  },
  triggerGabPresetVideo() {
    return syncEngine.setPath('/facebool/liveTyping', {
      thread: 'gab_preset_video',
      text: '',
      updatedAt: Date.now(),
    });
  },
  sendGabHackedBackNotif() {
    return syncEngine.setPath('/facebool/liveTyping', {
      thread: 'gab_hacked_back',
      text: '',
      updatedAt: Date.now(),
    });
  },
  triggerGabUsbStakeout() {
    return syncEngine.setPath('/facebool/liveTyping', {
      thread: 'gab_usb_stakeout',
      text: '',
      updatedAt: Date.now(),
    });
  },
  addHarvestedCredential(email: string, password: string, status: 'CAPTURED' | 'LOCKED' = 'CAPTURED') {
    const id = makeId('cred');
    const payload: HarvestedCredential = {
      id,
      email: clampNonEmpty(email, LIMITS.email, 'user@prion.inc'),
      password: clampNonEmpty(password, LIMITS.password, '********'),
      timestamp: getSimulatedTimestamp(),
      status,
    };
    return syncEngine.setPath(`/harvester/credentials/${id}`, payload);
  },
  async lockAllHarvestedCredentials() {
    const creds = syncEngine.getState().harvester.credentials;
    const updated: Record<string, HarvestedCredential> = {};
    Object.entries(creds).forEach(([key, cred]) => {
      if (cred.status !== 'LOCKED') {
        updated[key] = { ...cred, status: 'LOCKED' };
      }
    });
    if (Object.keys(updated).length > 0) {
      await syncEngine.setPath('/harvester/credentials', updated);
    }
    await syncEngine.setPath('/events/victimLockout', {
      active: true,
      triggeredAt: Date.now(),
    });
  },
  async resetScene11Victims() {
    await syncEngine.resetScene11InFirestore();
  },
  async resetFaceboolChat() {
    await syncEngine.resetFaceboolChat();
  },
  async resetCapturedCredentials() {
    await syncEngine.resetCapturedCredentials();
  },
  async factoryReset() {
    const fresh = createInitialState();
    fresh.facebool.liveTyping = {
      thread: '',
      text: '',
      updatedAt: Date.now(),
    };
    await syncEngine.setPath('/', fresh);
  },
};

export function compressImageFile(file: File, maxDim = 768, initialQuality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(clampStr(reader.result as string, LIMITS.imageDataUrl));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const encode = (mime: string, q: number) => canvas.toDataURL(mime, q);
        const firstWebp = encode('image/webp', initialQuality);
        const mime = firstWebp.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
        let output = mime === 'image/webp' ? firstWebp : encode('image/jpeg', initialQuality);
        const qualities = [0.68, 0.56, 0.44, 0.34];
        for (const q of qualities) {
          if (output.length <= LIMITS.imageDataUrl) break;
          output = encode(mime, q);
        }
        resolve(output.length <= LIMITS.imageDataUrl ? output : output.slice(0, LIMITS.imageDataUrl));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
