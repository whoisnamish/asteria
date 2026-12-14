/**
 * Net Worth: one number, what it's made of, and each group (cash & bank, prepaid & forex cards,
 * investments) as a coloured band with its total. Portfolio: holdings with today's move.
 */
import { useState } from "react";
import { api, type Account } from "../api.ts";
import { TitleMenu } from "../App.tsx";
import { Icon } from "../ui/Icon.tsx";
import { HeaderIcons } from "./Wallet.tsx";
import { Empty, MASK, Roll, money, toBaseMinor, useApp, useLoad } from "../ui/kit.tsx";
import { toMinor } from "../../shared/money.ts";

interface Holding { id: number; symbol: string; name: string; quantity: number; price: number | null; value: number | null; dayChangePct: number | null; gain: number | null; gainPct: number | null; currency: string }
interface Portfolio { hasKey: boolean; holdings: Holding[]; totals: { currency: string; value: number; day: number; gain?: number }[] }
const major = (v: number, ccy: string) => toMinor(String(Math.round(v * 100) / 100), ccy) ?? 0;

/** Converts each account's balance into the base currency at live rates. */
export function useNetWorth() {
  const { accounts, user, version } = useApp();
  const base = user.baseCurrency;
  const rates = useLoad<{ rates: Record<string, number> }>(`fx:${base}`, () => api(`/fx/live?base=${base}&to=INR,USD,JPY,EUR,GBP,SGD`), [base]).data?.rates ?? {};
  const port = useLoad<Portfolio>("portfolio", () => api("/portfolio?range=1M"), [version]).data;
  const conv = (minor: number, ccy: string) => toBaseMinor(minor, ccy, base, rates);
  const held = accounts.filter((a) => a.balanceMinor != null && !/credit/i.test(a.cardType ?? ""));
  const group = (f: (a: Account) => boolean) => held.filter(f);
  const cash = group((a) => a.kind === "bank" || a.kind === "cash" || a.kind === "wallet");
  const cards = group((a) => a.kind === "card");
  const inv = (port?.totals ?? []).reduce((s, t) => s + conv(major(t.value, t.currency), t.currency), 0);
  const sum = (as: Account[]) => as.reduce((s, a) => s + conv(a.balanceMinor!, a.currency), 0);
  return { base, cash, cards, port, inv, cashTotal: sum(cash), cardTotal: sum(cards), total: sum(cash) + sum(cards) + inv };
}

export function NetWorth() {
  const { hide, openCard, go } = useApp();
  const n = useNetWorth();
  const [filter, setFilter] = useState<"all" | "liquid" | "invest">("all");
  const bands = [
    { k: "liquid", label: "Cash & bank", sub: `Liquid · ${n.cash.length}`, icon: "home", color: "#6e5ce6", v: n.cashTotal, items: n.cash },
    { k: "liquid", label: "Prepaid & forex cards", sub: `Liquid · ${n.cards.length}`, icon: "card", color: "#3d7fd6", v: n.cardTotal, items: n.cards },
    { k: "invest", label: "Investments", sub: `${n.port?.holdings.length ?? 0} holdings`, icon: "trend", color: "#2f9e6e", v: n.inv, items: [] as Account[] },
  ].filter((b) => filter === "all" || b.k === filter);
  return (
    <>
      <TitleMenu right={<HeaderIcons />} />
      <div className="card">
        <span className="card-k">Net Worth</span>
        <div className="big">{hide ? MASK : <Roll text={money(n.total, n.base)} />}</div>
        <div className="hr" />
        <dl className="kv">
          <dt>Liquid assets</dt><dd>{hide ? MASK : money(n.cashTotal + n.cardTotal, n.base)}</dd>
          <dt>Investments</dt><dd>{hide ? MASK : money(n.inv, n.base)}</dd>
          <dt>Credit cards</dt><dd className="muted" style={{ fontWeight: 400 }}>not counted</dd>
        </dl>
      </div>
      <div className="chips" role="group" aria-label="Show">
        {([["all", `All · ${n.cash.length + n.cards.length + (n.port?.holdings.length ? 1 : 0)}`], ["liquid", `Liquid · ${n.cash.length + n.cards.length}`], ["invest", `Investments · ${n.port?.holdings.length ?? 0}`]] as const).map(([k, l]) =>
          <button key={k} className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}
      </div>
      <div className="bands">
        {bands.map((b) => (
          <button key={b.label} className="band" style={{ ["--band" as any]: b.color }} onClick={() => (b.items[0] ? openCard(b.items[0]) : go("portfolio"))}>
            <span className="ic"><Icon name={b.icon} /></span>
            <span className="t"><b>{b.label}</b><small>{b.sub}</small></span>
            <span className="a"><b>{hide ? MASK : money(b.v, n.base)}</b>{n.total > 0 && <small>{Math.round((b.v / n.total) * 100)}%</small>}</span>
          </button>
        ))}
      </div>
      {n.cash.length + n.cards.length > 0 && <>
        <span className="section-k">Accounts</span>
        <div className="list">
          {[...n.cash, ...n.cards].map((a) => (
            <button key={a.id} className="li" onClick={() => openCard(a)}>
              <span className="ic"><Icon name={a.kind === "card" ? "card" : "home"} /></span>
              <span className="t"><b>{a.name}</b><small>{a.cardType ?? (a.kind === "bank" ? "Bank account" : "Cash")}{a.last4 ? ` · ${a.last4}` : ""}</small></span>
              <span className="a"><b>{hide ? MASK : money(a.balanceMinor!, a.currency)}</b><small>{a.currency}</small></span>
              <Icon name="chevron" className="chev" />
            </button>
          ))}
        </div>
      </>}
    </>
  );
}

export function Portfolio() {
  const { hide } = useApp();
  const n = useNetWorth();
  const p = n.port;
  const t = p?.totals[0];
  return (
    <>
      <TitleMenu />
      {p && !p.holdings.length ? <Empty icon="trend" title="No holdings yet" text="Holdings synced from Groww show here with live prices and today's move." /> : p && <>
        <div className="card">
          <span className="card-k">Portfolio</span>
          <div className="row-between"><span className="big">{hide || !t ? MASK : money(major(t.value, t.currency), t.currency)}</span>
            {t && <span className={`spill ${t.day >= 0 ? "good" : "crit"}`}>{t.day >= 0 ? "↑" : "↓"} {money(major(Math.abs(t.day), t.currency), t.currency)} today</span>}</div>
        </div>
        <div className="list">
          {p.holdings.map((h) => (
            <div key={h.id} className="li">
              <span className="ic" style={{ fontWeight: 700, fontSize: 12 }}>{h.symbol.slice(0, 3)}</span>
              <span className="t"><b>{h.symbol}</b><small>{h.name}</small></span>
              <span className="a"><b>{hide || h.value == null ? (h.value == null ? "—" : MASK) : money(major(h.value, h.currency), h.currency)}</b>
                {h.dayChangePct != null && <small className={h.dayChangePct >= 0 ? "pos" : "neg"}>{h.dayChangePct >= 0 ? "+" : ""}{h.dayChangePct.toFixed(2)}%</small>}</span>
            </div>
          ))}
        </div>
      </>}
    </>
  );
}
