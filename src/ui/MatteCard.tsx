/**
 * A card as Worthful draws one: a matte face in the card's colour with a soft top light, the
 * card's name in bold and its kind under it, the balance in a dark pill, and •••• last4 at the
 * foot. No chip, no foil — the wallet is about the numbers.
 */
import type { Account } from "../api.ts";
import { MASK, money } from "./kit.tsx";

/** Each Folio card theme as a matte colour (top, bottom). Unknown themes fall back to graphite. */
const FACE: Record<string, [string, string]> = {
  graphite: ["#3a3a3c", "#1f1f21"], ember: ["#5a3326", "#2c1a14"], mint: ["#2a4a40", "#15261f"], ocean: ["#28406a", "#141f36"],
  plum: ["#4a2d52", "#241629"], sand: ["#5a4c36", "#2d261b"], "axis-privilege": ["#5c2338", "#2c111c"], "icici-student": ["#6a3a1c", "#33190b"],
};
export const faceOf = (theme: string) => FACE[theme] ?? FACE.graphite;

export const kindOf = (a: Account) => {
  const t = a.cardType ?? "";
  if (/credit/i.test(t)) return "Credit card";
  if (/debit/i.test(t)) return "Debit card";
  if (/prepaid|forex/i.test(t)) return "Prepaid card";
  if (a.kind === "bank") return "Bank account";
  if (a.kind === "cash") return "Cash";
  if (a.kind === "wallet") return "Wallet";
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Card";
};
export const titleOf = (a: Account) => (a.bank && a.name && !a.name.toLowerCase().includes(a.bank.toLowerCase()) ? `${a.bank} ${a.name}` : a.name || a.bank || "Card");

export function MatteCard({ account: a, hide, onClick, big = false }: { account: Account; hide: boolean; onClick?: () => void; big?: boolean }) {
  const [top, bottom] = faceOf(a.theme);
  const bal = a.balanceMinor == null ? null : hide ? MASK : money(Math.abs(a.balanceMinor), a.currency);
  const label = `${titleOf(a)}, ${kindOf(a)}${a.last4 ? ` ending ${a.last4}` : ""}${bal && !hide ? `, ${bal}` : ""}`;
  const body = (
    <>
      <span className="mc-light" aria-hidden="true" />
      <span className="mc-top">
        <span className="mc-t"><b>{titleOf(a)}</b><small>{kindOf(a)}</small></span>
        {bal && <span className={`mc-bal num ${a.balanceMinor! < 0 ? "owed" : ""}`}>{bal}</span>}
      </span>
      <span className="mc-foot">
        <span className="mc-ccy">{a.currency}</span>
        {a.last4 && <span className="mc-num">•••• {a.last4}</span>}
      </span>
    </>
  );
  const style = { ["--mc-top" as string]: top, ["--mc-bottom" as string]: bottom };
  const cls = `mc ${big ? "big" : ""}`;
  return onClick
    ? <button type="button" className={cls} style={style} onClick={onClick} aria-label={label}>{body}</button>
    : <div className={cls} style={style} role="img" aria-label={label}>{body}</div>;
}
