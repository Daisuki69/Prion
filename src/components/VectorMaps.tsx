export function GoobleCommuteMap({
  pinged,
  locating = false,
  currentTimeLabel,
}: {
  pinged: boolean;
  locating?: boolean;
  currentTimeLabel?: string;
}) {
  return (
    <svg viewBox="0 0 720 420" className="w-full h-full object-cover" role="img" aria-label="Gooble Find My Device Commute Map">
      <rect width="720" height="420" fill="#eef2f6" />
      <rect x="30" y="24" width="210" height="110" rx="8" fill="#dce6d8" />
      <rect x="490" y="260" width="190" height="125" rx="8" fill="#dce6d8" />
      <path d="M 0 185 Q 190 165 360 220 T 720 190" fill="none" stroke="#c8dcf5" strokeWidth="26" />
      <g stroke="#ffffff" strokeWidth="10" strokeLinecap="round" fill="none">
        <path d="M 40 390 L 210 270 L 390 180 L 660 65" />
        <path d="M 110 20 L 210 270 L 320 400" />
        <path d="M 390 180 L 560 320 L 700 350" />
        <path d="M 20 110 L 390 180 L 690 215" />
      </g>
      <g stroke="#d2dae3" strokeWidth="3" fill="none">
        <path d="M 75 50 L 75 370" />
        <path d="M 290 30 L 290 390" />
        <path d="M 480 30 L 480 390" />
        <path d="M 30 305 L 690 305" />
      </g>

      {pinged ? (
        <>
          <path
            d="M 185 110 L 385 190 L 545 310"
            fill="none"
            stroke="#1a73e8"
            strokeWidth="5"
            strokeDasharray="10 8"
          />

          <g transform="translate(185, 110)">
            <circle r="22" fill="#1a73e8" opacity="0.16" />
            <circle r="9" fill="#1a73e8" stroke="#ffffff" strokeWidth="3" />
            <rect x="-86" y="-48" width="172" height="32" rx="6" fill="#0f2942" />
            <text x="0" y="-27" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">
              PRION Inc. (9AM–6PM)
            </text>
          </g>

          <g transform="translate(385, 190)">
            <circle r="20" fill="#ea8600" opacity="0.18" />
            <circle r="9" fill="#ea8600" stroke="#ffffff" strokeWidth="3" />
            <rect x="-112" y="-48" width="224" height="32" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
            <text x="0" y="-27" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="700">
              Kapehan Study Spot (7:30PM–9PM)
            </text>
          </g>

          <g transform="translate(545, 310)">
            <circle r="46" fill="#16a34a" opacity="0.28">
              <animate attributeName="r" values="18;46;18" dur="1.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.35;0.05;0.35" dur="1.8s" repeatCount="indefinite" />
            </circle>
            <circle r="11" fill="#16a34a" stroke="#ffffff" strokeWidth="3.5" />
            <rect x="-98" y="18" width="196" height="34" rx="6" fill="#14532d" />
            <text x="0" y="39" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">
              Last Bus Stop ({currentTimeLabel || '9:15 PM'}) • LIVE
            </text>
          </g>
        </>
      ) : locating ? (
        <g transform="translate(360, 200)">
          <circle r="22" fill="#2563eb" opacity="0.24">
            <animate attributeName="r" values="18;118" dur="1.5s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.35;0" dur="1.5s" repeatCount="indefinite" />
          </circle>
          <circle r="22" fill="#2563eb" opacity="0.24">
            <animate attributeName="r" values="18;118" dur="1.5s" begin="0.75s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.35;0" dur="1.5s" begin="0.75s" repeatCount="indefinite" />
          </circle>
          <circle r="56" fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="10 8" opacity="0.75">
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 0 0"
              to="360 0 0"
              dur="2.4s"
              repeatCount="indefinite"
            />
          </circle>
          <circle r="10" fill="#2563eb" stroke="#ffffff" strokeWidth="3" />
          <rect x="-152" y="28" width="304" height="34" rx="8" fill="#0f2942" />
          <text x="0" y="49" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">
            Locating device • Triangulating GPS signal...
          </text>
        </g>
      ) : (
        <g transform="translate(360, 200)">
          <circle r="54" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="6 6" opacity="0.5" />
          <circle r="6" fill="#64748b" opacity="0.45" />
          <rect x="-130" y="22" width="260" height="32" rx="8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <text x="0" y="42" textAnchor="middle" fill="#475569" fontSize="12" fontWeight="700">
            Click Ping / Locate Device to lock GPS
          </text>
        </g>
      )}

      <text x="20" y="404" fill="#64748b" fontSize="11" fontWeight="600">
        METRO MANILA SECTOR 4 • GOOBLE VECTOR MAPS
      </text>
    </svg>
  );
}

