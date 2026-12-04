import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { syncActions, useSyncState } from '../lib/sync';
import { WebRTCBroadcaster, acquireTargetMediaStream } from '../lib/webrtc';

const ACTIVE_OTHER_WINDOW_MS = 22000;

type RouteRole = 'paolo' | 'non-paolo' | 'neutral';

function classifyRoute(pathname: string, search: string): RouteRole {
  const params = new URLSearchParams(search);
  const asRole = params.get('as');

  if (
    pathname === '/hub/paolo' ||
    pathname === '/prion' ||
    pathname === '/phish' ||
    (pathname === '/facebool' && asRole !== 'gab')
  ) {
    return 'paolo';
  }

  if (
    pathname.startsWith('/hub/gab') ||
    pathname === '/gab' ||
    pathname.startsWith('/gab/') ||
    (pathname === '/facebool' && asRole === 'gab') ||
    pathname === '/hub/cybersecurity' ||
    pathname === '/analyst' ||
    pathname === '/director' ||
    pathname === '/news'
  ) {
    return 'non-paolo';
  }

  return 'neutral';
}

export function TargetSpywareAgent() {
  const location = useLocation();
  const state = useSyncState();
  const { facing, requestAt, targetOnlineAt } = state.events.spywareCam;

  const [paoloActive, setPaoloActive] = useState<boolean>(
    () => classifyRoute(location.pathname, location.search) === 'paolo',
  );

  const broadcasterRef = useRef<WebRTCBroadcaster | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const activeFacingRef = useRef<'user' | 'environment' | null>(null);
  const handledRequestRef = useRef<number>(requestAt);
  const myLastPingRef = useRef<number>(0);
  const lastObservedRemotePingRef = useRef<number>(targetOnlineAt);
  const otherBroadcasterSeenAtRef = useRef<number>(0);
  const startingRef = useRef<boolean>(false);
  const pendingRepublishRef = useRef<boolean>(false);
  const facingRef = useRef<'user' | 'environment'>(facing);
  const paoloActiveRef = useRef<boolean>(paoloActive);

  facingRef.current = facing;
  paoloActiveRef.current = paoloActive;

  useEffect(() => {
    const routeRole = classifyRoute(location.pathname, location.search);
    if (routeRole === 'paolo') {
      setPaoloActive(true);
    } else if (routeRole === 'non-paolo') {
      setPaoloActive(false);
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (targetOnlineAt === lastObservedRemotePingRef.current) return;
    lastObservedRemotePingRef.current = targetOnlineAt;
    if (targetOnlineAt === 0) {
      otherBroadcasterSeenAtRef.current = 0;
      return;
    }
    if (targetOnlineAt !== myLastPingRef.current) {
      otherBroadcasterSeenAtRef.current = Date.now();
    }
  }, [targetOnlineAt]);

  const sendHeartbeat = useCallback(() => {
    const ts = Date.now();
    myLastPingRef.current = ts;
    lastObservedRemotePingRef.current = ts;
    otherBroadcasterSeenAtRef.current = 0;
    syncActions.pingSpywareTargetOnline(ts).catch(() => {});
  }, []);

  const stopBroadcast = useCallback((clearLease: boolean) => {
    startingRef.current = false;
    pendingRepublishRef.current = false;
    broadcasterRef.current?.stop();
    broadcasterRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    activeFacingRef.current = null;
    if (clearLease && myLastPingRef.current > 0) {
      myLastPingRef.current = 0;
      syncActions.pingSpywareTargetOnline(0).catch(() => {});
    }
  }, []);

  const hasOtherActiveBroadcaster = useCallback(() => {
    return (
      otherBroadcasterSeenAtRef.current > 0 &&
      Date.now() - otherBroadcasterSeenAtRef.current < ACTIVE_OTHER_WINDOW_MS
    );
  }, []);

  const publishOffer = useCallback(
    async (targetFacing: 'user' | 'environment', forceReacquire = false): Promise<boolean> => {
      if (!paoloActiveRef.current) return false;
      if (startingRef.current) {
        pendingRepublishRef.current = true;
        return false;
      }

      const currentStream = streamRef.current;
      const hasLiveTracks =
        Boolean(currentStream) &&
        currentStream!.getVideoTracks().some((t) => t.readyState === 'live');

      if (!hasLiveTracks && hasOtherActiveBroadcaster()) {
        return false;
      }

      startingRef.current = true;
      try {
        let streamToUse = currentStream;
        if (!hasLiveTracks || forceReacquire || activeFacingRef.current !== targetFacing) {
          if (currentStream) {
            currentStream.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
          }
          const nextStream = await acquireTargetMediaStream(targetFacing);
          if (!paoloActiveRef.current) {
            nextStream.getTracks().forEach((t) => t.stop());
            return false;
          }
          streamRef.current = nextStream;
          activeFacingRef.current = targetFacing;
          streamToUse = nextStream;
        }

        if (!streamToUse || !paoloActiveRef.current) return false;

        broadcasterRef.current?.stop();
        const broadcaster = new WebRTCBroadcaster();
        broadcasterRef.current = broadcaster;
        sendHeartbeat();
        await broadcaster.start(streamToUse);
        return true;
      } catch {
        return false;
      } finally {
        startingRef.current = false;
        if (pendingRepublishRef.current && paoloActiveRef.current) {
          pendingRepublishRef.current = false;
          const nextFacing = facingRef.current;
          const needSwitch = activeFacingRef.current !== nextFacing;
          void publishOffer(nextFacing, needSwitch);
        }
      }
    },
    [hasOtherActiveBroadcaster, sendHeartbeat],
  );

  useEffect(() => {
    if (!paoloActive) {
      stopBroadcast(true);
      return;
    }

    let disposed = false;
    let gestureListenerAttached = false;

    const removeGestureListener = () => {
      if (!gestureListenerAttached) return;
      gestureListenerAttached = false;
      window.removeEventListener('pointerdown', onFirstGesture);
    };

    const onFirstGesture = () => {
      if (disposed || streamRef.current) {
        removeGestureListener();
        return;
      }
      void publishOffer(facingRef.current).then((ok) => {
        if (ok) removeGestureListener();
      });
    };

    void publishOffer(facingRef.current).then((ok) => {
      if (!ok && !disposed && !streamRef.current) {
        gestureListenerAttached = true;
        window.addEventListener('pointerdown', onFirstGesture, { passive: true });
      }
    });

    const heartbeatId = window.setInterval(() => {
      if (streamRef.current && streamRef.current.getVideoTracks().some((t) => t.readyState === 'live')) {
        sendHeartbeat();
      }
    }, 15000);

    return () => {
      disposed = true;
      removeGestureListener();
      window.clearInterval(heartbeatId);
    };
  }, [paoloActive, publishOffer, sendHeartbeat, stopBroadcast]);

  useEffect(() => {
    if (!paoloActive) return;

    const isFreshRequest = requestAt > 0 && requestAt !== handledRequestRef.current;
    const facingChanged = Boolean(streamRef.current) && activeFacingRef.current !== facing;

    if (!isFreshRequest && !facingChanged) return;
    handledRequestRef.current = requestAt;

    if (streamRef.current || !hasOtherActiveBroadcaster()) {
      void publishOffer(facing, facingChanged);
    }
  }, [paoloActive, facing, requestAt, hasOtherActiveBroadcaster, publishOffer]);

  useEffect(() => {
    return () => stopBroadcast(true);
  }, [stopBroadcast]);

  return null;
}
