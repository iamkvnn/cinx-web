// Bundles the narrated-video composition (src/remotion) into dist/remotion/, beside the app's own build, so the render
// worker can open it at `${BUNDLE_ROOT}/remotion/`. Run after `pnpm build`, which empties dist/:  pnpm build && pnpm build:remotion
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { enableTailwind } from "@remotion/tailwind-v4";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "dist", "remotion");

// the stylesheet names the app's own faces by root-relative URLs (/fonts/…): they resolve against the host that serves
// the build, so webpack must leave them alone
function keepRootUrls(rules) {
  for (const rule of rules ?? []) {
    for (const use of [rule.use ?? []].flat()) {
      if (typeof use === "object" && String(use.loader).includes("css-loader")) {
        use.options = { ...use.options, url: { filter: (url) => !url.startsWith("/") } };
      }
    }
    keepRootUrls(rule.oneOf);
    keepRootUrls(rule.rules);
  }
}

await bundle({
  entryPoint: path.join(root, "src/remotion/index.ts"),
  outDir,
  publicDir: path.join(root, "public"),
  webpackOverride: (config) => {
    const next = enableTailwind(config);
    keepRootUrls(next.module?.rules);
    return { ...next, resolve: { ...next.resolve, alias: { ...next.resolve?.alias, "@": path.join(root, "src") } } };
  },
});

console.log(`remotion bundle: ${path.relative(root, outDir)}/index.html`);
