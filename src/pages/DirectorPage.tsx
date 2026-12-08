import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AtSign,
  Calendar,
  Camera,
  Clock,
  Download,
  Flame,
  Mail,
  MessageSquare,
  MonitorOff,
  Music2,
  Power,
  Radio,
  RotateCcw,
  ShieldAlert,
  Siren,
  Trash2,
  Usb,
  Video,
  Volume2,
  Wallet,
  Zap,
} from 'lucide-react';
import { FullscreenButton } from '../components/FullscreenToggle';
import { type ChimeVariant, downloadChimeWav, playNotificationChime } from '../lib/audio';
import { SOCIAL_PLATFORMS, type SocialPlatform } from '../lib/socialPlatforms';
import { PRESET_SPYWARE_VIDEO_URL } from '../lib/spywareMedia';
import { getSimulatedTimestamp, syncActions, useSimulatedNow, useSyncState, useSyncStatus } from '../lib/sync';

function toDateInputValue(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toTimeInputValue(d: Date): string {
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${mins}`;
}

export default function DirectorPage() {
  const state = useSyncState();
  const { mode, connected } = useSyncStatus();
  const simNow = useSimulatedNow(1000);
  const simConfig = state.events.simulatedTime;

  const [lastCue, setLastCue] = useState<string>('Standby — Tap any cue to fire wirelessly');
  const [simDate, setSimDate] = useState<string>(() => toDateInputValue(new Date(getSimulatedTimestamp(simConfig))));
  const [simTime, setSimTime] = useState<string>(() => toTimeInputValue(new Date(getSimulatedTimestamp(simConfig))));

  useEffect(() => {
    if (simConfig.enabled && simConfig.baseSimMs > 0) {
      const target = new Date(getSimulatedTimestamp(simConfig));
      setSimDate(toDateInputValue(target));
      setSimTime(toTimeInputValue(target));
    } else if (!simConfig.enabled) {
      const now = new Date();
      setSimDate(toDateInputValue(now));
      setSimTime(toTimeInputValue(now));
    }
  }, [simConfig.enabled, simConfig.baseSimMs, simConfig.anchorRealMs]);

  const fire = async (label: string, fn: () => Promise<void>) => {
    setLastCue(`FIRING: ${label}...`);
    try {
      await fn();
      setLastCue(`SENT (${new Date(getSimulatedTimestamp()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}): ${label}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync write failed';
      setLastCue(`ERROR (${label}): ${msg}`);
    }
  };

  const applySimulatedClock = (nextDate: string, nextTime: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate) || !/^\d{2}:\d{2}$/.test(nextTime)) return;
    const year = Number(nextDate.slice(0, 4));
    if (year < 1970 || year > 2099) return;
    const parsed = new Date(`${nextDate}T${nextTime}:00`);
    const ms = parsed.getTime();
    if (Number.isNaN(ms) || ms <= 0 || ms > 4102444800000) return;
    void fire(`Simulated Clock → ${nextDate} ${nextTime}`, async () => {
      await syncActions.setSimulatedTime(true, ms);
    });
  };

  const handleResetRealTime = () => {
    const now = new Date();
    setSimDate(toDateInputValue(now));
    setSimTime(toTimeInputValue(now));
    void fire('Reset to Real Clock', async () => {
      await syncActions.setSimulatedTime(false, 0);
    });
  };

  const handleParentCongrats = () =>
    fire('Parent Congrats Reply on Facebool', async () => {
      await syncActions.sendFaceboolMessage(
        'parents',
        'other',
        'Mama & Papa',
        'Anak! Sobrang proud kami ni Papa sa iyo! Ingat sa biyahe pauwi at kumain ka muna ha. ❤️',
      );
    });

  const handlePaoloPostedNotif = (platform: SocialPlatform) =>
    fire(`Paolo Posted ${SOCIAL_PLATFORMS[platform].name} (Gab)`, async () => {
      await syncActions.sendPaoloPostedNotif(platform);
    });

  const paoloScreenLocked = state.events.cameraFlip.playing;

  const handleTogglePaoloLockscreen = () =>
    fire(
      paoloScreenLocked ? 'Wake Paolo Screen (Exit Blackscreen)' : 'Simulate Paolo Lockscreen (Blackscreen)',
      async () => {
        await syncActions.setPaoloLockscreen(!paoloScreenLocked);
      },
    );

  const handleTriggerPaoloUsb = () =>
    fire('Usb Plugged Extract to Usb (Paolo → Blackscreen)', async () => {
      await syncActions.triggerPaoloUsbPlugged();
    });

  const handleTriggerGabUsbCopy = () =>
    fire('Usb Plugged Copy to Gab Laptop (→ Live Camera Tap)', async () => {
      await syncActions.triggerGabUsbCopyToLaptop();
    });

  const handleTriggerGabPresetVideo = () =>
    fire('Push Preset Spyware Video to Gab Live Tap', async () => {
      await syncActions.triggerGabPresetVideo();
    });

  const handleGoobleAlert = () =>
    fire('Gooble Find My Device OS Alert', async () => {
      await syncActions.sendGoobleAlert(
        'Gooble Security Alert: New sign-in on Gooble Find My Device from Linux Proxy (Metro Manila)',
      );
    });

  const handleToggleBotFlood = () =>
    fire(state.events.botFlood.active ? 'Stop Bot Ticket Flood' : 'Start Bot Ticket Flood', async () => {
      await syncActions.setBotFlood(!state.events.botFlood.active);
    });

  const handlePhishDispatch = () =>
    fire('Dispatch Phishing Email to /prion Mail', async () => {
      await syncActions.sendPhishEmail(true);
    });

  const handleVictimLockout = () =>
    fire('Trigger Victim Account Lockout Alerts', async () => {
      await syncActions.lockAllHarvestedCredentials();
    });

  const handleCoworkerPanic = () =>
    fire('Push Marco Panic Messages (Facebool)', async () => {
      await syncActions.sendFaceboolMessage(
        'coworker1',
        'other',
        'Marco (IT Ops)',
        'Bro, anong pinagsesend mo?!',
      );
      window.setTimeout(() => {
        syncActions.sendFaceboolMessage(
          'coworker1',
          'other',
          'Marco (IT Ops)',
          'Na-lock out lahat ng accounts namin dahil sa link mo! Hinahanap ka na ni Sir sa IT Admin!',
        );
      }, 900);
    });

  const handleSimulateChatFight = () =>
    fire('Simulate Staff GC Chat Fight (@Paolo)', async () => {
      await syncActions.triggerStaffGcFight();
    });

  const handleBuyerPayout = () =>
    fire('Trigger Anon Buyer Crypto Payout + Reply', async () => {
      await syncActions.setAnonBuyerPayout(true, true);
    });

  const handleStakeoutStage = (stage: 0 | 1 | 2) =>
    fire(`Analyst Stakeout Ping #${stage}`, async () => {
      await syncActions.setStakeoutStage(stage);
    });

  const handleGabHackedBackNotif = () =>
    fire('Send "Hacked Back" Breach Alert (Gab)', async () => {
      await syncActions.sendGabHackedBackNotif();
    });

  const handleTriggerGabUsbStakeout = () =>
    fire('Usb Plugged Extract to Usb (Stakeout → PDF Prompt)', async () => {
      await syncActions.triggerGabUsbStakeout();
    });

  const handleResetFaceboolChat = () =>
    fire('Reset Facebool Chat', async () => {
      await syncActions.resetFaceboolChat();
    });

  const handleResetScene11 = () =>
    fire('Reset Phish & Lockout State', async () => {
      await syncActions.resetScene11Victims();
    });

  const handleResetCapturedCredentials = () =>
    fire('Reset Captured Credentials', async () => {
      await syncActions.resetCapturedCredentials();
    });

  const handleFactoryReset = () =>
    fire('Full Factory Reset', async () => {
      await syncActions.factoryReset();
    });

  const handleExportSound = (variant: ChimeVariant, label: string) =>
    fire(`Export ${label} (.wav)`, async () => {
      await downloadChimeWav(variant);
    });

  const harvestedCount = Object.keys(state.harvester.credentials).length;

  return (
    <div className="min-h-screen bg-[#070a10] text-slate-100 pb-10">
      <header className="sticky top-0 z-30 bg-[#0b1019]/95 backdrop-blur-md border-b border-slate-800 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-display font-extrabold tracking-tight text-white truncate">
              DIRECTOR CUE DECK
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Radio
                className={`w-3.5 h-3.5 ${
                  mode === 'firestore' && connected ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
              <span>
                {mode === 'firestore'
                  ? connected
                    ? 'LIVE CLOUD SYNC'
                    : 'CONNECTING'
                  : 'LOCAL BROADCAST'}
              </span>
              <span>·</span>
              <span className="tabular-nums">Creds: {harvestedCount}</span>
            </div>
          </div>
          <FullscreenButton />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-6">
        <div className="rounded-xl bg-slate-900 border border-slate-800 px-4 py-3 font-mono text-xs text-sky-300">
          {lastCue}
        </div>

        <section className="rounded-2xl bg-[#0d1420] border border-slate-800 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className={`w-4 h-4 ${simConfig.enabled ? 'text-amber-400' : 'text-sky-400'}`} />
              <h2 className="text-sm font-display font-bold text-white tracking-wide">
                SIMULATED SET CLOCK
              </h2>
            </div>
            <div className="font-mono text-xs font-bold tabular-nums text-amber-300">
              {simNow.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })} ·{' '}
              {simNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              {simConfig.enabled ? ' (SIM)' : ' (REAL)'}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-mono font-semibold text-slate-400 inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-sky-400" />
                <span>DATE</span>
              </span>
              <input
                type="date"
                value={simDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setSimDate(val);
                  applySimulatedClock(val, simTime);
                }}
                className="w-full min-h-[48px] rounded-xl bg-slate-950 border border-slate-700 px-3.5 text-sm font-mono text-white [color-scheme:dark] focus:outline-none focus:border-amber-400"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-mono font-semibold text-slate-400 inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>TIME</span>
              </span>
              <input
                type="time"
                value={simTime}
                onChange={(e) => {
                  const val = e.target.value;
                  setSimTime(val);
                  applySimulatedClock(simDate, val);
                }}
                className="w-full min-h-[48px] rounded-xl bg-slate-950 border border-slate-700 px-3.5 text-sm font-mono text-white [color-scheme:dark] focus:outline-none focus:border-amber-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => applySimulatedClock(simDate, simTime)}
              className="min-h-[46px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-extrabold"
            >
              Set Simulated Time
            </button>
            <button
              type="button"
              onClick={handleResetRealTime}
              className="min-h-[46px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4 text-sky-400" />
              <span>Use Real Clock</span>
            </button>
          </div>
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-display font-bold text-slate-300 tracking-wide">
              PAOLO SCREEN (ANY ROUTE)
            </h2>
            <span
              className={`font-mono text-[11px] font-bold ${
                paoloScreenLocked ? 'text-amber-300' : 'text-emerald-400'
              }`}
            >
              {paoloScreenLocked
                ? state.events.cameraFlip.mode === 'webrtc'
                  ? 'USB DUMP → BLACKSCREEN'
                  : 'LOCKSCREEN (BLACKSCREEN)'
                : 'DISPLAY ACTIVE'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleTogglePaoloLockscreen}
              className={`min-h-[60px] px-4 py-3.5 rounded-2xl active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold ${
                paoloScreenLocked
                  ? 'bg-amber-600 hover:bg-amber-500 ring-2 ring-amber-300'
                  : 'bg-slate-800 hover:bg-slate-700 border border-slate-700'
              }`}
            >
              {paoloScreenLocked ? (
                <Power className="w-5 h-5 shrink-0" />
              ) : (
                <MonitorOff className="w-5 h-5 shrink-0 text-slate-300" />
              )}
              <span className="text-sm leading-tight">
                {paoloScreenLocked ? 'Wake Paolo Screen (Blackscreen ON)' : 'Simulate Lockscreen (Blackscreen)'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleTriggerPaoloUsb}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-sky-700 hover:bg-sky-600 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <Usb className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Usb Plugged Extract to Usb</span>
            </button>
          </div>
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-display font-bold text-slate-300 tracking-wide">
              GAB LAPTOP &amp; SPYWARE VIDEO
            </h2>
            <span className="font-mono text-[11px] text-emerald-400">AUTO-ROUTE → /gab/camera</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleTriggerGabUsbCopy}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-emerald-700 hover:bg-emerald-600 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <Usb className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Usb Plugged Copy to Gab Laptop</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerGabPresetVideo}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-violet-700 hover:bg-violet-600 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <Video className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Play Preset Target Video (Skip Upload)</span>
            </button>
          </div>

          <div className="rounded-2xl bg-[#0d1420] border border-slate-800 p-3 flex items-center gap-3.5">
            <video
              src={PRESET_SPYWARE_VIDEO_URL}
              muted
              playsInline
              preload="metadata"
              className="w-16 h-20 rounded-lg object-cover bg-black border border-slate-700 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-bold text-white truncate">
                Preset Target Front-Camera Clip (Built-In)
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Click <span className="text-emerald-300 font-semibold">Usb Plugged Copy to Gab Laptop</span> to play the USB transfer on Gab&apos;s laptop and auto-open Live Camera &amp; Audio Tap with the video, or click <span className="text-violet-300 font-semibold">Play Preset Target Video</span> directly.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-sm font-display font-bold text-slate-300 tracking-wide">
            FEED, ALERTS &amp; QUEUE
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleParentCongrats}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <MessageSquare className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Send Parent Congrats Reply</span>
            </button>

            <button
              type="button"
              onClick={() => handlePaoloPostedNotif('facebool')}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <MessageSquare className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Paolo Posted Facebool</span>
            </button>

            <button
              type="button"
              onClick={() => handlePaoloPostedNotif('xnet')}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <AtSign className="w-5 h-5 shrink-0 text-sky-400" />
              <span className="text-sm leading-tight">Paolo Posted X-Net</span>
            </button>

            <button
              type="button"
              onClick={() => handlePaoloPostedNotif('instaground')}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <Camera className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Paolo Posted Instaground</span>
            </button>

            <button
              type="button"
              onClick={() => handlePaoloPostedNotif('tiktalk')}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-pink-600 hover:bg-pink-500 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <Music2 className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Paolo Posted TikTalk</span>
            </button>

            <button
              type="button"
              onClick={handleGoobleAlert}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-amber-600 hover:bg-amber-500 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Push Gooble Security Alert</span>
            </button>

            <button
              type="button"
              onClick={handleToggleBotFlood}
              className={`min-h-[60px] px-4 py-3.5 rounded-2xl active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold ${
                state.events.botFlood.active
                  ? 'bg-red-600 hover:bg-red-500 ring-2 ring-red-400'
                  : 'bg-slate-800 hover:bg-slate-700 border border-slate-700'
              }`}
            >
              <Zap className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">
                {state.events.botFlood.active ? 'Stop Ticket Flood (LIVE)' : 'Start Helpdesk Ticket Flood'}
              </span>
            </button>
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-sm font-display font-bold text-slate-300 tracking-wide">
            MAIL, LOCKOUT &amp; ESCROW
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handlePhishDispatch}
              className={`min-h-[60px] px-4 py-3.5 rounded-2xl active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold ${
                state.events.phishEmailSent.active
                  ? 'bg-sky-600 ring-2 ring-sky-300'
                  : 'bg-sky-700 hover:bg-sky-600'
              }`}
            >
              <Mail className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Dispatch Verification Mail</span>
            </button>

            <button
              type="button"
              onClick={handleVictimLockout}
              className={`min-h-[60px] px-4 py-3.5 rounded-2xl active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold ${
                state.events.victimLockout.active
                  ? 'bg-red-600 ring-2 ring-red-300'
                  : 'bg-rose-700 hover:bg-rose-600'
              }`}
            >
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Trigger Account Lockout Alerts</span>
            </button>

            <button
              type="button"
              onClick={handleCoworkerPanic}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-indigo-700 hover:bg-indigo-600 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <MessageSquare className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Push Marco Panic Messages</span>
            </button>

            <button
              type="button"
              onClick={handleSimulateChatFight}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-orange-600 hover:bg-orange-500 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <Flame className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Simulate Chat Fight (@Paolo GC)</span>
            </button>

            <button
              type="button"
              onClick={handleBuyerPayout}
              className={`min-h-[60px] px-4 py-3.5 rounded-2xl active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold sm:col-span-2 ${
                state.events.anonBuyerPayout.paid
                  ? 'bg-emerald-600 ring-2 ring-emerald-300'
                  : 'bg-emerald-700 hover:bg-emerald-600'
              }`}
            >
              <Wallet className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Trigger Anon Buyer Payout</span>
            </button>
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-sm font-display font-bold text-slate-300 tracking-wide">
            STAKEOUT
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleStakeoutStage(1)}
              className={`min-h-[60px] px-4 py-3.5 rounded-2xl active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold ${
                state.events.stakeout.stage === 1
                  ? 'bg-amber-600 ring-2 ring-amber-300'
                  : 'bg-amber-700 hover:bg-amber-600'
              }`}
            >
              <Radio className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Stakeout Ping #1 (USB + GPS)</span>
            </button>

            <button
              type="button"
              onClick={() => handleStakeoutStage(2)}
              className={`min-h-[60px] px-4 py-3.5 rounded-2xl active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold ${
                state.events.stakeout.stage === 2
                  ? 'bg-red-600 ring-2 ring-red-300'
                  : 'bg-red-700 hover:bg-red-600'
              }`}
            >
              <Siren className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Stakeout Red Canary Alarm</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerGabUsbStakeout}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-teal-700 hover:bg-teal-600 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <Usb className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Usb Plugged Extract to Usb (Stakeout)</span>
            </button>

            <button
              type="button"
              onClick={handleGabHackedBackNotif}
              className="min-h-[60px] px-4 py-3.5 rounded-2xl bg-rose-700 hover:bg-rose-600 active:scale-[0.98] transition text-left flex items-center gap-3 text-white font-semibold"
            >
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span className="text-sm leading-tight">Send &ldquo;Hacked Back&rdquo; Alert (Gab)</span>
            </button>
          </div>
        </section>

        <section className="space-y-2.5 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-display font-bold text-slate-400 tracking-wide">
              SOUND ASSETS (.WAV EXPORT)
            </h2>
            <span className="font-mono text-[11px] text-slate-500">48 kHz PCM</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                { variant: 'default', label: 'Email Notif Chime', file: 'prion-email-notif.wav' },
                { variant: 'urgent', label: 'Urgent Security Alert', file: 'prion-urgent-alert.wav' },
                { variant: 'canary', label: 'Red Canary Alarm', file: 'prion-canary-alarm.wav' },
              ] as const
            ).map((sfx) => (
              <div
                key={sfx.variant}
                className="rounded-2xl bg-[#0d1420] border border-slate-800 p-3.5 flex flex-col justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{sfx.label}</p>
                  <p className="font-mono text-[11px] text-slate-400 mt-0.5">{sfx.file}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => playNotificationChime(sfx.variant)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSound(sfx.variant, sfx.label)}
                    className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .wav</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-2.5 pt-2 border-t border-slate-800">
          <h2 className="text-sm font-display font-bold text-slate-400 tracking-wide">
            RESETS
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleResetFaceboolChat}
              className="min-h-[54px] px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4 text-emerald-400" />
              Reset Facebool Chat
            </button>
            <button
              type="button"
              onClick={handleResetScene11}
              className="min-h-[54px] px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4 text-sky-400" />
              Reset Phish &amp; Lockout
            </button>
            <button
              type="button"
              onClick={handleResetCapturedCredentials}
              className="min-h-[54px] px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4 text-amber-400" />
              Reset Captured Credentials ({harvestedCount})
            </button>
            <button
              type="button"
              onClick={handleFactoryReset}
              className="min-h-[54px] px-4 py-3 rounded-2xl bg-slate-900 hover:bg-red-950/60 border border-red-900/60 text-rose-300 text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Full Factory Reset (All Devices)
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
