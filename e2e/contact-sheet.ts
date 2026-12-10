import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";
import { DESIGN_VIEWPORTS, VIEWPORTS } from "./support/viewports";

type Row = { title: string; project: string; status: string; findings: Record<string, string[]>; shot?: string };

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const slug = (s: string) => s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();

/**
 * Writes `index.html` and `findings.json` to UI_CHECK_OUT (default `e2e/.out/sheet`): each route and state
 * as a row of its design-width screenshots, then every width's findings. Only files it owns are replaced.
 */
export default class ContactSheet implements Reporter {
  private rows: Row[] = [];
  private out = path.resolve(process.env.UI_CHECK_OUT ?? "e2e/.out/sheet");

  onBegin() {
    rmSync(path.join(this.out, "shots"), { recursive: true, force: true });
    mkdirSync(path.join(this.out, "shots"), { recursive: true });
  }

  onTestEnd(test: TestCase, result: TestResult) {
    const project = test.parent.project()?.name ?? "";
    const findingsAtt = result.attachments.find((a) => a.name === "findings");
    const findings = findingsAtt?.body ? JSON.parse(findingsAtt.body.toString()) : {};
    if (!findingsAtt && result.error) findings.error = [result.error.message ?? "test failed before its checks ran"];
    const shotAtt = result.attachments.find((a) => a.name === "screenshot");
    let shot: string | undefined;
    if (shotAtt) {
      shot = `shots/${slug(test.title)}@${project}.png`;
      if (shotAtt.path) copyFileSync(shotAtt.path, path.join(this.out, shot));
      else if (shotAtt.body) writeFileSync(path.join(this.out, shot), shotAtt.body);
    }
    this.rows.push({ title: test.title, project, status: result.status, findings, shot });
  }

  onEnd() {
    const order = VIEWPORTS.map((v) => v.name as string);
    const titles = [...new Set(this.rows.map((r) => r.title))];
    const sections = titles.map((title) => {
      const rows = this.rows.filter((r) => r.title === title).sort((a, b) => order.indexOf(a.project) - order.indexOf(b.project));
      const shots = DESIGN_VIEWPORTS.map((name) => {
        const row = rows.find((r) => r.project === name);
        return `<figure><figcaption>${name}</figcaption>${row?.shot ? `<a href="${row.shot}"><img src="${row.shot}" loading="lazy" alt="${escape(title)} at ${name}"></a>` : "<i>not run</i>"}</figure>`;
      }).join("");
      const widths = rows.map((r) => {
        const kinds = Object.entries(r.findings).filter(([, list]) => list.length);
        const summary = kinds.length ? kinds.map(([k, list]) => `${k} ${list.length}`).join(" · ") : "clean";
        const detail = kinds.map(([k, list]) => `<li><b>${escape(k)}</b><ul>${list.map((d) => `<li>${escape(d)}</li>`).join("")}</ul></li>`).join("");
        return `<details${kinds.length ? "" : " class=ok"}><summary><code>${r.project}</code> ${escape(summary)}</summary><ul>${detail}</ul></details>`;
      }).join("");
      return `<section><h2>${escape(title)}</h2><div class=shots>${shots}</div>${widths}</section>`;
    }).join("");
    const failing = this.rows.filter((r) => r.status !== "passed").length;
    writeFileSync(path.join(this.out, "findings.json"), JSON.stringify(this.rows.map(({ title, project, status, findings }) => ({ title, project, status, findings })), null, 2));
    writeFileSync(path.join(this.out, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>UI check</title>
<style>body{margin:0;background:#f5f5fb;color:#14132b;font:14px/1.5 system-ui,sans-serif}main{padding:24px}h1{margin:0 0 4px;font-size:22px}p{margin:0 0 16px;color:#51506e}section{background:#fff;border-radius:12px;padding:16px;margin-bottom:16px}h2{margin:0 0 12px;font-size:16px}.shots{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;align-items:start;margin-bottom:12px}figure{margin:0}figcaption{font:600 12px system-ui;color:#51506e;margin-bottom:4px}img{display:block;width:100%;max-height:640px;object-fit:cover;object-position:top;border:1px solid #e4e4f0;border-radius:8px}details{border-top:1px solid #e4e4f0;padding:6px 0}summary{cursor:pointer;color:#dc2626}details.ok summary{color:#16a34a}code{font-weight:600}ul{margin:4px 0;padding-left:20px}</style></head>
<body><main><h1>UI check</h1><p>${this.rows.length} runs · ${failing} failing · ${new Date().toISOString()}</p>${sections}</main></body></html>`);
    console.log(`contact sheet: ${path.join(this.out, "index.html")}`);
  }
}
