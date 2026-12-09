// Frontend-owned visible literals must pass through the EN/AR catalogs.
// This checks JSX text, display props and configured label catalogs; API values
// and authored content are outside the rule. Runtime tests cover data flow.
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { listCatalogFiles, readCatalog } from "./lib/i18n-catalogs.mjs";

const walk = (directory) =>
  fs
    .readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? walk(path.join(directory, entry.name))
        : [path.join(directory, entry.name)],
    );
const displayProps = new Set([
  "title",
  "placeholder",
  "aria-label",
  "aria-description",
  "alt",
  "label",
  "description",
  "subtitle",
  "empty",
  "emptyMessage",
  "loadingMessage",
  "helperText",
  "message",
  "text",
  "heading",
  "mobileTitle",
  "eyebrow",
  "emptyTitle",
  "retryLabel",
  "statusLabel",
  "emptyLabel",
  "ariaLabel",
  "confirmLabel",
  "cancelLabel",
]);
// These components use a prop named value for visible text in a description list.
const displayValueComponents = new Set([]);
// Brands, attribution, language autonyms, file formats and input examples.
const intentional = new Map([
  ["Landaskab", "product name"],
  ["GeoNames", "attribution"],
  ["CC BY 4.0", "license identifier"],
  ["English", "language autonym"],
  ["EN", "language code"],
  ["AR", "language code"],
  ["العربية", "language autonym"],
  ["PDF", "file format"],
  ["https://partner.example/offer", "URL example"],
]);
const englishValues = new Set();
const translationKeys = new Set();
for (const file of listCatalogFiles("en")) {
  const entries = JSON.parse(
    fs.readFileSync(path.join("src/i18n/locales/en", file), "utf8"),
  );
  const namespace = path.basename(file, ".json");
  for (const [key, value] of Object.entries(entries)) {
    englishValues.add(value);
    translationKeys.add(`${namespace}:${key}`);
  }
}
const enumLabels = readCatalog("en", "labels");
const hasCatalogLabel = (value) =>
  translationKeys.has(value) ||
  englishValues.has(value) ||
  Object.hasOwn(
    enumLabels,
    value
      .trim()
      .toLowerCase()
      .replace(/[\s/-]+/g, "_"),
  );
const findings = [];
let files = 0;
for (const file of walk("src").filter((name) => name.endsWith(".tsx"))) {
  files++;
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const record = (node, value, kind) => {
    const text = value.replace(/\s+/gu, " ").trim();
    if (
      !/[\p{L}]/u.test(text.replace(/\{\{value\}\}/g, "")) ||
      intentional.has(text)
    )
      return;
    findings.push({
      file: file.replaceAll("\\", "/"),
      line:
        source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      kind,
      text,
    });
  };
  function displayExpression(node, kind) {
    if (ts.isStringLiteralLike(node)) record(node, node.text, kind);
    else if (ts.isTemplateExpression(node)) {
      record(
        node,
        node.head.text +
          node.templateSpans
            .map((span) => `{{value}}${span.literal.text}`)
            .join(""),
        kind,
      );
    } else if (ts.isParenthesizedExpression(node))
      displayExpression(node.expression, kind);
    else if (ts.isConditionalExpression(node)) {
      displayExpression(node.whenTrue, kind);
      displayExpression(node.whenFalse, kind);
    } else if (ts.isBinaryExpression(node)) {
      if (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken)
        displayExpression(node.right, kind);
      else if (
        [
          ts.SyntaxKind.BarBarToken,
          ts.SyntaxKind.QuestionQuestionToken,
          ts.SyntaxKind.PlusToken,
        ].includes(node.operatorToken.kind)
      ) {
        displayExpression(node.left, kind);
        displayExpression(node.right, kind);
      }
    }
  }
  function visit(node) {
    if (ts.isStringLiteralLike(node) && !hasCatalogLabel(node.text)) {
      const parent = node.parent;
      if (
        ts.isPropertyAssignment(parent) &&
        parent.initializer === node &&
        /^(label|title|description|message|empty|placeholder|hint|tooltip)$/.test(
          parent.name.getText(source),
        )
      )
        record(
          node,
          node.text,
          "configured display label missing from catalogs",
        );
      if (
        ts.isArrayLiteralExpression(parent) &&
        ts.isVariableDeclaration(parent.parent) &&
        /steps|(?:options|types|modes|levels|tabs|statuses|navigation)$/i.test(
          parent.parent.name.getText(source),
        )
      )
        record(node, node.text, "configured label array missing from catalogs");
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attributes = node.attributes.properties.filter(ts.isJsxAttribute);
      const attribute = (name) =>
        attributes.find((entry) => entry.name.getText(source) === name)
          ?.initializer;
      const type = attribute("type"),
        className = attribute("className");
      if (
        node.tagName.getText(source) === "input" &&
        type &&
        ts.isStringLiteralLike(type) &&
        type.text === "file" &&
        (!className ||
          !/\b(?:sr-only|hidden)\b/.test(className.getText(source)))
      )
        record(
          node,
          "Native file controls need localized visible labels and a visually hidden input",
          "file input",
        );
    }
    if (ts.isJsxText(node)) record(node, node.text, "JSX text");
    if (
      ts.isJsxExpression(node) &&
      node.expression &&
      !ts.isJsxAttribute(node.parent)
    )
      displayExpression(node.expression, "JSX expression");
    if (
      ts.isJsxAttribute(node) &&
      (displayProps.has(node.name.getText(source)) ||
        (node.name.getText(source) === "value" &&
          displayValueComponents.has(
            node.parent.parent.tagName.getText(source),
          ))) &&
      node.initializer
    ) {
      if (ts.isStringLiteralLike(node.initializer))
        record(
          node.initializer,
          node.initializer.text,
          node.name.getText(source),
        );
      else if (
        ts.isJsxExpression(node.initializer) &&
        node.initializer.expression
      )
        displayExpression(
          node.initializer.expression,
          node.name.getText(source),
        );
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
if (findings.length) {
  console.error(JSON.stringify(findings, null, 2));
  process.exitCode = 1;
} else
  console.log(
    `PASS visible-copy audit: ${files} TSX files; no untranslated JSX copy or display-prop literals`,
  );
