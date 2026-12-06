import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Film,
  Loader2,
  Pause,
  Play,
  Radio,
  RefreshCw,
  SwitchCamera,
  Upload,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PRESET_SPYWARE_VIDEO_URL,
  resolveSpywareVideoUrl,
  setCustomSpywareVideoUrl,
} from '../lib/spywareMedia';
import { syncActions, useSyncState } from '../lib/sync';
import {
  WebRTCDuplexViewer,
  acquireTargetMediaStream,
  registerCameraViewer,
} from '../lib/webrtc';

interface SpywareVideoFeedProps {
  title?: string;
  compact?: boolean;
  showArchiveControls?: boolean;
}

type DetectingStage = 'idle' | 'scanning' | 'decrypting';

const BAR_COUNT = 28;
const IDLE_BARS = Array.from({ length: BAR_COUNT }, () => 8);

export function SpywareVideoFeed({
  title = 'Target Camera & Audio Tap',
  compact = false,
  showArchiveControls = true,
}: SpywareVideoFeedProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const syncState = useSyncState();
  const remoteFacing = syncState.events.spywareCam.facing;
  const targetOnlineAt = syncState.events.spywareCam.targetOnlineAt;
  const currentSignalSessionId = syncState.webrtc.signal.sessionId;
  const liveTyping = syncState.facebool.liveTyping;

  const [sourceMode, setSourceMode] = useState<'webrtc' | 'video'>('webrtc');
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [detectingStage, setDetectingStage] = useState<DetectingStage>('idle');
  const [detectProgress, setDetectProgress] = useState(0);
  const [urlInputOpen, setUrlInputOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [webrtcStatus, setWebrtcStatus] = useState<string>('Awaiting offer');
  const [hasLiveVideo, setHasLiveVideo] = useState(false);
  const [muted, setMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [bars, setBars] = useState<number[]>(IDLE_BARS);
  const [dbLabel, setDbLabel] = useState<string>('Idle');
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [reconnectSeq, setReconnectSeq] = useState(0);
  const [lastTargetArrivalMs, setLastTargetArrivalMs] = useState<number>(() =>
    targetOnlineAt > 0 && Math.abs(Date.now() - targetOnlineAt) < 90000 ? Date.now() : 0,
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const viewerRef = useRef<WebRTCDuplexViewer | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localFacingRef = useRef<'user' | 'environment' | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioTimerRef = useRef<number | null>(null);
  const clipMeterTimerRef = useRef<number | null>(null);
  const detectTimersRef = useRef<number[]>([]);
  const detectIntervalRef = useRef<number | null>(null);
  const lastObservedTargetOnlineRef = useRef<number>(targetOnlineAt);
  const ignoreSessionIdRef = useRef<string>('');
  const remoteFacingRef = useRef<'user' | 'environment'>(remoteFacing);
  const lastHandledPresetCueRef = useRef<number>(
    liveTyping.thread === 'gab_preset_video' ? liveTyping.updatedAt : 0,
  );
  const lastHandledAutoplayParamRef = useRef<string>('');
  const hydratedRef = useRef<boolean>(false);

  remoteFacingRef.current = remoteFacing;

  const clearDetectTimers = useCallback(() => {
    detectTimersRef.current.forEach((id) => window.clearTimeout(id));
    detectTimersRef.current = [];
    if (detectIntervalRef.current !== null) {
      window.clearInterval(detectIntervalRef.current);
      detectIntervalRef.current = null;
    }
  }, []);

  const stopClipMeter = useCallback(() => {
    if (clipMeterTimerRef.current !== null) {
      window.clearInterval(clipMeterTimerRef.current);
      clipMeterTimerRef.current = null;
    }
  }, []);

  const playVideoElement = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    el.muted = false;
    setMuted(false);
    el.play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        if (!videoRef.current) return;
        videoRef.current.muted = true;
        setMuted(true);
        videoRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {});
      });
  }, []);

  const startDetectingVideo = useCallback(
    (preferPreset: boolean) => {
      clearDetectTimers();
      setSourceMode('video');
      setVideoUrl('');
      setIsPlaying(false);
      setDetectingStage('scanning');
      setDetectProgress(6);

      const startedAt = Date.now();
      const totalDuration = 2600;
      detectIntervalRef.current = window.setInterval(() => {
        const pct = Math.min(99, Math.round(((Date.now() - startedAt) / totalDuration) * 100));
        setDetectProgress(pct);
      }, 80);

      const stageTwoTimer = window.setTimeout(() => {
        setDetectingStage('decrypting');
      }, 1250);
      detectTimersRef.current.push(stageTwoTimer);

      const completeTimer = window.setTimeout(() => {
        clearDetectTimers();
        const targetUrl = resolveSpywareVideoUrl(preferPreset);
        setDetectProgress(100);
        setDetectingStage('idle');
        setVideoUrl(targetUrl);
        window.setTimeout(() => {
          playVideoElement();
        }, 90);
      }, totalDuration);
      detectTimersRef.current.push(completeTimer);
    },
    [clearDetectTimers, playVideoElement],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      hydratedRef.current = true;
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const autoplayMode = searchParams.get('autoplay');
    const cueParam = searchParams.get('cue') || '';
    if (!autoplayMode) return;
    const key = `${autoplayMode}:${cueParam}`;
    if (key === lastHandledAutoplayParamRef.current) return;
    lastHandledAutoplayParamRef.current = key;
    setSearchParams({}, { replace: true });
    startDetectingVideo(autoplayMode === 'preset');
  }, [searchParams, setSearchParams, startDetectingVideo]);

  useEffect(() => {
    if (
      liveTyping.thread === 'gab_preset_video' &&
      liveTyping.text === '' &&
      liveTyping.updatedAt > 0 &&
      liveTyping.updatedAt !== lastHandledPresetCueRef.current
    ) {
      lastHandledPresetCueRef.current = liveTyping.updatedAt;
      if (!hydratedRef.current) return;
      startDetectingVideo(true);
    }
  }, [liveTyping, startDetectingVideo]);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (targetOnlineAt === lastObservedTargetOnlineRef.current) return;
    lastObservedTargetOnlineRef.current = targetOnlineAt;
    if (targetOnlineAt > 0) {
      setLastTargetArrivalMs(Date.now());
    } else {
      setLastTargetArrivalMs(0);
      setHasLiveVideo(false);
      if (videoRef.current && sourceMode === 'webrtc') {
        videoRef.current.srcObject = null;
      }
    }
  }, [targetOnlineAt, sourceMode]);

  const targetOnline =
    hasLiveVideo ||
    (lastTargetArrivalMs > 0 && nowTick - lastTargetArrivalMs < 45000) ||
    (targetOnlineAt > 0 && Math.abs(nowTick - targetOnlineAt) < 90000);

  const stopAudioMeter = useCallback(() => {
    if (audioTimerRef.current !== null) {
      window.clearInterval(audioTimerRef.current);
      audioTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setBars(IDLE_BARS);
    setDbLabel('Idle');
  }, []);

  const startAudioMeter = useCallback(
    (stream: MediaStream) => {
      stopAudioMeter();
      if (stream.getAudioTracks().length === 0) {
        setDbLabel('No mic');
        return;
      }
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        audioCtxRef.current = ctx;

        const data = new Uint8Array(analyser.frequencyBinCount);
        audioTimerRef.current = window.setInterval(() => {
          if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
          }
          analyser.getByteFrequencyData(data);
          let sum = 0;
          const nextBars = Array.from({ length: BAR_COUNT }, (_, idx) => {
            const bin = Math.min(data.length - 1, Math.floor((idx / BAR_COUNT) * data.length));
            const val = data[bin] || 0;
            sum += val;
            return Math.max(8, Math.min(100, Math.round((val / 255) * 100)));
          });
          const avg = sum / BAR_COUNT;
          const db = avg < 1 ? -60 : Math.round(20 * Math.log10(avg / 255));
          setBars(nextBars);
          setDbLabel(`${db} dB`);
        }, 120);
      } catch {
        setDbLabel('Active');
      }
    },
    [stopAudioMeter],
  );

  useEffect(() => {
    stopClipMeter();
    if (sourceMode !== 'video' || !videoUrl || !isPlaying || detectingStage !== 'idle') {
      if (sourceMode === 'video') {
        setBars(IDLE_BARS);
        setDbLabel(detectingStage !== 'idle' ? 'Scanning' : 'Idle');
      }
      return;
    }

    let phase = 0;
    clipMeterTimerRef.current = window.setInterval(() => {
      phase += 1;
      const nextBars = Array.from({ length: BAR_COUNT }, (_, idx) => {
        const wave = Math.sin(phase * 0.45 + idx * 0.55) * 0.5 + 0.5;
        const jitter = ((phase * 17 + idx * 31) % 29) / 29;
        return Math.max(12, Math.min(96, Math.round(18 + wave * 42 + jitter * 34)));
      });
      const db = -28 + ((phase * 7) % 14);
      setBars(nextBars);
      setDbLabel(`${db} dB`);
    }, 130);

    return stopClipMeter;
  }, [sourceMode, videoUrl, isPlaying, detectingStage, stopClipMeter]);

  const stopLocalStream = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    localFacingRef.current = null;
  }, []);

  const getLocalOutgoingStream = useCallback(async (): Promise<MediaStream | null> => {
    const desiredFacing = remoteFacingRef.current;
    const existing = localStreamRef.current;
    if (
      existing &&
      localFacingRef.current === desiredFacing &&
      existing.getVideoTracks().some((t) => t.readyState === 'live')
    ) {
      return existing;
    }
    stopLocalStream();
    try {
      const stream = await acquireTargetMediaStream(desiredFacing);
      localStreamRef.current = stream;
      localFacingRef.current = desiredFacing;
      return stream;
    } catch {
      return null;
    }
  }, [stopLocalStream]);

  useEffect(() => {
    if (sourceMode !== 'webrtc') return;
    return registerCameraViewer();
  }, [sourceMode]);

  useEffect(() => {
    if (sourceMode !== 'webrtc' || hasLiveVideo) return;
    const id = window.setInterval(() => {
      syncActions.requestSpywareFeed(remoteFacingRef.current).catch(() => {});
    }, 8000);
    return () => window.clearInterval(id);
  }, [sourceMode, hasLiveVideo]);

  useEffect(() => {
    const cleanup = () => {
      if (viewerRef.current) {
        viewerRef.current.stop();
        viewerRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      stopAudioMeter();
      setHasLiveVideo(false);
    };

    cleanup();

    if (sourceMode === 'webrtc') {
      const viewer = new WebRTCDuplexViewer();
      viewerRef.current = viewer;
      const ignored = ignoreSessionIdRef.current;
      ignoreSessionIdRef.current = '';
      setWebrtcStatus(ignored ? 'Pinging target' : 'Awaiting peer');
      syncActions.requestSpywareFeed(remoteFacingRef.current).catch(() => {});
      viewer.start({
        getLocalStream: getLocalOutgoingStream,
        onRemoteStream: (stream) => {
          setHasLiveVideo(true);
          setLastTargetArrivalMs(Date.now());
          setWebrtcStatus('Live stream');
          startAudioMeter(stream);
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        },
        onStateChange: (state) => {
          const formatted = state.charAt(0).toUpperCase() + state.slice(1);
          setWebrtcStatus(formatted);
          if (state === 'disconnected' || state === 'failed' || state === 'closed') {
            setHasLiveVideo(false);
            if (videoRef.current) {
              videoRef.current.srcObject = null;
            }
            stopAudioMeter();
          }
        },
        ignoreSessionId: ignored || undefined,
      });
    } else if (sourceMode === 'video') {
      stopLocalStream();
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }

    return cleanup;
  }, [sourceMode, reconnectSeq, getLocalOutgoingStream, startAudioMeter, stopAudioMeter, stopLocalStream]);

  useEffect(() => {
    return () => {
      clearDetectTimers();
      stopClipMeter();
      stopLocalStream();
    };
  }, [clearDetectTimers, stopClipMeter, stopLocalStream]);

  const handleSwitchRemoteLens = () => {
    clearDetectTimers();
    setDetectingStage('idle');
    const nextFacing = remoteFacing === 'user' ? 'environment' : 'user';
    remoteFacingRef.current = nextFacing;
    stopLocalStream();
    ignoreSessionIdRef.current = currentSignalSessionId;
    setSourceMode('webrtc');
    setWebrtcStatus('Switching lens');
    setReconnectSeq((s) => s + 1);
  };

  const handleReconnect = () => {
    clearDetectTimers();
    setDetectingStage('idle');
    ignoreSessionIdRef.current = currentSignalSessionId;
    setSourceMode('webrtc');
    setWebrtcStatus('Pinging target');
    setReconnectSeq((s) => s + 1);
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    clearDetectTimers();
    setDetectingStage('idle');
    const objectUrl = URL.createObjectURL(file);
    setCustomSpywareVideoUrl(objectUrl);
    setVideoUrl(objectUrl);
    setSourceMode('video');
    window.setTimeout(() => {
      playVideoElement();
    }, 80);
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const isClipLive = sourceMode === 'video' && Boolean(videoUrl) && detectingStage === 'idle';
  const isLiveConnected =
    isClipLive || (sourceMode === 'webrtc' && (hasLiveVideo || webrtcStatus.toLowerCase() === 'connected'));

  return (
    <div className="bg-[#111318] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/[0.07] bg-[#0D0F13]">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`inline-flex items-center gap-2 text-xs font-medium shrink-0 ${
              detectingStage !== 'idle'
                ? 'text-amber-400'
                : isLiveConnected
                  ? 'text-rose-400'
                  : targetOnline
                    ? 'text-emerald-400'
                    : 'text-zinc-400'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                detectingStage !== 'idle'
                  ? 'bg-amber-400 animate-ping'
                  : isLiveConnected
                    ? 'bg-rose-500 animate-alarm'
                    : targetOnline
                      ? 'bg-emerald-400'
                      : 'bg-zinc-600'
              }`}
            />
            {detectingStage !== 'idle'
              ? 'Detecting'
              : isLiveConnected
                ? 'Live'
                : targetOnline
                  ? 'Online'
                  : 'Standby'}
          </span>
          <span className="text-zinc-700" aria-hidden="true">
            /
          </span>
          <span className="text-sm font-medium text-zinc-200 truncate">{title}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {showArchiveControls && (
            <div className="flex items-center p-0.5 rounded-lg bg-[#090A0D] border border-white/[0.06]">
              <button
                type="button"
                onClick={() => {
                  clearDetectTimers();
                  setDetectingStage('idle');
                  setSourceMode('webrtc');
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  sourceMode === 'webrtc'
                    ? 'bg-white/[0.1] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                Live Tap
              </button>
              <button
                type="button"
                onClick={() => startDetectingVideo(true)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  sourceMode === 'video' && videoUrl === PRESET_SPYWARE_VIDEO_URL
                    ? 'bg-white/[0.1] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                Preset
              </button>
              <button
                type="button"
                onClick={() => {
                  clearDetectTimers();
                  setDetectingStage('idle');
                  setSourceMode('video');
                  fileInputRef.current?.click();
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  sourceMode === 'video' && videoUrl !== PRESET_SPYWARE_VIDEO_URL
                    ? 'bg-white/[0.1] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                Clip
              </button>
              <button
                type="button"
                onClick={() => setUrlInputOpen((o) => !o)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  urlInputOpen
                    ? 'bg-white/[0.1] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                URL
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleSwitchRemoteLens}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            title="Switch target front or rear camera"
          >
            <SwitchCamera className="w-3.5 h-3.5 text-zinc-400" />
            {remoteFacing === 'user' ? 'Front' : 'Rear'}
          </button>

          <button
            type="button"
            onClick={handleReconnect}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            title="Re-request remote target camera stream"
          >
            <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
            Sync
          </button>
        </div>
      </div>

      {showArchiveControls && (
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files?.[0])}
        />
      )}

      {showArchiveControls && urlInputOpen && (
        <div className="flex items-center gap-2 px-4 py-2.5 bg-[#090A0D] border-b border-white/[0.07]">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="Paste video clip URL (.mp4)..."
            className="flex-1 min-h-[36px] bg-[#111318] border border-white/[0.08] rounded-lg px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
          />
          <button
            type="button"
            onClick={() => {
              if (urlDraft.trim()) {
                clearDetectTimers();
                setDetectingStage('idle');
                setCustomSpywareVideoUrl(urlDraft.trim());
                setVideoUrl(urlDraft.trim());
                setSourceMode('video');
                setUrlInputOpen(false);
                window.setTimeout(() => playVideoElement(), 80);
              }
            }}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors"
          >
            Load
          </button>
        </div>
      )}

      <div className={`relative flex-1 bg-black overflow-hidden ${compact ? 'min-h-[240px]' : 'min-h-[420px]'}`}>
        <video
          ref={videoRef}
          src={sourceMode === 'video' && detectingStage === 'idle' ? videoUrl || undefined : undefined}
          muted={muted}
          loop
          playsInline
          autoPlay
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className={`w-full h-full ${
            sourceMode === 'webrtc' ? 'object-cover -scale-x-100' : 'object-contain bg-black'
          }`}
        />

        {detectingStage !== 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#06090f]/96 text-center p-6 z-10">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 flex items-center justify-center mb-4">
              <Loader2 className="w-7 h-7 text-emerald-400 animate-spin" />
            </div>
            <p className="text-sm sm:text-base font-mono font-bold text-emerald-300 tracking-wide">
              {detectingStage === 'scanning'
                ? 'DETECTING VIDEO STREAM...'
                : 'DECRYPTING TARGET CAMERA & AUDIO TAP...'}
            </p>
            <p className="text-xs text-zinc-400 mt-1.5 max-w-sm leading-relaxed">
              {detectingStage === 'scanning'
                ? 'Scanning imported USB implant relay for active handset camera feed.'
                : 'Synchronizing front-camera H.264 feed and ambient microphone channel.'}
            </p>
            <div className="w-60 max-w-full mt-5 space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-100"
                  style={{ width: `${detectProgress}%` }}
                />
              </div>
              <p className="font-mono text-[11px] text-emerald-400/80 tabular-nums">
                SIGNAL LOCK: {detectProgress}%
              </p>
            </div>
          </div>
        )}

        {detectingStage === 'idle' &&
          ((sourceMode === 'webrtc' && !isLiveConnected) || (sourceMode === 'video' && !videoUrl)) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090A0D]/95 text-center p-6">
              <div className="w-12 h-12 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-center mb-4">
                <Radio
                  className={`w-5 h-5 ${targetOnline ? 'text-emerald-400' : 'text-zinc-500'}`}
                />
              </div>
              <p className="text-sm font-medium text-zinc-100">
                {sourceMode === 'webrtc'
                  ? targetOnline
                    ? `Target online · ${webrtcStatus}`
                    : `Target offline · ${webrtcStatus}`
                  : 'No archive clip loaded'}
              </p>
              <p className="text-xs text-zinc-400 mt-1.5 max-w-sm leading-relaxed">
                {sourceMode === 'webrtc'
                  ? targetOnline
                    ? 'Negotiating peer-to-peer camera and microphone tunnel with Target device.'
                    : 'Waiting for Target device to respond.'
                  : 'Choose Preset, upload a local video file via Clip, or paste a stream URL above.'}
              </p>
              {sourceMode === 'webrtc' && (
                <button
                  type="button"
                  onClick={handleReconnect}
                  className="mt-4 min-h-[40px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Ping Target Implant</span>
                </button>
              )}
            </div>
          )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

        <div className="absolute bottom-3 left-4 flex items-center gap-2 text-xs text-zinc-200 font-mono">
          <span>
            {sourceMode === 'webrtc'
              ? `Remote Camera · ${remoteFacing === 'user' ? 'Front' : 'Rear'}`
              : 'Remote Camera · Front (Implant Relay)'}
          </span>
        </div>

        <div className="absolute bottom-3 right-4 flex items-center gap-1.5">
          {sourceMode === 'video' && videoUrl && detectingStage === 'idle' && (
            <button
              type="button"
              onClick={togglePlay}
              className="w-9 h-9 rounded-lg bg-black/70 backdrop-blur-sm border border-white/[0.12] text-zinc-100 hover:bg-black/90 inline-flex items-center justify-center transition-colors"
              aria-label="Play or pause video"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const nextMuted = !muted;
              setMuted(nextMuted);
              if (videoRef.current) {
                videoRef.current.muted = nextMuted;
              }
            }}
            className="w-9 h-9 rounded-lg bg-black/70 backdrop-blur-sm border border-white/[0.12] text-zinc-100 hover:bg-black/90 inline-flex items-center justify-center transition-colors"
            aria-label="Toggle mute"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="px-4 py-2.5 bg-[#0D0F13] border-t border-white/[0.07] flex items-center gap-3">
        <span className="text-xs text-zinc-400 font-medium shrink-0">Audio Tap</span>
        <div className="flex-1 flex items-end gap-1 h-4">
          {bars.map((height, idx) => (
            <div
              key={idx}
              style={{ height: `${height}%` }}
              className={`flex-1 rounded-t-xs transition-all duration-100 ${
                isLiveConnected ? 'bg-emerald-500/80' : 'bg-zinc-700/60'
              }`}
            />
          ))}
        </div>
        <span className="text-xs font-mono text-zinc-400 tabular-nums shrink-0">{dbLabel}</span>
      </div>
    </div>
  );
}
