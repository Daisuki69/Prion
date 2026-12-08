import { useCallback, useEffect, useState } from 'react';
import { AtSign, Bell, Camera, Mail, MessageCircle, Music2, ShieldAlert, X } from 'lucide-react';
import { playNotificationChime } from '../lib/audio';
import { getSimulatedTimestamp } from '../lib/sync';

export interface OsNotificationItem {
  id: string;
  app:
    | 'PRION Inc.'
    | 'Gooble Security'
    | 'Facebool'
    | 'X-Net'
    | 'Instaground'
    | 'TikTalk'
    | 'System';
  title: string;
  body: string;
  timeLabel?: string;
  variant?: 'default' | 'urgent' | 'canary';
  onClick?: () => void;
}

type NotifyListener = (item: OsNotificationItem) => void;
const listeners = new Set<NotifyListener>();

export function getNotificationPermissionStatus(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNativeNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function fireOsNotification(payload: Omit<OsNotificationItem, 'id'>): void {
  const item: OsNotificationItem = {
    ...payload,
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timeLabel:
      payload.timeLabel ||
      new Date(getSimulatedTimestamp()).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
  };

  playNotificationChime(payload.variant || 'default');

  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(`${payload.app}: ${payload.title}`, {
        body: payload.body,
        tag: item.id,
        silent: false,
      });
    } catch {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then((reg) => {
          reg?.showNotification(`${payload.app}: ${payload.title}`, {
            body: payload.body,
            tag: item.id,
          });
        }).catch(() => {});
      }
    }
  }

  listeners.forEach((cb) => cb(item));
}

export function NotificationManager({ theme = 'light' }: { theme?: 'light' | 'dark' }) {
  const [banners, setBanners] = useState<OsNotificationItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setBanners((prev) => prev.filter((b) => b.id !== id));
  }, []);

  useEffect(() => {
    const handler: NotifyListener = (item) => {
      setBanners((prev) => [item, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setBanners((prev) => prev.filter((b) => b.id !== item.id));
      }, 7500);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  if (banners.length === 0) return null;

  const renderAppIcon = (app: OsNotificationItem['app'], variant?: OsNotificationItem['variant']) => {
    if (variant === 'urgent' || app === 'Gooble Security') {
      return (
        <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
          <ShieldAlert className="w-5 h-5" />
        </div>
      );
    }
    if (app === 'Facebool') {
      return (
        <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
          <MessageCircle className="w-5 h-5" />
        </div>
      );
    }
    if (app === 'X-Net') {
      return (
        <div className="w-10 h-10 rounded-xl bg-black border border-zinc-700 text-white flex items-center justify-center shrink-0">
          <AtSign className="w-5 h-5 text-sky-400" />
        </div>
      );
    }
    if (app === 'Instaground') {
      return (
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600 text-white flex items-center justify-center shrink-0">
          <Camera className="w-5 h-5" />
        </div>
      );
    }
    if (app === 'TikTalk') {
      return (
        <div className="w-10 h-10 rounded-xl bg-[#fe2c55] text-white flex items-center justify-center shrink-0">
          <Music2 className="w-5 h-5" />
        </div>
      );
    }
    if (app === 'PRION Inc.') {
      return (
        <div className="w-10 h-10 rounded-xl bg-[#0f2942] text-white flex items-center justify-center shrink-0">
          <Mail className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0">
        <Bell className="w-5 h-5" />
      </div>
    );
  };

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-24px)] max-w-md flex flex-col gap-2.5 pointer-events-none">
      {banners.map((banner) => {
        const isUrgent = banner.variant === 'urgent' || banner.variant === 'canary';
        return (
          <div
            key={banner.id}
            onClick={() => {
              banner.onClick?.();
              dismiss(banner.id);
            }}
            className={`animate-slide-down pointer-events-auto cursor-pointer rounded-2xl p-3.5 shadow-2xl border backdrop-blur-xl transition-transform active:scale-[0.98] ${
              theme === 'dark'
                ? isUrgent
                  ? 'bg-slate-900/95 border-red-500/70 text-white'
                  : 'bg-slate-900/95 border-slate-700/80 text-white'
                : isUrgent
                  ? 'bg-white/95 border-red-300 text-slate-900'
                  : 'bg-white/95 border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start gap-3">
              {renderAppIcon(banner.app, banner.variant)}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-tight opacity-70 truncate">
                    {banner.app}
                  </span>
                  <span className="text-xs opacity-60 shrink-0 tabular-nums">{banner.timeLabel}</span>
                </div>
                <p className="text-[15px] font-bold leading-snug mt-0.5 break-words">{banner.title}</p>
                <p className="text-sm leading-snug opacity-85 mt-0.5 break-words">{banner.body}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={(e) => {
                  e.stopPropagation();
                  dismiss(banner.id);
                }}
                className="p-1.5 rounded-lg opacity-60 hover:opacity-100 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="w-10 h-1 rounded-full bg-current opacity-20 mx-auto mt-2.5" />
          </div>
        );
      })}
    </div>
  );
}

export function NotificationPermissionIcon({ dark = false }: { dark?: boolean }) {
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionStatus(),
  );

  const handleEnable = async () => {
    const res = await requestNativeNotificationPermission();
    setPerm(res);
    fireOsNotification({
      app: 'System',
      title: res === 'granted' ? 'OS Notifications Active' : 'In-App OS Banners Active',
      body: 'Wireless cues from Director will appear cleanly on screen.',
      variant: 'default',
    });
  };

  return (
    <button
      type="button"
      onClick={handleEnable}
      title={perm === 'granted' ? 'Native OS Notifications Enabled' : 'Enable Native OS Notifications'}
      className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg transition-colors ${
        dark
          ? perm === 'granted'
            ? 'text-emerald-400 hover:bg-white/10'
            : 'text-slate-400 hover:text-white hover:bg-white/10'
          : perm === 'granted'
            ? 'text-emerald-700 hover:bg-slate-100'
            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
      }`}
    >
      <Bell className="w-4 h-4" />
    </button>
  );
}
