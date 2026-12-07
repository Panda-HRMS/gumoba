import type { FastifyReply, FastifyRequest } from "fastify";

export type Sse = { send(event: string, data: unknown): void; close(): void; closed: () => boolean };

export function openSse(req: FastifyRequest, reply: FastifyReply, onClose: () => void): Sse {
  reply.hijack();
  const res = reply.raw;
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write("retry: 3000\n\n");
  let closed = false;
  const ping = setInterval(() => res.write(": ping\n\n"), 15_000);
  const close = () => {
    if (closed) return;
    closed = true;
    clearInterval(ping);
    onClose();
    res.end();
  };
  req.raw.on("close", close);
  return {
    send(event, data) {
      if (!closed) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
    close,
    closed: () => closed,
  };
}
