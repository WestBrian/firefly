import { RuleTester } from "eslint";
import { parser } from "typescript-eslint";
import libraryFiles from "./library-files.mts";
import tanstackForms from "./tanstack-forms.mts";

const tester = new RuleTester({ languageOptions: { parser } });

tester.run("library-files/one-export", libraryFiles.rules["one-export"], {
  valid: [
    { filename: "constants.ts", code: 'export { type Stock } from "./types";' },
    {
      filename: "types.ts",
      code: "export default interface Stock { symbol: string }",
    },
    {
      filename: "library.ts",
      code: "export const { a } = { a: 1 }; export type T = number;",
    },
  ],
  invalid: [
    {
      filename: "library.ts",
      code: "export const { a, nested: [b] } = { a: 1, nested: [2] };",
      errors: [{ messageId: "oneExport" }],
    },
    {
      filename: "types.ts",
      code: 'export { type Stock, value } from "./other";',
      errors: [{ messageId: "types" }],
    },
    {
      filename: "constants.ts",
      code: 'export { type Stock, value } from "./other";',
      errors: [{ messageId: "constants" }],
    },
  ],
});

const filename = "form.tsx";
const useForm = 'import { useForm } from "@tanstack/react-form";';

tester.run(
  "tanstack-forms/submit-handler",
  tanstackForms.rules["submit-handler"],
  {
    valid: [
      {
        filename,
        code: `${useForm} const form = useForm({}); <form onSubmit={() => void form.handleSubmit()} />;`,
      },
      {
        filename,
        code: `${useForm} const form = useForm({}); <form onSubmit={submit} />; function submit() { void form.handleSubmit(); }`,
      },
      {
        filename,
        code: 'import { useForm as useAppForm } from "@tanstack/react-form"; const form = useAppForm({}); const submit = () => form.handleSubmit(); <form onSubmit={submit} />;',
      },
      {
        filename,
        code: 'import * as TanStack from "@tanstack/react-form"; const form = TanStack.useForm({}); <form onSubmit={() => form.handleSubmit()} />;',
      },
    ],
    invalid: [
      { filename, code: "<form />;", errors: [{ messageId: "submit" }] },
      {
        filename,
        code: `${useForm} const form = { handleSubmit() {} }; const submit = () => form.handleSubmit(); <form onSubmit={submit} />;`,
        errors: [{ messageId: "submit" }],
      },
      {
        filename,
        code: `${useForm} const form = useForm({}); function submit(form: {handleSubmit(): void}) { form.handleSubmit(); } <form onSubmit={submit} />;`,
        errors: [{ messageId: "submit" }],
      },
      {
        filename,
        code: `${useForm} const form = useForm({}); <form onSubmit={() => { const unused = () => form.handleSubmit(); }} />;`,
        errors: [{ messageId: "submit" }],
      },
    ],
  },
);
