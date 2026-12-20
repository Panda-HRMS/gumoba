import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { parse } from "../lib/http";

const TestRequest = z.object({
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  url: z.string().url().max(2000),
  headers: z.record(z.string().max(64), z.string().max(2000)).optional(),
  body: z.unknown().optional(),
  timeoutMs: z.number().int().min(1000).max(60_000).optional(),
});

const MAX_BODY = 200_000;

/** Blocks loopback, private, link-local and similar ranges so the test tool can't probe the server's own network. */
export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::") return true;
    if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
    return /^(fc|fd|fe8|fe9|fea|feb)/.test(v);
  }
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n))) return true;
  const [a, b] = p;
  return (
    a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
  );
}

export const toolController = () => ({
  /** Sends one request on behalf of the builder so the Data panel can show the real status and response (browsers block most APIs with CORS). */
  async httpTest(req: FastifyRequest, reply: FastifyReply) {
    const body = parse(TestRequest, req.body, reply);
    if (!body) return;
    const url = new URL(body.url);
    if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, error: "Use an https:// or http:// address." };
    try {
      const addrs = await lookup(url.hostname, { all: true });
      const allowPrivate = process.env.HTTP_TEST_ALLOW_PRIVATE === "true";
      if (!addrs.length || (!allowPrivate && addrs.some((a) => isPrivateAddress(a.address)))) {
        return { ok: false, error: "That address points to a private network, which the test tool does not call." };
      }
    } catch {
      return { ok: false, error: `Can't find ${url.hostname}. Check the address.` };
    }

    const headers: Record<string, string> = { Accept: "application/json", ...body.headers };
    let payload: string | undefined;
    if (body.body !== undefined && body.method !== "GET") {
      payload = typeof body.body === "string" ? body.body : JSON.stringify(body.body);
      if (!Object.keys(headers).some((h) => h.toLowerCase() === "content-type")) headers["Content-Type"] = "application/json";
    }

    const started = Date.now();
    try {
      const res = await fetch(url, { method: body.method, headers, body: payload, redirect: "manual", signal: AbortSignal.timeout(body.timeoutMs ?? 20_000) });
      const text = (await res.text()).slice(0, MAX_BODY);
      let json: unknown;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {}
      return {
        ok: true,
        status: res.status,
        statusText: res.statusText,
        ms: Date.now() - started,
        location: res.headers.get("location"),
        contentType: res.headers.get("content-type"),
        json,
        text: json === undefined ? text.slice(0, 4000) : undefined,
      };
    } catch (e) {
      const err = e as Error;
      return { ok: false, error: err.name === "TimeoutError" ? `No answer within ${Math.round((body.timeoutMs ?? 20_000) / 1000)} seconds.` : `Request failed: ${err.message}` };
    }
  },
});
