import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Account, Category, User } from "../api.ts";
import { formatMoney } from "../format.ts";
import { decimals } from "../../shared/money.ts";

/** Minor units of `from` into minor units of `to`, where 1 `to` = `rate` `from` (rates are base → other). Handles 0- vs 2-decimal currencies. */
export const toBaseMinor = (minor: number, from: string, base: string, rates: Record<string, number>) =>
  from === base ? minor : rates[from] ? Math.round((minor / 10 ** decimals(from) / rates[from]) * 10 ** decimals(base)) : 0;
import { Icon } from "./Icon.tsx";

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
/** A bottom sheet (a centred card on desktop). Closes by scrim tap, Escape or a downward drag. */
export function Sheet({ title, onClose, children, action }: { title?: ReactNode; onClose: () => void; children: ReactNode; action?: ReactNode }) {
  const [leaving, setLeaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const close = () => { if (!leaving) { setLeaving(true); setTimeout(onClose, 200); } };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  });
  const down = (e: React.PointerEvent) => { drag.current = { y: e.clientY, dy: 0 }; (e.target as Element).setPointerCapture(e.pointerId); };
  const move = (e: React.PointerEvent) => {
    if (!drag.current || !ref.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.y);
    ref.current.style.transform = `translateY(${drag.current.dy}px)`; ref.current.style.transition = "none";
  };
  const up = () => {
    if (!drag.current || !ref.current) return;
    const dy = drag.current.dy; drag.current = null;
    ref.current.style.transition = "transform 260ms cubic-bezier(0.2,0.7,0.2,1)";
    if (dy > 110) { ref.current.style.transform = "translateY(100%)"; setTimeout(onClose, 220); } else ref.current.style.transform = "";
  };
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true">
      <div className="scrim" onClick={close} style={leaving ? { opacity: 0, transition: "opacity 200ms" } : undefined} />
      <div ref={ref} className={`sheet ${leaving ? "leaving" : ""}`}>
        <div className="grabber" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ touchAction: "none", padding: "6px 0", boxSizing: "content-box" }} />
        {(title || action) && <div className="sheet-head"><h2>{title}</h2>{action ?? <button className="icircle" style={{ width: 34, height: 34 }} onClick={close} aria-label="Close"><Icon name="x" /></button>}</div>}
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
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
 * Spending donut: thick rounded arcs with small gaps, one per category; the total in the middle;
 * the biggest categories labelled around it. Arcs draw in one after another.
 */
export function Donut({ parts, total, ccy, hide }: { parts: { key: string; label: string; value: number; color: string }[]; total: number; ccy: string; hide: boolean }) {
  const R = 74, W = 22, C = 2 * Math.PI * R, gap = parts.length > 1 ? 6 : 0;
  const sum = parts.reduce((a, p) => a + p.value, 0) || 1;
  let at = 0;
  const arcs = parts.map((p, i) => {
    const len = Math.max(0, (p.value / sum) * C - gap);
    const mid = (at + (p.value / sum) * C / 2) / C;
    const out = { ...p, len, off: at, mid, i };
    at += (p.value / sum) * C;
    return out;
  });
  return (
    <div className="donut">
      <svg viewBox="0 0 220 220" aria-label={`Total ${money(total, ccy)}`} role="img">
        {arcs.map((a) => (
          <circle key={a.key} cx="110" cy="110" r={R} fill="none" stroke={a.color} strokeWidth={W} strokeLinecap="round"
            strokeDasharray={`${a.len} ${C}`} strokeDashoffset={-a.off} transform="rotate(-90 110 110)" className="donut-arc" style={{ animationDelay: `${a.i * 60}ms` }} />
        ))}
      </svg>
      <div className="donut-c"><small>Total</small><b className="num">{hide ? MASK : money(total, ccy)}</b></div>
      {arcs.filter((a) => a.value / sum > 0.06).slice(0, 6).map((a) => {
        const ang = a.mid * 2 * Math.PI - Math.PI / 2, x = 50 + Math.cos(ang) * 47, y = 50 + Math.sin(ang) * 47;
        return <span key={a.key} className="donut-l" style={{ left: `${x}%`, top: `${y}%`, color: a.color }}>{a.label}</span>;
      })}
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
    <div className="period">
      <button onClick={() => onChange(shift(-1))} aria-label="Previous month"><Icon name="back" /></button>
      <span className="mid">{label}{sub && <small>{sub}</small>}</span>
      <button onClick={() => onChange(shift(1))} disabled={!!max && month >= max} aria-label="Next month"><Icon name="chevron" /></button>
    </div>
  );
}
export const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
