/**
 * Wallet: the cards as a stack, each showing its top strip like cards in a wallet, with a
 * collapsible summary above. Tapping a card opens its detail: the card, what's left or its
 * balance, the statement and due date, and that card's spending this month.
 */
import { useState } from "react";
import { motion } from "motion/react";
import { api, type Account, type Txn } from "../api.ts";
import { TitleMenu } from "../App.tsx";
import { Icon } from "../ui/Icon.tsx";
import { Glass } from "../ui/Glass.tsx";
import { haptic } from "../ui/haptics.ts";
import { billingCycle } from "../ui/WalletCard.tsx";
import { MatteCard } from "../ui/MatteCard.tsx";
import { Empty, MASK, Period, Roll, Sheet, money, thisMonth, toBaseMinor, useApp, useLoad } from "../ui/kit.tsx";
import { ByDay, daysTo, short, useRates } from "./shared.tsx";

const isCredit = (a: Account) => /credit/i.test(a.cardType ?? "");
const isDebit = (a: Account) => a.kind === "bank" || /debit|prepaid|forex/i.test(a.cardType ?? "");
const isCash = (a: Account) => a.kind === "cash" || a.kind === "wallet";

export function HeaderIcons() {
  const { hide, setHide, go } = useApp();
  return (
    <Glass className="ipill">
      <button onClick={() => { haptic("selection"); setHide(!hide); }} aria-label={hide ? "Show amounts" : "Hide amounts"} aria-pressed={hide}><Icon name={hide ? "eyeOff" : "eye"} /></button>
      <button onClick={() => go("settings")} aria-label="Settings"><Icon name="gear" /></button>
    </Glass>
  );
}

