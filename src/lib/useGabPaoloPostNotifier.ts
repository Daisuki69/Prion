import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { fireOsNotification } from '../components/NotificationManager';
import {
  SOCIAL_PLATFORMS,
  type SocialPlatform,
  parseDirectorPostThread,
  parsePlatformHandle,
} from './socialPlatforms';
import { useSyncState, useSyncStatus } from './sync';

export function useGabPaoloPostNotifier(enabled: boolean): void {
  const navigate = useNavigate();
  const state = useSyncState();
  const { connected } = useSyncStatus();

  const armedRef = useRef(false);
  const knownPostIdsRef = useRef<Set<string>>(new Set());
  const lastDirectorCueAtRef = useRef<number>(state.events.cameraFlip.updatedAt);
  const lastPlatformCueAtRef = useRef<number>(
    parseDirectorPostThread(state.facebool.liveTyping.thread)
      ? state.facebool.liveTyping.updatedAt
      : 0,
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
      if (parseDirectorPostThread(latestLiveTypingRef.current.thread)) {
        lastPlatformCueAtRef.current = latestLiveTypingRef.current.updatedAt;
      }
      armedRef.current = true;
    }, 550);

    return () => window.clearTimeout(timer);
  }, [enabled, connected]);

  const firePlatformToast = (platform: SocialPlatform) => {
    const meta = SOCIAL_PLATFORMS[platform];
    const existingPaoloPosts = Object.values(latestPostsRef.current)
      .filter((p) => {
        const parsed = parsePlatformHandle(p.handle);
        if (parsed.platform !== platform) return false;
        return parsed.handle === 'paolo.santos.it' || p.author.toLowerCase().includes('paolo');
      })
      .sort((a, b) => b.createdAt - a.createdAt);
    const latestExisting = existingPaoloPosts[0];
    fireOsNotification({
      app: meta.name,
      title: `Paolo Santos posted on ${meta.name}`,
      body:
        latestExisting?.caption ||
        (latestExisting?.location
          ? `Shared a new post at ${latestExisting.location}.`
          : `Shared a new post on ${meta.name}.`),
      variant: 'default',
      onClick: () => navigate(meta.gabRoute),
    });
  };

  useEffect(() => {
    const lt = state.facebool.liveTyping;
    const platform = parseDirectorPostThread(lt.thread);
    if (!platform) return;
    if (!enabled || !armedRef.current) {
      if (!armedRef.current) {
        lastPlatformCueAtRef.current = lt.updatedAt;
      }
      return;
    }
    if (lt.updatedAt > 0 && lt.updatedAt !== lastPlatformCueAtRef.current) {
      lastPlatformCueAtRef.current = lt.updatedAt;
      firePlatformToast(platform);
    }
  }, [enabled, state.facebool.liveTyping, navigate]);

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
      firePlatformToast('facebool');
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
      const parsed = parsePlatformHandle(p.handle);
      return parsed.handle === 'paolo.santos.it' || p.author.toLowerCase().includes('paolo');
    });

    if (newPaoloPosts.length === 0) return;

    const latest = newPaoloPosts[newPaoloPosts.length - 1];
    const { platform } = parsePlatformHandle(latest.handle);
    const meta = SOCIAL_PLATFORMS[platform];
    fireOsNotification({
      app: meta.name,
      title: `Paolo Santos posted on ${meta.name}`,
      body: latest.caption || `Shared a new post${latest.location ? ` at ${latest.location}` : ''}.`,
      variant: 'default',
      onClick: () => navigate(meta.gabRoute),
    });
  }, [enabled, state.facebool.posts, navigate]);
}
