export function BrandLoader({ label, phase = 2, animated = true }: { label: string; phase?: number; animated?: boolean }) {
  return <span className="brand-loader" data-phase={phase % 3} data-animated={animated ? "true" : undefined}>
    <span className="brand-loader-mark" aria-hidden="true"><span /><span /><span /></span>{label}
  </span>;
}
