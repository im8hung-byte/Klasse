/**
 * Precision-drafted architectural SVG icons faithful to the 50×98" / 50×26" cassette geometry.
 */

interface IconProps {
  className?: string;
}

export function CassetteEmblemIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Mono-slope zinc roof datum */}
      <path d="M2.5 6.5L25.5 9.2V11L2.5 8.3V6.5Z" fill="#747775" />
      {/* Strictly level 50x26 clerestory band */}
      <rect x="4" y="10.5" width="20" height="3.2" rx="1" stroke="#8F5B30" strokeWidth="1.2" fill="#EFF1EE" />
      {/* Three uniform 50x98 lower modular bays */}
      <rect x="4" y="14.7" width="6" height="9.3" rx="1" stroke="currentColor" strokeWidth="1.2" fill="#DFC39F" />
      <rect x="11" y="14.7" width="6" height="9.3" rx="1" stroke="currentColor" strokeWidth="1.2" fill="#F2F3F1" />
      <rect x="18" y="14.7" width="6" height="9.3" rx="1" stroke="currentColor" strokeWidth="1.2" fill="#D2A779" />
      {/* Concrete curb datum */}
      <line x1="2.5" y1="25.2" x2="25.5" y2="25.2" stroke="#8F5B30" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function DadoJointIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4 4H14V9H9V15H14V20H4V4Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="9" y="10.2" width="11" height="3.6" rx="0.8" fill="#C49461" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="6.5" cy="12" r="1.2" fill="#8F5B30" />
    </svg>
  );
}

export function ClerestoryRoofIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M2 7L22 10.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="4" y="11" width="16" height="3.5" rx="0.8" stroke="#8F5B30" strokeWidth="1.4" />
      <path d="M4 15.5V20.5M12 15.5V20.5M20 15.5V20.5" stroke="currentColor" strokeWidth="1.4" />
      <line x1="2.5" y1="20.5" x2="21.5" y2="20.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
