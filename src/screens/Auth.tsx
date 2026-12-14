import { useState } from "react";
import { motion } from "motion/react";
import { api, type User } from "../api.ts";
import { CURRENCIES } from "../../shared/money.ts";
import { LogoMark } from "../ui/Logo.tsx";
import { haptic } from "../ui/haptics.ts";

/** Sign in / create account: the brand, a two-tone line, and the form. */
export function Auth({ onDone }: { onDone: (u: User) => void }) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [f, setF] = useState({ name: "", email: "", password: "", baseCurrency: "JPY" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try { const r = await api(`/auth/${mode}`, { body: f }); haptic("success"); onDone(r.user); }
    catch (err: any) { haptic("error"); setError(err.message); } finally { setBusy(false); }
  }
  return (
    <main className="page" style={{ minHeight: "100dvh", alignContent: "center", maxWidth: 420, paddingBottom: 40 }}>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }} style={{ display: "grid", gap: 14, justifyItems: "start" }}>
        <LogoMark size={56} />
        <h1 style={{ font: "700 36px/1.05 var(--font)", letterSpacing: "-0.03em" }}>Every card.<br /><span className="muted">One wallet.</span></h1>
        <p className="ink2">Cards, budgets, income and net worth in one place, in every currency you hold.</p>
      </motion.div>
      <form onSubmit={submit} style={{ display: "grid", gap: 8, marginTop: 10 }}>
        <div className="seg" role="group" aria-label="Sign in or create account" style={{ justifySelf: "start", marginBottom: 6 }}>
          <button type="button" aria-pressed={mode === "register"} onClick={() => setMode("register")}>Create account</button>
          <button type="button" aria-pressed={mode === "login"} onClick={() => setMode("login")}>Sign in</button>
        </div>
        {mode === "register" && <input className="field" placeholder="Your name" value={f.name} onChange={set("name")} autoComplete="name" required aria-label="Your name" />}
        <input className="field" type="email" placeholder="Email" value={f.email} onChange={set("email")} autoComplete="email" required aria-label="Email" />
        <input className="field" type="password" placeholder={mode === "register" ? "Password (10+ characters)" : "Password"} value={f.password} onChange={set("password")} autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={mode === "register" ? 10 : undefined} required aria-label="Password" />
        {mode === "register" && <select className="field" value={f.baseCurrency} onChange={set("baseCurrency")} aria-label="Main currency">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>}
        {error && <p className="neg" role="alert" style={{ fontSize: 14 }}>{error}</p>}
        <button className="btn block" disabled={busy} style={{ marginTop: 6 }}>{busy ? "One moment…" : mode === "register" ? "Create account" : "Sign in"}</button>
      </form>
    </main>
  );
}
