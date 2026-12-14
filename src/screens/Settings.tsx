import { useState } from "react";
import { api } from "../api.ts";
import { CURRENCIES } from "../../shared/money.ts";
import { TitleMenu } from "../App.tsx";
import { Icon } from "../ui/Icon.tsx";
import { haptic } from "../ui/haptics.ts";
import { useApp } from "../ui/kit.tsx";

const applyTheme = (t: string) => { document.documentElement.dataset.theme = t === "light" || t === "dark" ? t : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; };
try { applyTheme(localStorage.getItem("asteria-theme") ?? "system"); } catch { /* storage off */ }

export function Settings() {
  const { user, setUser, refresh, hide, setHide } = useApp();
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem("asteria-theme") ?? "system"; } catch { return "system"; } });
  const pickTheme = (t: string) => { setTheme(t); applyTheme(t); try { localStorage.setItem("asteria-theme", t); } catch { /* storage off */ } haptic("selection"); };
  async function currency(c: string) { const r = await api("/me", { method: "PATCH", body: { baseCurrency: c } }); setUser(r.user); refresh(); haptic("success"); }
  async function signOut() { await api("/auth/logout", { method: "POST" }).catch(() => {}); setUser(null); }
  return (
    <>
      <TitleMenu />
      <div className="list">
        <div className="li"><span className="ic"><Icon name="user" /></span><span className="t"><b>{user.name}</b><small>{user.email}</small></span></div>
        <label className="li"><span className="ic"><Icon name="globe" /></span><span className="t"><b>Main currency</b><small>Totals and budgets</small></span>
          <select className="field" style={{ width: 96, height: 38 }} value={user.baseCurrency} onChange={(e) => currency(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <button className="li" onClick={() => setHide(!hide)}><span className="ic"><Icon name={hide ? "eyeOff" : "eye"} /></span><span className="t"><b>Hide amounts</b><small>{hide ? "On" : "Off"}</small></span></button>
      </div>
      <span className="section-k">Appearance</span>
      <div className="seg" role="group" aria-label="Appearance" style={{ justifySelf: "start" }}>
        {[["system", "System"], ["light", "Light"], ["dark", "Dark"]].map(([k, l]) => <button key={k} aria-pressed={theme === k} onClick={() => pickTheme(k)}>{l}</button>)}
      </div>
      <div className="list" style={{ marginTop: 8 }}>
        <button className="li" onClick={signOut}><span className="ic"><Icon name="out" /></span><span className="t"><b className="neg">Sign out</b></span></button>
      </div>
    </>
  );
}
