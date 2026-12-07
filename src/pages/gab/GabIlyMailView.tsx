import { useMemo, useState } from 'react';
import { Check, Copy, Heart, Link2, Mail, Send, Share2 } from 'lucide-react';
import { deriveAccountFromEmail, normalizeEmailInput } from '../../lib/identity';
import { PRION_ILY_LINK, syncActions, useSyncState } from '../../lib/sync';

export function GabIlyMailView() {
  const state = useSyncState();
  const [toEmail, setToEmail] = useState('chris@prion.inc');
  const [subject, setSubject] = useState('ILOVEYOU');
  const [body, setBody] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  const dispatchedMails = useMemo(() => {
    return Object.values(state.prionMails || {}).sort((a, b) => b.timestamp - a.timestamp);
  }, [state.prionMails]);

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

  return (
    <div className="max-w-4xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-display font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
            Email ILY
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Compose a spoofed PRION corporate email directly from Paolo&apos;s hijacked mailbox.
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
                <span>Phishing Link Preset — copy and paste into your message below</span>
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
              placeholder="Type your ILOVEYOU message and paste the phishing link above..."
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
