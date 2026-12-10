import type { ExecResult, FsEntry, FsFile, LinkEvents, MachineLink } from "@/shared/lib/machine-socket";
import { MachineExecError, MachineFsError } from "@/shared/lib/machine-socket";
import { previewProposal } from "@/shared/config/preview";

/**
 * What the learner's machine holds in a dev preview frame, standing in for the runner's socket: the work directory's files,
 * a terminal session already under way and the page nginx serves on port 80. Reached only through `previewMachine`, behind
 * `import.meta.env.DEV` and a preview flag, so no production chunk holds it.
 */

const PROMPT = "\x1b[1;32mlearner@lab-7f3a\x1b[0m:\x1b[1;34m~/lab\x1b[0m$ ";

export interface SeedFile {
  path: string;
  content: string;
  /** False for a file the learner cannot write (root-owned): it opens read-only. */
  writable: boolean;
  /** Where a symlink points. */
  link?: string;
}

const SERVER_JS = `const http = require("node:http");
const books = require("./books.json");

// the API the setup script started on :3000
const TYPE = {
  "Content-Type": "application/json",
};

function send(res, code, body) {
  res.writeHead(code, TYPE);
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  if (req.url === "/api/books") {
    return send(res, 200, { data: books });
  }
  send(res, 404, { error: "NOT_FOUND" });
});

server.listen(3000, "127.0.0.1", () => {
  console.log("api listening on :3000");
});
`;

const BOOKS_JSON = `[
  { "code": "BK-001", "title": "Clean Code" },
  { "code": "BK-002", "title": "Designing Data" },
  { "code": "BK-003", "title": "Pragmatic Programmer" },
  { "code": "BK-004", "title": "Refactoring" },
  { "code": "BK-005", "title": "Release It!" },
  { "code": "BK-006", "title": "SRE" }
]
`;

const PACKAGE_JSON = `{
  "name": "books-api",
  "version": "1.0.0",
  "private": true,
  "scripts": { "start": "node server.js" },
  "engines": { "node": ">=22" }
}
`;

const NOTES = `# Ghi chú của tôi

- API chạy ở cổng 3000, đã bật sẵn (xem app/server.js).
- Cấu hình nginx nằm ở /etc/nginx/sites-available/default, tệp nginx/default ở đây chỉ là đường dẫn tắt, chỉ đọc.
- Sau mỗi lần sửa: sudo nginx -t && sudo service nginx reload
`;

const NGINX_DEFAULT = `server {
    listen 80 default_server;
    listen [::]:80 default_server;

    root /var/www/html;
    index index.html index.nginx-debian.html;
    server_name _;

    location / {
        # First attempt to serve request as file, then
        # as directory, then fall back to displaying a 404.
        try_files $uri $uri/ =404;
    }
}
`;

export const SEED_FILES: SeedFile[] = [
  { path: "app/server.js", content: SERVER_JS, writable: true },
  { path: "app/books.json", content: BOOKS_JSON, writable: true },
  { path: "app/package.json", content: PACKAGE_JSON, writable: true },
  { path: "notes.md", content: NOTES, writable: true },
  { path: "vendor/README.txt", content: "Thư mục này thuộc root: đọc được, không thêm hay xoá được.\n", writable: false },
  { path: "nginx/default", content: NGINX_DEFAULT, writable: false, link: "/etc/nginx/sites-available/default" },
];

const nl = (...lines: string[]) => lines.join("\r\n") + "\r\n";

/** A session already under way: install, start, a 404, an edit, a reload, and the JSON through nginx; ends at a prompt. */
export const TRANSCRIPT = [
  `${PROMPT}sudo apt-get install -y nginx`,
  nl(
    "",
    "Reading package lists... Done",
    "Building dependency tree... Done",
    "The following additional packages will be installed:",
    "  nginx-common",
    "\x1b[2m0 upgraded, 2 newly installed, 0 to remove and 0 not upgraded.\x1b[0m",
    "Need to get 564 kB of archives.",
    "Get:1 http://archive.ubuntu.com/ubuntu noble/main amd64 nginx-common all 1.24.0-2ubuntu7 [31.2 kB]",
    "Get:2 http://archive.ubuntu.com/ubuntu noble/main amd64 nginx amd64 1.24.0-2ubuntu7 [533 kB]",
    "Fetched 564 kB in 1s (612 kB/s)",
    "Setting up nginx-common (1.24.0-2ubuntu7) ...",
    "Setting up nginx (1.24.0-2ubuntu7) ...",
    "\x1b[32m * Starting nginx nginx\x1b[0m                                   [ OK ]",
  ),
  `${PROMPT}sudo service nginx start`,
  nl("", ` * Starting nginx nginx                                   [ OK ]`),
  `${PROMPT}curl -s localhost/api/books | head -n 4`,
  nl(
    "",
    "<html>",
    "<head><title>404 Not Found</title></head>",
    "<body>",
    "<center><h1>404 Not Found</h1></center><hr><center>nginx/1.24.0 (Ubuntu)</center>",
  ),
  `${PROMPT}sudo nano /etc/nginx/sites-available/default`,
  "\r\n",
  `${PROMPT}sudo nginx -t`,
  nl(
    "",
    "nginx: the configuration file /etc/nginx/nginx.conf syntax is ok",
    "nginx: configuration file /etc/nginx/nginx.conf test is \x1b[1;32msuccessful\x1b[0m",
  ),
  `${PROMPT}sudo service nginx reload`,
  "\r\n",
  `${PROMPT}curl -s localhost/api/books | head -c 190`,
  nl("", '{"data":[{"code":"BK-001","title":"Clean Code","author":"Robert C. Martin","year":2008},{"code":"BK-002","title":"Designing Data-Intensive Applications","author":"Martin Kleppmann"'),
  PROMPT,
].join("");

