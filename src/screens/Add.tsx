/**
 * Adding things, as a sheet. A transaction starts with the bank text (paste it, see it sorted live,
 * add it), with manual entry one tap away. Income adds a source; a card shows itself as you type.
 */
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { api, type Account } from "../api.ts";
import { CURRENCIES } from "../../shared/money.ts";
import { SAMPLE_MESSAGES } from "../../shared/sms.ts";
import { Icon } from "../ui/Icon.tsx";
import { haptic } from "../ui/haptics.ts";
import { WalletCard } from "../ui/WalletCard.tsx";
import { Sheet, money, useApp } from "../ui/kit.tsx";

type Kind = "expense" | "manual" | "income" | "card";
const today = () => new Date().toISOString().slice(0, 10);

export function AddSheet({ kind: start, onClose }: { kind: Kind; onClose: () => void }) {
  const [kind, setKind] = useState<Kind>(start);
  const title = kind === "card" ? "Add card" : kind === "income" ? "Add income" : "Add transaction";
  return (
    <Sheet title={title} onClose={onClose}>
      {(kind === "expense" || kind === "manual") && (
        <div className="seg" role="group" aria-label="How" style={{ justifySelf: "start" }}>
          <button aria-pressed={kind === "expense"} onClick={() => setKind("expense")}>Bank text</button>
          <button aria-pressed={kind === "manual"} onClick={() => setKind("manual")}>Manual</button>
        </div>
      )}
      {kind === "expense" && <FromText onDone={onClose} onManual={() => setKind("manual")} />}
      {kind === "manual" && <Manual onDone={onClose} />}
      {kind === "income" && <IncomeForm onDone={onClose} />}
      {kind === "card" && <CardForm onDone={onClose} />}
    </Sheet>
  );
}

function FromText({ onDone, onManual }: { onDone: () => void; onManual: () => void }) {
  const { refresh } = useApp();
  const [text, setText] = useState("");
  const [items, setItems] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!text.trim()) { setItems(null); return; }
    const t = setTimeout(() => api("/sms/preview", { body: { text } }).then((r) => { setItems(r.items); setError(""); }).catch((e) => setError(e.message)), 300);
    return () => clearTimeout(t);
  }, [text]);
  const fresh = (items ?? []).filter((i) => i.status === "new" || i.status === "balance");
  async function run() {
    setBusy(true);
    try { await api("/sms/import", { body: { text } }); haptic("success"); refresh(); onDone(); }
    catch (e: any) { haptic("error"); setError(e.message); } finally { setBusy(false); }
  }
  return <>
    <textarea className="field" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a bank SMS. Asteria reads the amount, place and card." aria-label="Bank message" />
    <div className="row-between">
      <button className="muted" style={{ fontSize: 14 }} onClick={() => setText(SAMPLE_MESSAGES.join("\n"))}>Use an example</button>
      <button className="muted" style={{ fontSize: 14 }} onClick={onManual}>No text? Enter it by hand</button>
    </div>
    {items && items.length > 0 && (
      <div className="list">
        {items.map((it, i) => (
          <motion.div key={i} className="li" initial={{ opacity: 0, y: 8 }} animate={{ opacity: it.status === "new" || it.status === "balance" ? 1 : 0.5, y: 0 }} transition={{ duration: 0.25, delay: i * 0.05 }}>
            <span className="ic"><Icon name={it.status === "duplicate" ? "repeat" : it.parsed.class === "transaction" ? "check" : "info"} /></span>
            <span className="t"><b>{it.parsed.merchant?.name ?? (it.parsed.class === "balance" ? "Balance update" : "Not a transaction")}</b><small>{(it.category ?? it.reason ?? "").split(" / ")[0]}{it.account ? ` · ${it.account}` : ""}</small></span>
            {it.parsed.amountMinor != null && <span className="a"><b>{money(it.parsed.amountMinor, it.parsed.currency)}</b><small>{it.status}</small></span>}
          </motion.div>
        ))}
      </div>
    )}
    {error && <p className="neg" style={{ fontSize: 14 }}>{error}</p>}
    <button className="btn block" disabled={busy || !fresh.length} onClick={run}>{fresh.length ? `Add ${fresh.length}` : "Paste a message to add it"}</button>
  </>;
}

