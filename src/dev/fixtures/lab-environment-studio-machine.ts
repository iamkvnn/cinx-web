import { MachineExecError, MachineFsError, type ExecResult, type LinkEvents, type MachineLink } from "@/shared/lib/machine-socket";
import { FAIL_MESSAGES, SERVER_JS, SETUP_LOG, SOLVE_LOGS, TASKS } from "./lab-environment-studio-data";

const PROMPT = "\x1b[1;32mlearner@lab\x1b[0m:\x1b[1;34m~/lab\x1b[0m$ ";
const GREETING = "\x1b[2mUbuntu 24.04 LTS · máy thử, không tính phút\x1b[0m\r\n";

const crlf = (s: string) => s.replace(/\r?\n/g, "\r\n");

/** A handful of canned answers, enough to feel a shell: the Studio preview has no runner behind it. */
function answer(cmd: string, env: { installed: boolean }): string {
  const c = cmd.trim();
  if (!c) return "";
  if (c === "ls") return "app  server.log";
  if (c === "pwd") return "/home/learner/lab";
  if (c === "node -v") return "v22.11.0";
  if (c === "cat app/server.js") return SERVER_JS;
  if (c === "curl -s localhost:3000/api/books") return '[{"code":"VH0101","title":"Dế Mèn phiêu lưu ký"},{"code":"KH0202","title":"Vũ trụ trong vỏ hạt dẻ"}]';
  if (c.startsWith("curl") && c.includes("localhost")) return env.installed ? '[{"code":"VH0101","title":"Dế Mèn phiêu lưu ký"}]' : "curl: (7) Failed to connect to localhost port 80 after 0 ms: Couldn't connect to server";
  if (/^(sudo )?apt(-get)? install/.test(c)) { env.installed = true; return "Reading package lists... Done\nSetting up nginx (1.24.0-2ubuntu7) ..."; }
  if (c === "nginx -v") return env.installed ? "nginx version: nginx/1.24.0 (Ubuntu)" : "bash: nginx: command not found";
  return `bash: ${c.split(" ")[0]}: command not found`;
}

/**
 * The test machine in a Studio preview frame, in place of the runner's socket. A script is judged by its text, like the
 * check of the fixture: a check that holds on port 3000 passes on a fresh machine, a solve script that is not empty makes
 * its task's check pass, a check says why not. The task is read from the label ("Script kiểm · 2. …").
 */
export function previewStudioMachine(events: LinkEvents): Promise<MachineLink> {
  const subs = new Set<(d: string) => void>();
  let history = `${GREETING}${PROMPT}`;
  const out = (d: string) => { history += d; subs.forEach((f) => f(d)); };
  const env = { installed: false };
  const solved = new Set<number>();
  let line = "";

  const exec = async (script: string, label: string): Promise<ExecResult> => {
    const n = Number(/(\d+)\./.exec(label)?.[1] ?? 0);
    const task = TASKS[n - 1];
    out(`\r\n\x1b[1;36m── ${label} ──\x1b[0m\r\n`);
    let res: ExecResult;
    if (label.startsWith("Script giải")) {
      const ok = script.trim() !== "";
      if (ok) solved.add(n);
      res = { exitCode: ok ? 0 : 1, timeMs: 2_400, output: ok ? (task ? SOLVE_LOGS[task.id] ?? "" : "") : "bash: dòng 1: script trống" };
    } else if (label.startsWith("Script kiểm")) {
      const pass = script.includes("localhost:3000") || solved.has(n);
      res = { exitCode: pass ? 0 : 1, timeMs: 260, output: pass ? "" : /echo "([^"]+)"/.exec(script)?.[1] ?? FAIL_MESSAGES[0] };
    } else {
      solved.clear();
      res = { exitCode: 0, timeMs: 3_200, output: SETUP_LOG };
    }
    const mark = res.exitCode === 0 ? "\x1b[32m✓ thoát 0\x1b[0m" : `\x1b[31m✕ thoát ${res.exitCode}\x1b[0m`;
    out(`${res.output.trim() ? `${crlf(res.output.replace(/\n+$/, ""))}\r\n` : ""}${mark}\r\n${PROMPT}`);
    return res;
  };

  const denied = () => Promise.reject(new MachineFsError("DENIED"));
  const link: MachineLink = {
    input: (d) => {
      for (const ch of d) {
        if (ch === "\r") {
          const text = answer(line, env);
          line = "";
          out(`\r\n${text ? `${crlf(text)}\r\n` : ""}${PROMPT}`);
        } else if (ch === "\x7f") {
          if (line) { line = line.slice(0, -1); out("\b \b"); }
        } else if (ch >= " ") {
          line += ch;
          out(ch);
        }
      }
    },
    resize: () => undefined,
    subscribe: (fn) => {
      fn(history);
      subs.add(fn);
      return () => { subs.delete(fn); };
    },
    list: () => denied(),
    read: () => denied(),
    write: () => denied(),
    mkdir: () => denied(),
    rename: () => denied(),
    remove: () => denied(),
    exec: (script, label) => (label ? exec(script, label) : Promise.reject(new MachineExecError("FORBIDDEN"))),
    retry: () => undefined,
    close: () => subs.clear(),
  };
  window.setTimeout(() => events.onState("open"), 0);
  return Promise.resolve(link);
}
