/**
 * Adding things, as a sheet. A transaction starts with the bank text (paste it, see it sorted live,
 * add it), with manual entry one tap away. Income adds a source; a card shows itself as you type.
 */
import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { api, type Account } from "../api.ts";
import { CURRENCIES } from "../../shared/money.ts";
import { SAMPLE_MESSAGES } from "../../shared/sms.ts";
import { Icon } from "../ui/Icon.tsx";
import { haptic } from "../ui/haptics.ts";
import { MatteCard, faceOf } from "../ui/MatteCard.tsx";
import { Sheet, SheetDone, money, useApp } from "../ui/kit.tsx";

type Kind = "expense" | "manual" | "income" | "card";
const today = () => new Date().toISOString().slice(0, 10);

/** Each form hands the sheet its save and whether it can save yet; the sheet's ✓ runs it. */
type Bind = (save: () => Promise<void>, ready: boolean) => void;

export function AddSheet({ kind: start, onClose }: { kind: Kind; onClose: () => void }) {
  const [kind, setKind] = useState<Kind>(start);
  const [form, setForm] = useState<{ save: () => Promise<void>; ready: boolean }>({ save: async () => {}, ready: false });
  const [busy, setBusy] = useState(false);
  const bind: Bind = (save, ready) => setForm((f) => (f.save === save && f.ready === ready ? f : { save, ready }));
  const title = kind === "card" ? "Add card" : kind === "income" ? "Add income" : (
    <div className="seg mini" role="group" aria-label="How">
      <button aria-pressed={kind === "expense"} onClick={() => { haptic("selection"); setKind("expense"); }}><Icon name="chat" />Bank text</button>
      <button aria-pressed={kind === "manual"} onClick={() => { haptic("selection"); setKind("manual"); }}><Icon name="pencil" />By hand</button>
    </div>
  );
  const done = async () => { setBusy(true); try { await form.save(); } finally { setBusy(false); } };
  return (
    <Sheet title={title} onClose={onClose} action={<SheetDone onClick={done} disabled={!form.ready || busy} />}>
      {kind === "expense" && <FromText bind={bind} onDone={onClose} onManual={() => setKind("manual")} />}
      {kind === "manual" && <Manual bind={bind} onDone={onClose} />}
      {kind === "income" && <IncomeForm bind={bind} onDone={onClose} />}
      {kind === "card" && <CardForm bind={bind} onDone={onClose} />}
    </Sheet>
  );
}

function FromText({ bind, onDone, onManual }: { bind: Bind; onDone: () => void; onManual: () => void }) {
  const { refresh } = useApp();
  const [text, setText] = useState("");
  const [items, setItems] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!text.trim()) { setItems(null); return; }
    const t = setTimeout(() => api("/sms/preview", { body: { text } }).then((r) => { setItems(r.items); setError(""); }).catch((e) => setError(e.message)), 300);
    return () => clearTimeout(t);
  }, [text]);
  const fresh = (items ?? []).filter((i) => i.status === "new" || i.status === "balance");
  const save = useCallback(async () => {
    try { await api("/sms/import", { body: { text } }); haptic("success"); refresh(); onDone(); }
    catch (e: any) { haptic("error"); setError(e.message); }
  }, [text, refresh, onDone]);
  useEffect(() => bind(save, fresh.length > 0), [bind, save, fresh.length]);
  return <>
    <textarea className="field" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a bank text. Asteria reads the amount, the place and the card." aria-label="Bank message" />
    <div className="row-between">
      <button className="btn dashed" onClick={() => setText(SAMPLE_MESSAGES.join("\n"))}><Icon name="plus" />Example</button>
      <button className="btn dashed" onClick={onManual}><Icon name="pencil" />Enter by hand</button>
    </div>
    {items && items.length > 0 && (
      <div className="list">
        {items.map((it, i) => (
          <motion.div key={i} className="li" initial={{ opacity: 0, y: 8 }} animate={{ opacity: it.status === "new" || it.status === "balance" ? 1 : 0.5, y: 0 }} transition={{ type: "spring", visualDuration: 0.3, bounce: 0, delay: i * 0.05 }}>
            <span className="ic"><Icon name={it.status === "duplicate" ? "repeat" : it.parsed.class === "transaction" ? "check" : "info"} /></span>
            <span className="t"><b>{it.parsed.merchant?.name ?? (it.parsed.class === "balance" ? "Balance update" : "Not a transaction")}</b><small>{(it.category ?? it.reason ?? "").split(" / ")[0]}{it.account ? ` · ${it.account}` : ""}</small></span>
            {it.parsed.amountMinor != null && <span className="a"><b>{money(it.parsed.amountMinor, it.parsed.currency)}</b><small>{it.status === "new" ? "Ready" : it.status === "duplicate" ? "Already added" : it.status}</small></span>}
          </motion.div>
        ))}
      </div>
    )}
    <p className="hint">{fresh.length ? `Tap ✓ to add ${fresh.length} ${fresh.length === 1 ? "transaction" : "transactions"}.` : "Paste one or more texts. Each is read as you paste."}</p>
    {error && <p className="neg hint">{error}</p>}
  </>;
}

