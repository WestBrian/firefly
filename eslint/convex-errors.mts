import type { ESLint, Rule } from "eslint";
import ts from "typescript";

type ParserServices = {
  program: ts.Program;
  esTreeNodeToTSNodeMap: { get(node: Rule.Node): ts.Node };
};

const convexErrors = {
  rules: {
    "structured-data": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          structured:
            'Pass an object with a string code to ConvexError, such as { code: "INVALID_INPUT" }.',
        },
      },
      create(context) {
        const { program, esTreeNodeToTSNodeMap } = context.sourceCode
          .parserServices as ParserServices;
        const checker = program.getTypeChecker();

        return {
          NewExpression(node) {
            const expression = esTreeNodeToTSNodeMap.get(node);
            if (!ts.isNewExpression(expression)) return;

            const constructor = checker
              .getResolvedSignature(expression)
              ?.getDeclaration();
            const errorClass = constructor?.parent;
            if (
              !errorClass ||
              !ts.isClassDeclaration(errorClass) ||
              errorClass.name?.text !== "ConvexError" ||
              !/[/\\]convex[/\\].*[/\\]values[/\\]errors\.(?:d\.)?ts$/u.test(
                errorClass.getSourceFile().fileName,
              )
            )
              return;

            const payload = expression.arguments?.[0];
            if (payload) {
              const payloadType = checker.getTypeAtLocation(payload);
              const code = checker.getPropertyOfType(payloadType, "code");
              const codeType =
                code && checker.getTypeOfSymbolAtLocation(code, payload);
              if (
                codeType &&
                !(codeType.flags & (ts.TypeFlags.Any | ts.TypeFlags.Never)) &&
                checker.isTypeAssignableTo(codeType, checker.getStringType())
              )
                return;
            }

            context.report({ node, messageId: "structured" });
          },
        };
      },
    } satisfies Rule.RuleModule,
  },
} satisfies ESLint.Plugin;

export default convexErrors;
