"use client";

import { useEffect, useRef, useState } from "react";
import { subscribe } from "@/lib/stream";

const ANSI = /\u001b\[[0-9;?]*[ -/]*[@-~]/g;
const MAX = 400_000;
const STATUS: Record<string, string> = { queued: "Waiting for the worker", running: "Building", done: "Finished", failed: "Failed", canceled: "Canceled" };

export function LiveLog({ buildId, onClose }: { buildId: string; onClose(): void }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<string>("");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [follow, setFollow] = useState(true);
  const box = useRef<HTMLPreElement>(null);

  useEffect(() => {
    setText("");
    setStatus("");
    const stop = subscribe(
      `/builds/${buildId}/log/stream`,
      (event, data) => {
        if (event === "snapshot") {
          setText(String(data.log ?? "").replace(ANSI, ""));
          setStatus(data.status);
          setErrorCode(data.errorCode);
        } else if (event === "log") {
          setText((t) => (t + String(data.chunk).replace(ANSI, "")).slice(-MAX));
        } else if (event === "status") {
          setStatus(data.status);
          setErrorCode(data.errorCode);
        }
      },
      setLive,
    );
    return stop;
  }, [buildId]);

  useEffect(() => {
    if (follow && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [text, follow]);

  const running = status === "running" || status === "queued";

  return (
    <div className="grid" style={{ gap: 8 }}>
      <div className="row between">
        <div className="row" style={{ gap: 12 }}>
          <b className="small">Build log</b>
          <span className={`badge ${status}`}>
            {STATUS[status] ?? "Connecting"}
            {errorCode ? `, ${errorCode}` : ""}
          </span>
          {running ? <span className={`live${live ? " on" : ""}`}>{live ? "Live" : "Reconnecting"}</span> : null}
        </div>
        <div className="row" style={{ gap: 6 }}>
          {!follow ? (
            <button className="quiet" onClick={() => setFollow(true)}>Jump to latest</button>
          ) : null}
          <button className="quiet" onClick={onClose}>Close</button>
        </div>
      </div>
      <pre
        ref={box}
        className="log"
        onScroll={(e) => {
          const el = e.currentTarget;
          setFollow(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
        }}
      >
        {text || (running ? "Waiting for output…" : "The log is empty.")}
      </pre>
    </div>
  );
}
