import type { ESLint, Rule, Scope } from "eslint";
import type { Expression, Identifier, Node } from "estree";

type FormElement = {
  attributes: Array<{
    type: string;
    name?: { name?: string };
    value?: { type: string; expression?: Expression } | null;
  }>;
};

function isFunction(node: Node | null | undefined) {
  return (
    node?.type === "FunctionDeclaration" ||
    node?.type === "FunctionExpression" ||
    node?.type === "ArrowFunctionExpression"
  );
}

function findDefinition(scope: Scope.Scope | null, name: string) {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(name);
    if (variable) {
      if (
        variable.defs.length === 1 &&
        !variable.references.some((ref) => ref.isWrite() && !ref.init)
      ) {
        return variable.defs[0];
      }
      return undefined;
    }
  }
}

const tanstackForms = {
  rules: {
    "submit-handler": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          submit:
            "Use TanStack Form and call form.handleSubmit() in the form's onSubmit handler.",
        },
      },
      create(context) {
        const { sourceCode } = context;
        const forms: Rule.Node[] = [];
        const tanstackHandlers = new Set<Node>();

        function definition(identifier: Identifier) {
          return findDefinition(
            sourceCode.getScope(identifier),
            identifier.name,
          );
        }

        function isTanStackForm(identifier: Identifier) {
          const binding = definition(identifier);
          const init =
            binding?.type === "Variable" ? binding.node.init : undefined;
          if (init?.type !== "CallExpression") return false;

          const hook = init.callee;
          if (hook.type === "Identifier") {
            const imported = definition(hook);
            return (
              imported?.type === "ImportBinding" &&
              imported.parent.source.value === "@tanstack/react-form" &&
              imported.node.type === "ImportSpecifier" &&
              (imported.node.imported.type === "Identifier"
                ? imported.node.imported.name
                : imported.node.imported.value) === "useForm"
            );
          }
          if (
            hook.type === "MemberExpression" &&
            !hook.computed &&
            hook.property.type === "Identifier" &&
            hook.property.name === "useForm" &&
            hook.object.type === "Identifier"
          ) {
            const imported = definition(hook.object);
            return (
              imported?.type === "ImportBinding" &&
              imported.parent.source.value === "@tanstack/react-form" &&
              imported.node.type === "ImportNamespaceSpecifier"
            );
          }
          return false;
        }

        return {
          "JSXOpeningElement[name.name='form']"(node: Rule.Node) {
            forms.push(node);
          },
          CallExpression(node) {
            const { callee } = node;
            if (
              callee.type !== "MemberExpression" ||
              callee.computed ||
              callee.property.type !== "Identifier" ||
              callee.property.name !== "handleSubmit" ||
              callee.object.type !== "Identifier" ||
              !isTanStackForm(callee.object)
            )
              return;

            const handler = sourceCode.getAncestors(node).findLast(isFunction);
            if (handler) tanstackHandlers.add(handler);
          },
          "Program:exit"() {
            for (const form of forms) {
              const submit = (form as unknown as FormElement).attributes.find(
                (attribute) =>
                  attribute.type === "JSXAttribute" &&
                  attribute.name?.name === "onSubmit",
              )?.value;
              let handler: Node | null | undefined =
                submit?.type === "JSXExpressionContainer"
                  ? submit.expression
                  : undefined;
              if (handler?.type === "Identifier") {
                const binding = definition(handler);
                handler =
                  binding?.type === "Variable"
                    ? binding.node.init
                    : binding?.type === "FunctionName"
                      ? binding.node
                      : undefined;
              }
              if (!handler || !tanstackHandlers.has(handler)) {
                context.report({ node: form, messageId: "submit" });
              }
            }
          },
        };
      },
    } satisfies Rule.RuleModule,
  },
} satisfies ESLint.Plugin;

export default tanstackForms;