const RADAR_TICKS = Array.from({ length: 36 }, (_, idx) => {
  const deg = idx * 10;
  const rad = (deg * Math.PI) / 180;
  const isMajor = deg % 30 === 0;
  const inner = isMajor ? 170 : 175;
  const outer = 180;
  return {
    deg,
    isMajor,
    x1: Number((Math.cos(rad) * inner).toFixed(2)),
    y1: Number((Math.sin(rad) * inner).toFixed(2)),
    x2: Number((Math.cos(rad) * outer).toFixed(2)),
    y2: Number((Math.sin(rad) * outer).toFixed(2)),
  };
});

export function StakeoutRadarMap({ stage }: { stage: 0 | 1 | 2 }) {
  const pinColor = stage === 2 ? '#ef4444' : stage === 1 ? '#f59e0b' : '#38bdf8';
  const pinLabel =
    stage === 2
      ? 'CANARY LOCK • 14.5547° N, 121.0244° E'
      : stage === 1
        ? 'PASSIVE GPS LOCK • MAKATI CBD'
        : 'STANDBY — MONITORING METRO MANILA';

  return (
    <svg
      viewBox="0 0 760 520"
      className="w-full h-full block"
      role="img"
      aria-label="Cybercrime Stakeout Tracking Radar"
    >
      <defs>
        <radialGradient id="radarBg" cx="50%" cy="43%" r="54%">
          <stop offset="0%" stopColor="#13294b" />
          <stop offset="65%" stopColor="#0a1629" />
          <stop offset="100%" stopColor="#060c17" />
        </radialGradient>
        <linearGradient id="sweepGrad" gradientUnits="userSpaceOnUse" x1="150" y1="0" x2="100" y2="-120">
          <stop offset="0%" stopColor={pinColor} stopOpacity="0.44" />
          <stop offset="55%" stopColor={pinColor} stopOpacity="0.14" />
          <stop offset="100%" stopColor={pinColor} stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="760" height="520" fill="url(#radarBg)" />

      <g stroke="#1e3a5f" strokeWidth="1" opacity="0.28">
        {[65, 145, 225, 305, 385].map((y) => (
          <line key={`h-${y}`} x1="0" y1={y} x2="760" y2={y} />
        ))}
        {[140, 220, 300, 380, 460, 540, 620].map((x) => (
          <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="440" />
        ))}
      </g>

      <g transform="translate(380, 225)">
        <circle r="180" fill="#071121" fillOpacity="0.45" stroke={pinColor} strokeOpacity="0.42" strokeWidth="1.5" />
        <circle r="120" fill="none" stroke={pinColor} strokeOpacity="0.24" strokeWidth="1.2" />
        <circle r="60" fill="none" stroke={pinColor} strokeOpacity="0.24" strokeWidth="1.2" />
        <circle r="150" fill="none" stroke={pinColor} strokeOpacity="0.14" strokeWidth="1" strokeDasharray="4 6" />

        <line x1="-180" y1="0" x2="180" y2="0" stroke={pinColor} strokeOpacity="0.2" strokeWidth="1" />
        <line x1="0" y1="-180" x2="0" y2="180" stroke={pinColor} strokeOpacity="0.2" strokeWidth="1" />

        {RADAR_TICKS.map((t) => (
          <line
            key={t.deg}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={pinColor}
            strokeOpacity={t.isMajor ? 0.55 : 0.25}
            strokeWidth={t.isMajor ? 1.5 : 1}
          />
        ))}

        <g>
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 0 0"
            to="360 0 0"
            dur="4s"
            repeatCount="indefinite"
          />
          <path d="M 0 0 L 180 0 A 180 180 0 0 0 115.7 -137.9 Z" fill="url(#sweepGrad)" />
          <line x1="0" y1="0" x2="180" y2="0" stroke={pinColor} strokeWidth="2.4" strokeOpacity="0.95" />
        </g>

        <circle r="8" fill={pinColor} opacity="0.22" />
        <circle r="4" fill={pinColor} />
      </g>

      <g fill="#7dd3fc" opacity="0.7" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        <text x="380" y="34" textAnchor="middle">N</text>
        <text x="380" y="424" textAnchor="middle">S</text>
        <text x="576" y="229" textAnchor="start">E</text>
        <text x="184" y="229" textAnchor="end">W</text>
      </g>

      <g fill="#64748b" fontSize="11" fontWeight="600" fontFamily="JetBrains Mono, monospace">
        <text x="386" y="177">5 KM</text>
        <text x="386" y="117">10 KM</text>
        <text x="386" y="61">15 KM</text>
      </g>

      <g fill="#64748b" fontSize="12" fontWeight="600" fontFamily="JetBrains Mono, monospace">
        <text x="28" y="42">SECTOR NW · MANILA BAY</text>
        <text x="732" y="42" textAnchor="end">SECTOR NE · ORTIGAS</text>
        <text x="28" y="418">SECTOR SW · MAKATI CBD</text>
        <text x="732" y="418" textAnchor="end">SECTOR SE · BGC / TAGUIG</text>
      </g>

      {stage >= 1 && (
        <g>
          <line
            x1="380"
            y1="225"
            x2="448"
            y2="186"
            stroke={pinColor}
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.75"
          />
          <g transform="translate(448, 186)">
            <circle r="14" fill={pinColor} opacity="0.32">
              <animate attributeName="r" values="10;42;10" dur={stage === 2 ? '0.9s' : '1.8s'} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.48;0.04;0.48" dur={stage === 2 ? '0.9s' : '1.8s'} repeatCount="indefinite" />
            </circle>
            <circle r="20" fill="none" stroke={pinColor} strokeWidth="2" strokeDasharray="5 4" />
            <circle r="7" fill={pinColor} stroke="#ffffff" strokeWidth="2.5" />
          </g>
          <line x1="460" y1="174" x2="496" y2="138" stroke={pinColor} strokeWidth="1.5" />
          <rect x="496" y="84" width="240" height="54" rx="8" fill="#070e1a" fillOpacity="0.96" stroke={pinColor} strokeWidth="1.5" />
          <text x="510" y="107" fill={pinColor} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            {stage === 2 ? 'ALERT: CANARY TRIGGERED' : 'TARGET DEVICE LOCKED'}
          </text>
          <text x="510" y="126" fill="#e2e8f0" fontSize="11.5" fontFamily="JetBrains Mono, monospace">
            {stage === 2 ? 'Payroll_Database_2026.xlsx' : 'USB HWID + Wi-Fi BSSID Pin'}
          </text>
        </g>
      )}

      <rect x="20" y="456" width="720" height="44" rx="8" fill="#071121" fillOpacity="0.95" stroke={pinColor} strokeOpacity="0.45" />
      <text x="36" y="483" fill={pinColor} fontSize="14" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        {pinLabel}
      </text>
      <text x="724" y="483" textAnchor="end" fill="#94a3b8" fontSize="12" fontWeight="600" fontFamily="JetBrains Mono, monospace">
        RANGE 15 KM · SECTOR 04
      </text>
    </svg>
  );
}

