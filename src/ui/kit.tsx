import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Account, Category, User } from "../api.ts";
import { formatMoney } from "../format.ts";
import { decimals } from "../../shared/money.ts";

/** Minor units of `from` into minor units of `to`, where 1 `to` = `rate` `from` (rates are base → other). Handles 0- vs 2-decimal currencies. */
export const toBaseMinor = (minor: number, from: string, base: string, rates: Record<string, number>) =>
  from === base ? minor : rates[from] ? Math.round((minor / 10 ** decimals(from) / rates[from]) * 10 ** decimals(base)) : 0;
import { Icon } from "./Icon.tsx";
import { Glass } from "./Glass.tsx";
import { haptic } from "./haptics.ts";

// ---------------------------------------------------------------- app context
export type Page = "overview" | "cards" | "credit" | "debit" | "cash" | "spending" | "budget" | "calendar" | "income" | "networth" | "portfolio" | "settings";
export interface AppCtx {
  user: User; setUser: (u: User | null) => void; accounts: Account[]; categories: Category[];
  version: number; refresh: () => void; page: Page; go: (p: Page) => void;
  openAdd: (kind?: "expense" | "manual" | "income" | "card") => void; openCard: (a: Account) => void;
  hide: boolean; setHide: (v: boolean) => void;
}
export const Ctx = createContext<AppCtx | null>(null);
export const useApp = () => useContext(Ctx)!;

// ---------------------------------------------------------------- data
const cache = new Map<string, unknown>();
/** Load data; shows the last value instantly while it refreshes (stale-while-revalidate). */
export function useLoad<T>(key: string, fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>(() => cache.get(key) as T | undefined);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    fn().then((d) => { if (live) { cache.set(key, d); setData(d); setError(""); } }).catch((e) => live && setError(e.message));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ...deps]);
  return { data, error };
}
export const clearCache = () => cache.clear();

// ---------------------------------------------------------------- money
/** Money without trailing .00 for whole amounts. */
export const money = (minor: number, ccy: string) => formatMoney(minor, ccy).replace(/\.00(?!\d)/, "");
export const MASK = "••••••";
export const Money = ({ minor, ccy, hide, sign }: { minor: number; ccy: string; hide?: boolean; sign?: "+" | "−" }) =>
  <span className="num">{hide ? MASK : <>{sign}{money(Math.abs(minor), ccy)}</>}</span>;

/**
 * Digits that roll to a new value (each digit a 0–9 column), under 300 ms; Reduce Motion: instant.
 * The text is read out whole.
 */
export function Roll({ text }: { text: string }) {
  const chars = [...text];
  return (
    <span className="roll" aria-label={text}>
      {chars.map((ch, i) => {
        const k = chars.length - i;
        if (!/\d/.test(ch)) return <span key={`c${k}`} aria-hidden="true">{ch}</span>;
        return <span key={`d${k}`} className="roll-d" aria-hidden="true"><span className="roll-c" style={{ transform: `translateY(${-Number(ch) * 10}%)` }}>{"0123456789".split("").map((d) => <span key={d}>{d}</span>)}</span><span className="roll-s">{ch}</span></span>;
      })}
    </span>
  );
}

// ---------------------------------------------------------------- sheet
/**
 * A floating bottom sheet (a centred card on desktop), iOS 26 style: inset from the screen's edges,
 * a glass ✕ on the left, the title in the middle, an optional ✓ (or other action) on the right.
 * Closes by the ✕, the scrim, Escape, or a drag down. The drag tracks the finger 1:1, rubber-bands
 * upward, and on release projects the finger's momentum: a quick flick closes it as surely as a
 * long pull (Apple's Designing Fluid Interfaces).
 */
export function Sheet({ title, onClose, children, action }: { title?: ReactNode; onClose: () => void; children: ReactNode; action?: ReactNode }) {
  const [leaving, setLeaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; dy: number; t: number; v: number } | null>(null);
  const close = () => { if (!leaving) { setLeaving(true); setTimeout(onClose, 220); } };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  });
  const down = (e: React.PointerEvent) => { if ((e.target as Element).closest("button, a, input, select, textarea, label")) return; drag.current = { y: e.clientY, dy: 0, t: e.timeStamp, v: 0 }; (e.currentTarget as Element).setPointerCapture(e.pointerId); };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || !ref.current) return;
    const raw = e.clientY - d.y;
    const dy = raw >= 0 ? raw : -(-raw * 40) / (40 + -raw); // rubber band upward
    const dt = Math.max(1, e.timeStamp - d.t);
    d.v = 0.8 * ((dy - d.dy) / dt) + 0.2 * d.v; d.dy = dy; d.t = e.timeStamp;
    ref.current.style.transition = "none"; ref.current.style.transform = `translateY(${dy}px)`;
  };
  const up = () => {
    const d = drag.current; if (!d || !ref.current) return; drag.current = null;
    const projected = d.dy + ((d.v * 1000) / 1000) * 0.998 / (1 - 0.998); // where the flick would come to rest
    const h = ref.current.offsetHeight;
    if (projected > h * 0.45 || d.dy > 140) {
      ref.current.style.transition = "transform 240ms cubic-bezier(0.2,0.7,0.2,1)"; ref.current.style.transform = "translateY(110%)";
      haptic("light"); setTimeout(onClose, 230);
    } else { ref.current.style.transition = "transform 420ms cubic-bezier(0.34,1.3,0.64,1)"; ref.current.style.transform = ""; }
  };
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true">
      <div className={`scrim ${leaving ? "out" : ""}`} onClick={close} />
      <div ref={ref} className={`sheet ${leaving ? "leaving" : ""}`}>
        <div className="sheet-grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="grabber" />
          <div className="sheet-head">
            <Glass as="button" interactive className="sbtn" onClick={close} aria-label="Close"><Icon name="x" /></Glass>
            <div className="sheet-title">{title}</div>
            {action ?? <span className="sbtn-space" />}
          </div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
