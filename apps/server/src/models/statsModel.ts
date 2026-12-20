import type { DashboardStats } from "@builder/models";
import type { Db } from "../db/pool";

export const statsModel = (db: Db) => ({
  async dashboard(days = 14): Promise<DashboardStats> {
    const [totals, byStatus, perDay, byDevice] = await Promise.all([
      db.query(`SELECT
        (SELECT count(*) FROM projects) AS projects,
        count(*) AS builds,
        count(*) FILTER (WHERE status = 'done') AS done,
        count(*) FILTER (WHERE status = 'failed') AS failed
        FROM builds`),
      db.query("SELECT status AS label, count(*)::int AS value FROM builds GROUP BY status ORDER BY status"),
      db.query(
        `SELECT to_char(d, 'DD/MM') AS label, count(b.id)::int AS value
         FROM generate_series(current_date - ($1::int - 1), current_date, '1 day') d
         LEFT JOIN builds b ON b.created_at::date = d::date
         GROUP BY d ORDER BY d`,
        [days],
      ),
      db.query("SELECT target->>'deviceType' AS label, count(*)::int AS value FROM projects GROUP BY 1 ORDER BY 1"),
    ]);
    const t = totals.rows[0];
    return {
      totals: { projects: Number(t.projects), builds: Number(t.builds), buildsDone: Number(t.done), buildsFailed: Number(t.failed) },
      buildsByStatus: byStatus.rows,
      buildsPerDay: perDay.rows,
      projectsByDevice: byDevice.rows,
    };
  },
});
