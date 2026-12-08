import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Heart,
  Link2,
  Mail,
  Send,
  Share2,
  Smartphone,
} from 'lucide-react';
import { playNotificationChime } from '../../lib/audio';
import { deriveAccountFromEmail, normalizeEmailInput } from '../../lib/identity';
import { PRION_ILY_LINK, syncActions, useSyncState } from '../../lib/sync';
import { GabCapturedCredentialsPanel } from './GabCapturedCredentialsPanel';

const TARGET_VICTIM_COUNT = 7;

const FALLBACK_ILY_VICTIMS = [
  { email: 'chris@prion.inc', password: 'Chris#Prion26' },
  { email: 'm.delacruz@prion.inc', password: 'Prion2026#IT' },
  { email: 'c.bautista@prion.inc', password: 'Finance!8821' },
  { email: 'a.villanueva@prion.inc', password: 'OpsLead_2025' },
  { email: 'k.reyes@prion.inc', password: 'MktgPrion99!' },
  { email: 'd.ramos@prion.inc', password: 'AdminHQ#404' },
  { email: 'j.santos@prion.inc', password: 'HrDesk@2026' },
];

function synthesizeCorporatePassword(email: string): string {
  const local = (email.split('@')[0] || 'staff').replace(/[^a-zA-Z0-9]/g, '');
  const prefix = local ? local.charAt(0).toUpperCase() + local.slice(1, 6).toLowerCase() : 'Staff';
  let hash = 0;
  for (let i = 0; i < email.length; i += 1) {
    hash = (hash * 31 + email.charCodeAt(i)) >>> 0;
  }
  const symbols = ['#', '!', '@', '_'];
  const sym = symbols[hash % symbols.length];
  const digits = 20 + (hash % 79);
  return `${prefix}${sym}Prion${digits}`;
}

interface GabIlyMailViewProps {
  onSimulateBulkCreds: () => void;
  onExportAndSendBuyer: () => void;
  onSellCredential: (summary: string) => void;
}

