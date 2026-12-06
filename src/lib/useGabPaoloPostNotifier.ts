import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { fireOsNotification } from '../components/NotificationManager';
import { useSyncState, useSyncStatus } from './sync';

export function useGabPaoloPostNotifier(enabled: boolean): void {
  const navigate = useNavigate();
  const state = useSyncState();
  const { connected } = useSyncStatus();

  const armedRef = useRef(false);
  const knownPostIdsRef = useRef<Set<string>>(new Set());
  const lastDirectorCueAtRef = useRef<number>(state.events.cameraFlip.updatedAt);
  const lastHackedBackAtRef = useRef<number>(
    state.facebool.liveTyping.thread === 'gab_hacked_back' ? state.facebool.liveTyping.updatedAt : 0,
  );

  const latestPostsRef = useRef(state.facebool.posts);
  latestPostsRef.current = state.facebool.posts;

  const latestCueAtRef = useRef(state.events.cameraFlip.updatedAt);
  latestCueAtRef.current = state.events.cameraFlip.updatedAt;

  const latestLiveTypingRef = useRef(state.facebool.liveTyping);
  latestLiveTypingRef.current = state.facebool.liveTyping;

  useEffect(() => {
    if (!enabled || !connected) {
      armedRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      knownPostIdsRef.current = new Set(Object.keys(latestPostsRef.current));
      lastDirectorCueAtRef.current = latestCueAtRef.current;
      if (latestLiveTypingRef.current.thread === 'gab_hacked_back') {
        lastHackedBackAtRef.current = latestLiveTypingRef.current.updatedAt;
      }
      armedRef.current = true;
    }, 550);

    return () => window.clearTimeout(timer);
  }, [enabled, connected]);

  useEffect(() => {
    const lt = state.facebool.liveTyping;
    if (lt.thread !== 'gab_hacked_back' || lt.text !== '' || lt.updatedAt <= 0) return;
    if (!enabled || !armedRef.current) {
      if (!armedRef.current) {
        lastHackedBackAtRef.current = lt.updatedAt;
      }
      return;
    }

    if (lt.updatedAt !== lastHackedBackAtRef.current) {
      lastHackedBackAtRef.current = lt.updatedAt;
      fireOsNotification({
        app: 'System',
        title: 'CRITICAL BREACH — REVERSE INTRUSION DETECTED',
        body: 'Unauthorized remote shell active on your workstation. Outbound trace beacon triggered — local files & GPS coordinates exposed.',
        variant: 'canary',
      });
    }
  }, [enabled, state.facebool.liveTyping]);

  useEffect(() => {
    const cueAt = state.events.cameraFlip.updatedAt;
    if (!enabled || !armedRef.current) {
      if (!armedRef.current) {
        lastDirectorCueAtRef.current = cueAt;
      }
      return;
    }

    if (cueAt > 0 && cueAt !== lastDirectorCueAtRef.current) {
      lastDirectorCueAtRef.current = cueAt;
      if (cueAt % 2 !== 0) return;
      const existingPaoloPosts = Object.values(latestPostsRef.current)
        .filter((p) => p.handle === 'paolo.santos.it' || p.author.toLowerCase().includes('paolo'))
        .sort((a, b) => b.createdAt - a.createdAt);
      const latestExisting = existingPaoloPosts[0];
      fireOsNotification({
        app: 'Facebool',
        title: 'Paolo Santos posted on Facebool',
        body:
          latestExisting?.caption ||
          (latestExisting?.location
            ? `Shared a new post at ${latestExisting.location}.`
            : 'Shared a new post on Facebool.'),
        variant: 'default',
        onClick: () => navigate('/facebool?as=gab'),
      });
    }
  }, [enabled, state.events.cameraFlip.updatedAt, navigate]);

  useEffect(() => {
    if (!enabled || !armedRef.current) {
      if (!armedRef.current) {
        Object.keys(state.facebool.posts).forEach((id) => knownPostIdsRef.current.add(id));
      }
      return;
    }

    const posts = Object.values(state.facebool.posts).sort((a, b) => a.createdAt - b.createdAt);
    const newPaoloPosts = posts.filter((p) => {
      if (knownPostIdsRef.current.has(p.id)) return false;
      knownPostIdsRef.current.add(p.id);
      return (
        p.handle === 'paolo.santos.it' ||
        p.author.toLowerCase().includes('paolo')
      );
    });

    if (newPaoloPosts.length === 0) return;

    const latest = newPaoloPosts[newPaoloPosts.length - 1];
    fireOsNotification({
      app: 'Facebool',
      title: 'Paolo Santos posted on Facebool',
      body: latest.caption || `Shared a new post${latest.location ? ` at ${latest.location}` : ''}.`,
      variant: 'default',
      onClick: () => navigate('/facebool?as=gab'),
    });
  }, [enabled, state.facebool.posts, navigate]);
}
