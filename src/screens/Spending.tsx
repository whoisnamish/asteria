/**
 * Spending: a donut of the month by category (labelled around it), Today and Daily average,
 * how it splits by currency, then every transaction by day. Calendar: three months as a heatmap,
 * one square per day, darker for heavier days.
 */
import { useMemo, useState } from "react";
import { api, type Txn } from "../api.ts";
import { TitleMenu } from "../App.tsx";
import { Icon } from "../ui/Icon.tsx";
import { Donut, Empty, MASK, Period, money, thisMonth, toBaseMinor, useApp, useLoad } from "../ui/kit.tsx";
import { ByDay, slot } from "./shared.tsx";

interface Summary { month: string; currency: string; spent: number; count: number; budget: number | null; remaining: number | null; pctUsed: number | null; daysElapsed: number; daysInMonth: number; dailyAverage: number;
  categories: { id: number; name: string; icon: string; slot: number; spent: number; budget: number | null; pct: number | null }[]; daily: { date: string; spent: number }[] }
export type { Summary };

const CCY_COLOR = ["#e9e6dc", "#3d8bff", "#2fd08a", "#f2b341", "#ff6fa8", "#9d7bff"];

export function Spending() {
  const { hide, version, openAdd } = useApp();
  const [month, setMonth] = useState(thisMonth());
  const [type, setType] = useState<"expense" | "income">("expense");
  const s = useLoad<{ summary: Summary }>(`budget:${month}`, () => api(`/budget?month=${month}`), [month, version]).data?.summary;
  const t = useLoad<{ transactions: Txn[] }>(`txns:${month}`, () => api(`/transactions?month=${month}`), [month, version]).data?.transactions;
  const rates = useLoad<{ rates: Record<string, number> }>(`fx:${s?.currency}`, () => (s ? api(`/fx/live?base=${s.currency}&to=INR,USD,JPY,EUR,GBP,SGD`) : Promise.resolve({ rates: {} })), [s?.currency]).data?.rates ?? {};
  const shown = (t ?? []).filter((x) => (type === "expense" ? x.type === "expense" : x.type === "income"));
  const today = new Date().toISOString().slice(0, 10);
  const todays = shown.filter((x) => x.date === today);
  const ccy = s?.currency ?? "JPY";
  const toBase = (x: Txn) => toBaseMinor(x.amountMinor, x.currency, ccy, rates);
  const byCcy = useMemo(() => {
    const m = new Map<string, number>(); for (const x of shown) m.set(x.currency, (m.get(x.currency) ?? 0) + toBase(x));
    const sum = [...m.values()].reduce((a, b) => a + b, 0) || 1;
    return [...m].sort((a, b) => b[1] - a[1]).map(([c, v], i) => ({ c, pct: Math.round((v / sum) * 100), color: CCY_COLOR[i % CCY_COLOR.length] }));
  }, [shown, rates]); // eslint-disable-line react-hooks/exhaustive-deps
  const parts = type === "expense"
    ? (s?.categories ?? []).filter((c) => c.spent > 0).map((c) => ({ key: String(c.id), label: c.name.split(" / ")[0], value: c.spent, color: slot(c.slot) }))
    : shown.reduce((acc, x) => { const k = x.merchant; const f = acc.find((a) => a.key === k); if (f) f.value += toBase(x); else acc.push({ key: k, label: k, value: toBase(x), color: `var(--s${(acc.length % 8) + 1})` }); return acc; }, [] as { key: string; label: string; value: number; color: string }[]);
  const total = parts.reduce((a, p) => a + p.value, 0);

  return (
    <>
      <TitleMenu right={
        <div className="period">
          <button onClick={() => setMonth(shiftM(month, -1))} aria-label="Previous month"><Icon name="back" /></button>
          <button className="mid" onClick={() => setType(type === "expense" ? "income" : "expense")} aria-label={`Showing ${type}. Switch`}>
            {new Date(`${month}-01T00:00:00`).toLocaleDateString("en-US", { month: "short", year: "numeric" })}<small>{type === "expense" ? "Expense" : "Income"}<Icon name="chevDown" /></small>
          </button>
          <button onClick={() => setMonth(shiftM(month, 1))} disabled={month >= thisMonth()} aria-label="Next month"><Icon name="chevron" /></button>
        </div>
      } />
      {t && shown.length === 0 ? (
        <Empty icon="basket" title={type === "expense" ? "No spending yet" : "No income yet"} text="Paste a bank text or add one by hand to see the month by category.">
          <button className="btn" onClick={() => openAdd("expense")}><Icon name="plus" />Add transaction</button>
        </Empty>
      ) : <>
        <Donut parts={parts} total={total} ccy={ccy} hide={hide} />
        <div className="card tight" style={{ display: "grid", gridTemplateColumns: "1fr 1px 1fr", gap: 14 }}>
          <span style={{ display: "grid" }}><span className="card-k">Today</span><b className="mid">{hide ? MASK : money(todays.reduce((a, x) => a + toBase(x), 0), ccy)}</b><small className="muted">{todays.length} transaction{todays.length === 1 ? "" : "s"}</small></span>
          <span style={{ background: "var(--line)" }} />
          <span style={{ display: "grid" }}><span className="card-k">Daily average</span><b className="mid">{hide ? MASK : money(type === "expense" ? s?.dailyAverage ?? 0 : Math.round(total / Math.max(1, s?.daysElapsed ?? 1)), ccy)}</b><small className="muted">over {s?.daysElapsed ?? 0} days</small></span>
        </div>
        {byCcy.length > 0 && (
          <div className="card tight">
            <b style={{ fontWeight: 600 }}>By currency</b>
            <div className="segbar">{byCcy.map((b) => <i key={b.c} style={{ flex: Math.max(1, b.pct), background: b.color }} />)}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13.5, color: "var(--ink-2)" }}>
              {byCcy.map((b) => <span key={b.c}><i style={{ display: "inline-block", width: 7, height: 7, borderRadius: 4, background: b.color, marginRight: 6 }} />{b.c} {b.pct}%</span>)}
            </div>
          </div>
        )}
        <ByDay txns={shown} hide={hide} />
      </>}
    </>
  );
}
const shiftM = (m: string, by: number) => { const d = new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + by, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

/** Three months of spending as a heatmap: a column of 7 squares per week, Monday at the top. */
export function Calendar() {
  const { hide, version } = useApp();
  const [month, setMonth] = useState(thisMonth());
  const from = shiftM(month, -2);
  const t = useLoad<{ transactions: Txn[] }>(`cal:${month}`, () => api(`/transactions?from=${from}-01&to=${month}-31&type=expense`), [month, version]).data?.transactions ?? [];
  const s = useLoad<{ summary: Summary }>(`budget:${month}`, () => api(`/budget?month=${month}`), [month, version]).data?.summary;
  const ccy = s?.currency ?? "JPY";
  const byDay = new Map<string, number>();
  for (const x of t) if (x.currency === ccy) byDay.set(x.date, (byDay.get(x.date) ?? 0) + x.amountMinor);
  const max = Math.max(1, ...byDay.values());
  const months = [shiftM(month, -2), shiftM(month, -1), month];
  const total = [...byDay.values()].reduce((a, b) => a + b, 0);
  const todayIso = new Date().toISOString().slice(0, 10);
  return (
    <>
      <TitleMenu right={<Period month={month} onChange={setMonth} max={thisMonth()} />} />
      <div className="card heat">
        {months.map((m) => {
          const first = new Date(`${m}-01T00:00:00`), dim = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
          const lead = (first.getDay() + 6) % 7; // Monday first
          const cells = [...Array(lead).fill(null), ...Array.from({ length: dim }, (_, i) => `${m}-${String(i + 1).padStart(2, "0")}`)];
          return (
            <div key={m} className="heat-m">
              <span className="heat-k">{first.toLocaleDateString("en-US", { month: "short" }).toUpperCase()}</span>
              <div className="heat-g">
                {cells.map((d, i) => {
                  if (!d) return <i key={i} className="blank" />;
                  const v = byDay.get(d) ?? 0, future = d > todayIso;
                  const lvl = future ? -1 : v === 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4));
                  return <i key={i} className={`l${lvl} ${d === todayIso ? "today" : ""}`} title={`${d}: ${money(v, ccy)}`} style={{ animationDelay: `${i * 6}ms` }} />;
                })}
              </div>
            </div>
          );
        })}
        <div className="heat-days">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d}>{d}</span>)}</div>
      </div>
      <div className="card tight row-between"><span className="row-between" style={{ gap: 8 }}><Icon name="list" />Total expenses</span><b className="num">{hide ? MASK : money(total, ccy)}</b></div>
      <p className="muted" style={{ fontSize: 13, textAlign: "center" }}>Darker squares are heavier days. Amounts in {ccy}.</p>
    </>
  );
}
