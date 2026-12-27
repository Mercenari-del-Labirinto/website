export interface FormField {
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "date" | "textarea" | "checkbox" | "select";
  required?: boolean;
  options?: string[];
  autocomplete?: string;
  inputmode?: "numeric";
  maxLength?: number;
  defaultValue?: string;
  help?: string;
  /** Checkboxes only: links `text`, which must appear in the label. */
  link?: { href: string; text: string };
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
  successMessage: string;
  fields: FormField[];
  /** Worker secret holding the comma-separated recipient addresses. */
  recipientsSecret: `RECIPIENTS_${string}`;
  /** Name of the email field used as Reply-To. */
  replyToField: string;
  subject: (values: FormValues) => string;
  /** Extra text for the recipients, placed above the submitted data. */
  note?: (now: Date) => string;
}
