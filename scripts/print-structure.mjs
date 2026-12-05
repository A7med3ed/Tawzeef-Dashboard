import { readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const lines = ["src/"];
function visit(directory, prefix = "") {
  const entries = readdirSync(directory, { withFileTypes: true }).sort(
    (a, b) =>
      Number(b.isDirectory()) - Number(a.isDirectory()) ||
      a.name.localeCompare(b.name, "en"),
  );
  entries.forEach((entry, index) => {
    const last = index === entries.length - 1;
    lines.push(
      `${prefix}${last ? "`-- " : "|-- "}${entry.name}${entry.isDirectory() ? "/" : ""}`,
    );
    if (entry.isDirectory())
      visit(join(directory, entry.name), prefix + (last ? "    " : "|   "));
  });
}
visit(join(root, "src"));
lines.push("", "tests/");
visit(join(root, "tests"));
const tree = lines.join("\n") + "\n";
if (process.argv.includes("--write")) {
  writeFileSync(join(root, "docs", "structure-tree.txt"), tree, "utf8");
  console.log("Updated docs/structure-tree.txt");
} else {
  process.stdout.write(tree);
}
