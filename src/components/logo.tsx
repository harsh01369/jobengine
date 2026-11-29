export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2" y="13" width="5" height="9" rx="1.4" className="fill-emerald-700" />
      <rect x="9.5" y="7" width="5" height="15" rx="1.4" className="fill-emerald-500" />
      <rect x="17" y="2" width="5" height="20" rx="1.4" className="fill-emerald-300" />
    </svg>
  );
}
