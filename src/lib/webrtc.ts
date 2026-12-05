import { syncEngine } from './sync';
import type { IceCandidatePayload, PrionDatabaseState } from './types';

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
    const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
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

export class WebRTCReceiver {
  private pc: RTCPeerConnection | null = null;
  private unsub: (() => void) | null = null;
  private activeSessionId = '';
  private appliedCandidates = new Set<string>();
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private remoteDescriptionReady = false;
  private setupToken = 0;

  public start(
    onStream: (stream: MediaStream) => void,
    onStateChange?: (state: string) => void,
    options?: { ignoreSessionId?: string; ignoreAnswered?: boolean },
  ): void {
    this.stop();
    const ignored = options?.ignoreSessionId || '';
    const ignoreAnswered = Boolean(options?.ignoreAnswered);

    this.unsub = syncEngine.subscribeState((state: PrionDatabaseState) => {
      const sig = state.webrtc.signal;
      if (!sig.sessionId || !sig.offer) return;
      if (ignored && sig.sessionId === ignored) return;
      if (ignoreAnswered && sig.answer && sig.sessionId !== this.activeSessionId) return;

      if (sig.sessionId !== this.activeSessionId) {
        this.activeSessionId = sig.sessionId;
        this.appliedCandidates.clear();
        this.pendingCandidates = [];
        this.remoteDescriptionReady = false;
        onStateChange?.('offer received');
        this.setupPeer(sig.sessionId, sig.offer, onStream, onStateChange).catch(() => {
          onStateChange?.('failed');
        });
      }

      if (this.pc && sig.callerCandidates) {
        Object.values(sig.callerCandidates).forEach((item) => {
          if (!item || !item.id || this.appliedCandidates.has(item.id)) return;
          if (item.sessionId && item.sessionId !== this.activeSessionId) return;
          this.appliedCandidates.add(item.id);
          if (this.remoteDescriptionReady) {
            this.pc?.addIceCandidate(new RTCIceCandidate(item.candidate)).catch(() => {});
          } else {
            this.pendingCandidates.push(item.candidate);
          }
        });
      }
    });
  }

  private async setupPeer(
    sessionId: string,
    offer: RTCSessionDescriptionInit,
    onStream: (stream: MediaStream) => void,
    onStateChange?: (state: string) => void,
  ): Promise<void> {
    const token = ++this.setupToken;
    if (this.pc) {
      this.pc.close();
    }
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;

    const remoteStream = new MediaStream();
    pc.ontrack = (event) => {
      if (this.setupToken !== token) return;
      if (event.streams[0]) {
        onStream(event.streams[0]);
      } else {
        remoteStream.addTrack(event.track);
        onStream(remoteStream);
      }
    };

    pc.onconnectionstatechange = () => {
      if (this.setupToken !== token) return;
      onStateChange?.(pc.connectionState);
    };

    pc.oniceconnectionstatechange = () => {
      if (this.setupToken !== token) return;
      if (pc.iceConnectionState === 'checking') {
        onStateChange?.('ice checking');
      } else if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        onStateChange?.('connected');
      } else if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
        onStateChange?.(pc.iceConnectionState);
      }
    };

    pc.onicecandidate = (event) => {
      if (this.setupToken !== token || !event.candidate) return;
      const cid = `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const payload: IceCandidatePayload = {
        id: cid,
        sessionId,
        candidate: event.candidate.toJSON(),
      };
      syncEngine.setPath(`/webrtc/signal/calleeCandidates/${cid}`, payload).catch(() => {});
    };

    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    if (this.setupToken !== token || this.pc !== pc) return;

    this.remoteDescriptionReady = true;
    const queued = this.pendingCandidates.splice(0);
    queued.forEach((cand) => {
      pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
    });

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    if (this.setupToken !== token || this.pc !== pc) return;

    await syncEngine.updatePath('/webrtc/signal', {
      sessionId,
      offer: { type: offer.type, sdp: offer.sdp },
      answer: { type: answer.type, sdp: answer.sdp },
      updatedAt: Date.now(),
    });
  }

  public stop(): void {
    this.setupToken += 1;
    if (this.unsub) {
      this.unsub();
      this.unsub = null;
    }
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    this.activeSessionId = '';
    this.remoteDescriptionReady = false;
    this.pendingCandidates = [];
    this.appliedCandidates.clear();
  }
}
