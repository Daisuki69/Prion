import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, FileText, Loader2 } from 'lucide-react';
import { loadFaceboolAccount, loadPrionAccount } from '../lib/identity';
import { syncActions } from '../lib/sync';

const GUEST_VICTIM_KEY = 'prion_ily_guest_victim_v1';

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

function resolveVictimIdentity(): { email: string; name: string } {
  const fromPrion = loadPrionAccount();
  if (fromPrion) return { email: fromPrion.email, name: fromPrion.name };

  const fromFacebool = loadFaceboolAccount();
  if (fromFacebool) return { email: fromFacebool.email, name: fromFacebool.name };

  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(GUEST_VICTIM_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { email?: string; name?: string };
        if (parsed.email && parsed.name) {
          return { email: parsed.email, name: parsed.name };
        }
      }
      const tag = Math.floor(10 + Math.random() * 89);
      const guest = {
        email: `staff${tag}@prion.inc`,
        name: `PRION Staff #${tag}`,
      };
      window.localStorage.setItem(GUEST_VICTIM_KEY, JSON.stringify(guest));
      return guest;
    } catch {
      return { email: 'coworker@prion.inc', name: 'PRION Coworker' };
    }
  }

  return { email: 'coworker@prion.inc', name: 'PRION Coworker' };
}

export default function IlyLinkPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [phase, setPhase] = useState<'loading' | 'unavailable'>('loading');
  const recordedRef = useRef(false);

  const returnTarget = searchParams.get('from') === 'facebool' ? '/facebool' : '/prion';

  useEffect(() => {
    if (!recordedRef.current) {
      recordedRef.current = true;
      const victim = resolveVictimIdentity();
      const device = detectDeviceLabel();
      void syncActions.recordIlyHit(victim.email, victim.name, device);
    }

    const t1 = window.setTimeout(() => {
      setPhase('unavailable');
    }, 1350);

    const t2 = window.setTimeout(() => {
      navigate(returnTarget, { replace: true });
    }, 3100);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [navigate, returnTarget]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
        <div className="bg-[#0f2942] text-white px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white text-[#0f2942] font-display font-extrabold text-sm flex items-center justify-center">
              P
            </div>
            <div>
              <p className="font-display font-bold text-sm leading-tight">PRION Document Viewer</p>
              <p className="text-[11px] text-sky-200/80 font-mono">love-letter-for-you</p>
            </div>
          </div>
          <FileText className="w-4 h-4 text-sky-200" />
        </div>

        <div className="p-7 text-center space-y-4">
          {phase === 'loading' ? (
            <>
              <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 text-[#0f2942] flex items-center justify-center mx-auto">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div>
                <h1 className="text-lg font-display font-bold text-slate-900">
                  Loading shared attachment...
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Fetching message preview from PRION Mail Cloud.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center mx-auto">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg font-display font-bold text-slate-900">
                  Attachment preview unavailable
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  This attachment format cannot be previewed in the embedded browser. Returning you automatically...
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate(returnTarget, { replace: true })}
                className="w-full min-h-[44px] rounded-xl bg-[#0f2942] hover:bg-[#163a5c] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to {returnTarget === '/facebool' ? 'Facebool' : 'PRION'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
