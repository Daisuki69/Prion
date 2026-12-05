import { syncEngine } from './sync';
import type { IceCandidatePayload, PrionDatabaseState } from './types';

export const TAB_PEER_ID = Math.random().toString(36).slice(2, 8);

let activeViewerCount = 0;
const viewerListeners = new Set<(active: boolean) => void>();

export function hasLocalCameraViewer(): boolean {
  return activeViewerCount > 0;
}

export function registerCameraViewer(): () => void {
  activeViewerCount += 1;
  if (activeViewerCount === 1) {
    viewerListeners.forEach((cb) => cb(true));
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeViewerCount = Math.max(0, activeViewerCount - 1);
    if (activeViewerCount === 0) {
      viewerListeners.forEach((cb) => cb(false));
    }
  };
}

export function subscribeCameraViewer(listener: (active: boolean) => void): () => void {
  viewerListeners.add(listener);
  listener(activeViewerCount > 0);
  return () => {
    viewerListeners.delete(listener);
  };
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:openrelay.metered.ca:80' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
  iceCandidatePoolSize: 4,
};

const STALE_OFFER_MS = 60000;

function parseSessionMeta(sessionId: string): { kind: 'tgt' | 'vwr' | 'other'; peerId: string } {
  const parts = sessionId.split('_');
  if (parts.length >= 4 && parts[0] === 'sess' && (parts[1] === 'tgt' || parts[1] === 'vwr')) {
    return { kind: parts[1], peerId: parts[2] };
  }
  return { kind: 'other', peerId: '' };
}

export async function acquireTargetMediaStream(
  facingMode: 'user' | 'environment',
): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API unavailable in this browser');
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: true,
    });
  } catch {
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode } },
        audio: false,
      });
    } catch {
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      } catch {
        return await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
    }
  }
}

export class WebRTCBroadcaster {
  private pc: RTCPeerConnection | null = null;
  private unsub: (() => void) | null = null;
  private appliedCandidates = new Set<string>();
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private remoteDescriptionReady = false;
  private answerApplied = false;
  private sessionId = '';
  private startToken = 0;

