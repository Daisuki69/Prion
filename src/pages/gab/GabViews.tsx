import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Cpu,
  Database,
  FileSpreadsheet,
  Globe,
  Heart,
  Lock,
  Mail,
  MessageSquare,
  Search,
  Send,
  Usb,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { SpywareVideoFeed } from '../../components/SpywareVideoFeed';
import { syncActions, useSyncState } from '../../lib/sync';
import type { BuyerMsg } from './types';

const PAYROLL_ROWS = [
  { id: 'GBL-001', name: 'Elena R. Vasquez', role: 'VP Cloud Infrastructure', dept: 'Core Eng', salary: '₱485,000', bank: 'BPI-****-8821', clearance: 'L5-ROOT' },
  { id: 'GBL-002', name: 'Marcus T. Lim', role: 'Principal Security Architect', dept: 'Infosec', salary: '₱440,000', bank: 'UBP-****-3109', clearance: 'L5-ROOT' },
  { id: 'GBL-003', name: 'Sonia M. Alcaraz', role: 'Director of Data Systems', dept: 'Platform', salary: '₱415,000', bank: 'BDO-****-4472', clearance: 'L4-ADMIN' },
  { id: 'GBL-004', name: 'Kenji D. Tan', role: 'Staff SRE Lead', dept: 'Production', salary: '₱365,000', bank: 'BPI-****-1904', clearance: 'L4-ADMIN' },
  { id: 'GBL-005', name: 'Patricia V. Cruz', role: 'Head of Payroll & Treasury', dept: 'Finance', salary: '₱390,000', bank: 'MBTC-****-7750', clearance: 'L4-FIN' },
  { id: 'GBL-006', name: 'Rafael O. Soriano', role: 'Senior IAM Engineer', dept: 'Identity', salary: '₱310,000', bank: 'UBP-****-6023', clearance: 'L4-IAM' },
  { id: 'GBL-007', name: 'Hannah G. Yu', role: 'Lead AI Systems Engineer', dept: 'Research', salary: '₱348,000', bank: 'BDO-****-9941', clearance: 'L3-DEV' },
];

