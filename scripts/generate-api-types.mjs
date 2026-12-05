import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { createClient } from "@hey-api/openapi-ts";

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const source =
  args.find((argument) => argument !== "--check") ??
  process.env.LANDASKAB_OPENAPI_PATH ??
  "contracts/landaskab-api.yaml";
const sourcePath = path.resolve(source);
const outputPath = path.resolve("src/shared/services/generated");

async function generate(output) {
  await createClient({
    input: sourcePath,
    output,
    plugins: ["@hey-api/typescript"],
  });
}

if (checkOnly) {
  const temporaryRoot = await mkdtemp(
    path.join(os.tmpdir(), "landaskab-admin-api-check-"),
  );
  try {
    await generate(temporaryRoot);
    const generated = await readFile(
      path.join(temporaryRoot, "types.gen.ts"),
      "utf8",
    );
    const current = await readFile(
      path.join(outputPath, "types.gen.ts"),
      "utf8",
    ).catch(() => "");
    if (current !== generated) {
      throw new Error(
        "Generated API types are stale. Run npm run api:generate after syncing the backend contract.",
      );
    }
    console.log(`API types match ${sourcePath}`);
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true });
  }
} else {
  await generate(outputPath);
  console.log(`Generated API types from ${sourcePath}`);
}
