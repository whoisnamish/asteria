/**
 * Liquid glass for Asteria's chrome — the floating buttons, header pills, menus and sheet controls.
 * Content (cards, lists) stays solid, as Apple and Worthful both do: glass is the layer that floats
 * over the content, never the content itself.
 *
 * The host gets `data-glass-host` and the engine's GlassLayer as its first child. Until the engine
 * draws (and for good where WebGL2 or transparency is off) the `.glass` CSS look stands in: the
 * same smoky tint, frost and bright rim, so nothing jumps when the real glass arrives.
 *
 * The engine pictures the page once when it starts, which costs a burst of main-thread time (nothing
 * after that, idle or scrolling). So the glass wakes only when the browser is idle, after the page's
 * or the menu's entrance animation has played: motion first, refraction a beat later.
 */
function useWhenIdle() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    let idle = 0;
    const t = setTimeout(() => { idle = w.requestIdleCallback ? w.requestIdleCallback(() => setOn(true), { timeout: 1200 }) : (setOn(true), 0); }, 700);
    return () => { clearTimeout(t); if (idle && w.cancelIdleCallback) w.cancelIdleCallback(idle); };
  }, []);
  return on;
}
import { createElement, useEffect, useMemo, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { GlassLayer, type GlassOptics } from "../components/liquid-glass/glass-layer";

const OPTICS: GlassOptics = {
  bendMode: "radial", borderColor: "#000000", borderAlpha: 0, borderWidth: 0.95, outlineColor: "#000000", outlineAlpha: 0, outlineWidth: 0.1,
  frostMix: 1, frostEdge: 1.2, saturation: 1.7, refraction: 1.1, bendDepth: 0.8, bendCurve: 6, dispersion: 0.05, magnify: 0, light: 0.8, cursorLight: true, shadow: 0.8,
};
/** Dark glass: a smoky graphite tint, a bright line just inside the rim, a faint dark outline. */
const DARK = { tintColor: "#2a2a29", tint: 0.66, borderColor: "#ffffff", borderAlpha: 0.32, outlineColor: "#000000", outlineAlpha: 0.2 };

type Props = {
  as?: "div" | "button" | "nav";
  children?: ReactNode;
  className?: string;
  /** Buttons swell and can be pulled; menus and pills that hold several buttons stay still. */
  interactive?: boolean;
  /** How much tint covers what is behind (0–1). */
  tint?: number;
  /** Frost in px. */
  blur?: number;
  style?: CSSProperties;
  ref?: Ref<HTMLElement>;
} & Omit<HTMLAttributes<HTMLElement>, "children" | "className" | "style">;

export function Glass({ as = "div", children, className = "", interactive = false, tint, blur = 6, style, ...rest }: Props) {
  const on = useWhenIdle();
  const optics = useMemo<GlassOptics>(() => ({ ...OPTICS, dark: { ...DARK, tint: tint ?? DARK.tint } }), [tint]);
  const extra = as === "button" ? { type: "button" } : {};
  return createElement(as, { "data-glass-host": "", className: `glass ${className}`, style, ...extra, ...rest },
    on ? <GlassLayer material="clear" tint={tint ?? 0.82} blur={blur} swell={interactive} pull={interactive} optics={optics} /> : null,
    children);
}
