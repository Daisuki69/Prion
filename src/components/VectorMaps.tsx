export function GoobleCommuteMap({
  pinged,
  currentTimeLabel,
}: {
  pinged: boolean;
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
        <circle r={pinged ? '46' : '28'} fill="#16a34a" opacity={pinged ? '0.28' : '0.18'}>
          <animate attributeName="r" values="18;46;18" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.35;0.05;0.35" dur="1.8s" repeatCount="indefinite" />
        </circle>
        <circle r="11" fill="#16a34a" stroke="#ffffff" strokeWidth="3.5" />
        <rect x="-98" y="18" width="196" height="34" rx="6" fill="#14532d" />
        <text x="0" y="39" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">
          Last Bus Stop ({currentTimeLabel || '9:15 PM'}) • LIVE
        </text>
      </g>

      <text x="20" y="404" fill="#64748b" fontSize="11" fontWeight="600">
        METRO MANILA SECTOR 4 • GOOBLE VECTOR MAPS
      </text>
    </svg>
  );
}

export function StakeoutRadarMap({ stage }: { stage: 0 | 1 | 2 }) {
  const pinColor = stage === 2 ? '#ef4444' : stage === 1 ? '#f59e0b' : '#38bdf8';
  const pinLabel =
    stage === 2
      ? 'CANARY LOCK • 14.5547° N, 121.0244° E'
      : stage === 1
        ? 'PASSIVE GPS LOCK • MAKATI CBD'
        : 'STANDBY — MONITORING METRO MANILA';

  return (
    <svg viewBox="0 0 760 480" className="w-full h-full" role="img" aria-label="Cybercrime Stakeout Tracking Radar">
      <defs>
        <radialGradient id="radarBg" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#132542" />
          <stop offset="100%" stopColor="#070e1a" />
        </radialGradient>
        <linearGradient id="sweepGrad" x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor={pinColor} stopOpacity="0.38" />
          <stop offset="100%" stopColor={pinColor} stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="760" height="480" fill="url(#radarBg)" />

      <g stroke="#1e3a5f" strokeWidth="1" opacity="0.55">
        {[60, 120, 180, 240, 300, 360, 420].map((y) => (
          <line key={`h-${y}`} x1="0" y1={y} x2="760" y2={y} />
        ))}
        {[80, 160, 240, 320, 400, 480, 560, 640, 720].map((x) => (
          <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="480" />
        ))}
      </g>

      <g stroke="#294c78" strokeWidth="2.5" fill="none" opacity="0.7">
        <path d="M 40 420 Q 210 310 380 250 T 720 95" />
        <path d="M 90 60 L 340 230 L 670 390" />
        <path d="M 180 460 L 380 250 L 530 40" />
        <path d="M 20 210 Q 260 220 450 280 T 740 310" />
        <path d="M 150 90 Q 170 250 140 420" stroke="#1d4ed8" strokeWidth="10" opacity="0.22" />
      </g>

      <g transform="translate(380, 240)">
        <circle r="70" fill="none" stroke={pinColor} strokeOpacity="0.28" strokeWidth="1.2" />
        <circle r="140" fill="none" stroke={pinColor} strokeOpacity="0.22" strokeWidth="1.2" />
        <circle r="210" fill="none" stroke={pinColor} strokeOpacity="0.16" strokeWidth="1.2" strokeDasharray="6 6" />
        <line x1="-220" y1="0" x2="220" y2="0" stroke={pinColor} strokeOpacity="0.2" />
        <line x1="0" y1="-220" x2="0" y2="220" stroke={pinColor} strokeOpacity="0.2" />
        <g>
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 0 0"
            to="360 0 0"
            dur="4.5s"
            repeatCount="indefinite"
          />
          <path d="M 0 0 L 210 0 A 210 210 0 0 0 148.5 -148.5 Z" fill="url(#sweepGrad)" />
          <line x1="0" y1="0" x2="210" y2="0" stroke={pinColor} strokeWidth="2" strokeOpacity="0.85" />
        </g>
        <circle r="4" fill={pinColor} />
      </g>

      <text x="165" y="135" fill="#64748b" fontSize="11" fontFamily="JetBrains Mono, monospace">
        MANILA BAY
      </text>
      <text x="515" y="130" fill="#64748b" fontSize="11" fontFamily="JetBrains Mono, monospace">
        ORTIGAS SECTOR
      </text>
      <text x="485" y="340" fill="#64748b" fontSize="11" fontFamily="JetBrains Mono, monospace">
        BGC / TAGUIG
      </text>
      <text x="275" y="355" fill="#64748b" fontSize="11" fontFamily="JetBrains Mono, monospace">
        MAKATI CBD
      </text>

      {stage >= 1 && (
        <g transform="translate(430, 225)">
          <circle r="16" fill={pinColor} opacity="0.32">
            <animate attributeName="r" values="14;58;14" dur={stage === 2 ? '0.9s' : '1.8s'} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.48;0.04;0.48" dur={stage === 2 ? '0.9s' : '1.8s'} repeatCount="indefinite" />
          </circle>
          <circle r="24" fill="none" stroke={pinColor} strokeWidth="2" strokeDasharray="5 4" />
          <circle r="8" fill={pinColor} stroke="#ffffff" strokeWidth="2.5" />
          <line x1="12" y1="-12" x2="54" y2="-48" stroke={pinColor} strokeWidth="1.5" />
          <rect x="54" y="-76" width="235" height="44" rx="6" fill="#070e1a" stroke={pinColor} strokeWidth="1.5" />
          <text x="66" y="-56" fill={pinColor} fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            {stage === 2 ? 'ALERT: CANARY TRIGGERED' : 'TARGET DEVICE LOCKED'}
          </text>
          <text x="66" y="-40" fill="#e2e8f0" fontSize="11" fontFamily="JetBrains Mono, monospace">
            {stage === 2 ? 'Payroll_Database_2026.xlsx' : 'USB HWID + Wi-Fi BSSID Pin'}
          </text>
        </g>
      )}

      <rect x="18" y="424" width="390" height="36" rx="6" fill="#070e1a" fillOpacity="0.9" stroke={pinColor} strokeOpacity="0.5" />
      <text x="32" y="447" fill={pinColor} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        {pinLabel}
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