function Manual({ onDone }: { onDone: () => void }) {
  const { refresh, user, accounts, categories } = useApp();
  const [f, setF] = useState({ type: "expense", amount: "", merchant: "", currency: user.baseCurrency, accountId: "", categoryId: "", date: today() });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setBusy(true); setError("");
    try {
      await api("/transactions", { body: { type: f.type, amount: f.amount, currency: f.currency, merchant: f.merchant, date: f.date, accountId: f.accountId ? Number(f.accountId) : null, ...(f.categoryId ? { categoryId: Number(f.categoryId) } : {}) } });
      haptic("success"); refresh(); onDone();
    } catch (e: any) { haptic("error"); setError(e.message); } finally { setBusy(false); }
  }
  return <>
    <div className="seg" role="group" aria-label="Type">
      {(["expense", "income", "refund"] as const).map((t) => <button key={t} aria-pressed={f.type === t} onClick={() => setF({ ...f, type: t })}>{t === "expense" ? "Spent" : t === "income" ? "Money in" : "Refund"}</button>)}
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 96px", gap: 8 }}>
      <input className="field" style={{ height: 64, fontSize: 30, fontWeight: 700 }} inputMode="decimal" placeholder="0" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, "") })} aria-label="Amount" autoFocus />
      <select className="field" style={{ height: 64 }} value={f.currency} onChange={set("currency")} aria-label="Currency">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
    </div>
    <input className="field" placeholder={f.type === "income" ? "From" : "Where"} value={f.merchant} onChange={set("merchant")} aria-label="Merchant" />
    <select className="field" value={f.accountId} onChange={set("accountId")} aria-label="Card or account"><option value="">Paid with… (optional)</option>{accounts.map((a: Account) => <option key={a.id} value={a.id}>{a.name}{a.last4 ? ` ••${a.last4}` : ""}</option>)}</select>
    {f.type !== "income" && <select className="field" value={f.categoryId} onChange={set("categoryId")} aria-label="Category"><option value="">Category: let Asteria decide</option>{categories.filter((c) => c.kind === "expense").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
    <input className="field" type="date" value={f.date} onChange={set("date")} aria-label="Date" />
    {error && <p className="neg" style={{ fontSize: 14 }}>{error}</p>}
    <button className="btn block" disabled={busy || !f.amount || !f.merchant} onClick={save}>Add</button>
  </>;
}

function IncomeForm({ onDone }: { onDone: () => void }) {
  const { refresh, user } = useApp();
  const [f, setF] = useState({ kind: "scholarship", name: "", amount: "", currency: user.baseCurrency, recurrence: "monthly", firstDate: today() });
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  async function save() {
    try { await api("/income/sources", { body: { ...f, occurrences: f.recurrence === "none" ? 1 : 12 } }); haptic("success"); refresh(); onDone(); }
    catch (e: any) { haptic("error"); setError(e.message); }
  }
  return <>
    <div className="chips" style={{ margin: 0, padding: 0, flexWrap: "wrap" }}>
      {[["scholarship", "Scholarship"], ["allowance", "Family"], ["salary", "Salary"], ["part-time", "Part-time"], ["other", "Other"]].map(([k, l]) =>
        <button key={k} className="chip" aria-pressed={f.kind === k} onClick={() => setF({ ...f, kind: k })}>{l}</button>)}
    </div>
    <input className="field" placeholder="Name, e.g. MEXT scholarship" value={f.name} onChange={set("name")} aria-label="Name" />
    <div style={{ display: "grid", gridTemplateColumns: "1fr 96px", gap: 8 }}>
      <input className="field" inputMode="decimal" placeholder="Amount each time" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, "") })} aria-label="Amount" />
      <select className="field" value={f.currency} onChange={set("currency")} aria-label="Currency">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
    </div>
    <select className="field" value={f.recurrence} onChange={set("recurrence")} aria-label="How often"><option value="monthly">Every month</option><option value="none">Once</option></select>
    <input className="field" type="date" value={f.firstDate} onChange={set("firstDate")} aria-label="First payment" />
    {error && <p className="neg" style={{ fontSize: 14 }}>{error}</p>}
    <button className="btn block" disabled={!f.name || !f.amount} onClick={save}>Add income</button>
  </>;
}

