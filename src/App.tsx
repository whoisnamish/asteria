/**
 * Shell. Phone: three floating circles at the bottom — the group menu (Wallet, Spending, Assets),
 * the + menu, and Overview — and each page's title is a dropdown for its sibling pages.
 * Desktop: a sidebar with every page. Sheets slide up for adding things and for a card's detail.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type Account, type Category, type User } from "./api.ts";
import { Ctx, clearCache, useApp as useAppCtx, type AppCtx, type Page } from "./ui/kit.tsx";
import { Icon } from "./ui/Icon.tsx";
import { LogoMark } from "./ui/Logo.tsx";
import { haptic } from "./ui/haptics.ts";
import { Glass } from "./ui/Glass.tsx";
import { Auth } from "./screens/Auth.tsx";
import { Wallet, CardDetail } from "./screens/Wallet.tsx";
import { Spending, Calendar } from "./screens/Spending.tsx";
import { Budget } from "./screens/Budget.tsx";
import { Income } from "./screens/Income.tsx";
import { NetWorth, Portfolio } from "./screens/Assets.tsx";
import { Overview } from "./screens/Overview.tsx";
import { AddSheet } from "./screens/Add.tsx";
import { Settings } from "./screens/Settings.tsx";

export type Group = "wallet" | "spending" | "assets";
export const PAGES: Record<Page, { label: string; group: Group | "overview" | "settings"; icon: string }> = {
  overview: { label: "Overview", group: "overview", icon: "grid" },
  cards: { label: "All Cards", group: "wallet", icon: "card" }, credit: { label: "Credit", group: "wallet", icon: "card" },
  debit: { label: "Debit", group: "wallet", icon: "wallet" }, cash: { label: "Cash & Wallets", group: "wallet", icon: "wallet" },
  spending: { label: "Spending", group: "spending", icon: "basket" }, budget: { label: "Budget", group: "spending", icon: "percent" },
  calendar: { label: "Calendar", group: "spending", icon: "calendar" }, income: { label: "Income", group: "spending", icon: "in" },
  networth: { label: "Net Worth", group: "assets", icon: "trend" }, portfolio: { label: "Portfolio", group: "assets", icon: "pie" },
  settings: { label: "Settings", group: "settings", icon: "gear" },
};
export const GROUPS: { id: Group; label: string; icon: string; first: Page }[] = [
  { id: "assets", label: "Assets", icon: "trend", first: "networth" },
  { id: "spending", label: "Spending", icon: "basket", first: "spending" },
  { id: "wallet", label: "Wallet", icon: "card", first: "cards" },
];
const pageFromHash = (): Page => { const h = location.hash.slice(1) as Page; return h in PAGES ? h : "cards"; };

export function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [version, setVersion] = useState(0);
  const [page, setPage] = useState<Page>(pageFromHash);
  const [menu, setMenu] = useState<"add" | "pages" | null>(null);
  const [add, setAdd] = useState<"expense" | "manual" | "income" | "card" | null>(null);
  const [card, setCard] = useState<Account | null>(null);
  const [hide, setHideState] = useState(() => { try { return localStorage.getItem("fn-hide") === "1"; } catch { return false; } });

  useEffect(() => { api("/me").then((r) => setUser(r.user)).catch(() => setUser(null)); const out = () => setUser(null); addEventListener("folio:signed-out", out); return () => removeEventListener("folio:signed-out", out); }, []);
  useEffect(() => {
    if (!user) return;
    Promise.all([api("/accounts"), api("/categories")]).then(([a, c]) => { setAccounts(a.accounts); setCategories(c.categories); }).catch(() => {});
  }, [user?.id, version]);
  useEffect(() => { const f = () => setPage(pageFromHash()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);

  const refresh = useCallback(() => { clearCache(); setVersion((v) => v + 1); }, []);
  const go = useCallback((p: Page) => { setMenu(null); setPage(p); history.replaceState(null, "", `#${p}`); scrollTo(0, 0); }, []);
  const ctx: AppCtx | null = useMemo(() => user ? ({
    user, setUser, accounts, categories, version, refresh, page, go,
    openAdd: (k = "expense") => { setMenu(null); setAdd(k); }, openCard: (a) => setCard(a),
    hide, setHide: (v) => { setHideState(v); try { localStorage.setItem("fn-hide", v ? "1" : "0"); } catch { /* storage off */ } },
  }) : null, [user, accounts, categories, version, refresh, page, go, hide]);

  if (user === undefined) return <div className="app" />;
  if (!user || !ctx) return <Auth onDone={setUser} />;

  const group = PAGES[page].group;
  const Screen = { overview: Overview, cards: Wallet, credit: Wallet, debit: Wallet, cash: Wallet, spending: Spending, budget: Budget, calendar: Calendar, income: Income, networth: NetWorth, portfolio: Portfolio, settings: Settings }[page];
  const groupIcon = GROUPS.find((g) => g.id === group)?.icon ?? "card";

  return (
    <Ctx.Provider value={ctx}>
      <div className="app has-side">
        <Sidebar page={page} go={go} onAdd={() => setMenu("add")} />
        <main key={page} className="page page-in"><Screen /></main>

        {menu && <div className="scrim" onClick={() => setMenu(null)} />}
        {menu === "add" && (
          <Glass className="pop" role="menu">
            <button role="menuitem" onClick={() => ctx.openAdd("expense")}><Icon name="swap" />Add transaction</button>
            <button role="menuitem" onClick={() => ctx.openAdd("income")}><Icon name="in" />Add income</button>
            <button role="menuitem" onClick={() => ctx.openAdd("card")}><Icon name="card" />Add card</button>
          </Glass>
        )}
        {menu === "pages" && (
          <nav className="fan" aria-label="Pages">
            {GROUPS.map((g, i) => (
              <button key={g.id} aria-current={group === g.id ? "page" : undefined} style={{ animationDelay: `${(GROUPS.length - 1 - i) * 40}ms` }} onClick={() => { haptic("selection"); go(g.first); }}>
                {group === g.id
                  ? <><span className="c cur"><Icon name={g.icon} /></span><span className="l cur">{g.label}</span></>
                  : <><Glass className="c"><Icon name={g.icon} /></Glass><Glass className="l">{g.label}</Glass></>}
              </button>
            ))}
          </nav>
        )}
        <nav className="fnav" aria-label="Main">
          <Glass as="button" interactive className="fbtn" aria-label="Wallet, Spending, Assets" aria-expanded={menu === "pages"} onClick={() => { haptic("selection"); setMenu(menu === "pages" ? null : "pages"); }}><Swap k={menu === "pages" ? "x" : groupIcon} /></Glass>
          <Glass as="button" interactive className="fbtn main" aria-label="Add" aria-expanded={menu === "add"} onClick={() => { haptic("selection"); setMenu(menu === "add" ? null : "add"); }}><Swap k={menu === "add" ? "x" : "plus"} /></Glass>
          <Glass as="button" interactive className="fbtn" aria-label="Overview" aria-current={page === "overview" ? "page" : undefined} onClick={() => go("overview")}><Icon name="grid" /></Glass>
        </nav>

        {add && <AddSheet kind={add} onClose={() => setAdd(null)} />}
        {card && <CardDetail account={card} onClose={() => setCard(null)} />}
      </div>
    </Ctx.Provider>
  );
}

