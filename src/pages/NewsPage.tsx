import { useEffect, useState } from 'react';
import { Globe, ShieldAlert } from 'lucide-react';
import { useSimulatedNow } from '../lib/sync';

const TICKER_ITEMS = [
  'DEVELOPING STORY: Security researchers trace exposed credential archives across multiple international consumer platforms.',
  'GLOBAL ZERO-DAY BREACH: Mahigit 48 milyong account mula sa Gooble, Facebool, at X-Net ang kumpirmadong apektado ngayong linggo.',
  'DICT CYBER RESPONSE DESK: Patuloy ang koordinasyon sa mga pribadong kumpanya para sa agarang credential rotation at server audits.',
  'LIVE UPDATE: Patuloy ang imbestigasyon ng mga awtoridad sa bentahan ng mga ninakaw na login databases online.',
];

export default function NewsPage() {
  const [compromisedCount, setCompromisedCount] = useState(48291042);
  const now = useSimulatedNow(1000);

  useEffect(() => {
    const countId = window.setInterval(() => {
      setCompromisedCount((c) => c + Math.floor(Math.random() * 19) + 5);
    }, 320);
    return () => {
      window.clearInterval(countId);
    };
  }, []);

  const formattedClock = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  return (
    <div className="min-h-screen w-full bg-[#061229] text-white flex flex-col justify-between overflow-hidden relative select-none">
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56, 189, 248, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.16) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />

      <header className="relative z-10 px-6 sm:px-10 pt-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded bg-red-600 text-white font-display font-extrabold text-base tracking-wider shadow-lg">
            <span className="w-2.5 h-2.5 rounded-full bg-white animate-alarm" />
            LIVE
          </span>
          <span className="px-3.5 py-1.5 rounded bg-[#0c234a] border border-sky-400/30 font-display font-bold text-sm sm:text-base tracking-wide text-sky-100">
            GLOBAL NEWS NETWORK • MANILA
          </span>
        </div>

        <div className="px-4 py-1.5 rounded bg-[#0c234a] border border-sky-400/30 font-mono text-base sm:text-lg font-bold tabular-nums text-sky-100">
          {formattedClock} PHST
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-12 py-8">
        <div className="w-full max-w-5xl rounded-2xl bg-[#091c3d]/92 border-2 border-sky-400/35 shadow-2xl p-8 sm:p-12 text-center space-y-6">
          <div className="inline-flex items-center gap-2.5 text-red-400 font-display font-extrabold text-base sm:text-lg tracking-widest">
            <ShieldAlert className="w-6 h-6" />
            <span>SPECIAL CYBERSECURITY REPORT</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-display font-extrabold tracking-tight text-white leading-tight [text-wrap:balance]">
            GLOBAL ZERO-DAY DATA BREACH ALERT
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-8 text-xl sm:text-2xl font-display font-extrabold text-sky-300 tracking-wide">
            <span>GOOBLE</span>
            <span className="text-sky-600">•</span>
            <span>FACEBOOL</span>
            <span className="text-sky-600">•</span>
            <span>X-NET</span>
          </div>

          <div className="pt-4">
            <div className="inline-block rounded-2xl bg-[#050e20] border border-red-500/50 px-8 py-5">
              <p className="text-xs sm:text-sm font-mono font-bold tracking-widest text-red-400">
                COMPROMISED ACCOUNTS WORLDWIDE
              </p>
              <p className="text-4xl sm:text-6xl font-mono font-extrabold text-white tabular-nums mt-1">
                {compromisedCount.toLocaleString()}+
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10">
        <div className="bg-red-700 px-6 sm:px-10 py-3.5 border-t-2 border-red-400 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Globe className="w-6 h-6 text-white shrink-0" />
            <p className="text-lg sm:text-2xl font-display font-extrabold tracking-tight text-white">
              BREAKING: MILLIONS OF REUSED PASSWORDS EXPOSED IN MASSIVE ZERO-DAY LEAK
            </p>
          </div>
          <span className="font-mono text-sm font-bold text-red-100 hidden md:inline">
            GNN CYBER DESK
          </span>
        </div>

        <div className="bg-[#040b18] border-t border-sky-500/30 py-3 overflow-hidden whitespace-nowrap">
          <div className="animate-marquee">
            {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
              <span
                key={idx}
                className="text-base sm:text-xl font-bold text-sky-100 mx-8 inline-flex items-center gap-6"
              >
                <span>{item}</span>
                <span className="text-red-500 font-extrabold">◆</span>
              </span>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
