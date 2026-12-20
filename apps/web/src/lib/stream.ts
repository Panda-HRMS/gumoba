"use client";

import { token } from "./api";

type Handler = (event: string, data: any) => void;

export function subscribe(path: string, onEvent: Handler, onState?: (live: boolean) => void): () => void {
  const ctrl = new AbortController();
  let stopped = false;
  let wait = 1000;

  const run = async () => {
    while (!stopped) {
      try {
        const res = await fetch(`/api${path}`, {
          headers: { Authorization: `Bearer ${token.get()}`, Accept: "text/event-stream" },
          signal: ctrl.signal,
          cache: "no-store",
        });
        if (res.status === 404) return onState?.(false);
        if (!res.ok || !res.body) throw new Error(String(res.status));
        onState?.(true);
        wait = 1000;
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          let i: number;
          while ((i = buf.indexOf("\n\n")) >= 0) {
            const block = buf.slice(0, i);
            buf = buf.slice(i + 2);
            let event = "message";
            const data: string[] = [];
            for (const line of block.split("\n")) {
              if (line.startsWith("event:")) event = line.slice(6).trim();
              else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
            }
            if (data.length) onEvent(event, JSON.parse(data.join("\n")));
          }
        }
        onState?.(false);
        if (stopped) return;
        onEvent("end", null);
        return;
      } catch {
        if (stopped) return;
        onState?.(false);
        await new Promise((r) => setTimeout(r, wait));
        wait = Math.min(wait * 2, 15_000);
      }
    }
  };
  void run();

  return () => {
    stopped = true;
    ctrl.abort();
  };
}
