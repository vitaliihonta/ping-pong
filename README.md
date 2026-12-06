# Ping Pong

A scaffold for native Android phone and Wear OS apps and a TypeScript backend and responsive web dashboard. Use the web app in your iPhone browser.

| Path                  | Project                                                                              |
| --------------------- | ------------------------------------------------------------------------------------ |
| `apps/backend`        | NestJS HTTP API                                                                      |
| `apps/web`            | React dashboard with Vite, React Router, TanStack Query, Tailwind CSS, and shadcn/ui |
| `apps/android/mobile` | Android phone app in Kotlin and Jetpack Compose                                      |
| `apps/android/wear`   | Wear OS companion for Galaxy Watch in Kotlin and Compose for Wear OS                 |

Product requirements will define scoring, voice commands, watch-to-phone data transfer, authentication, and analytics. D1 migrations live in `deploy/migrations`. See [Architecture](ARCHITECTURE.md) for the backend persistence design. The phone and web dashboards will use the same API.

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

Run `npm test` (also part of `npm run check`). The suite sends
backend-compiled SQL through the private query handler against isolated local
D1. No remote credentials are needed. The plain NestJS dev server has no
Cloudflare container intercept, so its `/api/db/health` reports unavailable.

## Private Cloudflare deployment

The Worker serves the dashboard and routes protected API requests to one
NestJS container. Cloudflare Access verifies identity during sign-in, and
Ping Pong authenticates subsequent API requests. The container sleeps after
five idle minutes.

1. Enable Workers Paid and Cloudflare Zero Trust in the target Cloudflare
   account. Start Docker and authenticate a current Wrangler CLI.
2. Set up the sign-in routes and secrets below. Apply the required D1 schema,
   then deploy from the project root with `npx wrangler@4.170.0 deploy`.
3. Use an Access Allow policy with the approved email addresses. Keep preview
   URLs disabled. The dashboard can load before sign-in. Protected APIs check
   for a valid Ping Pong session.
4. In separate private browser sessions, verify that each approved email can
   sign in and the dashboard reports **API connected**. Confirm that an email
   outside the Access policy is denied.

### Verify Android Managed OAuth in staging

In **Zero Trust → Access controls → Applications**, edit the self-hosted
application that covers the sign-in paths on the staging Worker hostname. Under
**Advanced settings**, enable **Managed OAuth** and add the Android client's
exact redirect URI `dev.vhonta.pingpong:/oauth/callback` under **Allowed
redirect URIs** when configuring dynamic client registration. Save the application. This is a Cloudflare policy change
and takes effect independently of Worker deploys.

Check discovery before setting up the Android client. Replace the example
hostname with the staging hostname.

```sh
curl -sS -i https://staging.example.com/.well-known/cloudflare-access-protected-resource/api/session/access
curl -sS -i https://<team-name>.cloudflareaccess.com/.well-known/oauth-authorization-server
```

Expect the first response to advertise the Android sign-in resource and its
Access authorization server. Use that server in the second request and check
its JSON response for the registration, authorization, and token endpoints.
If the resource response omits OAuth support, check that Managed OAuth is
enabled on the Access application that matches the sign-in path.

For the phone check, sign in through the Android system browser using the
authorization code flow with S256 PKCE and the staging API resource indicator.
Confirm the Android app exchanges the Access credential at
`/api/session/access` and uses the returned Ping Pong access token for
`/api/health`. Verify that the account resolves to the same player profile in
Android and Safari, and that missing and expired credentials are denied. Keep
tester emails and tokens out of the repository.

The staging Android debug APK completed browser sign-in and reached the API
on a physical phone during the trial. The staged API returned an OAuth
challenge when called without a token. The trial owner confirmed the staging authentication checks.

### Configure Ping Pong application sessions

1. Route the HTTPS hostname to the Worker. Scope the Cloudflare Access
   application to `/auth/access` and `/api/session/access`,
   retain the approved-tester policy, and set
   `APPLICATION_SESSION_ACCESS_AUD` to that application's audience. Enable
   Managed OAuth for the Android callback and confirm that discovery and token
   exchange work for the resource `https://<hostname>/api/session/access`.
   Set `APPLICATION_SESSION_ACCESS_ISSUER` to the Access team's HTTPS origin so
   the Worker can verify the signed assertion on Android sign-in requests.
   When migrating from hostname-wide Access, deploy and verify the Ping Pong
   session guard before narrowing Access to the sign-in paths.
