/** Pieces several screens share: a transaction row, day grouping, category colours. */
import { api, type Txn } from "../api.ts";
import { Icon } from "../ui/Icon.tsx";
import { MASK, money, toBaseMinor, useApp, useLoad } from "../ui/kit.tsx";

/** Live reference rates from the base currency (base → X). */
export function useRates(base: string | undefined) {
  return useLoad<{ rates: Record<string, number> }>(`fx:${base}`, () => (base ? api(`/fx/live?base=${base}&to=INR,USD,JPY,EUR,GBP,SGD,AUD,CAD,CHF,HKD,AED,THB,KRW,CNY`) : Promise.resolve({ rates: {} })), [base]).data?.rates ?? {};
}

/**
 * A month's money worked out from its transactions, every currency converted to the base with
 * live rates, so spending in another currency counts instead of silently showing as zero.
 */
export function useMonth(month: string) {
  const { user, version } = useApp();
  const base = user.baseCurrency;
  const t = useLoad<{ transactions: Txn[] }>(`txns:${month}`, () => api(`/transactions?month=${month}`), [month, version]).data?.transactions;
  const rates = useRates(base);
  const conv = (x: Txn) => toBaseMinor(x.amountMinor, x.currency, base, rates);
  const all = t ?? [];
  const exp = all.filter((x) => x.type === "expense" || x.type === "refund");
  const spent = exp.reduce((a, x) => a + (x.type === "refund" ? -1 : 1) * conv(x), 0);
  const cats = new Map<string, { key: string; name: string; slot: number | null; icon: string | null; spent: number }>();
  for (const x of exp) {
    const k = String(x.categoryId ?? "none");
    const c = cats.get(k) ?? { key: k, name: x.categoryName ?? "Uncategorised", slot: x.categorySlot, icon: x.categoryIcon, spent: 0 };
    c.spent += (x.type === "refund" ? -1 : 1) * conv(x); cats.set(k, c);
  }
  const moneyIn = all.filter((x) => x.type === "income").reduce((a, x) => a + conv(x), 0);
  return { loaded: !!t, txns: all, base, rates, conv, spent, count: exp.filter((x) => x.type === "expense").length, moneyIn,
    categories: [...cats.values()].filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent) };
}

export const slot = (n: number | null | undefined) => `var(--s${n ?? 0})`;
const ICON: Record<string, string> = { food: "cup", cup: "cup", groceries: "basket", basket: "basket", shopping: "bag", bag: "bag", transport: "car", car: "car", travel: "plane", plane: "plane", bills: "receipt", receipt: "receipt", health: "heart", heart: "heart", fun: "play", play: "play", home: "home", education: "book", book: "book", gift: "gift" };
export const catIcon = (t: { categoryIcon?: string | null; type?: string }) => (t.type === "income" ? "in" : t.type === "transfer" ? "swap" : ICON[t.categoryIcon ?? ""] ?? t.categoryIcon ?? "dots");

/** One transaction: category disc, merchant and where it was paid, amount. */
export function TxnRow({ t, hide }: { t: Txn; hide: boolean }) {
  const inflow = t.type === "income" || t.type === "refund";
  const where = t.type === "transfer" ? (t.transferName ? `To ${t.transferName}` : "Transfer") : t.accountName ?? (t.last4 ? `Card ${t.last4}` : t.paymentMethod ?? "Cash");
  return (
    <div className="li">
      <span className="ic" style={{ color: slot(t.categorySlot), background: `color-mix(in srgb, ${slot(t.categorySlot)} 18%, transparent)` }}><Icon name={catIcon(t)} /></span>
      <span className="t"><b>{t.merchant}</b><small>{where}{t.categoryName ? ` · ${t.categoryName.split(" / ")[0]}` : ""}</small></span>
      <span className="a"><b className={inflow ? "pos" : ""}>{hide ? MASK : `${inflow ? "+" : t.type === "transfer" ? "" : "−"}${money(t.amountMinor, t.currency)}`}</b>{t.time && <small>{t.time.slice(0, 5)}</small>}</span>
    </div>
  );
}

/** Transactions grouped under day headings ("Wed, Nov 4"). */
export function ByDay({ txns, hide }: { txns: Txn[]; hide: boolean }) {
  const days = new Map<string, Txn[]>();
  for (const t of txns) days.set(t.date, [...(days.get(t.date) ?? []), t]);
  return <>{[...days].map(([d, ts]) => (
    <div key={d} style={{ display: "grid", gap: 6 }}>
      <span className="day-k">{new Date(`${d}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</span>
      <div className="list">{ts.map((t) => <TxnRow key={t.id} t={t} hide={hide} />)}</div>
    </div>
  ))}</>;
}

/** Days from today to a date (whole days). */
export const daysTo = (d: Date) => Math.ceil((d.getTime() - new Date(new Date().toDateString()).getTime()) / 864e5);
export const short = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
