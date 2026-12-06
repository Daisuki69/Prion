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
  const latestPostsRef = useRef(state.facebool.posts);
  latestPostsRef.current = state.facebool.posts;

  useEffect(() => {
    if (!enabled) {
      armedRef.current = false;
      return;
    }
    if (!connected) {
      armedRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      knownPostIdsRef.current = new Set(Object.keys(latestPostsRef.current));
      armedRef.current = true;
    }, 650);

    return () => window.clearTimeout(timer);
  }, [enabled, connected]);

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
