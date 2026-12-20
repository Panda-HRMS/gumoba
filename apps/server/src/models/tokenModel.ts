import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../db/pool";

export type TokenRow = { id: string; name: string; prefix: string; user_id: string | null; created_at: Date; last_used_at: Date | null };

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

export const tokenModel = (db: Db) => ({
  async list(): Promise<TokenRow[]> {
    return (await db.query<TokenRow>("SELECT id, name, prefix, user_id, created_at, last_used_at FROM api_tokens ORDER BY created_at DESC")).rows;
  },
  async create(name: string, userId: string): Promise<{ row: TokenRow; token: string }> {
    const token = `mb_${randomBytes(24).toString("base64url")}`;
    const row = (
      await db.query<TokenRow>(
        "INSERT INTO api_tokens (name, token_hash, prefix, user_id) VALUES ($1,$2,$3,$4) RETURNING id, name, prefix, user_id, created_at, last_used_at",
        [name, hash(token), token.slice(0, 7), userId],
      )
    ).rows[0];
    return { row, token };
  },
  async remove(id: string): Promise<boolean> {
    return ((await db.query("DELETE FROM api_tokens WHERE id = $1", [id])).rowCount ?? 0) > 0;
  },
  async verify(token: string): Promise<{ userId: string; role: string } | undefined> {
    if (!token.startsWith("mb_")) return undefined;
    const r = (
      await db.query<{ user_id: string; role: string }>(
        `UPDATE api_tokens t SET last_used_at = now() FROM users u
         WHERE t.token_hash = $1 AND u.id = t.user_id RETURNING t.user_id, u.role`,
        [hash(token)],
      )
    ).rows[0];
    return r ? { userId: r.user_id, role: r.role } : undefined;
  },
});
