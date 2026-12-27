import { validate } from "stdnum/it/codicefiscale";
import { addDays, formatItalian, romeDate } from "./dates.ts";
import type { FormDefinition } from "./types.ts";
import { matches } from "./validate.ts";

function checkCodiceFiscale(value: string): string | undefined {
  const result = validate(value);
  // The library also accepts the numeric codes of companies.
  if (!result.isValid || !result.isIndividual) {
    return "Inserisci un codice fiscale valido.";
  }
}

// Article 5 of the statute: a refusal must be notified within sixty days.
const REPLY_DAYS = 60;

function checkAdult(birthDate: string, now: Date): string | undefined {
  const today = romeDate(now);
  const adultBirthDate = `${Number(today.slice(0, 4)) - 18}${today.slice(4)}`;
  if (birthDate > today || birthDate < "1900-01-01") {
    return "Inserisci una data di nascita valida.";
  }
  if (birthDate > adultBirthDate) {
    return "Il modulo online è riservato ai maggiorenni. Per i minori contattaci.";
  }
}

export const iscrizione: FormDefinition = {
  id: "iscrizione",
  title: "Domanda di iscrizione",
  submitLabel: "Invia la domanda",
  successMessage: (values) =>
    `Domanda inviata! Il Consiglio Direttivo la esaminerà e ti risponderà entro ${REPLY_DAYS} giorni ${values.telefono ? "su WhatsApp" : "via email"}. Se è accolta, riceverai anche il link alla community WhatsApp dei soci.`,
  requireOneOf: {
    fields: ["email", "telefono"],
    message: "Indica almeno un contatto: email o telefono.",
  },
  recipientsSecret: "RECIPIENTS_ISCRIZIONE",
  replyToField: "email",
  subject: (values) =>
    `Domanda di iscrizione: ${values.nome} ${values.cognome}`,
  note: (now) =>
    `Un eventuale diniego motivato va comunicato per iscritto entro il ${formatItalian(addDays(romeDate(now), REPLY_DAYS))} (art. 5 dello statuto).`,
  fields: [
    {
      name: "nome",
      label: "Nome",
      type: "text",
      required: true,
      autocomplete: "given-name",
    },
    {
      name: "cognome",
      label: "Cognome",
      type: "text",
      required: true,
      autocomplete: "family-name",
    },
    {
      name: "data_nascita",
      label: "Data di nascita",
      type: "date",
      required: true,
      autocomplete: "bday",
      check: checkAdult,
    },
    {
      name: "luogo_nascita",
      label: "Luogo di nascita",
      type: "text",
      required: true,
      help: "Comune e provincia, oppure Stato estero.",
    },
    {
      name: "codice_fiscale",
      label: "Codice fiscale",
      type: "text",
      required: true,
      maxLength: 16,
      uppercase: true,
      check: checkCodiceFiscale,
    },
    {
      name: "indirizzo",
      label: "Indirizzo di residenza",
      type: "text",
      required: true,
      autocomplete: "street-address",
      help: "Via e numero civico.",
    },
    {
      name: "cap",
      label: "CAP",
      type: "text",
      required: true,
      maxLength: 5,
      autocomplete: "postal-code",
      inputmode: "numeric",
      check: matches(/^\d{5}$/, "Inserisci un CAP di 5 cifre."),
    },
    {
      name: "comune",
      label: "Comune",
      type: "text",
      required: true,
      autocomplete: "address-level2",
    },
    {
      name: "provincia",
      label: "Provincia",
      type: "text",
      required: true,
      maxLength: 2,
      uppercase: true,
      autocomplete: "address-level1",
      help: "Sigla di due lettere, per esempio LU.",
      check: matches(/^[A-Z]{2}$/, "Inserisci la sigla di due lettere."),
    },
    {
      name: "email",
      label: "Email",
      type: "email",
      autocomplete: "email",
      help: "Indica almeno un contatto: email o telefono.",
    },
    {
      name: "telefono",
      label: "Telefono (WhatsApp)",
      type: "tel",
      maxLength: 30,
      autocomplete: "tel",
      help: "Un numero attivo su WhatsApp. Se la domanda è accolta, ti invieremo un messaggio di conferma e il link per entrare nella community WhatsApp dei soci.",
    },
    {
      name: "impegno_statuto",
      label:
        "Chiedo di essere ammesso come socio e mi impegno a rispettare lo statuto, le norme di safeguarding, i regolamenti e le delibere dell'associazione.",
      type: "checkbox",
      required: true,
      links: [
        { href: "/statuto/", text: "statuto" },
        { href: "/safeguarding/", text: "norme di safeguarding" },
      ],
    },
    {
      name: "presa_visione_privacy",
      label: "Ho letto l'informativa sul trattamento dei dati personali.",
      type: "checkbox",
      required: true,
      links: [
        {
          href: "/privacy/iscrizione/",
          text: "informativa sul trattamento dei dati personali",
        },
      ],
    },
  ],
};
