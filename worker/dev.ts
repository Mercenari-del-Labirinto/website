import { spawn } from "node:child_process";
import { forms } from "../src/forms/index.ts";

// Cloudflare's testing secret accepts any token and reports example.com.
const vars = [
  "TURNSTILE_SECRET:1x0000000000000000000000000000000AA",
  "TURNSTILE_HOSTNAMES:example.com",
  ...forms.map((form) => `${form.recipientsSecret}:test@example.com`),
];

spawn(
  "wrangler",
  [
    "dev",
    "-c",
    "worker/wrangler.jsonc",
    ...vars.flatMap((value) => ["--var", value]),
  ],
  { stdio: "inherit" },
).on("exit", (code) => process.exit(code ?? 0));
