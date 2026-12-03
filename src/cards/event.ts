import type { Card, EventRow, EventStatus } from "../types";
import type { DeckContext } from "./context";
import { EVENT } from "../config";
import { MOODS, type Mood } from "../moods";
import { money, pick } from "../format";
import { DIM, FONT_B, FONT_D, FONT_M, GREEN, PAD, RED, W, emoji, fit, headline, label, newCard, panel, quote } from "../render/canvas";

/** Headline per verdict. "dip" and "closed" depend on side / pnl. */
function verdictOf(status: EventStatus, rows: EventRow[]): { text: string; mood: Mood; emoji: string; quips: string[] } {
  const top = rows[0];
  switch (status) {
    case "liquidated":
      return { text: "LIQUIDATED", mood: MOODS.rekt, emoji: "💀", quips: ["The robots took your bag too.", "Wrong day to be long.", "Your stop loss was a vibe."] };
    case "dip":
      return top.side > 0
        ? { text: "BOUGHT THE DIP", mood: MOODS.party, emoji: "🛒", quips: ["Blood in the streets? You brought a cart.", "Fear is a discount code.", "Brave or broke. Time will tell."] }
        : { text: "SHORTED THE CRASH", mood: MOODS.party, emoji: "🐻", quips: ["Kicked it while it was down.", "Someone had to.", "Unbothered. Moisturized. Short."] };
    case "closed": {
      const sum = rows.filter((r) => r.status === "closed").reduce((s, r) => s + r.pnl, 0);
      return sum >= 0
        ? { text: "TOOK PROFIT", mood: MOODS.party, emoji: "💰", quips: ["Got out with the bag.", "Exit liquidity? Not today.", "Read the room."] }
        : { text: "PANIC CLOSED", mood: MOODS.pain, emoji: "😱", quips: ["Hit the eject button.", "Sold the bottom. Probably.", "Live to degen another day."] };
    }
    case "held":
      return { text: "SURVIVED", mood: MOODS.meh, emoji: "💎", quips: ["Didn't flinch.", "Diamond hands, or asleep.", "The bots blinked first."] };
  }
}

const STATUS_LABEL: Record<EventStatus, string> = { liquidated: "liquidated", dip: "opened mid-crash", closed: "closed mid-crash", held: "held through" };
const BASIS_LABEL: Record<EventRow["basis"], string> = { realized: "", unrealized: "open", final: "final" };

/** Historic day: how you handled the market event in config.ts. Skipped if you had no position. */
export function eventCard({ S, seed, r }: DeckContext): Card | null {
  const ev = S.event;
  if (!ev) return null;
  const V = verdictOf(ev.verdict, ev.rows);
  const { cv, ctx } = newCard(V.mood, 0.6, seed + 10, S.user);

  label(ctx, `historic day · ${EVENT.dates}`, PAD, 230, V.mood.acc);
  emoji(ctx, EVENT.emoji, W - 130, 300, 110, 0.15);
  const ts = fit(ctx, EVENT.title, W - PAD * 2 - 160, 100, FONT_D);
  ctx.fillStyle = V.mood.ink;
  ctx.fillText(EVENT.title, PAD, 250 + ts);

  ctx.font = `700 36px ${FONT_B}`;
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.fillText(EVENT.blurb, PAD, 420);

  // Fewer positions → push the verdict and rows down so the card isn't top-heavy.
  const rows = ev.rows.slice(0, 4);
  const dy = (4 - rows.length) * 55;
  label(ctx, "you", PAD, 500 + dy, "rgba(255,255,255,.6)");
  const vs = fit(ctx, V.text, W - PAD * 2 - 170, 170, FONT_D);
  headline(ctx, V.text, PAD, 520 + dy + vs * 0.85, W - PAD * 2 - 170, 170, V.mood.acc, 24);
  emoji(ctx, V.emoji, W - PAD - 60, 520 + dy + vs * 0.45, 110);

  const top = 700 + dy;
  rows.forEach((row, i) => {
    const y = top + i * 140;
    panel(ctx, PAD, y, W - PAD * 2, 118, 0.45);
    fit(ctx, row.name, 330, 60, FONT_D);
    ctx.fillStyle = V.mood.ink;
    ctx.fillText(row.name, PAD + 36, y + 80);

    ctx.font = `700 24px ${FONT_M}`;
    ctx.fillStyle = row.side > 0 ? GREEN : RED;
    ctx.fillText(row.side > 0 ? "LONG" : "SHORT", 430, y + 52);
    ctx.font = `500 24px ${FONT_M}`;
    ctx.fillStyle = row.status === "liquidated" ? RED : DIM;
    ctx.fillText(STATUS_LABEL[row.status].toUpperCase(), 430, y + 88);

    ctx.textAlign = "right";
    fit(ctx, money(row.pnl), 300, 56, FONT_D);
    ctx.fillStyle = row.pnl >= 0 ? GREEN : RED;
    ctx.fillText(money(row.pnl), W - PAD - 36, y + (BASIS_LABEL[row.basis] ? 66 : 78));
    if (BASIS_LABEL[row.basis]) {
      ctx.font = `500 20px ${FONT_M}`;
      ctx.fillStyle = DIM;
      ctx.fillText(BASIS_LABEL[row.basis].toUpperCase(), W - PAD - 36, y + 98);
    }
    ctx.textAlign = "left";
  });

  const quipY = top + rows.length * 140 + 60;
  if (quipY < 1250) quote(ctx, pick(r, V.quips), quipY, V.mood.ink, 40);
  return { name: "historic-day", cv };
}
