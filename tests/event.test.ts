import { describe, expect, it } from "vitest";
import type { Fill, OpenPosition } from "../src/types";
import { eventExposure } from "../src/analysis/event";
import { reconstructTrades } from "../src/analysis/trades";
import { portfolioSummary } from "../src/analysis/stats";
import { HOUR } from "../src/format";

const USER = "0xabc0000000000000000000000000000000000abc";
const T = 1_000 * HOUR; // event start
const END = T + 24 * HOUR;
const f = (coin: string, side: "B" | "A", sz: number, px: number, start: number, closedPnl: number, time: number, extra: Partial<Fill> = {}): Fill => ({
  coin, side, sz: String(sz), px: String(px), startPosition: String(start), closedPnl: String(closedPnl), fee: "0", feeToken: "USDC", time, ...extra,
});
const run = (fills: Fill[], positions: OpenPosition[] = []) => {
  const { closed, open } = reconstructTrades(fills, USER);
  return eventExposure(fills, [...closed, ...open], USER, positions, T, END);
};

describe("eventExposure", () => {
  it("is null when you had no position in the window", () => {
    expect(run([f("BTC", "B", 1, 100, 0, 0, T - 10 * HOUR), f("BTC", "A", 1, 110, 1, 10, T - 5 * HOUR)])).toBeNull();
    expect(run([f("BTC", "B", 1, 100, 0, 0, END + HOUR)])).toBeNull();
  });

  it("flags a liquidation inside the window", () => {
    const liq = { liquidation: { liquidatedUser: USER } };
    const ev = run([f("BTC", "B", 1, 60, 0, 0, T - 48 * HOUR), f("BTC", "A", 1, 52, 1, -8, T + 6 * HOUR, liq)]);
    expect(ev).toMatchObject({ verdict: "liquidated", rows: [{ name: "BTC", side: 1, status: "liquidated", pnl: -8, basis: "realized" }] });
  });

  it("opened in the window = dip, closed in the window = closed", () => {
    const ev = run([
      f("SOL", "B", 10, 80, 0, 0, T - 72 * HOUR), f("SOL", "A", 10, 72, 10, -80, T + 3 * HOUR),
      f("ETH", "B", 1, 1700, 0, 0, T + 8 * HOUR), f("ETH", "A", 1, 1800, 1, 100, T + 20 * HOUR),
    ]);
    expect(ev!.verdict).toBe("dip");
    expect(ev!.rows.map((r) => [r.name, r.status, r.pnl])).toEqual([["ETH", "dip", 100], ["SOL", "closed", -80]]);
  });

  it("held through and still open uses unrealized pnl", () => {
    const pos: OpenPosition = { name: "HYPE", szi: 420, entry: 31.2, upnl: -512, liq: null, value: 13000 };
    const ev = run([f("HYPE", "B", 420, 31.2, 0, 0, T - 120 * HOUR)], [pos]);
    expect(ev).toMatchObject({ verdict: "held", rows: [{ status: "held", pnl: -512, basis: "unrealized" }] });
  });

  it("held through and closed later shows the trade's final pnl", () => {
    const ev = run([f("BTC", "A", 1, 60, 0, 0, T - HOUR), f("BTC", "B", 1, 50, -1, 10, END + 5 * HOUR)]);
    expect(ev).toMatchObject({ verdict: "held", rows: [{ side: -1, status: "held", pnl: 10, basis: "final" }] });
  });

  it("only counts pnl realized inside the window", () => {
    const ev = run([
      f("BTC", "B", 2, 100, 0, 0, T - 10 * HOUR),
      f("BTC", "A", 1, 110, 2, 10, T - 5 * HOUR), // before the window
      f("BTC", "A", 1, 90, 1, -10, T + 2 * HOUR),  // inside
    ]);
    expect(ev!.rows[0]).toMatchObject({ status: "closed", pnl: -10 });
  });
});

describe("portfolioSummary for a wrapped year", () => {
  it("subtracts pnl made before Jan 1 and starts the chart at zero", () => {
    const s = portfolioSummary([["allTime", {
      pnlHistory: [[1, "0"], [5, "400"], [10, "300"], [20, "1000"]],
      accountValueHistory: [[1, "1000"], [5, "1400"], [10, "2300"], [20, "3000"]], // deposits 1000 → 1000 → 2000 → 2000
    }]], 7);
    expect(s!.pnl).toBe(600);
    expect(s!.series).toEqual([[7, 0], [10, -100], [20, 600]]);
    expect(s!.basis).toBe(2000);
  });
});
