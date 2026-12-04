import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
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
    subtitle: 'Analyst forensics, honeypot alerts, and stakeout map',
    icon: ShieldCheck,
    accent: 'text-sky-400',
  },
  {
    to: '/hub/paolo',
    title: 'Paolo',
    subtitle: 'PRION internal portal and Facebool account',
    icon: UserRound,
    accent: 'text-zinc-200',
  },
  {
    to: '/hub/gab',
    title: 'Gab',
    subtitle: 'Spyware, OSINT lookup, Buyer chat, Workbench, and Payroll',
    icon: Terminal,
    accent: 'text-emerald-400',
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
      body: 'Wireless alerts from Director Deck will trigger audio chimes and banners.',
      variant: 'default',
    });
  };

  const syncLabel =
    mode === 'firestore'
      ? connected
        ? 'Cloud sync connected'
        : 'Connecting to cloud sync'
      : 'Local broadcast sync';

  return (
    <div className="min-h-screen bg-[#090A0D] text-zinc-100">
      <NotificationManager theme="dark" />

      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#090A0D]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="text-base font-display font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0"
          >
            PRION
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-zinc-400">
            <Link
              to="/hub/cybersecurity"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Cybersecurity
            </Link>
            <Link
              to="/hub/paolo"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Paolo
            </Link>
            <Link
              to="/hub/gab"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Gab
            </Link>
            <Link
              to="/news"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              News TV
            </Link>
          </nav>

          <Link
            to="/director"
            className="min-h-[38px] px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <span>Director Deck</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-12 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="space-y-2">
            <h1 className="text-3xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
              Crew Device Launcher
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span className={connected ? 'text-emerald-400' : 'text-amber-400'}>{syncLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Actor routes open full-screen without demo chrome</span>
            </div>
            {error && <p className="text-xs text-rose-400 font-mono">{error}</p>}
          </div>

          <button
            type="button"
            onClick={handleEnableNotifications}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto transition-colors"
          >
            <Bell className="w-3.5 h-3.5 text-zinc-400" />
            <span>
              {notifPerm === 'granted' ? 'Test OS Notification' : 'Enable OS Notifications'}
            </span>
          </button>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ROLE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className="group rounded-xl border border-white/[0.08] bg-[#111318] hover:bg-[#151820] hover:border-white/[0.16] p-6 flex flex-col justify-between gap-6 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white/[0.04] border border-white/[0.07] flex items-center justify-center shrink-0">
                    <Icon className={`w-5 h-5 ${card.accent}`} />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 transition-colors" />
                </div>

                <div>
                  <h2 className="text-base font-display font-semibold text-zinc-100">
                    {card.title}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">{card.subtitle}</p>
                </div>
              </Link>
            );
          })}
        </section>

        <section className="pt-2 border-t border-white/[0.07]">
          <Link
            to="/news"
            className="group rounded-xl border border-white/[0.08] bg-[#111318] hover:bg-[#151820] hover:border-white/[0.16] px-5 py-4 flex items-center justify-between gap-4 transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-white/[0.04] border border-white/[0.07] flex items-center justify-center shrink-0">
                <Tv className="w-4 h-4 text-rose-400" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-display font-semibold text-zinc-100">
                  Cafe Breaking News TV
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5 truncate">
                  16:9 fullscreen broadcast display
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-zinc-500 group-hover:text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors">
              /news
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </section>
      </main>
    </div>
  );
}