2. Set Worker secrets `APPLICATION_SESSION_KEY_ID`,
   `APPLICATION_SESSION_KEYS`, and `APPLICATION_SESSION_RECOVERY_KEY`. The
   signing key value is a JSON object mapping key IDs to base64url-encoded
   random keys of at least 32 bytes. Use an independent base64url-encoded
   32-byte recovery key. Restart the container when changing its
   environment. Retain the previous signing key during rotation for the
   lifetime of outstanding access JWTs.
3. Verify the target `DB` binding and apply pending migrations
   before deploying. Open the web app and confirm that it
   shows Sign in, the bootstrap denies an unapproved account, and a signed-in
   player can open `/api/db/health`. Confirm that signed-out API and
   competition-stream requests are denied.
4. From `apps/android`, build with
   `./gradlew :mobile:assembleDebug :wear:assembleDebug`. Pass
   `-PpingPongApiOrigin=https://<hostname>` to test an alternate deployment.
   After installing on the phone and paired watch, verify new and existing
   accounts, restart recovery, renewal after Access expires, live game
   reconnection, and sign-out on one device while another stays signed in.
   Repeat browser checks on desktop and Safari on iPhone.

For a rollback to legacy authentication, restore hostname-wide Access before
rolling back the Worker and Android build. Keep the additive D1 migrations.

### Configure D1 for the container

1. Confirm the Wrangler `DB` binding targets the environment's D1 database.
2. Before deploying a version that uses a new schema, run
   `npx wrangler@4.170.0 d1 migrations apply DB --remote`. Use `--local`
   instead for a local D1 database.
3. After deploying, sign in and open `/api/db/health`. Expect
   `{"status":"ok"}`. NestJS sends the query over the private container
   intercept to the Worker entrypoint holding the D1 binding.

## Android and Galaxy Watch

Open `apps/android` in Android Studio with JDK 17 or newer and Android SDK Platform 36. Run the **mobile** module on an Android device or emulator and **wear** on a Wear OS device or emulator. The phone app targets devices from Android API 26 and the watch app from API 30.

Build both debug APKs from `apps/android` using the included Gradle wrapper.

```sh
cd apps/android
./gradlew :mobile:assembleDebug :wear:assembleDebug
```

Both apps use the application ID `dev.vhonta.pingpong`. Sign both with the same signing identity so the Wear OS Data Layer can connect them when sync is implemented.

### Local phone emulator on Apple Silicon

Install a JDK (17 or newer) and Google's Android command-line tools. With Homebrew, install `temurin@17` and `android-commandlinetools` as casks. The script defaults to Homebrew's SDK path. Set `ANDROID_HOME` if you use the SDK from Android Studio or another location.

From the project root, run setup, review the Android SDK licenses when prompted, then start the emulator.

```sh
./apps/android/emulator setup
./apps/android/emulator start
```

If your shell already points `JAVA_HOME` at an older JDK, run `export JAVA_HOME="$(/usr/libexec/java_home -v '17+')"` before running setup or building the app.

Setup creates `Ping_Pong_Dev_API_35`, a Pixel 6 with the Android 35 ARM64 system image and laptop keyboard input enabled. It installs SDK Platform 36 and Build Tools 35.0.0 for the app build. Android SDK Manager supplies the available revisions of the emulator, platform tools, and system image. The AVD keeps installed apps and sign-in state across launches.

After the home screen appears, open a second terminal and build, install, and launch the app.

```sh
./apps/android/emulator install
```

For browser sign-in, you can pass an official Firefox Android ARM64 release APK from Mozilla. The script installs it, sets Firefox as the default browser, and launches the app. Use the same install command without the APK on subsequent builds. [Mozilla Firefox Android releases](https://archive.mozilla.org/pub/fenix/releases/)

```sh
./apps/android/emulator install ~/Downloads/firefox-arm64.apk
```
