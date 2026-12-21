// Hisaab mark: a lowercase "h" whose arch runs on into a fading voice wave.
export function Mark({ size = 28, color = 'currentColor', accent = '#98C2FF' }) {
  return (
    <svg width={size * 1.45} height={size} viewBox="0 0 46 32" aria-hidden="true" className="mark">
      <g fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path stroke={color} d="M4.5 3.5v25M4.5 28.5V18a9 9 0 0 1 18 0v10.5" />
        <path stroke={color} d="M33 11.5v9" />
        <path stroke={accent} d="M42.5 16v0" />
      </g>
    </svg>
  );
}

export function Logo({ tone = 'light' }) {
  return (
    <span className={'logo logo-' + tone}>
      <span className="logo-tile">
        <Mark size={14} color={tone === 'light' ? '#0062C6' : '#fff'} accent={tone === 'light' ? '#0088FF' : '#98C2FF'} />
      </span>
      <span>Hisaab</span>
    </span>
  );
}

// Drawn clouds: white shapes roughened with an SVG turbulence filter.
export function Sky() {
  return (
    <div className="sky" aria-hidden="true">
      <svg className="clouds" viewBox="0 0 1440 560" preserveAspectRatio="xMidYMax slice">
        <defs>
          <filter id="cloud" x="-20%" y="-40%" width="140%" height="180%">
            <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="4" seed="7" />
            <feDisplacementMap in="SourceGraphic" scale="70" />
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <filter id="cloud-soft" x="-20%" y="-60%" width="140%" height="220%">
            <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="3" seed="3" />
            <feDisplacementMap in="SourceGraphic" scale="45" />
            <feGaussianBlur stdDeviation="10" />
          </filter>
          <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
        </defs>
        <g filter="url(#cloud-soft)" fill="#fff" opacity=".35">
          <ellipse cx="190" cy="170" rx="120" ry="26" />
          <ellipse cx="1220" cy="120" rx="150" ry="24" />
          <ellipse cx="860" cy="210" rx="90" ry="18" />
        </g>
        <g filter="url(#cloud)" fill="#fff">
          <g opacity=".75">
            <ellipse cx="80" cy="430" rx="220" ry="70" />
            <ellipse cx="300" cy="400" rx="160" ry="80" />
            <ellipse cx="1180" cy="410" rx="200" ry="80" />
            <ellipse cx="1400" cy="440" rx="200" ry="70" />
          </g>
          <ellipse cx="160" cy="500" rx="300" ry="90" />
          <ellipse cx="520" cy="490" rx="260" ry="80" />
          <ellipse cx="900" cy="500" rx="300" ry="85" />
          <ellipse cx="1300" cy="490" rx="280" ry="95" />
          <rect x="-100" y="520" width="1640" height="140" />
        </g>
        <rect x="0" y="400" width="1440" height="160" fill="url(#fade)" />
      </svg>
    </div>
  );
}
