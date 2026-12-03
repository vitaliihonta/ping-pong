# Ping Pong

A scaffold for native Android phone and Wear OS apps and a TypeScript backend and responsive web dashboard. Use the web app in your iPhone browser.

| Path                  | Project                                                                              |
| --------------------- | ------------------------------------------------------------------------------------ |
| `apps/backend`        | NestJS HTTP API                                                                      |
| `apps/web`            | React dashboard with Vite, React Router, TanStack Query, Tailwind CSS, and shadcn/ui |
| `apps/android/mobile` | Android phone app in Kotlin and Jetpack Compose                                      |
| `apps/android/wear`   | Wear OS companion for Galaxy Watch in Kotlin and Compose for Wear OS                 |

Product requirements will define scoring, voice commands, watch-to-phone data transfer, authentication, and analytics. D1 migrations will live with the Worker once the data model is defined. The phone and web dashboards will use the same API.

## Backend and web

Use Node.js 26.13.1 and npm 11.20.0. Open the repository root in your editor and run:

```sh
npm ci
npm run check
npm run dev
```

Open `http://localhost:5173` for the dashboard. Vite proxies `/api` to NestJS on port 3000. The dashboard checks `GET /api/health`, which returns `{"status":"ok"}`. Run `npm run dev:api` and `npm run dev:web` if you prefer separate terminals. Set `PORT` before starting development to change the API port. Pass `-- --port 5174` to `npm run dev:web` to change the dashboard port.

To serve the built dashboard and API on the same origin, run `npm run build` followed by `npm start` and open `http://localhost:3000`.

### Local D1 integration tests

Run `npm test` (also part of `npm run check`). Miniflare starts an isolated
local D1 binding, and the tests send a Kysely-compiled query through it.
The test database is discarded when the test ends. The suite needs no Docker
daemon, Cloudflare account credentials, or remote database.

`npm run dev` runs NestJS and Vite. The D1 check lives in the Worker and is
exercised locally by the Miniflare suite.

## Private Cloudflare deployment

The Worker serves as the entry point for the dashboard and API. It forwards
requests to one NestJS container after Cloudflare Access authenticates the
request and provides a verified email. The container sleeps after five idle
minutes. The first deployment can serve the dashboard and NestJS health API
before D1 is bound.

1. Enable Workers Paid and Cloudflare Zero Trust in the target Cloudflare
   account. Start Docker and authenticate a current Wrangler CLI.
2. Deploy from the project root with `npx wrangler@4.170.0 deploy`. The app
   denies requests until they arrive with an Access email identity.
3. Find the Worker hostname in **Domains**. In **Zero Trust → Access controls →
   Applications**, configure the Access application for that hostname. Use an
   Allow policy with both exact email addresses and remove broader allow or
   bypass policies. Keep preview URLs disabled.
4. In separate private browser sessions, verify that each approved email can
   sign in and the dashboard reports **API connected**. Confirm that an email
   outside the Access policy is denied.

### Verify Android Managed OAuth in staging

In **Zero Trust → Access controls → Applications**, edit the self-hosted
application that covers the staging Worker hostname and its API. Under
**Advanced settings**, enable **Managed OAuth** and add the Android client's
exact redirect URI `dev.vhonta.pingpong:/oauth/callback` under **Allowed
redirect URIs** when configuring dynamic client registration. Save the application. This is a Cloudflare policy change
and takes effect independently of Worker deploys.

Check discovery before setting up the Android client. Replace the example
hostname with the staging hostname.

```sh
curl -sS -i https://staging.example.com/.well-known/oauth-authorization-server
```

Expect a JSON response with authorization and token endpoints. A redirect to
the Access login page means OAuth discovery is unavailable for that hostname.
Check that Managed OAuth is enabled on the Access application that actually
matches the staging hostname.

For the phone check, sign in through the Android system browser using the
authorization code flow with S256 PKCE and the staging API resource indicator.
Confirm the returned bearer credential can call `/api/health`. Verify the
Worker sees the same Access email for that account in Android and Safari, and
that missing and expired credentials are denied. Keep tester emails and tokens
out of the repository.

The staging Android debug APK completed browser sign-in and reached the API
on a physical phone during the trial. The staged API returned an OAuth
challenge when called without a token. Identity parity with Safari and
expired-token rejection remain to be verified.

### Bind the production D1 database

Create the database once in the same Cloudflare account as the Worker:

```sh
npx wrangler@4.170.0 d1 create ping-pong --binding DB --update-config
```

Check that `wrangler.jsonc` contains a `d1_databases` entry named `DB` with the
database ID. Deploy with `npx wrangler@4.170.0 deploy`, then open
`/api/db/health` on the deployed site after signing in. The endpoint should
return `{"status":"ok"}`. The Worker executes that query through D1, and
`/api/health` still checks the NestJS container.

Apply schema migrations to local D1 with
`npx wrangler@4.170.0 d1 migrations apply DB --local`. For a deployed
environment, verify that `DB` points to that environment's database, then
apply the same migrations with `npx wrangler@4.170.0 d1 migrations apply DB --remote`
before deploying code that uses the new tables.

## Android and Galaxy Watch

Open `apps/android` in Android Studio with JDK 17 or newer and Android SDK Platform 36. Run the **mobile** module on an Android device or emulator and **wear** on a Wear OS device or emulator. The phone app targets devices from Android API 26 and the watch app from API 30.

Build both debug APKs from `apps/android` using the included Gradle wrapper.

```sh
cd apps/android
./gradlew :mobile:assembleDebug :wear:assembleDebug
```

Both apps use the application ID `dev.vhonta.pingpong`. Sign both with the same signing identity so the Wear OS Data Layer can connect them when sync is implemented.
