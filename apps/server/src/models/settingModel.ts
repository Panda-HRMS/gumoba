import type { Db } from "../db/pool";

export type SettingRow = { key: string; value_enc: string; updated_at: Date };

export const settingModel = (db: Db) => ({
  async all(): Promise<SettingRow[]> {
    return (await db.query<SettingRow>("SELECT * FROM settings")).rows;
  },
  async get(key: string): Promise<SettingRow | undefined> {
    return (await db.query<SettingRow>("SELECT * FROM settings WHERE key = $1", [key])).rows[0];
  },
  async set(key: string, enc: string): Promise<void> {
    await db.query(
      "INSERT INTO settings (key, value_enc) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value_enc = $2, updated_at = now()",
      [key, enc],
    );
  },
  async remove(key: string): Promise<void> {
    await db.query("DELETE FROM settings WHERE key = $1", [key]);
  },
});
