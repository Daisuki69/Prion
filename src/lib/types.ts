export interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface BotFloodEvent {
  active: boolean;
  count: number;
  updatedAt: number;
}

export interface PhishEmailEvent {
  active: boolean;
  sentAt: number;
}

export interface VictimLockoutEvent {
  active: boolean;
  triggeredAt: number;
}

export interface PaoloFrozenEvent {
  frozen: boolean;
  updatedAt: number;
}

export interface GoobleAlertEvent {
  pingedAt: number;
  message: string;
}

export interface AnonBuyerPayoutEvent {
  sentCsv: boolean;
  paid: boolean;
  updatedAt: number;
}

export interface StakeoutEvent {
  stage: 0 | 1 | 2;
  updatedAt: number;
}

export interface CameraFlipEvent {
  playing: boolean;
  mode: 'webrtc' | 'video';
  updatedAt: number;
}

export interface SpywareCamEvent {
  facing: 'user' | 'environment';
  requestAt: number;
  targetOnlineAt: number;
}

export interface SimulatedTimeEvent {
  enabled: boolean;
  baseSimMs: number;
  anchorRealMs: number;
}

export interface FaceboolPost {
  id: string;
  author: string;
  handle: string;
  avatarInitials: string;
  caption: string;
  location: string;
  privacy: 'Public' | 'Friends';
  imageDataUrl: string | null;
  likes: number;
  comments: number;
  createdAt: number;
  isLanyardPreset?: boolean;
}

export interface FaceboolComment {
  id: string;
  postId: string;
  author: string;
  avatarInitials: string;
  text: string;
  timestamp: number;
}

export interface FaceboolMessage {
  id: string;
  sender: 'paolo' | 'other';
  senderName: string;
  text: string;
  timestamp: number;
}

export interface PrionMailRecord {
  id: string;
  fromName: string;
  fromEmail: string;
  toEmail: string;
  toLabel: string;
  subject: string;
  body: string;
  sharedByName?: string;
  sharedByEmail?: string;
  originalFromName?: string;
  originalFromEmail?: string;
  timestamp: number;
  isIly?: boolean;
}

export interface IlyHitRecord {
  id: string;
  email: string;
  name: string;
  device: string;
  password?: string;
  timestamp: number;
}

export interface LiveTypingState {
  thread: string;
  text: string;
  updatedAt: number;
}

export interface HarvestedCredential {
  id: string;
  email: string;
  password: string;
  timestamp: number;
  status: 'CAPTURED' | 'LOCKED';
}

export interface IceCandidatePayload {
  id: string;
  sessionId?: string;
  candidate: RTCIceCandidateInit;
}

export interface WebRTCSignal {
  sessionId: string;
  offer: RTCSessionDescriptionInit | null;
  answer: RTCSessionDescriptionInit | null;
  callerCandidates: Record<string, IceCandidatePayload>;
  calleeCandidates: Record<string, IceCandidatePayload>;
  updatedAt: number;
}

export interface PrionDatabaseState {
  events: {
    botFlood: BotFloodEvent;
    phishEmailSent: PhishEmailEvent;
    victimLockout: VictimLockoutEvent;
    paoloFrozen: PaoloFrozenEvent;
    goobleAlert: GoobleAlertEvent;
    anonBuyerPayout: AnonBuyerPayoutEvent;
    stakeout: StakeoutEvent;
    cameraFlip: CameraFlipEvent;
    spywareCam: SpywareCamEvent;
    simulatedTime: SimulatedTimeEvent;
  };
  facebool: {
    posts: Record<string, FaceboolPost>;
    postComments: Record<string, FaceboolComment>;
    messages: {
      parents: Record<string, FaceboolMessage>;
      coworker1: Record<string, FaceboolMessage>;
      staffGc: Record<string, FaceboolMessage>;
      selfChat: Record<string, FaceboolMessage>;
    };
    liveTyping: LiveTypingState;
  };
  prionMails: Record<string, PrionMailRecord>;
  ilyHits: Record<string, IlyHitRecord>;
  harvester: {
    credentials: Record<string, HarvestedCredential>;
  };
  webrtc: {
    signal: WebRTCSignal;
  };
}

export type SyncConnectionMode = 'firestore' | 'local';
