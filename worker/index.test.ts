import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { forms } from "../src/forms/index.ts";
import worker, { type FormsEnv } from "./index.ts";

const NOW = new Date("2026-12-27T12:00:00Z");
const valid = {
  nome: "Maria",
  cognome: "Rossi",
  data_nascita: "1980-01-01",
  luogo_nascita: "Lucca (LU)",
  codice_fiscale: "rssmra80a41e715n",
  indirizzo: "Via Roma 1",
  cap: "55100",
  comune: "Lucca",
  provincia: "lu",
  email: "maria@example.com",
  telefono: "+39 333 0000000",
  impegno_statuto: "on",
  presa_visione_privacy: "on",
  "cf-turnstile-response": "token",
};

const send = mock.fn(async (_message: any): Promise<unknown> => ({}));
const env: FormsEnv = {
  EMAIL: { send },
  FROM_ADDRESS: "moduli@mail.mercenari.org",
  TURNSTILE_HOSTNAMES: "mercenari.org",
  TURNSTILE_SECRET: "secret",
  RECIPIENTS_ISCRIZIONE: "uno@example.org, due@example.org",
};
let verification: object;

mock.timers.enable({ apis: ["Date"], now: NOW });
mock.method(globalThis, "fetch", async () => Response.json(verification));
mock.method(console, "error", () => {});

beforeEach(() => {
  send.mock.resetCalls();
  send.mock.mockImplementation(async () => ({}));
  verification = {
    success: true,
    action: "iscrizione",
    hostname: "mercenari.org",
  };
});

function submit(changes: Record<string, string> = {}, id = "iscrizione") {
  const body = new URLSearchParams({ ...valid, ...changes }).toString();
  return worker.fetch(
    new Request(`https://mercenari.org/api/forms/${id}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": String(body.length),
      },
      body,
    }),
    env,
  );
}

test("emails a valid submission to the form's recipients", async () => {
  const response = await submit();
  assert.equal(response.status, 200);
  assert.equal(send.mock.callCount(), 1);
  const message = send.mock.calls[0].arguments[0];
  assert.deepEqual(message.to, ["uno@example.org", "due@example.org"]);
  assert.equal(message.replyTo, "maria@example.com");
  assert.equal(message.subject, "Domanda di iscrizione: Maria Rossi");
  assert.match(message.text, /Codice fiscale: RSSMRA80A41E715N/);
  assert.match(message.text, /CAP: 55100\nComune: Lucca\nProvincia: LU\n/);
  assert.match(message.text, /Data di nascita: 01\/01\/1980/);
  assert.match(message.text, /entro il 25\/02\/2027/);
  assert.doesNotMatch(message.text, /token/);
});

test("asks for a reply on WhatsApp when the email is missing", async () => {
  const response = await submit({ email: "" });
  assert.equal(response.status, 200);
  const { message: shown } = (await response.json()) as { message: string };
  assert.match(shown, /entro 60 giorni su WhatsApp/);
  const message = send.mock.calls[0].arguments[0];
  assert.equal("replyTo" in message, false);
  assert.match(message.text, /non ha indicato un indirizzo email/);
});

test("promises a reply by email when the phone is missing", async () => {
  const response = await submit({ telefono: "" });
  assert.equal(response.status, 200);
  const { message: shown } = (await response.json()) as { message: string };
  assert.match(shown, /entro 60 giorni via email/);
  const message = send.mock.calls[0].arguments[0];
  assert.equal(message.replyTo, "maria@example.com");
});

test("rejects an application without email and phone", async () => {
  const response = await submit({ email: "", telefono: "" });
  assert.equal(response.status, 422);
  const { errors } = (await response.json()) as { errors: object };
  assert.deepEqual(Object.keys(errors), ["email"]);
});

const invalid: [string, string, string][] = [
  ["missing required text", "nome", "  "],
  ["unaccepted required checkbox", "impegno_statuto", ""],
  ["malformed email", "email", "maria"],
  ["malformed codice fiscale", "codice_fiscale", "ABC"],
  ["codice fiscale with a typo", "codice_fiscale", "RSSMRA80A41E715X"],
  ["codice fiscale of a company", "codice_fiscale", "00743110157"],
  ["malformed CAP", "cap", "5510"],
  ["province written in full", "provincia", "Lucca"],
  ["impossible date", "data_nascita", "1980-02-31"],
  ["applicant turning 18 tomorrow", "data_nascita", "2008-12-28"],
  ["line break in a single-line field", "nome", "Maria\r\nBcc: x@example.com"],
  ["overlong value", "indirizzo", "x".repeat(201)],
];
for (const [description, field, value] of invalid) {
  test(`rejects ${description}`, async () => {
    const response = await submit({ [field]: value });
    assert.equal(response.status, 422);
    const { errors } = (await response.json()) as { errors: object };
    assert.deepEqual(Object.keys(errors), [field]);
    assert.equal(send.mock.callCount(), 0);
  });
}

test("accepts an applicant turning 18 today", async () => {
  assert.equal((await submit({ data_nascita: "2008-12-27" })).status, 200);
});

test("accepts a codice fiscale with letters in place of digits", async () => {
  const response = await submit({ codice_fiscale: "RSSMRA80A41E71RI" });
  assert.equal(response.status, 200);
});

const untrusted: [string, object][] = [
  ["failed verification", { success: false }],
  ["token issued for another form", { action: "altro" }],
  ["token issued on another site", { hostname: "example.com" }],
];
for (const [description, change] of untrusted) {
  test(`rejects a ${description}`, async () => {
    verification = { ...verification, ...change };
    assert.equal((await submit()).status, 403);
    assert.equal(send.mock.callCount(), 0);
  });
}

test("reports an email failure without logging personal data", async () => {
  send.mock.mockImplementation(async () => {
    throw Object.assign(new Error("failed for maria@example.com"), {
      code: "E_DELIVERY_FAILED",
    });
  });
  assert.equal((await submit()).status, 502);
  const logged = JSON.stringify(
    (console.error as any).mock.calls.at(-1).arguments,
  );
  assert.match(logged, /E_DELIVERY_FAILED/);
  assert.doesNotMatch(logged, /maria/);
});

test("rejects unknown forms, other methods and oversized bodies", async () => {
  assert.equal((await submit({}, "altro")).status, 404);
  const get = new Request("https://mercenari.org/api/forms/iscrizione");
  assert.equal((await worker.fetch(get, env)).status, 405);
  assert.equal((await submit({ nome: "x".repeat(70_000) })).status, 413);
});

test("every form definition is usable", () => {
  assert.equal(new Set(forms.map((form) => form.id)).size, forms.length);
  for (const form of forms) {
    assert.match(form.id, /^[\w-]{1,32}$/);
    assert.match(form.recipientsSecret, /^RECIPIENTS_/);
    const replyTo = form.fields.find((f) => f.name === form.replyToField);
    assert.equal(replyTo?.type, "email");
    for (const { label, links = [] } of form.fields) {
      let end = 0;
      for (const { text } of links) {
        const start = label.indexOf(text, end);
        assert.notEqual(start, -1, `"${text}" is missing or out of order`);
        end = start + text.length;
      }
    }
  }
});
