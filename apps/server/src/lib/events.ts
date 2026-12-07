import { EventEmitter } from "node:events";
import pg from "pg";

export type LogEvent = { id: string; end: number; chunk: string };
export type StatusEvent = { id: string; projectId: string; status: string; errorCode: string | null };

export class BuildEvents extends EventEmitter {
  private client?: pg.Client;
  private stopped = false;
  private retry = 1000;

  constructor(private url: string) {
    super();
    this.setMaxListeners(0);
  }

  async start(): Promise<void> {
    this.stopped = false;
    await this.connect();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    await this.client?.end().catch(() => undefined);
  }

  private async connect(): Promise<void> {
    const c = new pg.Client({ connectionString: this.url });
    c.on("notification", (m) => {
      if (!m.payload) return;
      try {
        const data = JSON.parse(m.payload);
        if (m.channel === "build_log") this.emit(`log:${data.id}`, data as LogEvent);
        if (m.channel === "build_status") {
          this.emit(`status:${data.id}`, data as StatusEvent);
          this.emit(`project:${data.projectId}`, data as StatusEvent);
        }
      } catch {}
    });
    c.on("error", () => this.reconnect(c));
    c.on("end", () => this.reconnect(c));
    try {
      await c.connect();
      await c.query("LISTEN build_log");
      await c.query("LISTEN build_status");
      this.client = c;
      this.retry = 1000;
    } catch {
      this.reconnect(c);
    }
  }

  private reconnect(c: pg.Client) {
    if (this.stopped || (this.client && this.client !== c)) return;
    this.client = undefined;
    c.removeAllListeners();
    c.end().catch(() => undefined);
    const wait = this.retry;
    this.retry = Math.min(this.retry * 2, 30_000);
    setTimeout(() => void this.connect(), wait).unref();
  }
}
