import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const modulesRoot = join(root, "src", "modules");
const violations = [];
const srcRoot = join(root, "src");

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(?:ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

for (const path of sourceFiles(srcRoot)) {
  const sourcePath = relative(srcRoot, path).replaceAll('\\', '/');
  if (/^shared\/(?:api|forms|lib|navigation)\//.test(sourcePath)) {
    violations.push(`${relative(root, path)} must use the aligned services/components/hooks/validation/utils structure.`);
  }
  if (/^(?:shared|modules\/[^/]+)\/utils\/[^/]+\.(ts|tsx)$/.test(sourcePath)) {
    violations.push(`${relative(root, path)} must be grouped under utils/<concern>/.`);
  }
  if (/^(?:shared\/components|modules\/[^/]+\/components)\/[^/]+\.(ts|tsx)$/.test(sourcePath)) {
    violations.push(`${relative(root, path)} must be grouped under components/<concern>/.`);
  }
  if (/\.(?:test|spec)\.(?:ts|tsx)$/.test(path)) {
    violations.push(
      `${relative(root, path)} belongs in the top-level tests tree.`,
    );
  }
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  for (const statement of source.statements) {
    if (!(
      ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)
    ))
      continue;
    const specifier = statement.moduleSpecifier;
    if (!specifier || !ts.isStringLiteral(specifier)) continue;
    const imported = specifier.text;
    const resolved = imported.startsWith(".")
      ? resolve(dirname(path), imported)
      : "";
    if (
      /^(?:vitest(?:\/|$)|@vitest\/|@testing-library\/|@\/test(?:\/|$))/.test(
        imported,
      ) ||
      resolved.startsWith(join(root, "tests") + "\\") ||
      resolved.startsWith(join(root, "tests") + "/")
    ) {
      violations.push(
        `${relative(root, path)} imports test-only code (${imported}); implementation must not depend on tests.`,
      );
    }
  }
}

for (const path of sourceFiles(modulesRoot)) {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const importer = relative(modulesRoot, path).split(/[\\/]/)[0];
  const featurePath = relative(modulesRoot, path).replaceAll("\\", "/");
  const parts = featurePath.split("/");
  if (
    parts[1] === "services" &&
    parts.length === 3 &&
    /Api\.ts$/.test(parts[2])
  ) {
    for (const statement of source.statements) {
      if (
        ts.isImportDeclaration(statement) ||
        ts.isExportDeclaration(statement)
      )
        continue;
      if (
        !ts.isVariableStatement(statement) ||
        statement.declarationList.declarations.some(
          (declaration) =>
            !declaration.initializer ||
            !ts.isObjectLiteralExpression(declaration.initializer) ||
            declaration.initializer.properties.some(
              (property) => !ts.isSpreadAssignment(property),
            ),
        )
      ) {
        violations.push(
          `${relative(root, path)} must remain a thin API composition; put endpoint implementations under services/<concern>/api.ts.`,
        );
      }
    }
  }
  if (["api", "forms", "lib"].includes(parts[1])) {
    violations.push(
      `${relative(root, path)} belongs in services, validation or utils respectively.`,
    );
  }
  if (
    parts[1] === "pages" &&
    (parts.length < 4 || !/(?:Pages?\.tsx|\.test\.tsx)$/.test(parts.at(-1)))
  ) {
    violations.push(
      `${relative(root, path)} must be a screen grouped by concern; move helpers and editors to utils/components.`,
    );
  }
  if (
    [
      "organizations/pages/detail/OrganizationDetailPage.tsx",
      "support/pages/detail/SupportCaseDetailPage.tsx",
      "support/pages/inbox/SupportInboxPage.tsx",
      "referenceData/pages/list/ReferenceDataPage.tsx",
      "jobs/pages/list/JobsPage.tsx",
      "billing/pages/list/BillingPage.tsx",
      "applications/pages/list/ApplicationsPage.tsx",
      "audit/pages/list/AuditLogsPage.tsx",
      "dashboard/pages/overview/DashboardPage.tsx",
    ].includes(featurePath)
  ) {
    const visit = (node) => {
      if (
        ts.isCallExpression(node) &&
        ((ts.isIdentifier(node.expression) &&
          /^(useQuery|useMutation|useFormik|useAdminForm|useSessionMutation|fetch)$/.test(
            node.expression.text,
          )) ||
          (ts.isPropertyAccessExpression(node.expression) &&
            /Api$/.test(node.expression.expression.getText(source))))
      ) {
        violations.push(
          `${relative(root, path)} must delegate queries, forms and API calls to its workflow hook.`,
        );
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  const imports = source.statements.flatMap((statement) => {
    if (
      (ts.isImportDeclaration(statement) ||
        ts.isExportDeclaration(statement)) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      return [statement.moduleSpecifier.text];
    }
    return [];
  });

  for (const specifier of imports) {
    if (specifier.startsWith("@/app/")) {
      violations.push(
        `${relative(root, path)} imports app internals (${specifier}); use a shared or feature-owned API.`,
      );
    }
    if (
      parts[1] === "services" &&
      !path.includes(".test.") &&
      (specifier === "react" ||
        /\/(?:pages|components|hooks)\//.test(specifier))
    ) {
      violations.push(
        `${relative(root, path)} imports UI/workflow code (${specifier}); services must remain independent of screens.`,
      );
    }
    if (
      importer === "support" &&
      specifier.startsWith("@/modules/users/") &&
      specifier !== "@/modules/users/publicApi"
    ) {
      violations.push(
        `${relative(root, path)} imports a private users API (${specifier}); use users/publicApi.`,
      );
    }
    if (
      importer === "support" &&
      specifier.startsWith("@/modules/organizations/") &&
      specifier !== "@/modules/organizations/publicApi"
    ) {
      violations.push(
        `${relative(root, path)} imports a private organizations API (${specifier}); use organizations/publicApi.`,
      );
    }
  }
}

for (const path of sourceFiles(join(root, "src", "shared"))) {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  for (const statement of source.statements) {
    const specifier = statement.moduleSpecifier;
    if (
      (ts.isImportDeclaration(statement) ||
        ts.isExportDeclaration(statement)) &&
      specifier &&
      ts.isStringLiteral(specifier) &&
      /^@\/(modules|app)\//.test(specifier.text)
    ) {
      violations.push(
        `${relative(root, path)} imports feature/app internals (${specifier.text}); shared code must remain feature-independent.`,
      );
    }
  }
}

if (violations.length) {
  console.error(
    `Architecture boundary check failed:\n- ${violations.join("\n- ")}`,
  );
  process.exitCode = 1;
} else {
  console.log(
    "Architecture boundaries passed: concern-based folders, workflow screens, service ownership and shared/public APIs.",
  );
}
