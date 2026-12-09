import fs from "node:fs";
import path from "node:path";

const root = path.join("src", "i18n", "locales");

export function listCatalogFiles(language) {
  const directory = path.join(root, language);
  const walk = (current) =>
    fs.readdirSync(current, { withFileTypes: true }).flatMap((entry) => {
      const file = path.join(current, entry.name);
      return entry.isDirectory() ? walk(file) : [file];
    });

  return walk(directory)
    .filter((file) => file.endsWith(".json"))
    .map((file) => path.relative(directory, file))
    .sort();
}

export function catalogPath(language, namespace) {
  const matchingFiles = listCatalogFiles(language).filter(
    (file) => path.basename(file, ".json") === namespace,
  );
  if (matchingFiles.length !== 1)
    throw new Error(
      `Expected one ${language} catalog for namespace "${namespace}", found ${matchingFiles.length}`,
    );
  return path.join(root, language, matchingFiles[0]);
}

export function readCatalog(language, namespace) {
  return JSON.parse(fs.readFileSync(catalogPath(language, namespace), "utf8"));
}
