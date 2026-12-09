import fs from "node:fs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import ts from "typescript";
import { listCatalogFiles } from "./lib/i18n-catalogs.mjs";
const directory = "src/i18n/locales";
const english = listCatalogFiles("en");
assert.deepEqual(listCatalogFiles("ar"), english, "EN/AR catalog paths differ");
const namespaces = english.map((file) => path.basename(file, ".json"));
assert.equal(
  new Set(namespaces).size,
  namespaces.length,
  "Catalog namespaces must remain unique when files are grouped into folders",
);
const placeholders = (value) =>
  [...value.matchAll(/\{\{([^}]+)\}\}/g)].map((m) => m[1]).sort();
let total = 0;
const allKeys = new Set();
for (const file of english) {
  const en = JSON.parse(fs.readFileSync(path.join(directory, "en", file), "utf8")),
    ar = JSON.parse(fs.readFileSync(path.join(directory, "ar", file), "utf8"));
  const namespace = path.basename(file, ".json");
  for (const language of ["en", "ar"]) {
    const raw = fs.readFileSync(path.join(directory, language, file), "utf8");
    const names = [...raw.matchAll(/^\s*"([^"\n]+)":/gm)].map((m) => m[1]);
    assert.equal(
      names.length,
      new Set(names).size,
      `${language}/${file} duplicate key`,
    );
  }
  for (const key of Object.keys(en)) {
    allKeys.add(`${namespace}:${key}`);
    if (key.endsWith("_other"))
      allKeys.add(`${namespace}:${key.replace(/_other$/, "")}`);
  }
  for (const [key, value] of Object.entries(en)) {
    assert.equal(typeof ar[key], "string", `${file}:${key} Arabic missing`);
    assert.ok(value.trim() && ar[key].trim(), `${file}:${key} empty`);
    // Arabic dual/singular forms can omit a count whose meaning is grammatical.
    const plural = /_(zero|one|two|few|many|other)$/.test(key);
    if (!plural)
      assert.deepEqual(
        placeholders(ar[key]),
        placeholders(value),
        `${file}:${key} interpolation mismatch`,
      );
    assert.ok(
      !/&(?:apos|quot|amp|hellip|middot);/.test(value),
      `${file}:${key} unparsed JSX entity`,
    );
    assert.ok(
      !/<\/?(?:script|iframe|strong|b)\b/.test(ar[key]),
      `${file}:${key} raw HTML`,
    );
    total++;
  }
  for (const key of Object.keys(en).filter((k) => k.endsWith("_other"))) {
    const base = key.replace(/_other$/, "");
    for (const category of ["zero", "one", "two", "few", "many", "other"])
      assert.ok(
        ar[`${base}_${category}`],
        `${file}:${base} Arabic ${category} missing`,
      );
  }
  for (const key of Object.keys(ar))
    assert.ok(
      key in en ||
        (/_(?:zero|two|few|many)$/.test(key) &&
          `${key.replace(/_(?:zero|two|few|many)$/, "")}_other` in en),
      `${file}:${key} Arabic orphan`,
    );
}
const walk = (d) =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
    );
for (const file of walk("src").filter(
  (f) => /\.tsx?$/.test(f) && !f.includes("generated"),
)) {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const translates = (node) => {
    if (
      ts.isCallExpression(node) &&
      ["tr", "t", "enumLabel", "ownedText"].includes(
        node.expression.getText(source),
      )
    )
      return true;
    let found = false;
    ts.forEachChild(node, (child) => {
      if (translates(child)) found = true;
    });
    return found;
  };
  function visit(node) {
    if (ts.isCallExpression(node)) {
      if (
        ["tr", "t"].includes(node.expression.getText(source)) &&
        node.arguments[0] &&
        ts.isStringLiteralLike(node.arguments[0])
      )
        assert.ok(
          allKeys.has(node.arguments[0].text),
          `${file}: unknown translation ${node.arguments[0].text}`,
        );
      if (
        ts.isPropertyAccessExpression(node.expression) &&
        ["includes", "indexOf"].includes(node.expression.name.text) &&
        ts.isArrayLiteralExpression(node.expression.expression)
      )
        assert.ok(
          !translates(node.expression.expression),
          `${file}: translated canonical membership test`,
        );
      if (node.expression.getText(source) === "useState")
        assert.ok(
          !node.arguments.some(translates),
          `${file}: language-dependent initial state`,
        );
    }
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText(source) === "value" &&
      [
        "input",
        "select",
        "option",
        "textarea",
        "AppSelect",
        "ReferenceSelect",
        "ServerSelect",
        "TextField",
        "SelectField",
        "VacancyInput",
        "VacancySelect",
        "ProfileInput",
        "ProfileSelect",
      ].includes(node.parent.parent.tagName?.getText(source))
    )
      assert.ok(!translates(node), `${file}: translated submitted value`);
    ts.forEachChild(node, visit);
  }
  visit(source);
}
const keys = spawnSync(
  process.execPath,
  ["scripts/generate-i18n-keys.mjs", "--check"],
  { encoding: "utf8" },
);
assert.equal(keys.status, 0, keys.stdout + keys.stderr);
console.log(
  `PASS ${english.length} namespaces, ${total} English keys, Arabic coverage / plural families / placeholders / generated keys`,
);
