import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
  Radio,
  ShieldCheck,
  Terminal,
  Tv,
  UserRound,
} from 'lucide-react';
import {
  NotificationManager,
  fireOsNotification,
  getNotificationPermissionStatus,
  requestNativeNotificationPermission,
} from '../components/NotificationManager';
import { useSyncStatus } from '../lib/sync';

const ROLE_CARDS = [
  {
    to: '/hub/cybersecurity',
    title: 'Cybersecurity',
    subtitle: 'Analyst Console',
    icon: ShieldCheck,
    accent: 'text-cyan-400',
    boxClass: 'bg-cyan-950/70 border-cyan-500/30',
    borderHover: 'hover:border-cyan-500/60',
  },
  {
    to: '/hub/paolo',
    title: 'Paolo',
    subtitle: 'PRION Portal & Facebool',
    icon: UserRound,
    accent: 'text-sky-400',
    boxClass: 'bg-sky-950/70 border-sky-500/30',
    borderHover: 'hover:border-sky-500/60',
  },
  {
    to: '/hub/gab',
    title: 'GAB',
    subtitle: 'Spyware, Facebool, OSINT & Workbench',
    icon: Terminal,
    accent: 'text-emerald-400',
    boxClass: 'bg-emerald-950/70 border-emerald-500/30',
    borderHover: 'hover:border-emerald-500/60',
  },
] as const;

export default function HomeHub() {
  const { mode, connected, error } = useSyncStatus();
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermissionStatus());

  const handleEnableNotifications = async () => {
    const permission = await requestNativeNotificationPermission();
    setNotifPerm(permission);
    fireOsNotification({
      app: 'PRION Inc.',
      title: permission === 'granted' ? 'Native OS Notifications Ready' : 'In-App OS Banners Ready',
      body: 'Wireless alerts from /director will trigger audio chimes and banners.',
      variant: 'default',
    });
  };

  return (
    <div className="min-h-screen bg-[#080c12] text-slate-100">
      <NotificationManager theme="dark" />

      <header className="border-b border-slate-800/90 bg-[#0b1018]">
        <div className="max-w-5xl mx-auto px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-600 text-white font-display font-extrabold text-lg flex items-center justify-center">
              P
            </div>
            <div>
              <h1 className="text-lg font-display font-extrabold tracking-tight text-white">
                PRION — Crew Device Launcher
              </h1>
              <p className="text-xs text-slate-400">
                Actor routes open full-screen without demo chrome
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleEnableNotifications}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Bell className="w-4 h-4 text-sky-400" />
            {notifPerm === 'granted' ? 'Test OS Notification' : 'Enable Native OS Notifications'}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0d131d] px-5 py-4">
          <div className="flex items-center gap-3">
            <Radio
              className={`w-5 h-5 ${
                mode === 'firestore' && connected ? 'text-emerald-400' : 'text-amber-400'
              }`}
            />
            <div>
              <p className="text-sm font-bold text-white">
                {mode === 'firestore'
                  ? connected
                    ? 'LIVE CLOUD SYNC ACTIVE'
                    : 'CONNECTING TO LIVE SYNC...'
                  : 'LOCAL BROADCAST MODE (OFFLINE FALLBACK)'}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {mode === 'firestore'
                  ? 'Every cast phone and laptop visiting this site syncs wirelessly in real time with zero login required.'
                  : 'Syncing across local browser tabs via BroadcastChannel + localStorage.'}
              </p>
              {error && <p className="text-xs text-rose-400 mt-1 font-mono">{error}</p>}
            </div>
          </div>

          <Link
            to="/director"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap"
          >
            Open Director Cue Deck
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {ROLE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className={`group rounded-2xl border border-slate-800 bg-[#0d131d] hover:bg-[#111927] ${card.borderHover} p-6 flex flex-col justify-between gap-5 transition-colors`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${card.boxClass}`}
                  >
                    <Icon className={`w-6 h-6 ${card.accent}`} />
                  </div>
                  <ArrowUpRight className="w-5 h-5 text-slate-500 group-hover:text-white transition-colors" />
                </div>

                <div>
                  <h2 className="text-xl font-display font-bold text-white group-hover:text-sky-200 transition-colors">
                    {card.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">{card.subtitle}</p>
                </div>
              </Link>
            );
          })}
        </section>

        <section className="pt-2">
          <Link
            to="/news"
            className="group rounded-2xl border border-slate-800 bg-[#0d131d] hover:bg-[#111927] hover:border-red-500/50 px-5 py-4 flex flex-wrap items-center justify-between gap-4 transition-colors"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-red-950/60 border border-red-500/30 flex items-center justify-center shrink-0">
                <Tv className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h2 className="text-base font-display font-bold text-white group-hover:text-red-300">
                  Cafe Breaking News TV
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  16:9 Fullscreen Broadcast Display
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-400 group-hover:text-white inline-flex items-center gap-1.5">
              /news
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </Link>
        </section>
      </main>
    </div>
  );
}