export function GabIlyMailView({
  onSimulateBulkCreds,
  onExportAndSendBuyer,
  onSellCredential,
}: GabIlyMailViewProps) {
  const state = useSyncState();
  const [toEmail, setToEmail] = useState('chris@prion.inc');
  const [subject, setSubject] = useState('ILOVEYOU');
  const [body, setBody] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  const [pulling, setPulling] = useState(false);
  const [pullProgress, setPullProgress] = useState(0);
  const [pullStatus, setPullStatus] = useState<string | null>(null);
  const pullTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      pullTimersRef.current.forEach((id) => window.clearTimeout(id));
      pullTimersRef.current = [];
    };
  }, []);

  const ilyHits = useMemo(() => {
    return Object.values(state.ilyHits || {}).sort((a, b) => b.timestamp - a.timestamp);
  }, [state.ilyHits]);

  const dispatchedMails = useMemo(() => {
    return Object.values(state.prionMails || {}).sort((a, b) => b.timestamp - a.timestamp);
  }, [state.prionMails]);

  const accessedCount = ilyHits.length;
  const targetReached = accessedCount >= TARGET_VICTIM_COUNT;
  const progressPct = Math.min(100, Math.round((accessedCount / TARGET_VICTIM_COUNT) * 100));

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(PRION_ILY_LINK);
    } catch {
      const el = document.createElement('textarea');
      el.value = PRION_ILY_LINK;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand('copy');
      } catch {
        void 0;
      }
      document.body.removeChild(el);
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleInsertLink = () => {
    setBody((prev) => {
      if (prev.includes(PRION_ILY_LINK)) return prev;
      const trimmed = prev.trimEnd();
      return trimmed ? `${trimmed}\n\n${PRION_ILY_LINK}` : PRION_ILY_LINK;
    });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTo = normalizeEmailInput(toEmail);
    const trimmedBody = body.trim();
    if (!cleanedTo || !trimmedBody || sending) return;

    const recipient = deriveAccountFromEmail(cleanedTo);
    setSending(true);
    setSentNotice(null);
    try {
      await syncActions.sendPrionMail({
        fromName: 'Paolo Santos',
        fromEmail: 'paolo.it@prion.inc',
        toEmail: cleanedTo,
        toLabel: `${recipient.name} <${cleanedTo}>`,
        subject: subject.trim() || 'ILOVEYOU',
        body: trimmedBody,
        isIly: true,
      });
      setSentNotice(`Dispatched as paolo.it@prion.inc to ${cleanedTo}`);
      setBody('');
    } finally {
      setSending(false);
    }
  };

  const handlePullDataAndCredentials = () => {
    if (pulling) return;
    pullTimersRef.current.forEach((id) => window.clearTimeout(id));
    pullTimersRef.current = [];

    setPulling(true);
    setPullProgress(14);
    setPullStatus('Connecting to hooked ILY browser sessions...');

    const t1 = window.setTimeout(() => {
      setPullProgress(48);
      setPullStatus('Dumping cached PRION SSO tokens & corporate passwords...');
    }, 650);

    const t2 = window.setTimeout(() => {
      setPullProgress(82);
      setPullStatus('Rotating compromised passwords & revoking victim sessions...');
    }, 1350);

    const t3 = window.setTimeout(async () => {
      try {
        const targets =
          ilyHits.length > 0
            ? ilyHits.map((hit) => ({
                email: hit.email,
                password: hit.password || synthesizeCorporatePassword(hit.email),
              }))
            : FALLBACK_ILY_VICTIMS;

        const existingKeys = new Set(
          Object.values(state.harvester.credentials).map(
            (c) => `${c.email.toLowerCase()}::${c.password}`,
          ),
        );

        for (const entry of targets) {
          const key = `${entry.email.toLowerCase()}::${entry.password}`;
          if (!existingKeys.has(key)) {
            existingKeys.add(key);
            await syncActions.addHarvestedCredential(entry.email, entry.password, 'CAPTURED');
          }
        }
        await syncActions.lockAllHarvestedCredentials();
        setPullProgress(100);
        setPullStatus(`Extracted ${targets.length} credentials — All victim accounts locked!`);
        playNotificationChime('default');
      } finally {
        setPulling(false);
      }
    }, 2100);

    pullTimersRef.current.push(t1, t2, t3);
  };

  return (
    <div className="max-w-5xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
            Email ILY
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Compose a spoofed PRION corporate email from Paolo&apos;s mailbox, track hooked devices, and pull credentials.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-mono text-rose-300">
          <Heart className="w-3.5 h-3.5 text-rose-400" />
          <span>SPOOFED SENDER: paolo.it@prion.inc</span>
        </div>
      </div>

      <section className="bg-[#111318] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.07] bg-[#0d1016] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-display font-semibold text-zinc-100">
            <Mail className="w-4 h-4 text-rose-400" />
            <span>Email as Paolo</span>
          </div>
          {sentNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              <span>{sentNotice}</span>
            </span>
          )}
        </div>

        <form onSubmit={handleSend} className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-400">From (Spoofed Mailbox)</label>
              <div className="min-h-[42px] rounded-lg bg-[#090A0D] border border-white/[0.08] px-3.5 flex items-center justify-between gap-2 text-sm font-mono text-zinc-200">
                <span className="truncate">Paolo Santos &lt;paolo.it@prion.inc&gt;</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                  LOCKED
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ily-to-email" className="block text-xs font-medium text-zinc-400">
                To (Target Coworker Email)
              </label>
              <input
                id="ily-to-email"
                type="text"
                required
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                placeholder="chris@prion.inc"
                className="w-full min-h-[42px] rounded-lg bg-[#090A0D] border border-white/[0.08] px-3.5 text-sm font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ily-subject" className="block text-xs font-medium text-zinc-400">
              Subject
            </label>
            <input
              id="ily-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="ILOVEYOU"
              className="w-full min-h-[42px] rounded-lg bg-[#090A0D] border border-white/[0.08] px-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
            />
          </div>

          <div className="rounded-xl bg-[#090b10] border border-rose-500/25 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-300">
                <Link2 className="w-3.5 h-3.5 text-rose-400" />
                <span>ILY Virus Link Preset — copy and paste into your message below</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="min-h-[32px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied Link' : 'Copy Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleInsertLink}
                  className="min-h-[32px] px-3 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 text-xs font-medium transition-colors"
                >
                  Insert
                </button>
              </div>
            </div>
            <p className="font-mono text-xs text-emerald-300 break-all bg-black/50 rounded-lg px-3 py-2 border border-white/[0.06] select-all">
              {PRION_ILY_LINK}
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ily-message" className="block text-xs font-medium text-zinc-400">
              ILY Message Body
            </label>
            <textarea
              id="ily-message"
              rows={5}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Type your ILOVEYOU message and paste the virus link above..."
              className="w-full rounded-lg bg-[#090A0D] border border-white/[0.08] p-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 leading-relaxed focus:outline-none focus:border-emerald-500/60 resize-y"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-zinc-500">
              Delivers live to <span className="font-mono text-zinc-300">{normalizeEmailInput(toEmail) || 'target'}</span> inside PRION Corporate Mail.
            </p>
            <button
              type="submit"
              disabled={sending || !body.trim() || !toEmail.trim()}
              className="min-h-[44px] px-6 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Sending...' : 'Send Email ILY'}</span>
            </button>
          </div>
        </form>
      </section>

      <section className="bg-[#111318] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.07] bg-[#0D0F13] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                targetReached
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}
            >
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-display font-semibold text-zinc-100">
                  Accessed Devices (ILY Link Hook)
                </h2>
                <span
                  className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold ${
                    targetReached
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {targetReached ? 'TARGET REACHED' : 'SILENTLY COLLECTING'}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Victims stay unlocked until you trigger credential extraction below.
              </p>
            </div>
          </div>

          <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
            <span
              className={`text-3xl font-extrabold ${
                targetReached ? 'text-emerald-400' : 'text-zinc-100'
              }`}
            >
              {accessedCount}
            </span>
            <span className="text-sm text-zinc-500">/ {TARGET_VICTIM_COUNT}</span>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-zinc-400">
                {targetReached
                  ? 'All 7 target devices hooked — Ready to pull data & lock accounts'
                  : `Waiting for ${Math.max(0, TARGET_VICTIM_COUNT - accessedCount)} more victim click(s)...`}
              </span>
              <span className={targetReached ? 'text-emerald-400 font-bold' : 'text-zinc-400'}>
                {progressPct}%
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#090A0D] border border-white/[0.06] overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className={`h-full transition-all duration-300 ${
                  targetReached ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
            </div>
          </div>

          <div className="rounded-lg bg-[#090A0D] border border-white/[0.07] overflow-hidden">
            {ilyHits.length === 0 ? (
              <div className="px-4 py-7 text-center text-xs text-zinc-500">
                No coworkers have tapped the ILY link yet. Each tap appears here live without alerting the victim.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {ilyHits.map((hit, idx) => (
                  <div
                    key={hit.id}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-emerald-400 tabular-nums shrink-0">
                        #{ilyHits.length - idx}
                      </span>
                      <span className="font-semibold text-zinc-100 truncate">{hit.name}</span>
                      <span className="font-mono text-zinc-400 truncate">{hit.email}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-500 shrink-0">
                      <span className="text-zinc-400">{hit.device}</span>
                      <span className="tabular-nums">
                        {new Date(hit.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {(pulling || pullStatus) && (
            <div className="rounded-lg bg-[#090A0D] border border-emerald-500/25 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-mono">
                <span className="text-emerald-300">{pullStatus}</span>
                <span className="text-emerald-400 font-bold tabular-nums">{pullProgress}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  style={{ width: `${pullProgress}%` }}
                  className="h-full bg-emerald-500 transition-all duration-300"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-zinc-500">
              Extracts credentials from all hooked devices and immediately triggers the account lockout cascade.
            </p>
            <button
              type="button"
              disabled={pulling}
              onClick={handlePullDataAndCredentials}
              className={`min-h-[46px] px-6 py-2.5 rounded-lg text-white text-sm font-bold inline-flex items-center gap-2 transition-colors ${
                targetReached
                  ? 'bg-emerald-600 hover:bg-emerald-500 ring-2 ring-emerald-400/50 animate-pulse'
                  : 'bg-rose-600 hover:bg-rose-500'
              } disabled:opacity-50 disabled:animate-none`}
            >
              <Download className="w-4 h-4" />
              <span>{pulling ? 'Pulling Credentials...' : 'Pull Data & Credentials'}</span>
            </button>
          </div>
        </div>
      </section>

      <GabCapturedCredentialsPanel
        onSimulateBulkCreds={onSimulateBulkCreds}
        onExportAndSendBuyer={onExportAndSendBuyer}
        onSellCredential={onSellCredential}
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-display font-semibold text-zinc-100">
            Dispatched &amp; Propagated Mail Log
          </h2>
          <span className="text-xs font-mono text-zinc-500 tabular-nums">
            {dispatchedMails.length} sent
          </span>
        </div>

        <div className="bg-[#111318] border border-white/[0.08] rounded-xl overflow-hidden">
          {dispatchedMails.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-zinc-500">
              No spoofed ILY emails dispatched yet.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {dispatchedMails.map((mail) => (
                <div key={mail.id} className="px-5 py-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-zinc-100">{mail.subject}</span>
                      {mail.toEmail === 'everyone' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-[11px] font-semibold">
                          <Share2 className="w-3 h-3" />
                          <span>SPREAD TO EVERYONE</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-300 font-mono text-[11px]">
                          DIRECT SPOOF
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs text-zinc-500 tabular-nums">
                      {new Date(mail.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-zinc-400">
                    From <span className="text-zinc-200">{mail.fromName} &lt;{mail.fromEmail}&gt;</span> → To{' '}
                    <span className="text-emerald-300">{mail.toLabel}</span>
                  </p>
                  <p className="text-xs text-zinc-400 line-clamp-2 whitespace-pre-wrap">{mail.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
