import type { EventResult, EventRow, EventStatus, Fill, OpenPosition, Trade } from "../types";
import { feeUsd, isLiquidationOf } from "./trades";

/** Verdict priority when you had several positions: the most dramatic one wins. */
const PRIORITY: EventStatus[] = ["liquidated", "dip", "closed", "held"];

/**
 * How each position that was live during [start, end] fared.
 *
 *   liquidated  a liquidation of your address on that coin inside the window
 *   dip         opened inside the window (bought the dip / shorted the crash)
 *   closed      opened before, closed inside the window (took profit / panic closed)
 *   held        open before the window and still open after it
 *
 * Returns null when you had no position during the window.
 */
export function eventExposure(
  fills: Fill[],
  trades: Trade[],
  user: string,
  positions: OpenPosition[],
  start: number,
  end: number,
): EventResult | null {
  const rows: EventRow[] = [];

  for (const t of trades) {
    const close = t.closeTime ?? Infinity;
    if (t.openTime > end || close < start) continue;

    // This trade's fills that landed inside the window.
    const from = Math.max(t.openTime, start), to = Math.min(close, end);
    const inWindow = fills.filter((f) => f.coin === t.coin && f.time >= from && f.time <= to);
    const realized = inWindow.reduce((s, f) => s + Number(f.closedPnl || 0) - feeUsd(f), 0);

    const status: EventStatus = inWindow.some((f) => isLiquidationOf(f, user))
      ? "liquidated"
      : t.openTime >= start
        ? "dip"
        : close <= end
          ? "closed"
          : "held";

    let pnl = realized, basis: EventRow["basis"] = "realized";
    if (status === "held" || (status === "dip" && t.closeTime === undefined)) {
      const live = t.closeTime === undefined ? positions.find((p) => p.name === t.name && Math.sign(p.szi) === t.side) : undefined;
      if (live) [pnl, basis] = [live.upnl, "unrealized"];
      else if (status === "held") [pnl, basis] = [t.pnl, "final"];
    }
    rows.push({ name: t.name, side: t.side, status, pnl, basis });
  }

  if (!rows.length) return null;
  rows.sort((a, b) => PRIORITY.indexOf(a.status) - PRIORITY.indexOf(b.status) || Math.abs(b.pnl) - Math.abs(a.pnl));
  return { verdict: rows[0].status, rows };
}
