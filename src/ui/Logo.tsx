import { useId } from "react";

/** Asteria's star: four long points, a slight curve to each side, like light on a lens. */
export const STAR = "M50 6 C53 34 66 47 94 50 C66 53 53 66 50 94 C47 66 34 53 6 50 C34 47 47 34 50 6 Z";

/** App mark. `mono` draws just the star in the current colour. */
export function LogoMark({ size = 28, mono = false }: { size?: number; mono?: boolean }) {
  const id = useId().replace(/:/g, "");
  if (mono) return <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Asteria"><path d={STAR} fill="currentColor" /></svg>;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Asteria">
      <defs>
        <linearGradient id={`t${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a2a2c" /><stop offset="1" stopColor="#050505" /></linearGradient>
        <radialGradient id={`g${id}`} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#3ddc97" stopOpacity="0.55" /><stop offset="1" stopColor="#3ddc97" stopOpacity="0" /></radialGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#cfeee0" /></linearGradient>
      </defs>
      <rect width="100" height="100" rx="23" fill={`url(#t${id})`} />
      <circle cx="50" cy="50" r="34" fill={`url(#g${id})`} />
      <g transform="translate(17 17) scale(0.66)"><path d={STAR} fill={`url(#s${id})`} /></g>
      <rect x="0.75" y="0.75" width="98.5" height="98.5" rx="22.5" fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.5" />
    </svg>
  );
}
