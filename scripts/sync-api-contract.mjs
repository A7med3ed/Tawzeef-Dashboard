import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const source = process.argv[2] ?? process.env.LANDASKAB_OPENAPI_PATH;

if (!source) {
  throw new Error(
    "Pass the Laravel OpenAPI file: npm run api:sync -- <path-to-openapi.yaml>",
  );
}

const sourcePath = path.resolve(source);
const outputPath = path.resolve("contracts/landaskab-api.yaml");

await readFile(sourcePath, "utf8");
await mkdir(path.dirname(outputPath), { recursive: true });
await copyFile(sourcePath, outputPath);

console.log(`Synced ${sourcePath} to ${outputPath}`);