/** A pill that opens a native picker: icon, the chosen value, a chevron. */
function Pick({ icon, label, value, children, onChange, type }: { icon: string; label: string; value: string; children?: React.ReactNode; onChange: (v: string) => void; type?: "date" }) {
  const shown = type === "date" ? (value === today() ? "Today" : new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })) : label;
  return (
    <label className="pick">
      <Icon name={icon} /><span>{shown}</span><Icon name="chevDown" />
      {type === "date" ? <input type="date" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Date" />
        : <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>{children}</select>}
    </label>
  );
}

function Manual({ bind, onDone }: { bind: Bind; onDone: () => void }) {
  const { refresh, user, accounts, categories } = useApp();
  const [f, setF] = useState({ type: "expense", amount: "", merchant: "", currency: user.baseCurrency, accountId: "", categoryId: "", date: today() });
  const [error, setError] = useState("");
  const save = useCallback(async () => {
    setError("");
    try {
      await api("/transactions", { body: { type: f.type, amount: f.amount, currency: f.currency, merchant: f.merchant, date: f.date, accountId: f.accountId ? Number(f.accountId) : null, ...(f.categoryId ? { categoryId: Number(f.categoryId) } : {}) } });
      haptic("success"); refresh(); onDone();
    } catch (e: any) { haptic("error"); setError(e.message); }
  }, [f, refresh, onDone]);
  useEffect(() => bind(save, !!f.amount && !!f.merchant), [bind, save, f.amount, f.merchant]);
  const acct = accounts.find((a) => String(a.id) === f.accountId);
  const cat = categories.find((c) => String(c.id) === f.categoryId);
  return <>
    <div className="seg" role="group" aria-label="Type">
      {(["expense", "income", "refund"] as const).map((t) => <button key={t} aria-pressed={f.type === t} onClick={() => { haptic("selection"); setF({ ...f, type: t }); }}>{t === "expense" ? "Spent" : t === "income" ? "Money in" : "Refund"}</button>)}
    </div>
    <div className="amount">
      <input inputMode="decimal" placeholder="0" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, "") })} aria-label="Amount" autoFocus />
      <label className="pick small"><span>{f.currency}</span><Icon name="chevDown" />
        <select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })} aria-label="Currency">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
    </div>
    <input className="note-field" placeholder={f.type === "income" ? "Who paid you" : "Where, e.g. Lawson"} value={f.merchant} onChange={(e) => setF({ ...f, merchant: e.target.value })} aria-label="Merchant" />
    <div className="picks">
      <Pick icon="calendar" label="Date" type="date" value={f.date} onChange={(v) => setF({ ...f, date: v })} />
      <Pick icon="card" label={acct ? acct.name : "Paid with"} value={f.accountId} onChange={(v) => setF({ ...f, accountId: v })}>
        <option value="">Not set</option>{accounts.map((a: Account) => <option key={a.id} value={a.id}>{a.name}{a.last4 ? ` ••${a.last4}` : ""}</option>)}
      </Pick>
      {f.type !== "income" && <Pick icon="grid" label={cat ? cat.name.split(" / ")[0] : "Auto category"} value={f.categoryId} onChange={(v) => setF({ ...f, categoryId: v })}>
        <option value="">Let Asteria decide</option>{categories.filter((c) => c.kind === "expense").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Pick>}
    </div>
    {error && <p className="neg hint">{error}</p>}
  </>;
}

function IncomeForm({ bind, onDone }: { bind: Bind; onDone: () => void }) {
  const { refresh, user } = useApp();
  const [f, setF] = useState({ kind: "scholarship", name: "", amount: "", currency: user.baseCurrency, recurrence: "monthly", firstDate: today() });
  const [error, setError] = useState("");
  const save = useCallback(async () => {
    try { await api("/income/sources", { body: { ...f, occurrences: f.recurrence === "none" ? 1 : 12 } }); haptic("success"); refresh(); onDone(); }
    catch (e: any) { haptic("error"); setError(e.message); }
  }, [f, refresh, onDone]);
  useEffect(() => bind(save, !!f.name && !!f.amount), [bind, save, f.name, f.amount]);
  return <>
    <div className="amount">
      <input inputMode="decimal" placeholder="0" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, "") })} aria-label="Amount each time" autoFocus />
      <small>each time</small>
    </div>
    <div className="chips wrap">
      {[["scholarship", "Scholarship"], ["allowance", "Family"], ["salary", "Salary"], ["part-time", "Part-time"], ["other", "Other"]].map(([k, l]) =>
        <button key={k} className="chip" aria-pressed={f.kind === k} onClick={() => { haptic("selection"); setF({ ...f, kind: k }); }}>{l}</button>)}
    </div>
    <div className="form">
      <label><span>Name</span><input placeholder="MEXT scholarship" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label><span>Currency</span><select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label><span>Repeat</span><select value={f.recurrence} onChange={(e) => setF({ ...f, recurrence: e.target.value })}><option value="monthly">Every month</option><option value="none">Once</option></select></label>
      <label><span>First payment</span><input type="date" value={f.firstDate} onChange={(e) => setF({ ...f, firstDate: e.target.value })} /></label>
    </div>
    {error && <p className="neg hint">{error}</p>}
  </>;
}

