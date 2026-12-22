// `pnpm e2e:system:full`: puts the E2E stack back to its fixed data (cinx-backend/scripts/e2e), then runs the system tests.
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

const backend = process.env.CINX_BACKEND ?? "../cinx-backend";
const script = join(backend, "scripts", "e2e", "stack.py");
if (!existsSync(script)) {
  console.error(`${script} not found: set CINX_BACKEND to the backend checkout`);
  process.exit(1);
}

const run = (command, args, options = {}) => {
  const { status } = spawnSync(command, args, { stdio: "inherit", env: { ...process.env, PYTHONIOENCODING: "utf-8" }, ...options });
  if (status !== 0) process.exit(status ?? 1);
};

// the seed needs Python 3.10+ and argon2-cffi
const [python, ...version] = process.platform === "win32" ? ["py", "-3.12"] : ["python3"];
run(python, [...version, script, "reset"]);

// sessions and the admin's two-step secret belong to the data just replaced
rmSync("e2e/.out/system/tokens.json", { force: true });
rmSync("e2e/.out/system/admin-totp.secret", { force: true });

run(process.execPath, ["node_modules/@playwright/test/cli.js", "test", "-c", "playwright.system.config.ts", ...process.argv.slice(2)]);
