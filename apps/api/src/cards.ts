import { createHash, randomBytes } from "node:crypto";
import { query, withTransaction } from "./db";
import type { AuthUser } from "./types";

export const planDurations: Record<string, number> = {
  trial: 3,
  monthly: 31,
  quarterly: 93,
  yearly: 366
};

export function normalizeCardCode(code: string) {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

export function hashCardCode(code: string) {
  return createHash("sha256").update(normalizeCardCode(code)).digest("hex");
}

export function generateCardCode(plan: string) {
  const prefix = plan === "monthly" ? "MON" : plan === "quarterly" ? "QTR" : plan === "yearly" ? "YEAR" : "TRY";
  const one = randomBytes(3).toString("hex").toUpperCase();
  const two = randomBytes(3).toString("hex").toUpperCase();
  const three = randomBytes(2).toString("hex").toUpperCase();
  return `SOREN-${prefix}-${one}-${two}-${three}`;
}

export async function activateCardForUser(user: AuthUser, code: string) {
  const codeHash = hashCardCode(code);
  return withTransaction(async (client) => {
    const cardResult = await client.query<{
      id: string;
      plan: string;
      duration_days: number;
      max_uses: number;
      used_count: number;
      expires_at: string | null;
    }>(
      `SELECT id, plan, duration_days, max_uses, used_count, expires_at
       FROM activation_cards
       WHERE code_hash = $1
       FOR UPDATE`,
      [codeHash]
    );

    if (!cardResult.rowCount) {
      throw new Error("卡密不存在或格式错误");
    }

    const card = cardResult.rows[0];
    if (card.expires_at && new Date(card.expires_at).getTime() <= Date.now()) {
      throw new Error("卡密已过期");
    }
    if (card.used_count >= card.max_uses) {
      throw new Error("卡密已被使用");
    }

    const base = new Date(user.membershipExpiresAt).getTime() > Date.now() ? new Date(user.membershipExpiresAt) : new Date();
    const nextExpiresAt = new Date(base.getTime() + card.duration_days * 24 * 60 * 60 * 1000);

    await client.query(
      `UPDATE activation_cards SET used_count = used_count + 1 WHERE id = $1`,
      [card.id]
    );
    await client.query(
      `INSERT INTO card_redemptions (card_id, user_id) VALUES ($1, $2)`,
      [card.id, user.id]
    );
    await client.query(
      `UPDATE users
       SET membership_plan = $1, membership_expires_at = $2
       WHERE id = $3`,
      [card.plan, nextExpiresAt.toISOString(), user.id]
    );

    return {
      plan: card.plan,
      membershipExpiresAt: nextExpiresAt.toISOString()
    };
  });
}

export async function createCards(admin: AuthUser, input: { plan: string; count: number; durationDays?: number; note?: string }) {
  const plan = input.plan || "monthly";
  const durationDays = input.durationDays || planDurations[plan] || planDurations.monthly;
  const count = Math.max(1, Math.min(Number(input.count || 1), 500));
  const codes: string[] = [];

  for (let index = 0; index < count; index += 1) {
    let code = generateCardCode(plan);
    let inserted = false;
    while (!inserted) {
      try {
        await query(
          `INSERT INTO activation_cards (code_hash, plan, duration_days, note, created_by)
           VALUES ($1, $2, $3, $4, $5)`,
          [hashCardCode(code), plan, durationDays, input.note || null, admin.id]
        );
        inserted = true;
      } catch {
        code = generateCardCode(plan);
      }
    }
    codes.push(code);
  }

  return codes;
}

