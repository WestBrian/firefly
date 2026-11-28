// Password managers can fill inputs without dispatching a change event.
export function syncAutofill<Name extends string>(
  element: HTMLFormElement,
  names: readonly Name[],
  form: {
    getFieldValue: (name: Name) => string;
    setFieldValue: (name: Name, value: string) => void;
  },
) {
  const data = new FormData(element);
  for (const name of names) {
    const value = data.get(name);
    if (typeof value === "string" && value !== form.getFieldValue(name))
      form.setFieldValue(name, value);
  }
}
