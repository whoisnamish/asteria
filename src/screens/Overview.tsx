/**
 * Overview: softly coloured tiles, each the one number that matters from a page, opening that page.
 */
import { api, type Txn } from "../api.ts";
import { TitleMenu } from "../App.tsx";
import { Icon } from "../ui/Icon.tsx";
import { billingCycle } from "../ui/WalletCard.tsx";
import { MASK, money, thisMonth, useApp, useLoad, type Page } from "../ui/kit.tsx";
import { HeaderIcons } from "./Wallet.tsx";
import { useNetWorth } from "./Assets.tsx";
import { daysTo, short } from "./shared.tsx";
import type { Summary } from "./Spending.tsx";

export function Overview() {
  const { hide, version, go, accounts } = useApp();
  const m = thisMonth();
  const s = useLoad<{ summary: Summary }>(`budget:${m}`, () => api(`/budget?month=${m}`), [version]).data?.summary;
  const t = useLoad<{ transactions: Txn[] }>(`txns:${m}`, () => api(`/transactions?month=${m}`), [version]).data?.transactions ?? [];
  const n = useNetWorth();
  const ccy = s?.currency ?? n.base;
  const moneyIn = t.filter((x) => x.type === "income" && x.currency === ccy).reduce((a, x) => a + x.amountMinor, 0);
  const top = s?.categories[0];
  const dues = accounts.filter((a) => a.statementDay && a.dueDay).map((a) => ({ a, due: billingCycle(a.statementDay!, a.dueDay).due! })).sort((x, y) => +x.due - +y.due);
  const next = dues[0];
  const days = s ? s.daysInMonth - s.daysElapsed + 1 : 0;
  const tiles: { page: Page; tint: string; icon: string; k: string; v: string; sub: string }[] = [
    { page: "budget", tint: "#2fd08a", icon: "percent", k: "Left to spend", v: s?.remaining != null ? money(s.remaining, ccy) : "No budget", sub: s?.remaining != null ? `${days} days left` : "Set one in Budget" },
    { page: "spending", tint: "#ff8a3d", icon: "basket", k: "Spent this month", v: money(s?.spent ?? 0, ccy), sub: `${s?.count ?? 0} transactions` },
    { page: "networth", tint: "#9d7bff", icon: "trend", k: "Net worth", v: money(n.total, n.base), sub: "Cash, cards & investments" },
    { page: "cards", tint: "#3d8bff", icon: "card", k: "Next due", v: next ? short(next.due) : "—", sub: next ? `${next.a.name} · ${daysTo(next.due)}d` : "No due dates set" },
    { page: "income", tint: "#ff6fa8", icon: "in", k: "Money in", v: money(moneyIn, ccy), sub: "This month" },
    { page: "spending", tint: "#f2b341", icon: "pie", k: "Top category", v: top ? top.name.split(" / ")[0] : "—", sub: top ? money(top.spent, ccy) : "Nothing yet" },
  ];
  return (
    <>
      <TitleMenu right={<HeaderIcons />} />
      <div className="tiles">
        {tiles.map((x, i) => (
          <button key={x.k} className="tile" style={{ ["--tint" as any]: x.tint, animationDelay: `${i * 40}ms` }} onClick={() => go(x.page)}>
            <span className="tile-ic"><Icon name={x.icon} /></span>
            <span className="tile-k">{x.k}</span>
            <b className="tile-v num">{hide && /\d/.test(x.v) && x.k !== "Next due" ? MASK : x.v}</b>
            <small className="tile-s">{hide && /\d/.test(x.sub) && x.k === "Top category" ? MASK : x.sub}</small>
          </button>
        ))}
      </div>
    </>
  );
}