const FINISHES: [string, string][] = [["graphite", "Graphite"], ["ocean", "Ocean"], ["mint", "Forest"], ["ember", "Copper"], ["plum", "Plum"], ["sand", "Sand"]];
const KINDS = [["Credit Card", "Credit"], ["Debit Card", "Debit"], ["Forex Prepaid Card", "Prepaid"], ["bank", "Bank"], ["cash", "Cash"]];

function CardForm({ bind, onDone }: { bind: Bind; onDone: () => void }) {
  const { refresh, user, hide } = useApp();
  const [f, setF] = useState({ bank: "", product: "", kind: "Credit Card", last4: "", currency: user.baseCurrency, theme: "graphite", balance: "", statementDay: "", dueDay: "" });
  const [error, setError] = useState("");
  const isBank = f.kind === "bank", isCash = f.kind === "cash";
  const name = isCash ? `Cash ${f.currency}` : f.product || (isBank ? "Account" : f.kind.replace(" Card", ""));
  const draft = { id: 0, kind: isCash ? "cash" : isBank ? "bank" : "card", bank: isCash ? null : f.bank || "Bank", name, cardType: isBank || isCash ? null : f.kind, last4: f.last4 || null, currency: f.currency, theme: f.theme,
    balanceMinor: f.balance ? Math.round(Number(f.balance) * 100) * (f.kind === "Credit Card" ? -1 : 1) : null } as unknown as Account;
  const save = useCallback(async () => {
    try {
      await api("/accounts", { body: { kind: draft.kind, bank: isCash ? null : f.bank, cardType: draft.cardType, name,
        last4: f.last4 || null, currency: f.currency, theme: f.theme, balance: f.balance ? (f.kind === "Credit Card" ? `-${f.balance}` : f.balance) : null, statementDay: f.statementDay ? Number(f.statementDay) : null, dueDay: f.dueDay ? Number(f.dueDay) : null } });
      haptic("success"); refresh(); onDone();
    } catch (e: any) { haptic("error"); setError(e.message); }
  }, [f, name, isCash, draft.kind, draft.cardType, refresh, onDone]);
  useEffect(() => bind(save, isCash || (!!f.bank && (isBank || f.last4.length === 4))), [bind, save, isCash, isBank, f.bank, f.last4]);
  return <>
    <motion.div key={f.theme} initial={{ scale: 0.96, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", visualDuration: 0.35, bounce: 0.2 }} style={{ width: "min(100%, 330px)", justifySelf: "center" }}>
      <MatteCard account={draft} hide={hide} />
    </motion.div>
    <div className="swatches" role="group" aria-label="Colour">
      {FINISHES.map(([id, l]) => <button key={id} aria-label={l} aria-pressed={f.theme === id} onClick={() => { haptic("selection"); setF({ ...f, theme: id }); }} style={{ ["--sw" as string]: `linear-gradient(165deg, ${faceOf(id)[0]}, ${faceOf(id)[1]})` }} />)}
    </div>
    <div className="seg" role="group" aria-label="Kind">{KINDS.map(([k, l]) => <button key={k} aria-pressed={f.kind === k} onClick={() => { haptic("selection"); setF({ ...f, kind: k }); }}>{l}</button>)}</div>
    <div className="form">
      {!isCash && <label><span>Bank</span><input placeholder="HDFC" value={f.bank} onChange={(e) => setF({ ...f, bank: e.target.value })} /></label>}
      {!isCash && <label><span>Product name</span><input placeholder={isBank ? "Savings" : "Regalia Gold"} value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })} /></label>}
      {!isCash && !isBank && <label><span>Last 4 digits</span><input inputMode="numeric" maxLength={4} placeholder="1234" value={f.last4} onChange={(e) => setF({ ...f, last4: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></label>}
    </div>
    <div className="form">
      <label><span>Currency</span><select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label><span>{f.kind === "Credit Card" ? "Amount owed" : "Balance"}</span><input inputMode="decimal" placeholder="0" value={f.balance} onChange={(e) => setF({ ...f, balance: e.target.value.replace(/[^\d.]/g, "") })} /></label>
      {f.kind === "Credit Card" && <label><span>Statement day</span><input inputMode="numeric" placeholder="12" value={f.statementDay} onChange={(e) => setF({ ...f, statementDay: e.target.value.replace(/\D/g, "").slice(0, 2) })} /></label>}
      {f.kind === "Credit Card" && <label><span>Due day</span><input inputMode="numeric" placeholder="2" value={f.dueDay} onChange={(e) => setF({ ...f, dueDay: e.target.value.replace(/\D/g, "").slice(0, 2) })} /></label>}
    </div>
    {error && <p className="neg hint">{error}</p>}
  </>;
}
