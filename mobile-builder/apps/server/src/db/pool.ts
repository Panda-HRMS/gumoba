import pg from "pg";

export type Db = pg.Pool;

export const createPool = (url: string): Db => new pg.Pool({ connectionString: url, max: 10 });
