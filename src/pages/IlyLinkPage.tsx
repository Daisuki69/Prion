import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, Lock } from 'lucide-react';
import {
  deriveAccountFromEmail,
  loadFaceboolAccount,
  loadPrionAccount,
  normalizeEmailInput,
} from '../lib/identity';
import { syncActions } from '../lib/sync';

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Mobile Web';
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone · Safari';
  if (/iPad/i.test(ua)) return 'iPad · Safari';
  if (/Android/i.test(ua)) return 'Android · Chrome';
  if (/Macintosh|Mac OS/i.test(ua)) return 'macOS · Browser';
  if (/Windows/i.test(ua)) return 'Windows · Browser';
  return 'Mobile Web';
}

export default function IlyLinkPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(
    () => loadPrionAccount()?.email || loadFaceboolAccount()?.email || '',
  );
  const [password, setPassword] = useState('');
  const [phase, setPhase] = useState<'form' | 'verifying' | 'verified'>('form');

  const returnTarget = searchParams.get('from') === 'facebool' ? '/facebool' : '/prion';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = normalizeEmailInput(email);
    if (!cleanedEmail || !password.trim()) return;

    setPhase('verifying');
    const account = deriveAccountFromEmail(cleanedEmail);
    const device = detectDeviceLabel();
    await syncActions.recordIlyHit(cleanedEmail, account.name, device, password);

    window.setTimeout(() => {
      setPhase('verified');
      window.setTimeout(() => {
        navigate(returnTarget, { replace: true });
      }, 1200);
    }, 900);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <div className="bg-slate-200/90 border-b border-slate-300 px-3 py-2.5">
        <div className="max-w-lg mx-auto bg-white rounded-full border border-slate-300 px-4 py-2 flex items-center gap-2 text-sm text-slate-700 shadow-xs">
          <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span className="font-mono text-xs sm:text-sm truncate">
            prion-security-verify.net/love-letter-for-you
          </span>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
          <div className="bg-[#0f2942] text-white px-7 py-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white text-[#0f2942] font-display font-extrabold text-xl flex items-center justify-center">
                P
              </div>
              <div>
                <h1 className="text-xl font-display font-extrabold tracking-tight">PRION Inc.</h1>
                <p className="text-xs text-sky-200">Protected Message Verification</p>
              </div>
            </div>
          </div>

          {phase === 'form' && (
            <form onSubmit={handleSubmit} className="p-7 space-y-5">
              <div>
                <h2 className="text-xl font-display font-bold text-slate-900">
                  Sign In to View Attachment
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Enter your PRION Inc. corporate email and password to unlock this shared message.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    PRION Corporate Email
                  </label>
                  <input
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@prion.inc"
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:outline-none focus:border-[#0f2942] focus:ring-2 focus:ring-[#0f2942]/15"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Corporate Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:outline-none focus:border-[#0f2942] focus:ring-2 focus:ring-[#0f2942]/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[50px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-base font-bold transition-colors"
              >
                Sign In to Continue
              </button>

              <p className="text-xs text-center text-slate-500">
                PRION Inc. IT Operations • Encrypted SSO Session Verification
              </p>
            </form>
          )}

          {phase === 'verifying' && (
            <div className="p-10 flex flex-col items-center text-center space-y-4">
              <Loader2 className="w-12 h-12 text-[#0f2942] animate-spin" />
              <p className="text-lg font-display font-bold text-slate-900">
                Verifying PRION Inc. credentials...
              </p>
              <p className="text-sm text-slate-500">
                Validating corporate SSO token with identity directory
              </p>
            </div>
          )}

          {phase === 'verified' && (
            <div className="p-10 flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <p className="text-xl font-display font-extrabold text-emerald-700">
                Account Verified ✓
              </p>
              <p className="text-base text-slate-600">
                Returning to {returnTarget === '/facebool' ? 'Facebool' : 'PRION Workspace'}...
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
