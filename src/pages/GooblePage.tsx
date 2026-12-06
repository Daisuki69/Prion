import { useEffect, useRef, useState } from 'react';
import {
  BatteryLow,
  Cloud,
  FolderOpen,
  HardDrive,
  Loader2,
  Lock,
  MapPin,
  Radio,
  Smartphone,
} from 'lucide-react';
import { GoobleCommuteMap } from '../components/VectorMaps';
import { syncActions, useSimulatedNow } from '../lib/sync';

export default function GooblePage() {
  const simNow = useSimulatedNow(1000);
  const currentSimTime = simNow.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const [appMode, setAppMode] = useState<'drive' | 'find'>('drive');
  const [driveUnlocked, setDriveUnlocked] = useState(false);
  const [email, setEmail] = useState('paolo.santos@gooble.com');
  const [password, setPassword] = useState('');
  const [pinged, setPinged] = useState(false);
  const [locating, setLocating] = useState(false);
  const [pingStatus, setPingStatus] = useState<string | null>(null);
  const pingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pingTimerRef.current !== null) {
        window.clearTimeout(pingTimerRef.current);
      }
    };
  }, []);

  const handlePingDevice = () => {
    if (locating) return;
    if (pingTimerRef.current !== null) {
      window.clearTimeout(pingTimerRef.current);
    }
    setPinged(false);
    setLocating(true);
    setPingStatus('CONTACTING DEVICE — TRIANGULATING CELLULAR & GPS SIGNAL...');
    pingTimerRef.current = window.setTimeout(() => {
      pingTimerRef.current = null;
      setLocating(false);
      setPinged(true);
      setPingStatus('PING SENT — DEVICE LOCATED & SECURITY LOGIN ALERT PUSHED');
      void syncActions.sendGoobleAlert(
        'Gooble Security Alert: New sign-in on Gooble Find My Device from Linux Proxy (Metro Manila)',
      );
    }, 3000);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 max-w-xl bg-white border border-slate-300 rounded-full px-4 py-1.5 flex items-center gap-2 text-sm text-slate-700">
          <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span className="font-mono text-xs sm:text-sm truncate">
            {appMode === 'drive' ? 'https://drive.gooble.com/drive/my-drive' : 'https://find.gooble.com/devices/paolo-phone'}
          </span>
        </div>

        <div className="flex items-center gap-1 bg-slate-200/80 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setAppMode('drive')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              appMode === 'drive' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Gooble Drive
          </button>
          <button
            type="button"
            onClick={() => setAppMode('find')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              appMode === 'find' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Find My Device
          </button>
        </div>
      </div>

      {appMode === 'drive' ? (
        !driveUnlocked ? (
          <main className="flex-1 flex items-center justify-center p-4 bg-slate-50">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setDriveUnlocked(true);
              }}
              className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm space-y-6"
            >
              <div className="text-center space-y-1">
                <p className="text-3xl font-display font-extrabold tracking-tight">
                  <span className="text-blue-600">G</span>
                  <span className="text-red-500">o</span>
                  <span className="text-amber-500">o</span>
                  <span className="text-blue-600">b</span>
                  <span className="text-emerald-600">l</span>
                  <span className="text-red-500">e</span>
                </p>
                <h1 className="text-2xl font-display font-bold text-slate-900 pt-2">Sign in</h1>
                <p className="text-sm text-slate-600">to continue to Gooble Drive</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Gooble Account</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-4 text-base text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-4 text-base text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-base font-bold transition-colors"
              >
                Next
              </button>
            </form>
          </main>
        ) : (
          <main className="flex-1 flex flex-col md:flex-row">
            <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-200 p-5 space-y-6 bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <HardDrive className="w-6 h-6 text-blue-600" />
                <span className="text-xl font-display font-bold text-slate-900">Gooble Drive</span>
              </div>

              <div className="space-y-1 text-sm font-semibold">
                <div className="px-3.5 py-2.5 rounded-xl bg-blue-100/80 text-blue-800">My Drive</div>
                <div className="px-3.5 py-2.5 rounded-xl text-slate-600">Shared with me</div>
                <div className="px-3.5 py-2.5 rounded-xl text-slate-600">Recent</div>
                <div className="px-3.5 py-2.5 rounded-xl text-slate-600">Trash</div>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                  <Cloud className="w-4 h-4" />
                  <span>Storage</span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full w-0 bg-blue-600" />
                </div>
                <p className="text-sm font-mono font-bold text-slate-700 tabular-nums">
                  0.0 MB of 15 GB used
                </p>
              </div>
            </aside>

            <section className="flex-1 p-8 flex flex-col items-center justify-center text-center">
              <div className="w-24 h-24 rounded-3xl bg-slate-100 text-slate-400 flex items-center justify-center mb-5">
                <FolderOpen className="w-12 h-12" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900">
                No files in Gooble Drive
              </h1>
              <p className="text-lg font-mono font-semibold text-slate-500 mt-2 tabular-nums">
                0.0 MB of 15 GB used
              </p>
              <p className="text-sm text-slate-500 mt-3 max-w-md">
                No files have been uploaded to Gooble Drive for {email}.
              </p>
            </section>
          </main>
        )
      ) : (
        <main className="flex-1 grid grid-cols-1 lg:grid-cols-12">
          <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 p-6 flex flex-col justify-between gap-6 bg-white">
            <div className="space-y-6">
              <div>
                <p className="text-xs font-bold text-blue-600 tracking-wide">GOOBLE ACCOUNT TRACKER</p>
                <h1 className="text-2xl font-display font-extrabold text-slate-900 mt-1">
                  Find My Device
                </h1>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Smartphone className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-display font-extrabold text-slate-900">
                      Paolo&apos;s Smartphone
                    </h2>
                    <p
                      className={`text-sm font-bold mt-0.5 ${
                        locating
                          ? 'text-blue-600'
                          : pinged
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {locating
                        ? 'LOCATING • PINGING CELLULAR TOWER...'
                        : pinged
                          ? 'ONLINE • ACTIVE CELLULAR'
                          : 'STANDBY • AWAITING LOCATION PING'}
                    </p>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-700 mt-1">
                      <BatteryLow className="w-4 h-4" />
                      <span className="tabular-nums">18% Battery</span>
                    </div>
                  </div>
                </div>

                {pinged ? (
                  <div className="pt-3 border-t border-slate-200 space-y-2 text-sm text-slate-700">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>PRION Inc. (9:00 AM – 6:00 PM)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Kapehan Study Spot (7:30 PM – 9:00 PM)</span>
                    </div>
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Last Bus Stop ({currentSimTime}) • CURRENT</span>
                    </div>
                  </div>
                ) : locating ? (
                  <div className="pt-3 border-t border-slate-200 flex items-center gap-2.5 text-xs font-semibold text-blue-700">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                    <span>Acquiring encrypted GPS fix and commute timeline...</span>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-200 text-xs text-slate-500">
                    Location history hidden until device responds to an active ping.
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={locating}
                onClick={handlePingDevice}
                className="w-full min-h-[54px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-75 disabled:cursor-wait text-white text-base font-extrabold inline-flex items-center justify-center gap-2.5 transition"
              >
                {locating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Locating Device...</span>
                  </>
                ) : (
                  <>
                    <Radio className="w-5 h-5" />
                    <span>Ping / Locate Device</span>
                  </>
                )}
              </button>

              {pingStatus && (
                <div
                  className={`rounded-xl border px-4 py-3 text-sm font-bold flex items-center gap-2.5 ${
                    locating
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  {locating && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                  <span>{pingStatus}</span>
                </div>
              )}
            </div>

            <p className="text-xs text-slate-500">
              Signed in as {email} · Location History Active
            </p>
          </aside>

          <section className="lg:col-span-8 bg-[#eef2f6] min-h-[380px]">
            <GoobleCommuteMap pinged={pinged} locating={locating} currentTimeLabel={currentSimTime} />
          </section>
        </main>
      )}
    </div>
  );
}
