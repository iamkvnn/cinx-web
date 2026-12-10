/** `web-static`: the learner's index.html with the css and js it names inlined, so one `srcdoc` runs the page with no server. */
export function staticPage(files: Record<string, string>): string {
  const html = files["index.html"] ?? files["public/index.html"] ?? "<!doctype html><html><body></body></html>";
  const read = (ref: string) => files[ref.replace(/^\.?\//, "")];
  return html
    .replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi, (tag) => {
      const href = /href=["']([^"']+)["']/i.exec(tag)?.[1];
      const css = href ? read(href) : undefined;
      return css === undefined ? tag : `<style>${css}</style>`;
    })
    .replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, _a, src: string) => {
      const js = read(src);
      // a closing tag inside the code would end the inline script early
      return js === undefined ? tag : `<script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
    });
}

/** Where a Sandpack `react-ts` project starts: the lab's `src/main` or its `App`, mounted by an entry the bundler owns. */
export function sandpackFiles(files: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, content] of Object.entries(files)) {
    // config, lockfiles and tests belong to the runner, not to the page
    if (/(^|\/)(package\.json|vite\.config\.[jt]s|vitest\.config\.[jt]s|tsconfig.*\.json)$/.test(path) || /\.(test|spec)\.[jt]sx?$/.test(path)) continue;
    out[`/${path}`] = content;
  }
  const own = ["src/main", "src/index"].find((base) => files[`${base}.tsx`] !== undefined || files[`${base}.jsx`] !== undefined);
  out["/index.tsx"] = own
    ? `import "./${own}";\n`
    : `import { StrictMode } from "react";\nimport { createRoot } from "react-dom/client";\nimport App from "./src/App";\n\ncreateRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);\n`;
  return out;
}
