import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  Camera,
  Eye,
  MailWarning,
  MessageSquare,
  Search,
  ShieldCheck,
  Terminal,
  Users,
} from 'lucide-react';
import { NotificationManager } from '../components/NotificationManager';

export type RoleHubId = 'cybersecurity' | 'paolo' | 'gab' | 'gab-spyware';

interface HubActionItem {
  to: string;
  label: string;
  subtitle: string;
  icon: typeof Terminal;
  accent: string;
  borderHover: string;
}

const ROLE_HUB_ITEMS: Record<RoleHubId, HubActionItem[]> = {
  cybersecurity: [
    {
      to: '/analyst',
      label: 'Analyst Console',
      subtitle: 'USB Forensics, Honeypot & Stakeout Map',
      icon: ShieldCheck,
      accent: 'text-cyan-400',
      borderHover: 'hover:border-cyan-500/60',
    },
  ],
  paolo: [
    {
      to: '/prion',
      label: 'PRION Inc. Portal',
      subtitle: 'Tickets, Mail, Notifications, Admin & Security',
      icon: Building2,
      accent: 'text-sky-400',
      borderHover: 'hover:border-sky-500/60',
    },
    {
      to: '/facebool?as=paolo',
      label: 'Facebool (Paolo)',
      subtitle: 'Social Feed Composer & Live Messenger',
      icon: Users,
      accent: 'text-blue-400',
      borderHover: 'hover:border-blue-500/60',
    },
  ],
  gab: [
    {
      to: '/hub/gab/spyware',
      label: 'Spyware',
      subtitle: 'View Camera, View Messages & Phishing Tool',
      icon: Eye,
      accent: 'text-emerald-400',
      borderHover: 'hover:border-emerald-500/60',
    },
    {
      to: '/facebool?as=gab',
      label: 'Facebool (Gab)',
      subtitle: 'Organic Public Feed',
      icon: Users,
      accent: 'text-blue-400',
      borderHover: 'hover:border-blue-500/60',
    },
    {
      to: '/gab?mode=1',
      label: 'OSINT',
      subtitle: 'Target Feed Capture & Breach Lookup',
      icon: Search,
      accent: 'text-cyan-400',
      borderHover: 'hover:border-cyan-500/60',
    },
    {
      to: '/gab?mode=2',
      label: 'Hacker Workbench',
      subtitle: 'Bot Flooder & Unified Zero-Day USB',
      icon: Terminal,
      accent: 'text-amber-400',
      borderHover: 'hover:border-amber-500/60',
    },
  ],
  'gab-spyware': [
    {
      to: '/gab?mode=3&focus=camera',
      label: 'View Camera',
      subtitle: 'Live Target Phone Camera & Audio Tap',
      icon: Camera,
      accent: 'text-emerald-400',
      borderHover: 'hover:border-emerald-500/60',
    },
    {
      to: '/gab?mode=3&focus=messages',
      label: 'View Messages',
      subtitle: 'Live Facebool Messenger Intercept & Keylogger',
      icon: MessageSquare,
      accent: 'text-cyan-400',
      borderHover: 'hover:border-cyan-500/60',
    },
    {
      to: '/gab?mode=3&focus=phish',
      label: 'Phishing Tool',
      subtitle: 'Hijacked PRION Mail Relay & Credential Harvester',
      icon: MailWarning,
      accent: 'text-sky-400',
      borderHover: 'hover:border-sky-500/60',
    },
  ],
};

export default function RoleHubPage({ role }: { role: RoleHubId }) {
  const items = ROLE_HUB_ITEMS[role];

  return (
    <div className="min-h-screen bg-[#080c12] text-slate-100 flex items-center justify-center p-5">
      <NotificationManager theme="dark" />

      <main className="max-w-4xl w-full">
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`group rounded-2xl border border-slate-800 bg-[#0d131d] hover:bg-[#111927] ${item.borderHover} p-5 flex items-center justify-between gap-4 transition-colors`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                    <Icon className={`w-5 h-5 ${item.accent}`} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-display font-bold text-white group-hover:text-sky-200 transition-colors">
                      {item.label}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">{item.subtitle}</p>
                  </div>
                </div>
                <ArrowUpRight className="w-5 h-5 text-slate-500 group-hover:text-white shrink-0 transition-colors" />
              </Link>
            );
          })}
        </section>
      </main>
    </div>
  );
}
