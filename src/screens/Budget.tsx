/**
 * Budget: what's left to spend this month, whether you're on pace (spent share vs month gone, with
 * a tick on the bar for today), what's safe to spend per day, then each category with its ring.
 */
import { useState } from "react";
import { api } from "../api.ts";
import { TitleMenu } from "../App.tsx";
import { Icon } from "../ui/Icon.tsx";
import { haptic } from "../ui/haptics.ts";
import { Empty, MASK, Period, Ring, Roll, money, thisMonth, useApp, useLoad } from "../ui/kit.tsx";
import { catIcon, slot, useMonth } from "./shared.tsx";
import type { Summary } from "./Spending.tsx";
import { toMinor } from "../../shared/money.ts";

export function Budget() {
  const { hide, version, user, setUser, refresh } = useApp();
  const [month, setMonth] = useState(thisMonth());
  const [amount, setAmount] = useState("");
  const s = useLoad<{ summary: Summary }>(`budget:${month}`, () => api(`/budget?month=${month}`), [month, version]).data?.summary;
  // Spending converted from every currency at live rates (the server's summary counts only the base one).
  const mo = useMonth(month);
  const ccy = mo.base;
  const spent = mo.spent;
  const remaining = s?.budget != null ? s.budget - spent : null;
  const cats = mo.categories.map((c, i) => {
    const b = s?.categories.find((x) => String(x.id) === c.key);
    return { id: c.key, name: c.name, icon: b?.icon ?? c.icon ?? "dots", slot: c.slot || b?.slot || (i % 8) + 1, spent: c.spent, budget: b?.budget ?? null };
  });
  const current = month === thisMonth();
  const gone = s ? (current ? s.daysElapsed / s.daysInMonth : 1) : 0;
  const used = s?.budget ? spent / s.budget : 0;
  const pace = used <= gone + 0.03 ? ["On pace", "good"] : used <= gone + 0.15 ? ["A bit fast", "warn"] : ["Too fast", "crit"];
  const daysLeft = s ? (current ? s.daysInMonth - s.daysElapsed + 1 : 0) : 0;
  const safe = remaining != null && daysLeft ? Math.max(0, Math.floor(remaining / daysLeft)) : null;

  async function setBudget() {
    const m = toMinor(amount, ccy); if (!m) return;
    const r = await api("/me", { method: "PATCH", body: { monthlyBudget: amount } });
    haptic("success"); setUser(r.user); refresh();
  }

  return (
    <>
      <TitleMenu right={<Period month={month} onChange={setMonth} max={thisMonth()} />} />
      {s && s.budget == null ? (
        <Empty icon="percent" title="No monthly budget yet" text="Set one number for the month. Asteria shows what's left and a safe amount per day.">
          <div style={{ display: "flex", gap: 8, width: "100%", maxWidth: 300 }}>
            <input className="field" inputMode="decimal" placeholder={`Amount in ${ccy}`} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Monthly budget" />
            <button className="btn" onClick={setBudget} disabled={!amount}>Set</button>
          </div>
        </Empty>
      ) : s && <>
        <div className="card">
          <span className="card-k">Left to spend</span>
          <div className="row-between" style={{ marginTop: 2 }}>
            <span className={`big ${remaining! < 0 ? "neg" : ""}`}>{hide ? MASK : <Roll text={money(remaining!, ccy)} />}</span>
            <span className={`spill ${pace[1]}`}>{remaining! < 0 ? "Over budget" : pace[0]}</span>
          </div>
          <div className="bar"><i className={pace[1]} style={{ width: `${Math.min(100, used * 100)}%` }} />{current && <s style={{ left: `${gone * 100}%` }} />}</div>
          <div className="row-between" style={{ fontSize: 13.5, color: "var(--ink-3)" }}><span>{Math.round(used * 100)}% spent</span><span>{current ? `${daysLeft} days left` : "Month closed"}</span></div>
          <div className="hr" />
          <dl className="kv">
            <dt>Budget</dt><dd>{hide ? MASK : money(s.budget!, ccy)}</dd>
            <dt>Spent</dt><dd>{hide ? MASK : money(spent, ccy)}</dd>
            {safe != null && <><dt>Safe to spend</dt><dd>{hide ? MASK : money(safe, ccy)} <span className="muted" style={{ fontWeight: 400 }}>/ day</span></dd></>}
          </dl>
        </div>
        <span className="section-k">Categories</span>
        <div className="list">
          {cats.length === 0 && <div className="li"><span className="t"><small>No spending in this month yet.</small></span></div>}
          {cats.map((c) => {
            const p = c.budget ? c.spent / c.budget : null;
            const fast = p != null && p > gone + 0.15;
            return (
              <div key={c.id} className="li">
                <Ring pct={p ?? (spent ? c.spent / spent : 0)} color={p != null && p > 1 ? "var(--negative)" : slot(c.slot)}><span style={{ color: slot(c.slot) }}><Icon name={catIcon({ categoryIcon: c.icon })} /></span></Ring>
                <span className="t"><b>{c.name.split(" / ")[0]}</b><small className="num">{hide ? MASK : money(c.spent, ccy)}{c.budget ? ` of ${hide ? MASK : money(c.budget, ccy)}` : ""}</small></span>
                <span className="a">
                  {c.budget ? <><b>{hide ? MASK : money(Math.abs(c.budget - c.spent), ccy)}</b><small className={c.spent > c.budget || fast ? "neg" : ""}>{c.spent > c.budget ? "over" : fast ? "Too fast" : "left"}</small></>
                    : <><b>{Math.round((c.spent / (spent || 1)) * 100)}%</b><small>of spending</small></>}
                </span>
              </div>
            );
          })}
        </div>
      </>}
    </>
  );
}
