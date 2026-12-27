# mercenari.org

## Running locally

To install dependencies run:

```sh
npm ci
```

To start the development server run:

```sh
npm run dev
```

## Node / Python versions

This project is deployed on Cloudflare Pages. Check [Cloudflare Pages tooling
versions](https://developers.cloudflare.com/pages/configuration/build-image/)
docs to decide which Node and Python versions to pin in your environment files.

- Node version in [`.nvmrc`](.nvmrc)
- Python version in [`.python-version`](.python-version)

Keeping these files up to date helps ensure consistent, reproducible and faster build as the documented versions are the ones already cached on cloudflare build image.

## Forms

Forms are defined once in `src/forms/` and used twice: `src/components/Form.astro`
renders them, and the Cloudflare Worker in `worker/` validates submissions and
emails them. Nothing is stored. The Worker answers on
`mercenari.org/api/forms/<id>` and is deployed separately from the Pages site.

To add a form:

1. Create `src/forms/<id>.ts` and add it to the list in `src/forms/index.ts`.
2. Create a page that renders `<Form form={...} />`, and its privacy notice.
3. In Cloudflare Email Service, verify each recipient as a destination address.
4. Set the recipients in the secret named by the form's `recipientsSecret` (it
   must start with `RECIPIENTS_`), separated by commas:

   ```sh
   npx wrangler secret put RECIPIENTS_ISCRIZIONE -c worker/wrangler.jsonc
   ```

5. Deploy the Worker with `npm run forms:deploy`.

To try forms locally, run `npm run forms:dev` and `npm run dev` together. Emails
are simulated, and Turnstile uses Cloudflare's testing keys. Run the tests with
`npm test`.

### First-time setup

1. In Cloudflare Email Service, onboard `mail.mercenari.org` for sending.
2. Create a Turnstile widget for `mercenari.org`. Set its site key as
   `PUBLIC_TURNSTILE_SITE_KEY` in the Pages build variables. Until it is set,
   the production site shows a notice instead of the form.
3. Deploy with `npm run forms:deploy`, then set the Turnstile secret key:

   ```sh
   npx wrangler secret put TURNSTILE_SECRET -c worker/wrangler.jsonc
   ```

4. Follow steps 3 and 4 above for each existing form.

Deploy the Worker again whenever `src/forms/` or `worker/` changes.