  public async start(stream: MediaStream, onStateChange?: (state: string) => void): Promise<void> {
    this.stop();
    const token = ++this.startToken;
    const sessionId = `sess_tgt_${TAB_PEER_ID}_${Date.now()}`;
    this.sessionId = sessionId;
    this.appliedCandidates.clear();
    this.pendingCandidates = [];
    this.remoteDescriptionReady = false;
    this.answerApplied = false;

    await syncEngine.setPath('/webrtc/candidates', null);
    if (this.startToken !== token) return;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;

    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    pc.onconnectionstatechange = () => {
      if (this.startToken !== token) return;
      onStateChange?.(pc.connectionState);
    };

    pc.oniceconnectionstatechange = () => {
      if (this.startToken !== token) return;
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        onStateChange?.('connected');
      } else if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
        onStateChange?.(pc.iceConnectionState);
      }
    };

    pc.onicecandidate = (event) => {
      if (this.startToken !== token || !event.candidate) return;
      const cid = `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const payload: IceCandidatePayload = {
        id: cid,
        sessionId,
        candidate: event.candidate.toJSON(),
      };
      syncEngine.setPath(`/webrtc/signal/callerCandidates/${cid}`, payload).catch(() => {});
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    if (this.startToken !== token || this.pc !== pc) return;

    await syncEngine.setPath('/webrtc/signal', {
      sessionId,
      offer: { type: offer.type, sdp: offer.sdp },
      answer: null,
      updatedAt: Date.now(),
    });

    if (this.startToken !== token || this.pc !== pc) return;

    this.unsub = syncEngine.subscribeState((state: PrionDatabaseState) => {
      const sig = state.webrtc.signal;
      if (!this.pc || this.pc !== pc || sig.sessionId !== sessionId) return;

      if (sig.answer && !this.answerApplied) {
        this.answerApplied = true;
        pc.setRemoteDescription(new RTCSessionDescription(sig.answer))
          .then(() => {
            if (this.pc !== pc) return;
            this.remoteDescriptionReady = true;
            const queued = this.pendingCandidates.splice(0);
            queued.forEach((cand) => {
              pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            });
          })
          .catch(() => {
            this.answerApplied = false;
          });
      }

      if (sig.calleeCandidates) {
        Object.values(sig.calleeCandidates).forEach((item) => {
          if (!item || !item.id || this.appliedCandidates.has(item.id)) return;
          if (item.sessionId && item.sessionId !== sessionId) return;
          this.appliedCandidates.add(item.id);
          if (this.remoteDescriptionReady) {
            pc.addIceCandidate(new RTCIceCandidate(item.candidate)).catch(() => {});
          } else {
            this.pendingCandidates.push(item.candidate);
          }
        });
      }
    });
  }

  public stop(): void {
    this.startToken += 1;
    if (this.unsub) {
      this.unsub();
      this.unsub = null;
    }
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    this.sessionId = '';
    this.answerApplied = false;
    this.remoteDescriptionReady = false;
    this.pendingCandidates = [];
    this.appliedCandidates.clear();
  }
}

export interface DuplexViewerOptions {
  getLocalStream: () => Promise<MediaStream | null>;
  onRemoteStream: (stream: MediaStream) => void;
  onStateChange?: (state: string) => void;
  ignoreSessionId?: string;
}

export class WebRTCDuplexViewer {
  private pc: RTCPeerConnection | null = null;
  private unsub: (() => void) | null = null;
  private callerDelayTimer: number | null = null;
  private role: 'idle' | 'caller' | 'callee' = 'idle';
  private activeSessionId = '';
  private offerPublishedAt = 0;
  private answerApplied = false;
  private remoteDescriptionReady = false;
  private appliedCandidates = new Set<string>();
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private runToken = 0;

  public start(options: DuplexViewerOptions): void {
    this.stop();
    const token = ++this.runToken;
    const ignored = options.ignoreSessionId || '';

    this.unsub = syncEngine.subscribeState((state: PrionDatabaseState) => {
      if (this.runToken !== token) return;
      const sig = state.webrtc.signal;

      if (this.role === 'caller' && this.activeSessionId && sig.sessionId === this.activeSessionId) {
        if (sig.answer && !this.answerApplied && this.pc) {
          const activePc = this.pc;
          this.answerApplied = true;
          activePc
            .setRemoteDescription(new RTCSessionDescription(sig.answer))
            .then(() => {
              if (this.runToken !== token || this.pc !== activePc) return;
              this.remoteDescriptionReady = true;
              const queued = this.pendingCandidates.splice(0);
              queued.forEach((cand) => {
                activePc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
              });
            })
            .catch(() => {
              this.answerApplied = false;
            });
        }

        if (this.pc && sig.calleeCandidates) {
          this.consumeCandidates(sig.calleeCandidates, this.activeSessionId);
        }
        return;
      }

      if (this.role === 'callee' && this.activeSessionId && sig.sessionId === this.activeSessionId) {
        if (this.pc && sig.callerCandidates) {
          this.consumeCandidates(sig.callerCandidates, this.activeSessionId);
        }
        return;
      }

      if (!sig.sessionId || !sig.offer || sig.answer) return;
      if (ignored && sig.sessionId === ignored) return;
      if (sig.updatedAt > 0 && Date.now() - sig.updatedAt > STALE_OFFER_MS) return;

      const meta = parseSessionMeta(sig.sessionId);
      if (meta.peerId === TAB_PEER_ID) return;

      const canYieldCaller =
        this.role === 'caller' &&
        !this.answerApplied &&
        (meta.kind === 'tgt' ||
          meta.peerId > TAB_PEER_ID ||
          sig.updatedAt > this.offerPublishedAt + 2000);

      if (this.role === 'idle' || canYieldCaller) {
        this.clearCallerDelay();
        void this.answerOffer(token, sig.sessionId, sig.offer, options);
      }
    });

    this.callerDelayTimer = window.setTimeout(() => {
      if (this.runToken !== token || this.role !== 'idle') return;
      void this.publishViewerOffer(token, options);
    }, 1400);
  }

  private clearCallerDelay(): void {
    if (this.callerDelayTimer !== null) {
      window.clearTimeout(this.callerDelayTimer);
      this.callerDelayTimer = null;
    }
  }

  private resetPeer(): void {
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    this.appliedCandidates.clear();
    this.pendingCandidates = [];
    this.remoteDescriptionReady = false;
    this.answerApplied = false;
  }

  private consumeCandidates(
    candidatesMap: Record<string, IceCandidatePayload>,
    sessionId: string,
  ): void {
    Object.values(candidatesMap).forEach((item) => {
      if (!item || !item.id || this.appliedCandidates.has(item.id)) return;
      if (item.sessionId && item.sessionId !== sessionId) return;
      this.appliedCandidates.add(item.id);
      if (this.remoteDescriptionReady) {
        this.pc?.addIceCandidate(new RTCIceCandidate(item.candidate)).catch(() => {});
      } else {
        this.pendingCandidates.push(item.candidate);
      }
    });
  }

  private attachPeerHandlers(
    pc: RTCPeerConnection,
    token: number,
    sessionId: string,
    side: 'caller' | 'callee',
    options: DuplexViewerOptions,
  ): void {
    const remoteStream = new MediaStream();

    pc.ontrack = (event) => {
      if (this.runToken !== token || this.pc !== pc) return;
      if (event.streams[0]) {
        options.onRemoteStream(event.streams[0]);
      } else {
        remoteStream.addTrack(event.track);
        options.onRemoteStream(remoteStream);
      }
    };

    const handleDisconnect = (stateLabel: string) => {
      if (this.runToken !== token || this.pc !== pc) return;
      options.onStateChange?.(stateLabel);
      this.resetPeer();
      this.role = 'idle';
      this.activeSessionId = '';
      this.clearCallerDelay();
      this.callerDelayTimer = window.setTimeout(() => {
        if (this.runToken !== token || this.role !== 'idle') return;
        void this.publishViewerOffer(token, options);
      }, 2000);
    };

    pc.onconnectionstatechange = () => {
      if (this.runToken !== token || this.pc !== pc) return;
      if (
        pc.connectionState === 'disconnected' ||
        pc.connectionState === 'failed' ||
        pc.connectionState === 'closed'
      ) {
        handleDisconnect(pc.connectionState);
      } else {
        options.onStateChange?.(pc.connectionState);
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (this.runToken !== token || this.pc !== pc) return;
      if (pc.iceConnectionState === 'checking') {
        options.onStateChange?.('ice checking');
      } else if (
        pc.iceConnectionState === 'connected' ||
        pc.iceConnectionState === 'completed'
      ) {
        options.onStateChange?.('connected');
      } else if (
        pc.iceConnectionState === 'failed' ||
        pc.iceConnectionState === 'disconnected'
      ) {
        handleDisconnect(pc.iceConnectionState);
      }
    };

    const candidatePrefix = side === 'caller' ? 'c' : 'a';
    const candidatePath =
      side === 'caller'
        ? '/webrtc/signal/callerCandidates/'
        : '/webrtc/signal/calleeCandidates/';

    pc.onicecandidate = (event) => {
      if (this.runToken !== token || this.pc !== pc || !event.candidate) return;
      const cid = `${candidatePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const payload: IceCandidatePayload = {
        id: cid,
        sessionId,
        candidate: event.candidate.toJSON(),
      };
      syncEngine.setPath(`${candidatePath}${cid}`, payload).catch(() => {});
    };
  }

  private async publishViewerOffer(token: number, options: DuplexViewerOptions): Promise<void> {
    this.resetPeer();
    const sessionId = `sess_vwr_${TAB_PEER_ID}_${Date.now()}`;
    this.role = 'caller';
    this.activeSessionId = sessionId;
    this.offerPublishedAt = Date.now();
    options.onStateChange?.('awaiting peer');

    let localStream: MediaStream | null = null;
    try {
      localStream = await options.getLocalStream();
    } catch {
      localStream = null;
    }

    if (this.runToken !== token || this.role !== 'caller' || this.activeSessionId !== sessionId) {
      return;
    }

    try {
      await syncEngine.setPath('/webrtc/candidates', null);
      if (this.runToken !== token || this.role !== 'caller' || this.activeSessionId !== sessionId) {
        return;
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      this.pc = pc;
      this.attachPeerHandlers(pc, token, sessionId, 'caller', options);

      if (localStream && localStream.getTracks().length > 0) {
        localStream.getTracks().forEach((track) => {
          pc.addTrack(track, localStream!);
        });
        if (localStream.getVideoTracks().length === 0) {
          pc.addTransceiver('video', { direction: 'recvonly' });
        }
        if (localStream.getAudioTracks().length === 0) {
          pc.addTransceiver('audio', { direction: 'recvonly' });
        }
      } else {
        pc.addTransceiver('video', { direction: 'recvonly' });
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      if (this.runToken !== token || this.pc !== pc) return;

      const now = Date.now();
      this.offerPublishedAt = now;
      await syncEngine.setPath('/webrtc/signal', {
        sessionId,
        offer: { type: offer.type, sdp: offer.sdp },
        answer: null,
        updatedAt: now,
      });
    } catch {
      if (this.runToken === token && this.activeSessionId === sessionId) {
        this.resetPeer();
        this.role = 'idle';
        this.activeSessionId = '';
        options.onStateChange?.('failed');
      }
    }
  }

  private async answerOffer(
    token: number,
    sessionId: string,
    offer: RTCSessionDescriptionInit,
    options: DuplexViewerOptions,
  ): Promise<void> {
    this.resetPeer();
    this.role = 'callee';
    this.activeSessionId = sessionId;
    options.onStateChange?.('offer received');

    let localStream: MediaStream | null = null;
    try {
      localStream = await options.getLocalStream();
    } catch {
      localStream = null;
    }

    if (this.runToken !== token || this.role !== 'callee' || this.activeSessionId !== sessionId) {
      return;
    }

    try {
      const pc = new RTCPeerConnection(RTC_CONFIG);
      this.pc = pc;
      this.attachPeerHandlers(pc, token, sessionId, 'callee', options);

      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      if (this.runToken !== token || this.pc !== pc) return;

      if (localStream && localStream.getTracks().length > 0) {
        localStream.getTracks().forEach((track) => {
          pc.addTrack(track, localStream!);
        });
      }

      this.remoteDescriptionReady = true;
      const queued = this.pendingCandidates.splice(0);
      queued.forEach((cand) => {
        pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
      });

      const currentSig = syncEngine.getState().webrtc.signal;
      if (currentSig.sessionId === sessionId && currentSig.callerCandidates) {
        this.consumeCandidates(currentSig.callerCandidates, sessionId);
      }

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (this.runToken !== token || this.pc !== pc) return;

      await syncEngine.updatePath('/webrtc/signal', {
        sessionId,
        offer: { type: offer.type, sdp: offer.sdp },
        answer: { type: answer.type, sdp: answer.sdp },
        updatedAt: Date.now(),
      });
    } catch {
      if (this.runToken === token && this.activeSessionId === sessionId) {
        this.resetPeer();
        this.role = 'idle';
        this.activeSessionId = '';
        options.onStateChange?.('failed');
      }
    }
  }

  public stop(): void {
    this.runToken += 1;
    this.clearCallerDelay();
    if (this.unsub) {
      this.unsub();
      this.unsub = null;
    }
    this.resetPeer();
    this.role = 'idle';
    this.activeSessionId = '';
    this.offerPublishedAt = 0;
  }
}