interface SellConfirmModalProps {
  targetLabel: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

function SellConfirmModal({ targetLabel, onCancel, onConfirm }: SellConfirmModalProps) {
  useEffect(() => {
    if (!targetLabel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [targetLabel, onCancel]);

  if (!targetLabel) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={onCancel} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sell-confirm-title"
        className="relative z-10 w-full max-w-md rounded-xl bg-[#111318] border border-white/[0.1] shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3">
          <h2 id="sell-confirm-title" className="text-sm font-display font-semibold text-zinc-100">
            Sell credential?
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] inline-flex items-center justify-center"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm text-zinc-300 leading-relaxed">
            Proceed to send <span className="font-mono text-zinc-100">{targetLabel}</span> to Buyer
            (Anon) and jump to the encrypted buyer chat?
          </p>
        </div>

        <div className="px-5 py-3.5 bg-[#0D0F13] border-t border-white/[0.07] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-300 whitespace-nowrap transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium whitespace-nowrap transition-colors"
          >
            Yes, Sell
          </button>
        </div>
      </div>
    </div>
  );
}

export function GabCameraView() {
  return (
    <div className="flex flex-col gap-5 h-[calc(100vh-7.5rem)] min-h-[540px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
            Live Camera &amp; Audio Tap
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Remote peer-to-peer camera stream and ambient microphone feed from Paolo’s device.
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <SpywareVideoFeed title="Mobile Implant" />
      </div>
    </div>
  );
}

export function GabMessagesView() {
  const state = useSyncState();
  const [threadFilter, setThreadFilter] = useState<'all' | 'parents' | 'coworker1'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const interceptedMessages = useMemo(() => {
    const parents = Object.values(state.facebool.messages.parents).map((m) => ({
      ...m,
      threadKey: 'parents' as const,
      threadLabel: 'Mama & Papa',
    }));
    const coworker = Object.values(state.facebool.messages.coworker1).map((m) => ({
      ...m,
      threadKey: 'coworker1' as const,
      threadLabel: 'Marco Reyes',
    }));
    return [...parents, ...coworker].sort((a, b) => b.timestamp - a.timestamp);
  }, [state.facebool.messages]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return interceptedMessages.filter((m) => {
      if (threadFilter !== 'all' && m.threadKey !== threadFilter) return false;
      if (!q) return true;
      return (
        m.text.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q) ||
        m.threadLabel.toLowerCase().includes(q)
      );
    });
  }, [interceptedMessages, threadFilter, searchQuery]);

  const activeThreadLabel =
    state.facebool.liveTyping.thread === 'parents'
      ? 'Mama & Papa'
      : state.facebool.liveTyping.thread === 'coworker1'
        ? 'Marco Reyes'
        : state.facebool.liveTyping.thread === 'staffGc'
          ? 'PRION Staff GC'
          : state.facebool.liveTyping.thread === 'gab_usb_copy' ||
              state.facebool.liveTyping.thread === 'gab_preset_video' ||
              state.facebool.liveTyping.thread === 'gab_hacked_back' ||
              state.facebool.liveTyping.thread === 'gab_usb_stakeout'
            ? 'Idle'
            : state.facebool.liveTyping.thread || 'Idle';

  const hasLiveTyping = Boolean(state.facebool.liveTyping.text);

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
            Intercepted Messages
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Real-time Facebool Messenger capture and live input keystroke buffer.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums">
          <span>{interceptedMessages.length} captured</span>
          <span aria-hidden="true">·</span>
          <span className="text-emerald-400">Hook active</span>
        </div>
      </div>

      <section className="bg-[#111318] border border-white/[0.08] rounded-xl p-4">
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="text-xs font-medium text-zinc-400">Live Keystroke Buffer</span>
          <span className="text-xs font-mono text-zinc-500">{activeThreadLabel}</span>
        </div>
        <div className="font-mono text-sm text-zinc-100 min-h-[24px] flex items-center">
          <span className={hasLiveTyping ? 'text-zinc-100' : 'text-zinc-500'}>
            {state.facebool.liveTyping.text || 'Listening for keystrokes on target device...'}
          </span>
          {hasLiveTyping && (
            <span className="inline-block w-1.5 h-4 bg-emerald-400 ml-1 align-middle animate-pulse" />
          )}
        </div>
      </section>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-lg bg-[#111318] border border-white/[0.07] self-start">
          {(
            [
              { id: 'all', label: 'All Threads' },
              { id: 'parents', label: 'Mama & Papa' },
              { id: 'coworker1', label: 'Marco Reyes' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setThreadFilter(tab.id)}
              className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                threadFilter === tab.id
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter messages..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-lg bg-[#111318] border border-white/[0.08] text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
          />
        </div>
      </div>

      <section className="bg-[#111318] border border-white/[0.08] rounded-xl overflow-hidden">
        {filteredMessages.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <MessageSquare className="w-6 h-6 text-zinc-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-zinc-300">
              {interceptedMessages.length === 0
                ? 'No intercepted messages yet'
                : 'No messages match this filter'}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              {interceptedMessages.length === 0
                ? 'Incoming and outgoing Facebool messages from Paolo will stream here automatically.'
                : 'Try switching threads or clearing the search query.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {filteredMessages.map((m) => (
              <li
                key={m.id}
                className="px-5 py-4 hover:bg-white/[0.02] transition-colors flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs min-w-0">
                    <span
                      className={`font-medium truncate ${
                        m.sender === 'paolo' ? 'text-emerald-400' : 'text-zinc-200'
                      }`}
                    >
                      {m.senderName}
                    </span>
                    <span className="text-zinc-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-zinc-500 truncate">{m.threadLabel}</span>
                  </div>
                  <span className="text-xs font-mono text-zinc-500 tabular-nums shrink-0">
                    {new Date(m.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-sm text-zinc-200 leading-relaxed">{m.text}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

interface GabPhishingViewProps {
  phishSubject: string;
  setPhishSubject: (value: string) => void;
  phishSentBanner: boolean;
  onSendPhishBlast: () => void;
  onSimulateBulkCreds: () => void;
  onExportAndSendBuyer: () => void;
  onSellCredential: (summary: string) => void;
}

export function GabPhishingView({
  phishSubject,
  setPhishSubject,
  phishSentBanner,
  onSendPhishBlast,
  onSimulateBulkCreds,
  onExportAndSendBuyer,
  onSellCredential,
}: GabPhishingViewProps) {
  const state = useSyncState();
  const [credQuery, setCredQuery] = useState('');
  const [pendingSellCred, setPendingSellCred] = useState<string | null>(null);

  const harvestedCredentials = useMemo(() => {
    return Object.values(state.harvester.credentials).sort((a, b) => b.timestamp - a.timestamp);
  }, [state.harvester.credentials]);

  const filteredCredentials = useMemo(() => {
    const q = credQuery.trim().toLowerCase();
    if (!q) return harvestedCredentials;
    return harvestedCredentials.filter(
      (c) => c.email.toLowerCase().includes(q) || c.status.toLowerCase().includes(q),
    );
  }, [harvestedCredentials, credQuery]);

  return (
    <div className="max-w-5xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
            Phishing Relay &amp; Credential Harvester
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Dispatch targeted verification links through Paolo’s hijacked PRION mailbox and collect SSO captures.
          </p>
        </div>
        <Link
          to="/gab/ily"
          className="min-h-[40px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <Heart className="w-4 h-4" />
          <span>Email ILY</span>
        </Link>
      </div>

      <section className="bg-[#111318] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-zinc-400" />
            <h2 className="text-sm font-display font-semibold text-zinc-100">
              Hijacked PRION Mail Relay
            </h2>
          </div>
          {phishSentBanner && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              Campaign dispatched
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
          <span>
            From <span className="text-zinc-200 font-mono">paolo.it@prion.inc</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            To <span className="text-zinc-200 font-medium">All Staff &amp; Interns (142)</span>
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={phishSubject}
            onChange={(e) => setPhishSubject(e.target.value)}
            aria-label="Phishing email subject"
            className="flex-1 min-h-[42px] rounded-lg bg-[#090A0D] border border-white/[0.08] px-3.5 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500/60"
          />
          <button
            type="button"
            onClick={onSendPhishBlast}
            className="min-h-[42px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            Dispatch Campaign
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-semibold text-zinc-100">
              Captured Credentials
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5 font-mono tabular-nums">
              {harvestedCredentials.length} sessions logged
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={credQuery}
                onChange={(e) => setCredQuery(e.target.value)}
                placeholder="Search directory..."
                className="w-48 min-h-[38px] pl-8 pr-3 rounded-lg bg-[#111318] border border-white/[0.08] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
              />
            </div>
            <button
              type="button"
              onClick={onSimulateBulkCreds}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 whitespace-nowrap transition-colors"
            >
              Pull Cached Hits
            </button>
          </div>
        </div>

        <div className="bg-[#111318] border border-white/[0.08] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.07] bg-[#0D0F13] text-xs font-medium text-zinc-400">
                  <th className="py-2.5 px-4">Account</th>
                  <th className="py-2.5 px-4">Password</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] font-mono text-xs">
                {filteredCredentials.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-4 text-center font-sans text-sm text-zinc-500">
                      {harvestedCredentials.length === 0
                        ? 'Waiting for incoming SSO credentials from the phishing relay.'
                        : 'No credentials match your search.'}
                    </td>
                  </tr>
                ) : (
                  filteredCredentials.map((cred) => (
                    <tr key={cred.id} className="hover:bg-white/[0.02] transition-colors h-10">
                      <td className="py-2.5 px-4 text-zinc-100 font-medium whitespace-nowrap">
                        {cred.email}
                      </td>
                      <td className="py-2.5 px-4 text-amber-300/90 whitespace-nowrap">
                        {cred.password}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span
                          className={
                            cred.status === 'LOCKED'
                              ? 'text-rose-400 font-medium'
                              : 'text-emerald-400 font-medium'
                          }
                        >
                          {cred.status === 'LOCKED' ? 'Locked' : 'Captured'}
                        </span>
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setPendingSellCred(cred.email)}
                          className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] font-sans text-xs font-medium text-zinc-200 transition-colors"
                        >
                          Sell
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-white/[0.07] bg-[#0D0F13] flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => syncActions.lockAllHarvestedCredentials()}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 text-rose-300 text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Captured Accounts</span>
            </button>
            <button
              type="button"
              onClick={onExportAndSendBuyer}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Export &amp; Send to Buyer</span>
            </button>
          </div>
        </div>
      </section>

      <SellConfirmModal
        targetLabel={pendingSellCred}
        onCancel={() => setPendingSellCred(null)}
        onConfirm={() => {
          const email = pendingSellCred;
          setPendingSellCred(null);
          if (email) {
            onSellCredential(
              `UPLOADED: CRED_${email.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()}.txt (${email} — Verified Corporate Login)`,
            );
          }
        }}
      />
    </div>
  );
}

interface GabOsintViewProps {
  breachQuery: string;
  setBreachQuery: (value: string) => void;
  breachScanning: boolean;
  breachFound: boolean;
  onBreachScan: () => void;
  onSellDump: (summary: string) => void;
}

export function GabOsintView({
  breachQuery,
  setBreachQuery,
  breachScanning,
  breachFound,
  onBreachScan,
  onSellDump,
}: GabOsintViewProps) {
  const [pendingSellTarget, setPendingSellTarget] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!breachScanning && breachQuery.trim()) {
      onBreachScan();
    }
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
          Breach Dump Lookup
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Cross-reference target email addresses against indexed corporate and consumer credential leaks.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[#111318] border border-white/[0.08] rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={breachQuery}
              onChange={(e) => setBreachQuery(e.target.value)}
              placeholder="Enter email or username..."
              className="w-full min-h-[44px] rounded-lg bg-[#090A0D] border border-white/[0.08] pl-10 pr-4 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
            />
          </div>
          <button
            type="submit"
            disabled={breachScanning || !breachQuery.trim()}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Database className="w-4 h-4" />
            <span>{breachScanning ? 'Scanning Archive...' : 'Scan Breach Dump'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 font-mono tabular-nums">
          <span>48.2M indexed records</span>
          <span aria-hidden="true">·</span>
          <span>Gooble / Facebool / X-Net archives</span>
        </div>
      </form>

      {breachScanning && (
        <div className="bg-[#111318] border border-white/[0.08] rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Querying hashed credential indices</span>
            <span className="font-mono text-emerald-400">Running</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full w-2/3 bg-emerald-500 rounded-full animate-pulse" />
          </div>
        </div>
      )}

      {breachFound && !breachScanning && (
        <section className="bg-[#111318] border border-emerald-500/30 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.07] bg-emerald-500/[0.06] flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium text-emerald-300">
              Credential Match Found
            </span>
            <span className="text-xs font-mono text-zinc-400">1 exact record</span>
          </div>

          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <span className="text-xs text-zinc-500 block mb-1">Target Email</span>
              <span className="font-mono text-sm font-medium text-zinc-100 break-all">
                {breachQuery}
              </span>
            </div>
            <div>
              <span className="text-xs text-zinc-500 block mb-1">Recovered Password</span>
              <span className="font-mono text-sm font-semibold text-amber-300">
                PaoSantos#2024
              </span>
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-white/[0.07] bg-[#0D0F13] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-zinc-400">
              Linked accounts · Gooble, Facebool, PRION SSO
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPendingSellTarget(breachQuery.trim() || 'paolo.santos@gooble.com')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-100 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                <span>Sell</span>
              </button>
              <Link
                to="/gooble"
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Open Gooble Portal</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      )}

      <SellConfirmModal
        targetLabel={pendingSellTarget}
        onCancel={() => setPendingSellTarget(null)}
        onConfirm={() => {
          const target = pendingSellTarget;
          setPendingSellTarget(null);
          if (target) {
            onSellDump(
              `UPLOADED: BREACH_DUMP_${target.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()}.csv (${target} — Verified Breach Record)`,
            );
          }
        }}
      />
    </div>
  );
}

interface GabBuyerViewProps {
  buyerMessages: BuyerMsg[];
  buyerDraft: string;
  setBuyerDraft: (value: string) => void;
  onSendBuyerMessage: (e: React.FormEvent) => void;
}

export function GabBuyerView({
  buyerMessages,
  buyerDraft,
  setBuyerDraft,
  onSendBuyerMessage,
}: GabBuyerViewProps) {
  return (
    <div className="max-w-4xl flex flex-col h-[calc(100vh-7.5rem)] min-h-[520px] bg-[#111318] border border-white/[0.08] rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-white/[0.07] bg-[#0D0F13] flex items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-display font-semibold text-zinc-100">
            Buyer (Anon)
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            PGP encrypted onion relay · Escrow ready
          </p>
        </div>
        <span className="text-xs font-mono text-emerald-400">Session verified</span>
      </div>

      <div className="flex-1 p-5 space-y-4 overflow-y-auto">
        {buyerMessages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.sender === 'gab'
                ? 'items-end'
                : msg.sender === 'system'
                  ? 'items-center'
                  : 'items-start'
            }`}
          >
            {msg.sender === 'system' ? (
              <div className="w-full max-w-xl rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 px-4 py-2.5 font-mono text-xs font-medium text-center">
                {msg.text}
              </div>
            ) : (
              <div
                className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  msg.sender === 'gab'
                    ? 'bg-emerald-600/20 border border-emerald-500/30 text-zinc-100'
                    : 'bg-[#171A21] border border-white/[0.06] text-zinc-200'
                }`}
              >
                <p>{msg.text}</p>
                <p className="text-[11px] font-mono text-zinc-500 mt-1.5 text-right tabular-nums">
                  {msg.time}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={onSendBuyerMessage}
        className="p-3.5 border-t border-white/[0.07] bg-[#0D0F13] flex items-center gap-2.5"
      >
        <input
          type="text"
          value={buyerDraft}
          onChange={(e) => setBuyerDraft(e.target.value)}
          placeholder="Write a message to Buyer (Anon)..."
          className="flex-1 min-h-[42px] rounded-lg bg-[#090A0D] border border-white/[0.08] px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
        />
        <button
          type="submit"
          className="min-h-[42px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}

interface GabWorkbenchViewProps {
  usbRunning: boolean;
  usbProgress: number;
  usbLogs: string[];
  onExecuteUsbPayload: () => void;
}

export function GabWorkbenchView({
  usbRunning,
  usbProgress,
  usbLogs,
  onExecuteUsbPayload,
}: GabWorkbenchViewProps) {
  const state = useSyncState();
  const floodActive = state.events.botFlood.active;

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="text-xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
          Operations Workbench
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Queue saturation trigger and portable USB privilege escalation payload.
        </p>
      </div>

      <section className="bg-[#111318] border border-white/[0.08] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center shrink-0">
            <Zap className={`w-4 h-4 ${floodActive ? 'text-amber-400' : 'text-zinc-400'}`} />
          </div>
          <div>
            <h2 className="text-sm font-display font-semibold text-zinc-100">
              Helpdesk Queue Flooder
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              PRION Inc. ticketing gateway · 300-request burst cap
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => syncActions.setBotFlood(!floodActive)}
          className={`min-h-[42px] px-5 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
            floodActive
              ? 'bg-rose-600 hover:bg-rose-500 text-white'
              : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
          }`}
        >
          {floodActive ? 'Stop Flood' : 'Start Flood'}
        </button>
      </section>

      <section className="bg-[#111318] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.07] bg-[#0D0F13] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Usb className="w-4 h-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-display font-semibold text-zinc-100">
                Portable USB Exploit
              </h2>
              <p className="text-xs text-zinc-500">
                Direct OTG / MTP escalation, archive dump, and silent implant
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-zinc-400 tabular-nums">{usbProgress}%</span>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">
                {usbRunning
                  ? 'Executing kernel escalation...'
                  : usbProgress === 100
                    ? 'Payload complete · Implant active'
                    : 'USB bridge armed and standing by'}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#090A0D] overflow-hidden border border-white/[0.05]">
              <div
                style={{ width: `${usbProgress}%` }}
                className="h-full bg-emerald-500 transition-all duration-300"
              />
            </div>
          </div>

          <div className="rounded-lg bg-[#090A0D] border border-white/[0.07] p-4 font-mono text-xs space-y-2 min-h-[210px] overflow-x-auto">
            {usbLogs.map((line, idx) => (
              <p
                key={idx}
                className={
                  line.includes('ACTIVE') || line.includes('COMPLETE')
                    ? 'text-emerald-400'
                    : 'text-zinc-400'
                }
              >
                {line}
              </p>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-zinc-500">Shortcut: press Space to execute</span>
            <button
              type="button"
              onClick={onExecuteUsbPayload}
              disabled={usbRunning}
              className="min-h-[42px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium whitespace-nowrap transition-colors"
            >
              {usbRunning ? 'Executing Payload...' : 'Execute USB Payload'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

const AI_PRESETS = [
  'Mobile Implant Telemetry Bridge',
  'PRION SSO Verification Stub',
  'USB Stage-2 Archive Wrapper',
] as const;

interface GabAiViewProps {
  aiPrompt: string;
  setAiPrompt: (value: string) => void;
  aiRunning: boolean;
  aiProgress: number;
  aiLogs: string[];
  aiSnippet: string;
  onGenerateModule: () => void;
}

export function GabAiView({
  aiPrompt,
  setAiPrompt,
  aiRunning,
  aiProgress,
  aiLogs,
  aiSnippet,
  onGenerateModule,
}: GabAiViewProps) {
  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="text-xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
          AI Zero-Day Module Synthesizer
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Automated offline code synthesis and portable module packaging for field operations.
        </p>
      </div>

      <section className="bg-[#111318] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.07] bg-[#0D0F13] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-display font-semibold text-zinc-100">
                Neural Compiler · Local Sandbox
              </h2>
              <p className="text-xs text-zinc-500">
                Synthesize custom module manifest and stage binary for USB Workbench
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-emerald-400 tabular-nums">{aiProgress}%</span>
        </div>

        <div className="p-5 space-y-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {AI_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAiPrompt(preset)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium transition-colors ${
                    aiPrompt === preset
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe target module profile..."
                className="flex-1 min-h-[44px] rounded-lg bg-[#090A0D] border border-white/[0.08] px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
              />
              <button
                type="button"
                onClick={onGenerateModule}
                disabled={aiRunning || !aiPrompt.trim()}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
              >
                {aiRunning ? 'Synthesizing...' : 'Generate Module'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">
                {aiRunning
                  ? 'Synthesizing AST & verifying module checksum...'
                  : aiProgress === 100
                    ? 'Build complete · Ready for Portable USB transfer'
                    : 'Model idle · Select preset or enter specification'}
              </span>
              <span className="text-zinc-500">Shortcut: press Space to generate</span>
            </div>
            <div className="h-2 rounded-full bg-[#090A0D] overflow-hidden border border-white/[0.05]">
              <div
                style={{ width: `${aiProgress}%` }}
                className="h-full bg-emerald-500 transition-all duration-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 rounded-lg bg-[#090A0D] border border-white/[0.07] p-4 font-mono text-xs space-y-2 min-h-[210px] overflow-x-auto">
              {aiLogs.map((line, idx) => (
                <p
                  key={idx}
                  className={
                    line.includes('PASS') || line.includes('READY') || line.includes('COMPLETE')
                      ? 'text-emerald-400'
                      : 'text-zinc-400'
                  }
                >
                  {line}
                </p>
              ))}
            </div>

            <div className="lg:col-span-6 rounded-lg bg-[#090A0D] border border-white/[0.07] p-4 font-mono text-xs text-zinc-300 min-h-[210px] overflow-x-auto whitespace-pre leading-relaxed">
              {aiSnippet}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs font-mono text-zinc-500">
              Output target: PRION-USB-STAGE2.bin
            </span>
            <Link
              to="/gab/workbench"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Send to Workbench</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

interface GabPayrollViewProps {
  payrollOpened: boolean;
  onOpenPayroll: () => void;
}

export function GabPayrollView({ payrollOpened, onOpenPayroll }: GabPayrollViewProps) {
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
          Payroll Archive
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Gooble Corp executive ledger extracted from target storage.
        </p>
      </div>

      <section className="bg-[#111318] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-white/[0.07] bg-[#0D0F13] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-mono text-xs font-medium text-zinc-100 truncate">
              Payroll_Database_2026.xlsx
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenPayroll}
            className={`min-h-[34px] px-3.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              payrollOpened
                ? 'bg-rose-600/20 text-rose-300 border border-rose-500/30'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {payrollOpened ? 'Canary Alert Triggered' : 'Open File'}
          </button>
        </div>

        {!payrollOpened ? (
          <div className="min-h-[420px] flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-center mb-4">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            </div>
            <h2 className="text-base font-display font-semibold text-zinc-100">
              Payroll_Database_2026.xlsx
            </h2>
            <p className="text-xs text-zinc-400 mt-1 font-mono">
              Gooble Corp · Executive &amp; Engineering Ledger · 4.8 MB
            </p>
            <button
              type="button"
              onClick={onOpenPayroll}
              className="mt-5 min-h-[42px] px-6 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors"
            >
              Open File
            </button>
          </div>
        ) : (
          <div className="flex flex-col">
            <div className="bg-rose-500/10 border-b border-rose-500/25 px-5 py-2.5 flex items-center gap-2 text-xs font-medium text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>External macro beacon fired · Outbound canary connection detected</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0D0F13] border-b border-white/[0.07] text-xs font-medium text-zinc-400">
                    <th className="py-2.5 px-4">ID</th>
                    <th className="py-2.5 px-4">Name</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4">Account</th>
                    <th className="py-2.5 px-4 text-right">Monthly</th>
                    <th className="py-2.5 px-4">Clearance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05] text-xs">
                  {PAYROLL_ROWS.map((row) => (
                    <tr key={row.id} className="hover:bg-white/[0.02] transition-colors h-10">
                      <td className="py-2.5 px-4 font-mono text-zinc-400 whitespace-nowrap">
                        {row.id}
                      </td>
                      <td className="py-2.5 px-4 text-zinc-100 font-medium whitespace-nowrap">
                        {row.name}
                      </td>
                      <td className="py-2.5 px-4 text-zinc-300 whitespace-nowrap">{row.role}</td>
                      <td className="py-2.5 px-4 text-zinc-400 whitespace-nowrap">{row.dept}</td>
                      <td className="py-2.5 px-4 font-mono text-zinc-400 whitespace-nowrap">
                        {row.bank}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-emerald-400 tabular-nums whitespace-nowrap">
                        {row.salary}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-zinc-300 whitespace-nowrap">
                        {row.clearance}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
