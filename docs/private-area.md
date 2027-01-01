# Private area

`/private` lists the unpublished blog posts; `/private/blog/<slug>` shows one. Cloudflare Access stands in front of
both and of the files they load (`/private/drafts.json`, `/private/drafts/<slug>.json`), and answers every request
without a session with its login. The site itself has no login code, no roles and no Worker.

Access keeps drafts off the site, not secret: this repository is public, so anyone can read `content/blog/` on GitHub.

## Cloudflare setup

Zero Trust dashboard → Access controls → Applications → a self-hosted application:

- **Destinations:** `vitavision.dev/private` and `vitavision.dev/private/*`. `/private/*` does not
  cover `/private` itself.
- **Policy:** action Allow, include → Emails: the allow-list.
- **Login methods:** Cloudflare account or one-time PIN (a code sent by email).

The Worker's `workers.dev` and preview URLs serve the same files and are not covered by these destinations. Protect them
with Access as well, or turn them off. Turning `workers.dev` off in the dashboard alone does not last: the next Wrangler
deploy turns it on again unless `wrangler.jsonc` sets `workers_dev` to `false`.

After a push to `main`, CI checks the live site (`scripts/seo/check-site.ts`): `/private` and its files must redirect to
`*.cloudflareaccess.com`. The check fails until the application exists.

## Add or remove a person

Edit the email list of the policy. A removed person keeps access until the session ends; revoke it on the application's
page to end it at once.

## Write and publish a draft

1. Add `content/blog/<slug>.md` with `draft: true`, and `stage: outline` or `stage: draft`. It appears under `/private`
   after the next deploy.
2. To publish, remove `draft` and `stage` and set `date`. The post moves to `/blog/<slug>`. Links to
   `/private/blog/<slug>` in other drafts fail the build until they point to the new address.

Drafts of other kinds (Atlas pages, narratives, labs, demos) are validated by the build but shown nowhere.

`bun run build` fails when text of a draft is found in `src/generated/` or in `dist/` outside `dist/private/`. Images
under `content/images/` are always public, also those only a draft uses.

## Locally

`bun run content:build && bun run dev`, then open `/private`. There is no login locally.

The navbar shows "Drafts" in a browser that has opened the list once. "Sign out" ends the Access session and hides the
link.