export function Wallet() {
  const { accounts, page, openCard, openAdd, hide, setHide, user } = useApp();
  const list = accounts.filter((a) => page === "credit" ? isCredit(a) : page === "debit" ? isDebit(a) : page === "cash" ? isCash(a) : true);
  const base = user.baseCurrency;
  const rates = useRates(base);
  const conv = (a: Account) => toBaseMinor(a.balanceMinor ?? 0, a.currency, base, rates);
  const have = list.filter((a) => a.balanceMinor != null && a.balanceMinor >= 0).reduce((s, a) => s + conv(a), 0);
  const owed = list.filter((a) => a.balanceMinor != null && a.balanceMinor < 0).reduce((s, a) => s - conv(a), 0);
  const credit = page === "credit";
  const headline = credit ? owed : have - owed;
  const dues = list.filter((a) => a.statementDay && a.dueDay).map((a) => billingCycle(a.statementDay!, a.dueDay).due!).filter(Boolean).sort((x, y) => +x - +y);
  const nextDue = dues[0];
  const dueIn = nextDue ? daysTo(nextDue) : null;
  return (
    <>
      <TitleMenu right={<HeaderIcons />} />
      {list.length === 0 ? (
        <Empty icon="card" title="No cards yet" text="Add a credit card, debit card, prepaid card or cash wallet to track balances and due dates.">
          <button className="btn" onClick={() => openAdd("card")}><Icon name="plus" />Add card</button>
        </Empty>
      ) : <>
        <section className="card sum">
          <div className="row-between">
            <span className="card-k">{credit ? "Owed on cards" : "Net balance"}</span>
            <button className="eye" onClick={() => { haptic("selection"); setHide(!hide); }} aria-label={hide ? "Show amounts" : "Hide amounts"}><Icon name={hide ? "eye" : "eyeOff"} /></button>
          </div>
          <div className="sum-v">
            <span className="big num">{hide ? MASK : <Roll text={money(headline, base)} />}</span>
            {credit && dueIn != null ? <span className={`spill ${dueIn <= 3 ? "crit" : dueIn <= 10 ? "warn" : "good"}`}>Due in {dueIn}d</span>
              : <span className="spill good">{list.length} {list.length === 1 ? "account" : "accounts"}</span>}
          </div>
          <dl className="kv sum-kv">
            {!credit && <><dt>Cash &amp; bank</dt><dd>{hide ? MASK : money(have, base)}</dd></>}
            <dt>{credit ? "Cards" : "Owed on cards"}</dt><dd>{credit ? list.length : hide ? MASK : money(owed, base)}</dd>
            {nextDue && <><dt>Next due</dt><dd>{short(nextDue)}</dd></>}
          </dl>
        </section>
        <div className="stack">
          {list.map((a, i) => (
            <motion.div key={a.id} className="stack-card" style={{ zIndex: i }} initial={{ opacity: 0, y: 48, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", visualDuration: 0.5, bounce: 0.15, delay: 0.04 + i * 0.05 }} whileTap={{ scale: 0.985 }}>
              <MatteCard account={a} hide={hide} onClick={() => { haptic("selection"); openCard(a); }} />
            </motion.div>
          ))}
        </div>
      </>}
    </>
  );
}

/** A card's own page, as a sheet: month, the card, remaining or balance, statement & due date, its spending. */
export function CardDetail({ account: a, onClose }: { account: Account; onClose: () => void }) {
  const { hide, user, version } = useApp();
  const [month, setMonth] = useState(thisMonth());
  const { data } = useLoad<{ transactions: Txn[] }>(`txns:${a.id}:${month}`, () => api(`/transactions?account=${a.id}&month=${month}`), [a.id, month, version]);
  const txns = data?.transactions ?? [];
  const spent = txns.filter((t) => t.type === "expense" && t.accountId === a.id).reduce((s, t) => s + (t.currency === a.currency ? t.amountMinor : 0), 0);
  const cycle = a.statementDay ? billingCycle(a.statementDay, a.dueDay) : null;
  const dueIn = cycle?.due ? daysTo(cycle.due) : null;
  const credit = isCredit(a);
  return (
    <Sheet onClose={onClose} title={<Period month={month} onChange={setMonth} max={thisMonth()} />}>
      <motion.div initial={{ scale: 0.94, y: 20, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} transition={{ type: "spring", visualDuration: 0.4, bounce: 0.2 }}>
        <MatteCard account={a} hide={hide} big />
      </motion.div>
      <div className="card">
        <span className="card-k">{credit ? "Available limit" : "Balance"}</span>
        <div className="row-between" style={{ marginTop: 2 }}>
          <span className="big">{a.balanceMinor == null ? "—" : hide ? MASK : <Roll text={money(a.balanceMinor, a.currency)} />}</span>
          {a.balanceAsOf && <span className="spill">{new Date(a.balanceAsOf).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>}
        </div>
        <div className="row-between" style={{ marginTop: 8, fontSize: 14 }}>
          <span><b className="num">{hide ? MASK : money(spent, a.currency)}</b> <span className="muted">spent in {new Date(`${month}-01T00:00:00`).toLocaleDateString("en-US", { month: "short" })}</span></span>
          <span className="muted">{txns.length} transaction{txns.length === 1 ? "" : "s"}</span>
        </div>
        {cycle && (
          <div className="inset row-between" style={{ marginTop: 12 }}>
            <span style={{ display: "grid" }}><span className="card-k">Statement</span><b>{short(cycle.start)} – {short(cycle.end)}</b></span>
            {cycle.due && <span style={{ display: "grid", justifyItems: "end", gap: 4 }}><b>Due {short(cycle.due)}</b>
              <span className={`spill ${dueIn! <= 3 ? "crit" : dueIn! <= 10 ? "warn" : "good"}`}>{dueIn}d left</span></span>}
          </div>
        )}
      </div>
      {txns.length ? <ByDay txns={txns} hide={hide} /> : <p className="muted" style={{ textAlign: "center", padding: 16 }}>Nothing on this card this month.</p>}
    </Sheet>
  );
}
