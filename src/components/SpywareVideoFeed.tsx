import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Film,
  Pause,
  Play,
  Radio,
  RefreshCw,
  SwitchCamera,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { syncActions, useSyncState } from '../lib/sync';
import { WebRTCReceiver } from '../lib/webrtc';

interface SpywareVideoFeedProps {
  title?: string;
  compact?: boolean;
  listenToCameraFlip?: boolean;
}

const BAR_COUNT = 24;
const IDLE_BARS = Array.from({ length: BAR_COUNT }, () => 8);

export function SpywareVideoFeed({
  title = 'SPYWARE CAM + MIC TAP',
  compact = false,
  listenToCameraFlip = false,
}: SpywareVideoFeedProps) {
  const syncState = useSyncState();
  const remoteFacing = syncState.events.spywareCam.facing;
  const targetOnlineAt = syncState.events.spywareCam.targetOnlineAt;
  const currentSignalSessionId = syncState.webrtc.signal.sessionId;

  const [sourceMode, setSourceMode] = useState<'webrtc' | 'video'>('webrtc');
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [urlInputOpen, setUrlInputOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [webrtcStatus, setWebrtcStatus] = useState<string>('AWAITING OFFER');
  const [hasLiveVideo, setHasLiveVideo] = useState(false);
  const [muted, setMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [bars, setBars] = useState<number[]>(IDLE_BARS);
  const [dbLabel, setDbLabel] = useState<string>('IDLE');
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [reconnectSeq, setReconnectSeq] = useState(0);
  const [lastTargetArrivalMs, setLastTargetArrivalMs] = useState<number>(() =>
    targetOnlineAt > 0 && Math.abs(Date.now() - targetOnlineAt) < 90000 ? Date.now() : 0,
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const receiverRef = useRef<WebRTCReceiver | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioTimerRef = useRef<number | null>(null);
  const lastFlipTimestampRef = useRef<number>(0);
  const lastObservedTargetOnlineRef = useRef<number>(targetOnlineAt);
  const ignoreSessionIdRef = useRef<string>('');
  const remoteFacingRef = useRef<'user' | 'environment'>(remoteFacing);

  remoteFacingRef.current = remoteFacing;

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
    }
  }, [targetOnlineAt]);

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
    setDbLabel('IDLE');
  }, []);

  const startAudioMeter = useCallback(
    (stream: MediaStream) => {
      stopAudioMeter();
      if (stream.getAudioTracks().length === 0) {
        setDbLabel('NO MIC');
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
        setDbLabel('ACTIVE');
      }
    },
    [stopAudioMeter],
  );

  useEffect(() => {
    if (!listenToCameraFlip) return;
    const flip = syncState.events.cameraFlip;
    if (flip.updatedAt > 0 && flip.updatedAt !== lastFlipTimestampRef.current) {
      lastFlipTimestampRef.current = flip.updatedAt;
      if (flip.mode === 'webrtc' || flip.mode === 'video') {
        setSourceMode(flip.mode);
      }
      if (flip.playing && videoRef.current) {
        videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      } else if (!flip.playing && videoRef.current && flip.mode === 'video') {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    }
  }, [listenToCameraFlip, syncState.events.cameraFlip]);

  useEffect(() => {
    const cleanup = () => {
      if (receiverRef.current) {
        receiverRef.current.stop();
        receiverRef.current = null;
      }
      stopAudioMeter();
      setHasLiveVideo(false);
    };

    cleanup();

    if (sourceMode === 'webrtc') {
      const receiver = new WebRTCReceiver();
      receiverRef.current = receiver;
      const ignored = ignoreSessionIdRef.current;
      ignoreSessionIdRef.current = '';
      setWebrtcStatus(ignored ? 'PINGING TARGET...' : 'AWAITING OFFER');
      syncActions.requestSpywareFeed(remoteFacingRef.current).catch(() => {});
      receiver.start(
        (stream) => {
          setHasLiveVideo(true);
          setLastTargetArrivalMs(Date.now());
          setWebrtcStatus('LIVE STREAM');
          startAudioMeter(stream);
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        },
        (state) => {
          const upper = state.toUpperCase();
          setWebrtcStatus(upper);
          if (state === 'disconnected' || state === 'failed' || state === 'closed') {
            setHasLiveVideo(false);
            stopAudioMeter();
          }
        },
        ignored ? { ignoreSessionId: ignored } : undefined,
      );
    } else if (sourceMode === 'video') {
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }

    return cleanup;
  }, [sourceMode, reconnectSeq, startAudioMeter, stopAudioMeter]);

  const handleSwitchRemoteLens = () => {
    const nextFacing = remoteFacing === 'user' ? 'environment' : 'user';
    remoteFacingRef.current = nextFacing;
    ignoreSessionIdRef.current = currentSignalSessionId;
    setSourceMode('webrtc');
    setWebrtcStatus('SWITCHING LENS...');
    setReconnectSeq((s) => s + 1);
  };

  const handleReconnect = () => {
    ignoreSessionIdRef.current = currentSignalSessionId;
    setSourceMode('webrtc');
    setWebrtcStatus('PINGING TARGET...');
    setReconnectSeq((s) => s + 1);
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setVideoUrl(objectUrl);
    setSourceMode('video');
    window.setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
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

  const isLiveConnected = sourceMode === 'webrtc' && (hasLiveVideo || webrtcStatus === 'CONNECTED');

  return (
    <div className="bg-[#0d131c] border border-slate-800 rounded-xl overflow-hidden flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800 bg-[#0a0f16]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-mono font-bold shrink-0 ${
              isLiveConnected ? 'text-red-400' : targetOnline ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isLiveConnected
                  ? 'bg-red-500 animate-alarm'
                  : targetOnline
                    ? 'bg-emerald-400 animate-pulse'
                    : 'bg-slate-600'
              }`}
            />
            {isLiveConnected ? 'REC ● LIVE' : targetOnline ? 'IMPLANT ONLINE' : 'STANDBY'}
          </span>
          <span className="text-xs font-mono text-slate-300 truncate">{title}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSourceMode('webrtc')}
            className={`px-2 py-1 rounded text-[11px] font-mono font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
              sourceMode === 'webrtc'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Radio className="w-3 h-3" />
            Live Tap
          </button>
          <button
            type="button"
            onClick={handleSwitchRemoteLens}
            className="px-2 py-1 rounded text-[11px] font-mono font-semibold bg-slate-800 text-cyan-300 hover:bg-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
            title="Switch target device front/rear camera remotely"
          >
            <SwitchCamera className="w-3 h-3" />
            {remoteFacing === 'user' ? 'Front' : 'Rear'}
          </button>
          <button
            type="button"
            onClick={handleReconnect}
            className="px-2 py-1 rounded text-[11px] font-mono font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
            title="Re-request remote target camera stream"
          >
            <RefreshCw className="w-3 h-3" />
            Sync
          </button>
          <button
            type="button"
            onClick={() => {
              setSourceMode('video');
              fileInputRef.current?.click();
            }}
            className={`px-2 py-1 rounded text-[11px] font-mono font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
              sourceMode === 'video' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Upload className="w-3 h-3" />
            Clip
          </button>
          <button
            type="button"
            onClick={() => setUrlInputOpen((o) => !o)}
            className="px-2 py-1 rounded text-[11px] font-mono font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Film className="w-3 h-3" />
            URL
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => handleFileUpload(e.target.files?.[0])}
      />

      {urlInputOpen && (
        <div className="flex items-center gap-2 px-3 py-2 bg-slate-950 border-b border-slate-800">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="Paste remote archive .mp4 URL..."
            className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs font-mono text-white focus:outline-none focus:border-sky-500"
          />
          <button
            type="button"
            onClick={() => {
              if (urlDraft.trim()) {
                setVideoUrl(urlDraft.trim());
                setSourceMode('video');
                setUrlInputOpen(false);
              }
            }}
            className="px-3 py-1 rounded bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white whitespace-nowrap"
          >
            Load
          </button>
        </div>
      )}

      <div className={`relative flex-1 bg-black overflow-hidden ${compact ? 'min-h-[195px]' : 'min-h-[300px]'}`}>
        <video
          ref={videoRef}
          src={sourceMode === 'video' ? videoUrl || undefined : undefined}
          muted={muted}
          loop
          playsInline
          autoPlay
          className="w-full h-full object-cover"
        />

        {((sourceMode === 'webrtc' && !isLiveConnected) || (sourceMode === 'video' && !videoUrl)) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#06090f]/95 text-center p-4">
            <div className="w-14 h-14 rounded-full border border-emerald-500/40 flex items-center justify-center mb-3">
              <Radio
                className={`w-6 h-6 ${targetOnline ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`}
              />
            </div>
            <p className="font-mono text-sm font-bold text-emerald-300 tracking-wide">
              {sourceMode === 'webrtc'
                ? targetOnline
                  ? `TARGET ONLINE :: ${webrtcStatus}`
                  : `TARGET OFFLINE :: ${webrtcStatus}`
                : 'NO ARCHIVE CLIP LOADED'}
            </p>
            <p className="text-xs text-slate-400 mt-1.5 max-w-xs">
              {sourceMode === 'webrtc'
                ? targetOnline
                  ? 'Negotiating encrypted P2P video & mic tunnel with target device...'
                  : 'Awaiting active spyware implant signal from Paolo’s device.'
                : 'Load a target recording via Clip or URL above.'}
            </p>
            {sourceMode === 'webrtc' && (
              <button
                type="button"
                onClick={handleReconnect}
                className="mt-3 px-3.5 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white font-mono text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ping Target Implant</span>
              </button>
            )}
          </div>
        )}

        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/70 text-[11px] font-mono text-emerald-400 border border-emerald-500/30">
          {sourceMode === 'webrtc'
            ? `REMOTE CAM :: ${remoteFacing === 'user' ? 'FRONT' : 'REAR'}`
            : 'ARCHIVE CLIP'}
        </div>

        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
          {sourceMode === 'video' && videoUrl && (
            <button
              type="button"
              onClick={togglePlay}
              className="p-1.5 rounded-lg bg-black/75 border border-slate-700 text-white hover:bg-slate-800"
              aria-label="Play or pause video"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-1.5 rounded-lg bg-black/75 border border-slate-700 text-white hover:bg-slate-800"
            aria-label="Toggle mute"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="px-3.5 py-2 bg-[#080c12] border-t border-slate-800 flex items-center gap-3">
        <span className="text-[11px] font-mono text-emerald-400 shrink-0">MIC TAP</span>
        <div className="flex-1 flex items-end gap-1 h-5">
          {bars.map((height, idx) => (
            <div
              key={idx}
              style={{ height: `${height}%` }}
              className={`flex-1 rounded-t-sm transition-all duration-100 ${
                isLiveConnected ? 'bg-emerald-500/80' : 'bg-slate-700/60'
              }`}
            />
          ))}
        </div>
        <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">{dbLabel}</span>
      </div>
    </div>
  );
}