/** The sheet's ✓: a white circle, as on iOS. */
export function SheetDone({ onClick, disabled, label = "Save" }: { onClick: () => void; disabled?: boolean; label?: string }) {
  return <button className="sbtn done" onClick={onClick} disabled={disabled} aria-label={label}><Icon name="check" /></button>;
}

// ---------------------------------------------------------------- charts
/** A small ring showing a share (category budgets). */
export function Ring({ pct, color, size = 40, children }: { pct: number; color: string; size?: number; children?: ReactNode }) {
  const r = 16, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
        <circle cx="20" cy="20" r={r} fill="none" stroke="var(--pill-2)" strokeWidth="3.5" />
        <circle cx="20" cy="20" r={r} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 20 20)" className="ring-arc" />
      </svg>
      {children && <span className="ring-c">{children}</span>}
    </span>
  );
}

/**
 * Spending donut: a thin ring, one arc per category with hairline gaps, the total in the middle,
 * and a legend under it (colour, category, share, amount). Arcs sweep in one after another.
 */
export function Donut({ parts, total, ccy, hide }: { parts: { key: string; label: string; value: number; color: string }[]; total: number; ccy: string; hide: boolean }) {
  const R = 80, W = 14, C = 2 * Math.PI * R, gap = parts.length > 1 ? 3 : 0;
  const sum = parts.reduce((a, p) => a + p.value, 0) || 1;
  let at = 0;
  const arcs = parts.map((p, i) => {
    const len = Math.max(0.5, (p.value / sum) * C - gap);
    const out = { ...p, len, off: at, i, pct: Math.round((p.value / sum) * 100) };
    at += (p.value / sum) * C;
    return out;
  });
  return (
    <div className="card donut-card">
      <div className="donut">
        <svg viewBox="0 0 200 200" aria-label={`Total ${money(total, ccy)}`} role="img">
          <circle cx="100" cy="100" r={R} fill="none" stroke="var(--pill)" strokeWidth={W} />
          {arcs.map((a) => (
            <circle key={a.key} cx="100" cy="100" r={R} fill="none" stroke={a.color} strokeWidth={W}
              strokeDasharray={`${a.len} ${C}`} strokeDashoffset={-a.off} transform="rotate(-90 100 100)" className="donut-arc" style={{ animationDelay: `${a.i * 50}ms` }} />
          ))}
        </svg>
        <div className="donut-c"><small>Total</small><b className="num">{hide ? MASK : <Roll text={money(total, ccy)} />}</b><small>{parts.length} {parts.length === 1 ? "category" : "categories"}</small></div>
      </div>
      <div className="legend">
        {arcs.slice(0, 8).map((a) => (
          <div key={a.key} className="lg-row" style={{ animationDelay: `${120 + a.i * 35}ms` }}>
            <i style={{ background: a.color }} /><span className="lg-n">{a.label}</span><span className="lg-p">{a.pct}%</span><b className="num">{hide ? MASK : money(a.value, ccy)}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Empty({ icon, title, text, children }: { icon: string; title: string; text?: string; children?: ReactNode }) {
  return <div className="card empty"><span className="eic"><Icon name={icon} /></span><b>{title}</b>{text && <p>{text}</p>}{children}</div>;
}

/** "Nov 2026" period pill with steppers. */
export function Period({ month, onChange, sub, max }: { month: string; onChange: (m: string) => void; sub?: string; max?: string }) {
  const shift = (by: number) => { const d = new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + by, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
  const label = new Date(`${month}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  return (
    <Glass className="period">
      <button onClick={() => onChange(shift(-1))} aria-label="Previous month"><Icon name="back" /></button>
      <span className="mid">{label}{sub && <small>{sub}</small>}</span>
      <button onClick={() => onChange(shift(1))} disabled={!!max && month >= max} aria-label="Next month"><Icon name="chevron" /></button>
    </Glass>
  );
}
export const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
