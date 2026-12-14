/**
 * Income: each source (scholarship, family, salary…) as a coloured band with what's arrived and
 * what's still expected, and the next payment below it.
 */
import { api } from "../api.ts";
import { TitleMenu } from "../App.tsx";
import { Icon } from "../ui/Icon.tsx";
import { Empty, MASK, money, useApp, useLoad } from "../ui/kit.tsx";

interface Source { id: number; kind: string; name: string; currency: string; receivedMinor: number; outstandingMinor: number; expectedMinor: number;
  next: { expectedDate: string | null; outstandingMinor: number; status: string } | null }
const BAND: Record<string, string> = { scholarship: "#7b5cf0", allowance: "#e8558f", salary: "#3d7fd6", "part-time": "#e08a2e", other: "#2f9e6e" };
const ICON: Record<string, string> = { scholarship: "cap", allowance: "heart", salary: "card", "part-time": "cup", other: "in" };

export function Income() {
  const { hide, version, openAdd } = useApp();
  const d = useLoad<{ sources: Source[] }>("income", () => api("/income"), [version]).data;
  const sources = d?.sources ?? [];
  const outstanding = new Map<string, number>(), received = new Map<string, number>();
  for (const s of sources) { outstanding.set(s.currency, (outstanding.get(s.currency) ?? 0) + s.outstandingMinor); received.set(s.currency, (received.get(s.currency) ?? 0) + s.receivedMinor); }
  return (
    <>
      <TitleMenu />
      {d && sources.length === 0 ? (
        <Empty icon="in" title="No income sources yet" text="Add a scholarship, allowance or salary to see what's arrived and what's still on its way.">
          <button className="btn" onClick={() => openAdd("income")}><Icon name="plus" />Add income</button>
        </Empty>
      ) : <>
        <div className="card">
          <span className="card-k">Still expected</span>
          <div className="big">{hide ? MASK : [...outstanding].map(([c, v]) => money(v, c)).join(" · ") || "—"}</div>
          <div className="hr" />
          <dl className="kv"><dt>Received so far</dt><dd>{hide ? MASK : [...received].map(([c, v]) => money(v, c)).join(" · ") || "—"}</dd><dt>Sources</dt><dd>{sources.length}</dd></dl>
        </div>
        <div className="bands">
          {sources.map((s) => {
            const overdue = s.next?.status === "overdue";
            return (
              <div key={s.id} className="band" style={{ ["--band" as any]: BAND[s.kind] ?? BAND.other }}>
                <span className="ic"><Icon name={ICON[s.kind] ?? "in"} /></span>
                <span className="t"><b>{s.name.split(" (")[0]}</b><small>{s.next?.expectedDate ? `${overdue ? "Expected since" : "Next"} ${new Date(`${s.next.expectedDate}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Nothing pending"}</small></span>
                <span className="a"><b>{hide ? MASK : money(s.receivedMinor, s.currency)}</b><small>{overdue ? "overdue" : `${hide ? MASK : money(s.outstandingMinor, s.currency)} to come`}</small></span>
              </div>
            );
          })}
        </div>
      </>}
    </>
  );
}
