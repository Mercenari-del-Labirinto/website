import type { FormDefinition, FormField, FormValues } from "./types.ts";

export function maxLength(field: FormField): number {
  return field.maxLength ?? (field.type === "textarea" ? 5000 : 200);
}

export function matches(pattern: RegExp, message: string) {
  return (value: string) => (pattern.test(value) ? undefined : message);
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function checkField(
  field: FormField,
  value: string,
  now: Date,
): string | undefined {
  if (!value) {
    if (!field.required) return undefined;
    return field.type === "checkbox"
      ? "Devi accettare per proseguire."
      : "Campo obbligatorio.";
  }
  if (value.length > maxLength(field)) return "Il testo è troppo lungo.";
  if (field.type !== "textarea" && /\p{Cc}/u.test(value)) {
    return "Il testo contiene caratteri non ammessi.";
  }
  if (
    field.type === "email" &&
    !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(value)
  ) {
    return "Inserisci un indirizzo email valido.";
  }
  if (field.type === "date" && !isRealDate(value)) {
    return "Inserisci una data valida.";
  }
  if (field.type === "select" && !field.options?.includes(value)) {
    return "Scegli una delle opzioni.";
  }
  return field.check?.(value, now);
}

export function validate(
  form: FormDefinition,
  data: URLSearchParams,
  now: Date,
): { values: FormValues; errors: FormValues } {
  const values: FormValues = {};
  const errors: FormValues = {};
  for (const field of form.fields) {
    const raw = (data.get(field.name) ?? "").trim();
    const value = field.uppercase ? raw.toUpperCase() : raw;
    values[field.name] = value;
    const error = checkField(field, value, now);
    if (error) errors[field.name] = error;
  }
  const { fields = [], message = "" } = form.requireOneOf ?? {};
  if (fields.length > 0 && fields.every((name) => !values[name])) {
    errors[fields[0]] = message;
  }
  return { values, errors };
}
