# GitHub star check

This is off by default. Before enabling it, review GitHub's [rules on incentivized engagement](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies#4-spam-and-inauthentic-activity-on-github) and the impact on students who cannot use GitHub.

When enabled, new and existing students sign in to ScholarSAT, manually star Codestarters-Foundation/scholarsat, and authorize a one-time read. Only a confirmed star unlocks study pages and their APIs. The landing demo, plan setup, account management and legal pages remain available. Previously downloaded offline materials cannot be recalled.

Use a dedicated GitHub App with read-only **Starring** user permission and read-only **Metadata** repository permission. Disable webhooks. Set the callback to `SITE_URL/api/github/star/callback` with the actual public HTTPS origin. Set `GITHUB_STAR_CLIENT_ID` and `GITHUB_STAR_CLIENT_SECRET` in the server environment. These are the app's client credentials, never a personal token. Use separate credentials and a loopback callback for local tests.

Before rollout, try both a starred and an unstarred account in staging. Confirm that cancel, retry, returning to a shared practice link, and signing in again work. Set `REQUIRE_GITHUB_STAR=1` only on the instance under test. Restart after environment changes. Set it back to 0 to restore guest access without deleting plans or verification dates.

The server discards the GitHub token after the check. It stores only the successful check time on the ScholarSAT account. Later removing a star does not revoke access.

## Local regression test

Use an isolated database. The preload below substitutes GitHub responses only in this local test process. Never use it in deployment.

```sh
DATA_DIR="$(mktemp -d)" SITE_URL=http://localhost:3876 \
REQUIRE_GITHUB_STAR=1 GITHUB_STAR_CLIENT_ID=local-fixture GITHUB_STAR_CLIENT_SECRET=fixture \
NODE_OPTIONS="--require=$PWD/tests/fixtures/github.cjs" npm run dev -- -H 127.0.0.1 -p 3876
```

With Playwright available via NODE_PATH and Chrome installed, run `node tests/browser/github-star.cjs` in another terminal. Run `node tests/browser/onboarding.cjs` against the same local address with the gate disabled.

The onboarding background uses a WebP detail of NASA’s public-domain [Apollo 17 Station 1 panorama](https://commons.wikimedia.org/wiki/File:Apollo_17_Moon_Panorama.jpg), frames AS17-134-20408 to AS17-134-20431. The point of light is a CSS effect.