function Sidebar({ page, go, onAdd }: { page: Page; go: (p: Page) => void; onAdd: () => void }) {
  const groups: [string, Page[]][] = [["", ["overview"]], ["Wallet", ["cards", "credit", "debit", "cash"]], ["Spending", ["spending", "budget", "calendar", "income"]], ["Assets", ["networth", "portfolio"]], ["", ["settings"]]];
  return (
    <aside className="side" aria-label="Pages">
      <span className="brand"><LogoMark size={26} />Asteria</span>
      {groups.map(([g, ps], i) => (
        <div key={i} style={{ display: "contents" }}>
          {g && <span className="grp">{g}</span>}
          {ps.map((p) => <button key={p} aria-current={page === p ? "page" : undefined} onClick={() => go(p)}><Icon name={PAGES[p].icon} />{PAGES[p].label}</button>)}
        </div>
      ))}
      <button className="add" onClick={onAdd}><Icon name="plus" />Add</button>
    </aside>
  );
}

/** The page title: a dropdown of its sibling pages (Credit ⌄ → All Cards, Credit, Debit…). */
export function TitleMenu({ right }: { right?: React.ReactNode }) {
  const { page, go } = useAppCtx();
  const [open, setOpen] = useState(false);
  const g = PAGES[page].group;
  const siblings = (Object.keys(PAGES) as Page[]).filter((p) => PAGES[p].group === g);
  return (
    <header className="top">
      <button className="title-btn" onClick={() => siblings.length > 1 && setOpen(!open)} aria-haspopup={siblings.length > 1 ? "menu" : undefined} aria-expanded={open}>
        <span>{PAGES[page].label}</span>{siblings.length > 1 && <Icon name="chevDown" />}
      </button>
      {right}
      {open && <>
        <div className="scrim clear" onClick={() => setOpen(false)} />
        <Glass className="tmenu" role="menu">
          {siblings.map((p) => <button key={p} role="menuitem" onClick={() => { setOpen(false); haptic("selection"); go(p); }}><Icon name={PAGES[p].icon} /><span>{PAGES[p].label}</span>{p === page && <Icon name="check" />}</button>)}
        </Glass>
      </>}
    </header>
  );
}

/** An icon that swaps with a quick rotate-and-fade, keyed by name (the + turning into an ✕). */
function Swap({ k }: { k: string }) {
  return <span key={k} className="swap"><Icon name={k} /></span>;
}
