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

## Node version

The Node version is pinned in [`.nvmrc`](.nvmrc), which both Cloudflare builds
read. Check the build image docs for [Pages](https://developers.cloudflare.com/pages/configuration/build-image/)
and [Workers](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)
before changing it: preinstalled versions make builds faster.

## Forms

Forms are defined once in `src/forms/` and used twice: `src/components/Form.astro`
renders them, and the Cloudflare Worker in `worker/` validates submissions and
emails them. Nothing is stored. The Worker answers on
`mercenari.org/api/forms/<id>` and is a separate project from the Pages site. Workers Builds tests and deploys it on every push to `master`.

To add a form:

1. Create `src/forms/<id>.ts` and add it to the list in `src/forms/index.ts`.
2. Create a page that renders `<Form form={...} />`, and its privacy notice.
3. In Cloudflare Email Service, verify each recipient as a destination address.
4. Set the recipients in the secret named by the form's `recipientsSecret` (it
   must start with `RECIPIENTS_`), separated by commas:

   ```sh
   npx wrangler secret put RECIPIENTS_ISCRIZIONE -c worker/wrangler.jsonc
   ```

5. Merge to `master`: the site and the Worker deploy on their own.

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
5. Connect the Worker to this repository in its **Settings > Build**:

   | Setting        | Value                                          |
   | -------------- | ---------------------------------------------- |
   | Git branch     | `master`                                       |
   | Root directory | `/`                                            |
   | Build command  | `npm test`                                     |
   | Deploy command | `npx wrangler deploy -c worker/wrangler.jsonc` |
   | Preview builds | disabled                                       |

Variables belong in `worker/wrangler.jsonc`: a deploy removes the ones added in
the dashboard. Secrets are kept.
