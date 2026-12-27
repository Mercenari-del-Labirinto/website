import { SITE_LOCALE, SITE_TITLE } from "../src/consts.ts";
import { formatItalian } from "../src/forms/dates.ts";
import { forms } from "../src/forms/index.ts";
import type { FormDefinition, FormValues } from "../src/forms/types.ts";
import { validate } from "../src/forms/validate.ts";

const MAX_BODY_BYTES = 64 * 1024;

export interface FormsEnv {
  EMAIL: { send(message: EmailMessage): Promise<unknown> };
  FROM_ADDRESS: string;
  TURNSTILE_HOSTNAMES: string;
  TURNSTILE_SECRET: string;
  [recipientsSecret: `RECIPIENTS_${string}`]: string | undefined;
}

interface EmailMessage {
  from: { email: string; name: string };
  to: string[];
  replyTo?: string;
  subject: string;
  text: string;
}

interface Verification {
  success: boolean;
  action?: string;
  hostname?: string;
  metadata?: { result_with_testing_key?: boolean };
}

function splitList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function fail(status: number, message: string): Response {
  return Response.json({ message }, { status });
}

async function isHuman(
  token: string | null,
  form: FormDefinition,
  env: FormsEnv,
): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const response = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: token,
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!response.ok) throw new Error(`siteverify returned ${response.status}`);
  const result = (await response.json()) as Verification;
  // Cloudflare's testing keys never return an action.
  const actionMatches =
    result.action === form.id ||
    result.metadata?.result_with_testing_key === true;
  return (
    result.success &&
    actionMatches &&
    splitList(env.TURNSTILE_HOSTNAMES).includes(result.hostname ?? "")
  );
}

function emailText(form: FormDefinition, values: FormValues, now: Date) {
  const lines = form.fields.map((field) => {
    const value = values[field.name];
    if (field.type === "checkbox") {
      return `[${value ? "x" : " "}] ${field.label}`;
    }
    const shown = field.type === "date" && value ? formatItalian(value) : value;
    return `${field.label}: ${shown || "-"}`;
  });
  const received = now.toLocaleString(SITE_LOCALE, { timeZone: "Europe/Rome" });
  return [
    `${form.title}, ricevuta il ${received} da mercenari.org.`,
    ...(form.note ? [form.note(now)] : []),
    ...(values[form.replyToField]
      ? []
      : [
          "Chi ha inviato il modulo non ha indicato un indirizzo email: non rispondere a questo messaggio, usa gli altri contatti.",
        ]),
    lines.join("\n"),
  ].join("\n\n");
}

export default {
  async fetch(request: Request, env: FormsEnv): Promise<Response> {
    const id = new URL(request.url).pathname.match(
      /^\/api\/forms\/([\w-]+)$/,
    )?.[1];
    const form = forms.find((candidate) => candidate.id === id);
    if (!form) return fail(404, "Modulo non trovato.");
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    }
    const length = Number(request.headers.get("Content-Length") ?? NaN);
    if (!(length <= MAX_BODY_BYTES)) {
      return fail(413, "Richiesta troppo grande.");
    }

    const data = new URLSearchParams(await request.text());
    const now = new Date();
    const { values, errors } = validate(form, data, now);
    if (Object.keys(errors).length > 0) {
      return Response.json(
        { message: "Controlla i campi segnalati.", errors },
        { status: 422 },
      );
    }

    try {
      if (!(await isHuman(data.get("cf-turnstile-response"), form, env))) {
        return fail(403, "Verifica anti-spam non riuscita. Riprova.");
      }
      const to = splitList(env[form.recipientsSecret]);
      if (to.length === 0) throw new Error(`${form.recipientsSecret} is empty`);
      const replyTo = values[form.replyToField];
      await env.EMAIL.send({
        from: { email: env.FROM_ADDRESS, name: SITE_TITLE },
        to,
        ...(replyTo && { replyTo }),
        subject: form.subject(values),
        text: emailText(form, values, now),
      });
    } catch (error) {
      // Email errors can quote addresses: log their code, not their message.
      const { code, name } = error as Error & { code?: string };
      console.error({ form: form.id, error: code ?? name });
      return fail(502, "Invio non riuscito. Riprova tra qualche minuto.");
    }
    return Response.json({ message: form.successMessage(values) });
  },
};
