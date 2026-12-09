import fs from "node:fs";
import path from "node:path";
import { listCatalogFiles } from "./lib/i18n-catalogs.mjs";
const keys = [];
const catalogs = listCatalogFiles("en");
for (const file of catalogs)
  for (const key of Object.keys(
    JSON.parse(fs.readFileSync(path.join("src/i18n/locales/en", file), "utf8")),
  )) {
    const ns = path.basename(file, ".json");
    keys.push(JSON.stringify(`${ns}:${key}`));
    if (key.endsWith("_other"))
      keys.push(JSON.stringify(`${ns}:${key.replace(/_other$/, "")}`));
  }
const output =
  "/** Generated from the English semantic-key catalog. */\nexport type Namespace = " +
  [...new Set(catalogs.map((file) => path.basename(file, ".json")))]
    .sort()
    .map((namespace) => JSON.stringify(namespace))
    .join(" | ") +
  ";\nexport type CatalogKey =\n  " +
  keys.join("\n  | ") +
  ";\n";
if (process.argv.includes("--check")) {
  if (fs.readFileSync("src/i18n/keys.ts", "utf8") !== output)
    throw new Error("Run node scripts/generate-i18n-keys.mjs");
} else fs.writeFileSync("src/i18n/keys.ts", output);