export function PaoloLanyardPresetGraphic() {
  return (
    <svg viewBox="0 0 640 420" className="w-full h-full object-cover" role="img" aria-label="Paolo PRION Inc. Lanyard Selfie">
      <defs>
        <linearGradient id="officeBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1e3a5f" />
          <stop offset="55%" stopColor="#0f2942" />
          <stop offset="100%" stopColor="#0b172a" />
        </linearGradient>
      </defs>
      <rect width="640" height="420" fill="url(#officeBg)" />
      <rect x="40" y="34" width="560" height="352" rx="14" fill="#ffffff" fillOpacity="0.06" stroke="#ffffff" strokeOpacity="0.14" />
      <text x="70" y="84" fill="#93c5fd" fontSize="15" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
        PRION INC. — METRO MANILA HQ
      </text>
      <text x="70" y="108" fill="#cbd5e1" fontSize="13" fontFamily="DM Sans, sans-serif">
        IT Operations &amp; Helpdesk Wing • Floor 4
      </text>

      <path d="M 320 0 L 290 165 L 350 165 Z" fill="#0ea5e9" opacity="0.88" />
      <rect x="235" y="158" width="170" height="220" rx="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="3" />
      <rect x="235" y="158" width="170" height="46" rx="12" fill="#0f2942" />
      <text x="320" y="187" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
        PRION INC.
      </text>
      <circle cx="320" cy="248" r="32" fill="#cbd5e1" />
      <circle cx="320" cy="240" r="13" fill="#475569" />
      <path d="M 294 274 Q 320 256 346 274" fill="#475569" />
      <text x="320" y="302" textAnchor="middle" fill="#0f172a" fontSize="15" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
        PAOLO SANTOS
      </text>
      <text x="320" y="321" textAnchor="middle" fill="#0369a1" fontSize="11" fontWeight="700" fontFamily="DM Sans, sans-serif">
        PART-TIME IT INTERN
      </text>
      <text x="320" y="340" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono, monospace">
        ID: PRN-2026-0418
      </text>
      <g fill="#0f172a">
        {[265, 272, 276, 282, 289, 294, 301, 308, 312, 319, 326, 331, 338, 344, 350, 357, 365, 371].map((x, idx) => (
          <rect key={x} x={x} y="351" width={idx % 3 === 0 ? 4 : 2} height="16" />
        ))}
      </g>
    </svg>
  );
}