const FINISHES: [string, string, string][] = [["graphite", "Platinum", "#3a4a48"], ["ocean", "Frost", "#8fb2c6"], ["mint", "Mint", "#5cc48c"], ["ember", "Copper", "#b8622f"], ["plum", "Signature", "#6a2f55"], ["sand", "Gold", "#d4ac4e"]];
const KINDS = [["Credit Card", "Credit"], ["Debit Card", "Debit"], ["Forex Prepaid Card", "Prepaid"], ["bank", "Bank"], ["cash", "Cash"]];

function CardForm({ onDone }: { onDone: () => void }) {
  const { refresh, user } = useApp();
  const [f, setF] = useState({ bank: "", kind: "Credit Card", last4: "", currency: user.baseCurrency, theme: "graphite", balance: "", statementDay: "", dueDay: "" });
  const [error, setError] = useState("");
  const isBank = f.kind === "bank", isCash = f.kind === "cash";
  const draft = { id: 0, kind: isCash ? "cash" : isBank ? "bank" : "card", bank: f.bank || "Your bank", name: f.bank || "Your card", cardType: isBank || isCash ? null : f.kind, last4: f.last4 || "0000", currency: f.currency, theme: f.theme, balanceMinor: null } as unknown as Account;
  async function save() {
    try {
      await api("/accounts", { body: { kind: draft.kind, bank: isCash ? null : f.bank, cardType: draft.cardType, name: isCash ? `Cash ${f.currency}` : isBank ? `${f.bank} account` : `${f.bank} ${f.kind}`,
        last4: f.last4 || null, currency: f.currency, theme: f.theme, balance: f.balance || null, statementDay: f.statementDay ? Number(f.statementDay) : null, dueDay: f.dueDay ? Number(f.dueDay) : null } });
      haptic("success"); refresh(); onDone();
    } catch (e: any) { haptic("error"); setError(e.message); }
  }
  return <>
    <motion.div key={f.theme} initial={{ rotateY: -14, scale: 0.97 }} animate={{ rotateY: 0, scale: 1 }} transition={{ type: "spring", visualDuration: 0.4, bounce: 0.2 }} style={{ width: "min(100%, 340px)", justifySelf: "center", perspective: 800 }}>
      <WalletCard account={draft} holder={user.name} />
    </motion.div>
    <div className="chips" style={{ margin: 0, padding: 0, flexWrap: "wrap" }}>{KINDS.map(([k, l]) => <button key={k} className="chip" aria-pressed={f.kind === k} onClick={() => setF({ ...f, kind: k })}>{l}</button>)}</div>
    {!isCash && <input className="field" placeholder="Bank, e.g. Axis Bank" value={f.bank} onChange={(e) => setF({ ...f, bank: e.target.value })} aria-label="Bank" />}
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 96px", gap: 8 }}>
      {!isCash && <input className="field" inputMode="numeric" maxLength={4} placeholder="Last 4" value={f.last4} onChange={(e) => setF({ ...f, last4: e.target.value.replace(/\D/g, "").slice(0, 4) })} aria-label="Last four digits" />}
      <input className="field" inputMode="decimal" placeholder="Balance" value={f.balance} onChange={(e) => setF({ ...f, balance: e.target.value.replace(/[^\d.]/g, "") })} aria-label="Balance" style={isCash ? { gridColumn: "span 2" } : undefined} />
      <select className="field" value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })} aria-label="Currency">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
    </div>
    {f.kind === "Credit Card" && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
      <input className="field" inputMode="numeric" placeholder="Statement day" value={f.statementDay} onChange={(e) => setF({ ...f, statementDay: e.target.value.replace(/\D/g, "").slice(0, 2) })} aria-label="Statement day" />
      <input className="field" inputMode="numeric" placeholder="Due day" value={f.dueDay} onChange={(e) => setF({ ...f, dueDay: e.target.value.replace(/\D/g, "").slice(0, 2) })} aria-label="Due day" />
    </div>}
    <div className="chips" style={{ margin: 0, padding: 0, flexWrap: "wrap" }}>{FINISHES.map(([id, l, c]) => <button key={id} className="chip" aria-pressed={f.theme === id} onClick={() => setF({ ...f, theme: id })}><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: 5, background: c, marginRight: 6 }} />{l}</button>)}</div>
    {error && <p className="neg" style={{ fontSize: 14 }}>{error}</p>}
    <button className="btn block" disabled={!isCash && (!f.bank || (!isBank && f.last4.length !== 4))} onClick={save}>Add {isCash ? "cash" : isBank ? "account" : "card"}</button>
  </>;
}
