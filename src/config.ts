/** The year being wrapped. Fills, funding and PnL are counted from Jan 1 (UTC) of this year. */
export const YEAR = 2026;
export const SINCE = Date.UTC(YEAR, 0, 1);

/** A market event to check every wallet against. `end: null` means it is still going: "now". */
export interface MarketEvent {
  title: string;
  dates: string;
  blurb: string;
  emoji: string;
  start: number;
  end: number | null;
}

/**
 * Dec 2–3, 2026: a joint NSA / CISA / ONCD statement on AI discoveries affecting cryptography
 * sent BTC from above $59K on Wednesday afternoon to below $51K on Thursday.
 * The window opens a little before the statement; set `end` once the dust settles.
 */
export const EVENT: MarketEvent = {
  title: "THE AI CRYPTO SCARE",
  dates: "Dec 2–3, 2026",
  blurb: "AI broke some crypto. BTC broke $51K.",
  emoji: "🤖",
  start: Date.UTC(2026, 11, 2, 18),
  end: null,
};
