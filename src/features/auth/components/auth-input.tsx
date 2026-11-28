import { useId, type ComponentProps, type ReactNode } from "react";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/shared/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/shared/components/ui/input-group";

type AuthInputProps = Pick<
  ComponentProps<typeof InputGroupInput>,
  "type" | "placeholder" | "autoComplete" | "disabled"
> & {
  label: string;
  description?: string;
  icon: ReactNode;
  field: {
    name: string;
    state: { value: string };
    handleBlur: () => void;
    handleChange: (value: string) => void;
  };
};

export function AuthInput({
  label,
  description,
  icon,
  field,
  disabled,
  ...props
}: AuthInputProps) {
  const id = useId();
  return (
    <Field data-disabled={disabled}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup isDisabled={disabled}>
        <InputGroupInput
          {...props}
          id={id}
          name={field.name}
          value={field.state.value}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.value)}
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={description ? id + "-description" : undefined}
          required
          disabled={disabled}
        />
        <InputGroupAddon aria-hidden="true">{icon}</InputGroupAddon>
      </InputGroup>
      {description && (
        <FieldDescription id={id + "-description"}>
          {description}
        </FieldDescription>
      )}
    </Field>
  );
}
