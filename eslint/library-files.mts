import type { ESLint, Rule } from "eslint";

const typeDeclarations = new Set([
  "TSInterfaceDeclaration",
  "TSTypeAliasDeclaration",
]);

const libraryFiles = {
  rules: {
    "one-export": {
      meta: {
        type: "suggestion",
        schema: [],
        messages: {
          oneExport: "Put each runtime export in its own library file.",
          constants: "Export only constants and types from constants files.",
          types: "Export only types from types files.",
          wildcard: "Export the library value explicitly for this file.",
        },
      },
      create(context) {
        const isConstants = /(?:^|[/\\])constants\.[cm]?[jt]sx?$/u.test(
          context.filename,
        );
        const isTypes = /(?:^|[/\\])types\.[cm]?[jt]sx?$/u.test(
          context.filename,
        );
        let exportCount = 0;

        function checkExports(node: Rule.Node, count = 1) {
          if (isTypes && count > 0) {
            context.report({ node, messageId: "types" });
            return;
          }
          exportCount += count;
          if (count > 0 && exportCount > 1) {
            context.report({ node, messageId: "oneExport" });
          }
        }

        return {
          ExportNamedDeclaration(node) {
            if ("exportKind" in node && node.exportKind === "type") return;

            const declaration = node.declaration;
            if (declaration && typeDeclarations.has(declaration.type)) return;

            const values = node.specifiers.filter(
              (specifier) =>
                !("exportKind" in specifier && specifier.exportKind === "type"),
            );
            if (!declaration && values.length === 0) return;

            if (isConstants) {
              if (
                declaration?.type !== "VariableDeclaration" ||
                declaration.kind !== "const" ||
                declaration.declarations.some(
                  ({ init }) =>
                    init?.type === "ArrowFunctionExpression" ||
                    init?.type === "FunctionExpression",
                )
              ) {
                context.report({ node, messageId: "constants" });
              }
              return;
            }

            if (declaration?.type === "VariableDeclaration") {
              checkExports(
                node,
                context.sourceCode.getDeclaredVariables(declaration).length,
              );
            } else if (declaration) {
              checkExports(node);
            } else {
              checkExports(node, values.length);
            }
          },
          ExportDefaultDeclaration(node) {
            if (
              ("exportKind" in node && node.exportKind === "type") ||
              typeDeclarations.has(node.declaration.type)
            )
              return;
            if (isConstants) context.report({ node, messageId: "constants" });
            else checkExports(node);
          },
          ExportAllDeclaration(node) {
            if ("exportKind" in node && node.exportKind === "type") return;
            context.report({ node, messageId: isTypes ? "types" : "wildcard" });
          },
        };
      },
    } satisfies Rule.RuleModule,
  },
} satisfies ESLint.Plugin;

export default libraryFiles;
