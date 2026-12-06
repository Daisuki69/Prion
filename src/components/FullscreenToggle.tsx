import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useSyncState } from '../lib/sync';
import { isPaoloRoute } from './PaoloDeviceOverlay';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function canUseFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  const root = document.documentElement as FullscreenElement;
  const hasMethod = typeof root.requestFullscreen === 'function' || typeof root.webkitRequestFullscreen === 'function';
  if (!hasMethod) return false;
  if (typeof doc.fullscreenEnabled === 'boolean') return doc.fullscreenEnabled;
  if (typeof doc.webkitFullscreenEnabled === 'boolean') return doc.webkitFullscreenEnabled;
  return true;
}

export function useFullscreen() {
  const [supported] = useState<boolean>(() => canUseFullscreen());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => Boolean(getFullscreenElement()));

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
    };
    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('webkitfullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('webkitfullscreenchange', handleChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const doc = document as FullscreenDocument;
    const root = document.documentElement as FullscreenElement;
    try {
      if (getFullscreenElement()) {
        if (typeof doc.exitFullscreen === 'function') {
          await doc.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          await doc.webkitExitFullscreen();
        }
      } else if (typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen();
      } else if (typeof root.webkitRequestFullscreen === 'function') {
        await root.webkitRequestFullscreen();
      }
    } catch {
      return;
    }
  }, []);

  return { supported, isFullscreen, toggleFullscreen };
}

export function FullscreenButton({
  className = '',
}: {
  className?: string;
}) {
  const { supported, isFullscreen, toggleFullscreen } = useFullscreen();
  if (!supported) return null;

  return (
    <button
      type="button"
      onClick={() => void toggleFullscreen()}
      title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
      aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
      className={
        className ||
        'w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.1] text-zinc-200 inline-flex items-center justify-center shrink-0 transition-colors'
      }
    >
      {isFullscreen ? (
        <Minimize2 className="w-4 h-4 text-sky-400" />
      ) : (
        <Maximize2 className="w-4 h-4 text-zinc-300" />
      )}
    </button>
  );
}

export function FloatingFullscreenControl() {
  const location = useLocation();
  const state = useSyncState();
  const { supported, isFullscreen, toggleFullscreen } = useFullscreen();

  const hasHeaderControl =
    location.pathname === '/' ||
    location.pathname.startsWith('/hub/') ||
    location.pathname === '/director';

  const paoloOverlayActive =
    isPaoloRoute(location.pathname, location.search) && state.events.cameraFlip.playing;

  if (!supported || isFullscreen || hasHeaderControl || paoloOverlayActive) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => void toggleFullscreen()}
      title="Enter Native Fullscreen"
      aria-label="Enter Native Fullscreen"
      className="fixed bottom-3 right-3 z-[80] w-9 h-9 rounded-xl bg-slate-950/65 hover:bg-slate-950/90 text-white/85 hover:text-white border border-white/15 backdrop-blur-md inline-flex items-center justify-center shadow-lg opacity-60 hover:opacity-100 transition"
    >
      <Maximize2 className="w-4 h-4" />
    </button>
  );
}