/** The page nginx serves on port 80 (a fixture of the runner-served page). */
export const PREVIEW_PAGE = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Thư viện sách cinx</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font:15px/1.5 system-ui,sans-serif;color:#14132b;background:#f5f5fb}
  header{padding:28px 32px;background:#16143a;color:#fff}
  header p{margin:4px 0 0;color:#b9b8d9;font-size:13px}
  h1{margin:0;font-size:22px}
  main{padding:24px 32px;display:grid;gap:12px;max-width:640px}
  .b{display:flex;align-items:center;gap:14px;background:#fff;border-radius:12px;padding:12px 16px;box-shadow:0 0 0 1px #e4e4f0}
  .c{font:600 12px ui-monospace,monospace;background:#e8e7fb;color:#4338ca;border-radius:6px;padding:3px 8px}
  .t{font-weight:700}.a{color:#51506e;font-size:13px}.y{margin-left:auto;color:#64637f;font-size:13px}
  footer{padding:0 32px 24px;color:#64637f;font-size:12px}
</style></head>
<body>
<header><h1>Thư viện sách cinx</h1><p>Phục vụ qua nginx ở cổng 80, chuyển tiếp tới API cổng 3000</p></header>
<main>
  <div class="b"><span class="c">BK-001</span><div><div class="t">Clean Code</div><div class="a">Robert C. Martin</div></div><span class="y">2008</span></div>
  <div class="b"><span class="c">BK-002</span><div><div class="t">Designing Data-Intensive Applications</div><div class="a">Martin Kleppmann</div></div><span class="y">2017</span></div>
  <div class="b"><span class="c">BK-003</span><div><div class="t">The Pragmatic Programmer</div><div class="a">Andrew Hunt</div></div><span class="y">1999</span></div>
  <div class="b"><span class="c">BK-004</span><div><div class="t">Refactoring</div><div class="a">Martin Fowler</div></div><span class="y">2018</span></div>
</main>
<footer>nginx/1.24.0 (Ubuntu) · 6 cuốn sách</footer>
</body></html>`;

/** The API's own port in a second preview tab (concepts with labelled ports). */
const API_PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;padding:20px;font:13px/1.6 ui-monospace,monospace;color:#14132b;background:#fff;white-space:pre}</style></head><body>{
  "data": [
    { "code": "BK-001", "title": "Clean Code", "author": "Robert C. Martin", "year": 2008 },
    { "code": "BK-002", "title": "Designing Data-Intensive Applications", "author": "Martin Kleppmann", "year": 2017 },
    { "code": "BK-003", "title": "The Pragmatic Programmer", "author": "Andrew Hunt", "year": 1999 }
  ],
  "total": 6
}</body></html>`;

/** The three lines nginx refused, as a learner would select them. */
export const REFUSED_LINES = 'nginx: [emerg] unknown directive "proxy_pas" in /etc/nginx/sites-enabled/default:12\nnginx: configuration file /etc/nginx/nginx.conf test failed\nlabctl: cấu hình lỗi, nginx vẫn chạy cấu hình cũ';

/** "le-ask": the reload a learner just ran, refused by nginx -t; its three lines are the selection CozX is asked about. */
const FAILED_RELOAD = [
  `${PROMPT}labctl reload nginx`,
  nl(
    "",
    'nginx: [emerg] unknown directive "proxy_pas" in /etc/nginx/sites-enabled/default:12',
    "nginx: configuration file /etc/nginx/nginx.conf test failed",
    "\x1b[33mlabctl: cấu hình lỗi, nginx vẫn chạy cấu hình cũ\x1b[0m",
  ),
].join("");

/** The second terminal: the API kept running in the foreground while the first one works. */
const SECOND = [
  `${PROMPT}cd app && node server.js`,
  nl(
    "",
    "\x1b[32mAPI sách đang chạy ở http://localhost:3000\x1b[0m",
    "GET /api/books 200 4.1 ms",
    "GET /api/books 200 2.7 ms",
    "GET /api/books?limit=2 200 1.9 ms",
    "GET /favicon.ico 404 0.6 ms",
    "GET /api/books 200 2.2 ms",
  ),
].join("");

const ROOT = "/home/learner/lab";
const OPENING = ["app/server.js", "nginx/default"];

/** A machine that answers like the runner: files kept in memory, typing echoed locally, no scripts. */
export function previewMachine(events: LinkEvents): Promise<MachineLink> {
  const files = new Map(SEED_FILES.map((f) => [`${ROOT}/${f.path}`, { content: f.content, writable: f.writable, link: f.link }]));
  // folders that exist on their own (made empty, or kept after their files moved)
  const folders = new Set<string>(["tmp"].map((d) => `${ROOT}/${d}`));
  // a folder root owns: listed read-only, nothing is added to it, moved or deleted
  const rootOwned = new Set([`${ROOT}/vendor`]);
  const underRoot = (path: string) => [...rootOwned].some((d) => path === d || path.startsWith(`${d}/`));
  const subs = new Map<number, Set<(d: string) => void>>();
  const history = new Map<number, string>([[1, previewProposal("le-ask") ? TRANSCRIPT.slice(0, -PROMPT.length) + FAILED_RELOAD + PROMPT : TRANSCRIPT], [2, SECOND], [3, PROMPT]]);
  let typed = 0;
  const out = (d: string, term = 1) => { history.set(term, (history.get(term) ?? "") + d); subs.get(term)?.forEach((f) => f(d)); };
  const dirsOf = (dir: string): FsEntry[] => {
    const seen = new Map<string, FsEntry>();
    for (const d of folders) {
      if (!d.startsWith(`${dir}/`)) continue;
      const name = d.slice(dir.length + 1).split("/")[0];
      seen.set(name, { name, dir: true, size: 0, writable: !rootOwned.has(`${dir}/${name}`) });
    }
    for (const [path, f] of files) {
      if (!path.startsWith(`${dir}/`)) continue;
      const rest = path.slice(dir.length + 1);
      const [name, ...more] = rest.split("/");
      if (more.length) seen.set(name, { name, dir: true, size: 0, writable: !rootOwned.has(`${dir}/${name}`) });
      else seen.set(name, { name, dir: false, size: f.content.length, writable: f.writable, link: f.link });
    }
    return [...seen.values()];
  };
  const link: MachineLink = {
    input: (d, term = 1) => {
      if (d === "\r") { typed = 0; out(`\r\n${PROMPT}`, term); }
      else if (d === "\x7f") { if (typed > 0) { typed -= 1; out("\b \b", term); } }
      else if (d >= " " && !d.startsWith("\x1b")) { typed += d.length; out(d, term); }
    },
    resize: () => undefined,
    subscribe: (fn, term = 1) => {
      fn(history.get(term) ?? PROMPT);
      const set = subs.get(term) ?? new Set();
      set.add(fn);
      subs.set(term, set);
      return () => { set.delete(fn); };
    },
    list: async (path): Promise<FsEntry[]> => dirsOf(path),
    read: async (path): Promise<FsFile> => {
      const f = files.get(path);
      if (!f) throw new MachineFsError("NOT_FOUND");
      return { content: f.content, writable: f.writable };
    },
    write: async (path, content) => {
      const f = files.get(path);
      if ((f && !f.writable) || underRoot(path)) throw new MachineFsError("DENIED");
      files.set(path, { content, writable: true, link: undefined });
    },
    mkdir: async (path) => {
      if (underRoot(path)) throw new MachineFsError("DENIED");
      for (let at = path; at.length > ROOT.length; at = at.slice(0, at.lastIndexOf("/"))) folders.add(at);
    },
    rename: async (path, to) => {
      const within = (p: string) => p === path || p.startsWith(`${path}/`);
      const mv = (p: string) => to + p.slice(path.length);
      const isDir = folders.has(path) || [...files.keys()].some((p) => p.startsWith(`${path}/`));
      if (!isDir && !files.has(path)) throw new MachineFsError("NOT_FOUND");
      if (files.has(to) || folders.has(to)) throw new MachineFsError("FAILED");
      if (underRoot(path) || underRoot(to)) throw new MachineFsError("DENIED");
      for (const [p, f] of [...files]) if (within(p)) { files.delete(p); files.set(mv(p), f); }
      for (const d of [...folders]) if (within(d)) { folders.delete(d); folders.add(mv(d)); }
      for (let at = to.slice(0, to.lastIndexOf("/")); at.length > ROOT.length; at = at.slice(0, at.lastIndexOf("/"))) folders.add(at);
    },
    remove: async (path) => {
      const within = (p: string) => p === path || p.startsWith(`${path}/`);
      if (!folders.has(path) && ![...files.keys()].some(within)) throw new MachineFsError("NOT_FOUND");
      if (underRoot(path)) throw new MachineFsError("DENIED");
      for (const p of [...files.keys()]) if (within(p)) files.delete(p);
      for (const d of [...folders]) if (within(d)) folders.delete(d);
    },
    exec: async (): Promise<ExecResult> => { throw new MachineExecError("FORBIDDEN"); },
    retry: () => undefined,
    close: () => subs.clear(),
    fixture: { page: PREVIEW_PAGE, opening: OPENING, pages: { 80: PREVIEW_PAGE, 3000: API_PAGE } },
  };
  window.setTimeout(() => events.onState("open"), 0);
  return Promise.resolve(link);
}
