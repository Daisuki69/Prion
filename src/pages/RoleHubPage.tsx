import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  AtSign,
  Building2,
  Camera,
  ChevronRight,
  Cpu,
  Eye,
  FileSpreadsheet,
  Heart,
  MailWarning,
  MessageSquare,
  Music2,
  Search,
  ShieldCheck,
  Terminal,
  Users,
  Wallet,
} from 'lucide-react';
import { FullscreenButton } from '../components/FullscreenToggle';
import { NotificationManager } from '../components/NotificationManager';
import { useGabPaoloPostNotifier } from '../lib/useGabPaoloPostNotifier';

export type RoleHubId = 'cybersecurity' | 'paolo' | 'gab' | 'gab-spyware';

interface HubActionItem {
  to: string;
  label: string;
  subtitle: string;
  icon: typeof Terminal;
  accent: string;
}

interface HubMeta {
  title: string;
  subtitle: string;
  backTo: string;
  backLabel: string;
  parentCrumb?: { label: string; to: string };
}

const HUB_META: Record<RoleHubId, HubMeta> = {
  cybersecurity: {
    title: 'Cybersecurity',
    subtitle: 'Analyst monitoring and incident investigation tools.',
    backTo: '/',
    backLabel: 'Launcher',
  },
  paolo: {
    title: 'Staff / User',
    subtitle: 'Sign in with any email on PRION Inc., Facebool, X-Net, Instaground, or TikTalk (separate logins per app).',
    backTo: '/',
    backLabel: 'Launcher',
  },
  gab: {
    title: 'Gab',
    subtitle: 'Dedicated surveillance, intelligence, and operations tools.',
    backTo: '/',
    backLabel: 'Launcher',
  },
  'gab-spyware': {
    title: 'Spyware',
    subtitle: 'Separate dedicated pages for target camera, messages, and phishing.',
    backTo: '/hub/gab',
    backLabel: 'Gab',
    parentCrumb: { label: 'Gab', to: '/hub/gab' },
  },
};

