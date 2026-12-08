import { useEffect, useMemo, useState } from 'react';
import { Check, Lock, MessageCircle, Search, Wallet, X } from 'lucide-react';
import { getSimulatedTimestamp, syncActions, useSyncState } from '../../lib/sync';

const FALLBACK_FRAMING_CREDS = [
  { email: 'chris@prion.inc', password: 'Chris#Prion26' },
  { email: 'm.delacruz@prion.inc', password: 'Prion2026#IT' },
  { email: 'c.bautista@prion.inc', password: 'Finance!8821' },
  { email: 'a.villanueva@prion.inc', password: 'OpsLead_2025' },
  { email: 'k.reyes@prion.inc', password: 'MktgPrion99!' },
];

export interface GabCapturedCredentialsPanelProps {
  onSimulateBulkCreds: () => void;
  onExportAndSendBuyer: () => void;
  onSellCredential: (summary: string) => void;
}

export function GabCapturedCredentialsPanel({
  onSimulateBulkCreds,
  onExportAndSendBuyer,
  onSellCredential,
}: GabCapturedCredentialsPanelProps) {
  const state = useSyncState();
  const [credQuery, setCredQuery] = useState('');
  const [pendingSellCred, setPendingSellCred] = useState<string | null>(null);
  const [plantingSelfChat, setPlantingSelfChat] = useState(false);
  const [selfChatNotice, setSelfChatNotice] = useState<string | null>(null);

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

  useEffect(() => {
    if (!pendingSellCred) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingSellCred(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingSellCred]);

  const handlePlantPaoloSelfCredentials = async () => {
    if (plantingSelfChat) return;
    setPlantingSelfChat(true);
    setSelfChatNotice(null);
    try {
      const source = harvestedCredentials.length > 0 ? harvestedCredentials : FALLBACK_FRAMING_CREDS;
      const hackTimestamp =
        harvestedCredentials[0]?.timestamp || getSimulatedTimestamp(state.events.simulatedTime);
      const header = 'PRION STAFF LOGINS — BACKUP';
      const lines: string[] = [header];
      for (const cred of source) {
        const line = `${cred.email} | ${cred.password}`;
        const candidate = [...lines, line].join('\n');
        if (candidate.length > 900) break;
        lines.push(line);
      }
      await syncActions.sendPaoloSelfCredentials(lines.join('\n'), hackTimestamp);
      const stampStr = new Date(hackTimestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setSelfChatNotice(`Planted in Paolo → Paolo Messenger (${stampStr})`);
      window.setTimeout(() => setSelfChatNotice(null), 5000);
    } finally {
      setPlantingSelfChat(false);
    }
  };

  return (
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
                      ? 'Waiting for incoming SSO or ILY credentials.'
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

        <div className="px-4 py-3 border-t border-white/[0.07] bg-[#0D0F13] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            {selfChatNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{selfChatNotice}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={plantingSelfChat}
              onClick={() => void handlePlantPaoloSelfCredentials()}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1877f2]/20 hover:bg-[#1877f2]/30 disabled:opacity-50 border border-[#1877f2]/50 text-sky-300 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>
                {plantingSelfChat
                  ? 'Sending to Paolo...'
                  : 'Send Credentials (Paolo → Paolo)'}
              </span>
            </button>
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
      </div>

      {pendingSellCred && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setPendingSellCred(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sell-cred-confirm-title"
            className="relative z-10 w-full max-w-md rounded-xl bg-[#111318] border border-white/[0.1] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3">
              <h2 id="sell-cred-confirm-title" className="text-sm font-display font-semibold text-zinc-100">
                Sell credential?
              </h2>
              <button
                type="button"
                onClick={() => setPendingSellCred(null)}
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] inline-flex items-center justify-center"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-4">
              <p className="text-sm text-zinc-300 leading-relaxed">
                Proceed to send <span className="font-mono text-zinc-100">{pendingSellCred}</span> to Buyer
                (Anon) and jump to the encrypted buyer chat?
              </p>
            </div>

            <div className="px-5 py-3.5 bg-[#0D0F13] border-t border-white/[0.07] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingSellCred(null)}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-300 whitespace-nowrap transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const email = pendingSellCred;
                  setPendingSellCred(null);
                  if (email) {
                    onSellCredential(
                      `UPLOADED: CRED_${email.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()}.txt (${email} — Verified Corporate Login)`,
                    );
                  }
                }}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium whitespace-nowrap transition-colors"
              >
                Yes, Sell
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
