export interface FormField {
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "date" | "textarea" | "checkbox" | "select";
  required?: boolean;
  options?: string[];
  autocomplete?: string;
  inputmode?: "numeric";
  maxLength?: number;
  help?: string;
  /** Checkboxes only: links each `text`, in the order they have in the label. */
  links?: { href: string; text: string }[];
  uppercase?: boolean;
  /** Returns an error message, or undefined when the value is valid. */
  check?: (value: string, now: Date) => string | undefined;
}

export type FormValues = Record<string, string>;

export interface FormDefinition {
  /** URL segment and Turnstile action: letters, digits, `_`, `-`, max 32. */
  id: string;
  title: string;
  submitLabel: string;
  successMessage: (values: FormValues) => string;
  fields: FormField[];
  /** Worker secret holding the comma-separated recipient addresses. */
  recipientsSecret: `RECIPIENTS_${string}`;
  /** Fields that cannot all be empty; none of them should be `required`. */
  requireOneOf?: { fields: string[]; message: string };
  /** Name of the email field used as Reply-To, when filled in. */
  replyToField: string;
  subject: (values: FormValues) => string;
  /** Extra text for the recipients, placed above the submitted data. */
  note?: (now: Date) => string;
}
