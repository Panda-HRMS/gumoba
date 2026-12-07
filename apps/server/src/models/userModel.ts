import type { Db } from "../db/pool";

export type UserRow = { id: string; email: string; password_hash: string; role: string; created_at: Date };

export const userModel = (db: Db) => ({
  async count(): Promise<number> {
    return Number((await db.query("SELECT count(*) FROM users")).rows[0].count);
  },
  async byEmail(email: string): Promise<UserRow | undefined> {
    return (await db.query<UserRow>("SELECT * FROM users WHERE email = $1", [email.toLowerCase()])).rows[0];
  },
  async byId(id: string): Promise<UserRow | undefined> {
    return (await db.query<UserRow>("SELECT * FROM users WHERE id = $1", [id])).rows[0];
  },
  async createFirstAdmin(email: string, hash: string): Promise<UserRow | undefined> {
    return (
      await db.query<UserRow>(
        `INSERT INTO users (email, password_hash, role)
         SELECT $1, $2, 'admin' WHERE NOT EXISTS (SELECT 1 FROM users) RETURNING *`,
        [email.toLowerCase(), hash],
      )
    ).rows[0];
  },
  async create(email: string, hash: string, role: string): Promise<UserRow> {
    return (
      await db.query<UserRow>("INSERT INTO users (email, password_hash, role) VALUES ($1,$2,$3) RETURNING *", [
        email.toLowerCase(),
        hash,
        role,
      ])
    ).rows[0];
  },
});
