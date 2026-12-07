import { spawn } from "node:child_process";

const ANSI = /\u001b\[[0-9;?]*[ -\/]*[@-~]|\u001b\][^\u0007]*\u0007/g;
export const stripAnsi = (s: string) => s.replace(ANSI, "");

export type RunOpts = {
  cwd: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs: number;
  onData: (chunk: string) => void;
  shouldAbort?: () => Promise<boolean>;
  input?: string;
};

export class RunError extends Error {
  constructor(public code: string, message: string, public output = "") {
    super(message);
  }
}

export function run(cmd: string, args: string[], o: RunOpts): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd: o.cwd, env: { ...process.env, ...o.env, CI: "1", NO_COLOR: "1", FORCE_COLOR: "0", TERM: "dumb" } });
    let out = "";
    const take = (b: Buffer) => {
      const s = stripAnsi(b.toString());
      out = (out + s).slice(-200_000);
      o.onData(s);
    };
    child.stdout.on("data", take);
    child.stderr.on("data", take);
    child.stdin.on("error", () => undefined);
    if (o.input !== undefined) child.stdin.end(o.input);
    else child.stdin.end();

    let killed: RunError | undefined;
    const kill = (e: RunError) => {
      killed = e;
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 5000).unref();
    };
    const timer = setTimeout(() => kill(new RunError("BUILD_TIMEOUT", "stopped after the time limit")), o.timeoutMs);
    const poll = setInterval(async () => {
      if (o.shouldAbort && (await o.shouldAbort().catch(() => false))) kill(new RunError("CANCELED", "canceled"));
    }, 5000);

    child.on("error", (e) => {
      clearTimeout(timer);
      clearInterval(poll);
      reject(new RunError("BUILD_FAILED", e.message, out));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      clearInterval(poll);
      if (killed) return reject(killed);
      if (code === 0) return resolve(out);
      reject(new RunError(classify(out), `${cmd} exited with code ${code}`, out));
    });
  });
}

export function classify(output: string): string {
  if (/ANDROID_HOME|ANDROID_SDK_ROOT|SDK location not found/i.test(output)) return "ANDROID_SDK_MISSING";
  if (/OutOfMemoryError|Java heap space|Metaspace/i.test(output)) return "GRADLE_OUT_OF_MEMORY";
  if (/invalid.*token|not logged in|authentication failed|Unauthorized/i.test(output)) return "EXPO_TOKEN_INVALID";
  if (/eas init|projectId|EAS project not configured/i.test(output)) return "EAS_PROJECT_NOT_INITIALIZED";
  return "BUILD_FAILED";
}