const ROLE_HUB_ITEMS: Record<RoleHubId, HubActionItem[]> = {
  cybersecurity: [
    {
      to: '/analyst',
      label: 'Analyst Console',
      subtitle: 'USB forensics, honeypot triggers, and stakeout map',
      icon: ShieldCheck,
      accent: 'text-sky-400',
    },
  ],
  paolo: [
    {
      to: '/prion',
      label: 'PRION Inc. Portal',
      subtitle: 'Tickets, mail, notifications, admin, and security',
      icon: Building2,
      accent: 'text-sky-400',
    },
    {
      to: '/facebool',
      label: 'Facebool',
      subtitle: 'Social feed composer and live multi-user messenger',
      icon: Users,
      accent: 'text-zinc-200',
    },
    {
      to: '/xnet',
      label: 'X-Net',
      subtitle: 'Real-time dark microblogging timeline and trending feed',
      icon: AtSign,
      accent: 'text-sky-400',
    },
    {
      to: '/instaground',
      label: 'Instaground',
      subtitle: 'Photo feed, visual stories, and caption gallery',
      icon: Camera,
      accent: 'text-rose-400',
    },
    {
      to: '/tiktalk',
      label: 'TikTalk',
      subtitle: 'Short-clip vertical reel stream and audio feed',
      icon: Music2,
      accent: 'text-pink-400',
    },
  ],
  gab: [
    {
      to: '/hub/gab/spyware',
      label: 'Spyware',
      subtitle: 'Camera, Messages, and Phishing tools',
      icon: Eye,
      accent: 'text-emerald-400',
    },
    {
      to: '/gab/osint',
      label: 'OSINT',
      subtitle: 'Breach dump correlation lookup',
      icon: Search,
      accent: 'text-emerald-400',
    },
    {
      to: '/gab/buyer',
      label: 'Buyer Chat',
      subtitle: 'Encrypted onion escrow messaging',
      icon: Wallet,
      accent: 'text-zinc-200',
    },
    {
      to: '/gab/ai',
      label: 'AI',
      subtitle: 'Scripted zero-day module synthesizer',
      icon: Cpu,
      accent: 'text-emerald-400',
    },
    {
      to: '/gab/workbench',
      label: 'Workbench',
      subtitle: 'Queue flooder and portable USB exploit',
      icon: Terminal,
      accent: 'text-amber-400',
    },
    {
      to: '/gab/payroll',
      label: 'Payroll',
      subtitle: 'Gooble Corp executive payroll ledger',
      icon: FileSpreadsheet,
      accent: 'text-emerald-400',
    },
    {
      to: '/facebool?as=gab',
      label: 'Facebool',
      subtitle: 'Organic public feed',
      icon: Users,
      accent: 'text-zinc-300',
    },
    {
      to: '/xnet?as=gab',
      label: 'X-Net',
      subtitle: 'Public microblogging feed',
      icon: AtSign,
      accent: 'text-sky-400',
    },
    {
      to: '/instaground?as=gab',
      label: 'Instaground',
      subtitle: 'Public photo & story feed',
      icon: Camera,
      accent: 'text-rose-400',
    },
    {
      to: '/tiktalk?as=gab',
      label: 'TikTalk',
      subtitle: 'Public short-clip reel feed',
      icon: Music2,
      accent: 'text-pink-400',
    },
  ],
  'gab-spyware': [
    {
      to: '/gab/camera',
      label: 'Camera',
      subtitle: 'Dedicated live target phone camera and audio tap',
      icon: Camera,
      accent: 'text-emerald-400',
    },
    {
      to: '/gab/messages',
      label: 'Messages',
      subtitle: 'Dedicated Facebool Messenger intercept and keylogger',
      icon: MessageSquare,
      accent: 'text-emerald-400',
    },
    {
      to: '/gab/phishing',
      label: 'Phishing',
      subtitle: 'Hijacked PRION mail relay and credential harvester',
      icon: MailWarning,
      accent: 'text-zinc-200',
    },
    {
      to: '/gab/ily',
      label: 'Email ILY',
      subtitle: 'Compose spoofed ILOVEYOU email as Paolo with preset link',
      icon: Heart,
      accent: 'text-rose-400',
    },
  ],
};

export default function RoleHubPage({ role }: { role: RoleHubId }) {
  const items = ROLE_HUB_ITEMS[role];
  const meta = HUB_META[role];
  useGabPaoloPostNotifier(role === 'gab' || role === 'gab-spyware');

  return (
    <div className="min-h-screen bg-[#090A0D] text-zinc-100 flex flex-col">
      <NotificationManager theme="dark" />

      <header className="sticky top-0 z-30 h-14 border-b border-white/[0.07] bg-[#090A0D]/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-6 h-full flex items-center justify-between gap-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
            <Link
              to="/"
              className="text-zinc-400 hover:text-zinc-100 transition-colors whitespace-nowrap"
            >
              PRION
            </Link>
            {meta.parentCrumb && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                <Link
                  to={meta.parentCrumb.to}
                  className="text-zinc-400 hover:text-zinc-100 transition-colors whitespace-nowrap"
                >
                  {meta.parentCrumb.label}
                </Link>
              </>
            )}
            <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
            <span className="text-zinc-100 font-medium truncate">{meta.title}</span>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <FullscreenButton />
            <Link
              to={meta.backTo}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-zinc-400" />
              <span>{meta.backLabel}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12 space-y-8">
        <div>
          <h1 className="text-2xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
            {meta.title}
          </h1>
          <p className="text-sm text-zinc-400 mt-1.5">{meta.subtitle}</p>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group rounded-xl border border-white/[0.08] bg-[#111318] hover:bg-[#151820] hover:border-white/[0.16] p-5 flex items-center justify-between gap-4 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-white/[0.04] border border-white/[0.07] flex items-center justify-center shrink-0">
                    <Icon className={`w-4 h-4 ${item.accent}`} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-display font-semibold text-zinc-100">
                      {item.label}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{item.subtitle}</p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 shrink-0 transition-colors" />
              </Link>
            );
          })}
        </section>
      </main>
    </div>
  );
}
