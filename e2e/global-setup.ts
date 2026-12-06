import { execSync } from "node:child_process";

// Make sure the e2e database has its tables and the starter foods before any test runs.
export default function globalSetup() {
  const env = { ...process.env, ...JSON.parse(process.env.E2E_BACKEND_ENV ?? "{}") };
  const run = (cmd: string) => execSync(cmd, { cwd: "../backend", env, stdio: "inherit" });
  run("node dist/db/migrate.js");
  run("node dist/db/seed.js");
}
