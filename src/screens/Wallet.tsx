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
import { WalletCard, billingCycle } from "../ui/WalletCard.tsx";
import { Empty, MASK, Period, Roll, Sheet, money, thisMonth, useApp, useLoad } from "../ui/kit.tsx";
import { ByDay, daysTo, short } from "./shared.tsx";

const isCredit = (a: Account) => /credit/i.test(a.cardType ?? "");
const isDebit = (a: Account) => a.kind === "bank" || /debit|prepaid|forex/i.test(a.cardType ?? "");
const isCash = (a: Account) => a.kind === "cash" || a.kind === "wallet";

export function HeaderIcons() {
  const { hide, setHide, go } = useApp();
  return (
    <div className="ipill">
      <button onClick={() => setHide(!hide)} aria-label={hide ? "Show amounts" : "Hide amounts"} aria-pressed={hide}><Icon name={hide ? "eyeOff" : "eye"} /></button>
      <button onClick={() => go("settings")} aria-label="Settings"><Icon name="gear" /></button>
    </div>
  );
}

export function Wallet() {
  const { accounts, page, openCard, openAdd, hide, user } = useApp();
  const [summary, setSummary] = useState(false);
  const list = accounts.filter((a) => page === "credit" ? isCredit(a) : page === "debit" ? isDebit(a) : page === "cash" ? isCash(a) : true);
  const withBal = list.filter((a) => a.balanceMinor != null);
  const byCcy = new Map<string, number>();
  for (const a of withBal) byCcy.set(a.currency, (byCcy.get(a.currency) ?? 0) + a.balanceMinor!);
  return (
    <>
      <TitleMenu right={<HeaderIcons />} />
      {list.length === 0 ? (
        <Empty icon="card" title="No cards yet" text="Add a credit card, debit card, prepaid card or cash wallet to track balances and due dates.">
          <button className="btn" onClick={() => openAdd("card")}><Icon name="plus" />Add card</button>
        </Empty>
      ) : <>
        <button className="card tight row-between" onClick={() => setSummary(!summary)} aria-expanded={summary} style={{ borderRadius: 18 }}>
          <span className="row-between" style={{ gap: 8, color: "var(--ink-2)" }}><Icon name={summary ? "eyeOff" : "eye"} />{summary ? "Hide summary" : "Show summary"}</span>
          <Icon name={summary ? "chevUp" : "chevDown"} />
        </button>
        {summary && (
          <motion.div className="card" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}>
            <span className="card-k">Balance across {withBal.length} of {list.length}</span>
            <dl className="kv" style={{ marginTop: 10 }}>
              {[...byCcy].map(([c, v]) => <div key={c} style={{ display: "contents" }}><dt>{c}</dt><dd>{hide ? MASK : money(v, c)}</dd></div>)}
              {byCcy.size === 0 && <><dt>No balances yet</dt><dd>—</dd></>}
            </dl>
          </motion.div>
        )}
        <div className="stack">
          {list.map((a, i) => (
            <motion.div key={a.id} className="stack-card" style={{ zIndex: i }} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", visualDuration: 0.45, bounce: 0.18, delay: i * 0.05 }} whileTap={{ scale: 0.98 }}>
              <WalletCard account={a} onClick={() => openCard(a)} holder={user.name} />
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
        <WalletCard account={a} holder={user.name} />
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
