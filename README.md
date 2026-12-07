# Ping Pong

<img src="apps/web/public/ping-pong.png" alt="Ping Pong logo" width="64" height="64">

Open-source table tennis scoring and competition tracking for web, Android, and Wear OS.

[![CI](https://github.com/vitaliihonta/ping-pong/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/vitaliihonta/ping-pong/actions/workflows/ci.yml)
[![License: BSD 3-Clause](https://img.shields.io/badge/license-BSD_3--Clause-blue)](LICENSE)
[![React](https://img.shields.io/badge/React-web-61DAFB?logo=react&logoColor=61DAFB)](apps/web)
[![NestJS](https://img.shields.io/badge/NestJS-API-E0234E?logo=nestjs&logoColor=E0234E)](apps/backend)
[![Kotlin](https://img.shields.io/badge/Kotlin-Android-7F52FF?logo=kotlin&logoColor=7F52FF)](apps/android)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-hosting-F38020?logo=cloudflare&logoColor=F38020)](wrangler.jsonc)

Create a competition, invite players, and follow live scores on your phone or in a browser. Use a paired Wear OS watch to keep score at the table, with touch controls or voice commands. Game history supports scoring corrections and rematches.

The [hosted instance](https://ping-pong.vhonta.dev) is invitation-only through Cloudflare Access. See [local development](#backend-and-web) and [self-hosting](#private-cloudflare-deployment) to run your own instance.

| Path                                         | Project                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [`apps/web`](apps/web)                       | Responsive dashboard with React, Vite, React Router, TanStack Query, Tailwind CSS, and shadcn/ui |
| [`apps/backend`](apps/backend)               | NestJS API shared by the web and Android apps                                                    |
| [`apps/android/mobile`](apps/android/mobile) | Android phone app in Kotlin and Jetpack Compose                                                  |
| [`apps/android/wear`](apps/android/wear)     | Wear OS app in Kotlin and Compose for Wear OS                                                    |
| [`deploy`](deploy)                           | Cloudflare Worker and D1 migrations, with R2 for avatars and Workers AI for voice commands       |

See [Architecture](ARCHITECTURE.md) for the data flow and [OpenSpec](openspec/specs) for product requirements.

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

The Cloudflare Worker routes traffic to the NestJS container, which sleeps after five idle minutes. Cloudflare Access controls who can sign in. The Worker binds D1 for game data, private R2 for avatars, and Workers AI for voice commands.

1. Enable Workers Paid and Cloudflare Zero Trust in your account. Create a D1 database and a private R2 bucket. Start Docker and authenticate Wrangler in that account.
2. Update `wrangler.jsonc` with your custom hostname, D1 database name and ID, R2 bucket name, and Access team URL. Set `APPLICATION_SESSION_ORIGIN` to the HTTPS origin of your custom hostname. Keep `workers_dev` and `preview_urls` disabled.
3. Configure the Access application, its Allow policy, and the application-session variables and secrets described in [Stage Ping Pong application sessions](#stage-ping-pong-application-sessions). Enable Managed OAuth if you want Android sign-in.
4. From the repository root, apply the schema with `make d1-migrate-remote`, then deploy with `npx wrangler@4.171.1 deploy --keep-vars`.
5. In separate private browser sessions, verify that an approved account can sign in and open `/api/health` and `/api/db/health`, and that an account outside the Access policy is denied.

### Verify Android Managed OAuth in staging

In **Zero Trust → Access controls → Applications**, edit the self-hosted
application that covers the staging Worker hostname and its API. Under
**Advanced settings**, enable **Managed OAuth** and add the Android client's
exact redirect URI `dev.vhonta.pingpong:/oauth/callback` under **Allowed
redirect URIs** when configuring dynamic client registration. Save the application. This is a Cloudflare policy change
and takes effect independently of Worker deploys.

Check discovery on the phone app’s sign-in resource. For a staging build,
replace the hostname with the staging hostname.

```sh
curl -sS -i https://ping-pong.vhonta.dev/.well-known/cloudflare-access-protected-resource/api/session/access
```

Expect the response to name the protected resource and list an Access issuer
in `authorization_servers`. Open that issuer’s `/.well-known/oauth-authorization-server`
and verify it advertises registration, authorization, and token endpoints. If
the resource response omits OAuth support, check the Access application that
covers `/api/session/access`.

For the phone check, sign in through the Android system browser using the
authorization code flow with S256 PKCE and the staging API resource indicator.
Confirm the returned bearer credential can call `/api/health`. Verify the
Worker sees the same Access email for that account in Android and Safari, and
that missing and expired credentials are denied. Keep tester emails and tokens
out of the repository.

The staging Android debug APK completed browser sign-in and reached the API
on a physical phone during the trial. The staged API returned an OAuth
challenge when called without a token. The trial owner confirmed the staging authentication checks.

### Stage Ping Pong application sessions

Use a separate HTTPS origin for application-session testing. Give the staging
Worker a staging D1 database and private avatar bucket. Keep the existing
origin and its Access application available for legacy clients.

1. Route the staging hostname to the Worker. Set `APPLICATION_SESSION_ORIGIN`
   to its exact HTTPS origin without a trailing slash. Scope the staging
   Cloudflare Access application to `/auth/access` and `/api/session/access`,
   retain the approved-tester policy, and set
   `APPLICATION_SESSION_ACCESS_AUD` to that application's audience. Set
   `APPLICATION_SESSION_ACCESS_ISSUER` to the Access team’s HTTPS origin. Enable
   Managed OAuth for the Android callback and confirm that discovery and token
   exchange work for the resource `https://<staging-host>/api/session/access`.
2. Set Worker secrets `APPLICATION_SESSION_KEY_ID`,
   `APPLICATION_SESSION_KEYS`, and `APPLICATION_SESSION_RECOVERY_KEY`. The
   signing key value is a JSON object mapping key IDs to base64url-encoded
   random keys of at least 32 bytes. Use an independent base64url-encoded
   32-byte recovery key. Restart the staging container when changing its
   environment. Retain the previous signing key during rotation for the
   lifetime of outstanding access JWTs.
3. Verify the staging `DB` binding and apply migrations `0008`–`0010`
   there before deploying. Open the staging web app and confirm that it
   shows Sign in, the bootstrap denies an unapproved account, and a signed-in
   player can open `/api/db/health`. Check that the legacy origin still
   uses its existing Access login.
4. From `apps/android`, build with
   `./gradlew -PpingPongApplicationSessionOrigin=https://<staging-host> :mobile:assembleDebug :wear:assembleDebug`.
   After installing on the phone and paired watch, verify new and existing
   accounts, restart recovery, renewal after Access expires, live game
   reconnection, and sign-out on one device while another stays signed in.
   Repeat browser checks on desktop and Safari on iPhone.

To roll back the client rollout, use the existing Access origin and Android
build while keeping the additive D1 migrations in place.

### Configure D1 for the container

1. Confirm the Wrangler `DB` binding targets the environment's D1 database.
2. Before deploying a version that uses a new schema, run
   `make d1-migrate-remote`. Use `make d1-migrate-local` for a local D1 database.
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

Both apps use the application ID `dev.vhonta.pingpong`. Sign both with the same signing identity so they can exchange data over the Wear OS Data Layer. Builds default to the hosted API. To point the phone app at your own deployment, pass `-PpingPongApplicationSessionOrigin=https://<your-host>` when building it.

### Local phone emulator on Apple Silicon

Install Coursier and Google's Android command-line tools. With Homebrew, run `brew install coursier` and `brew install --cask android-commandlinetools`. Set `ANDROID_HOME` before running the commands if you use the SDK from Android Studio or another location.

From the project root, run setup, review the Android SDK licenses when prompted, then start the emulator.

```sh
./apps/android/emulator setup
./apps/android/emulator start
```

The emulator script and Android Make targets use `JAVA_HOME` if it points to JDK 17 or newer. Otherwise they select Temurin 17 with Coursier or use a compatible system JDK. For direct Gradle commands from `apps/android`, run `export JAVA_HOME="$(./jdk-home)"` first. The Android Make targets also discover SDKs in the standard Android Studio and Homebrew locations. For a custom SDK, set `ANDROID_HOME` or configure `sdk.dir` in `apps/android/local.properties` for Gradle.

Setup creates `Ping_Pong_Dev_API_35`, a Pixel 6 with the Android 35 ARM64 system image and laptop keyboard input enabled. It installs SDK Platform 36 and Build Tools 35.0.0 for the app build. Android SDK Manager supplies the available revisions of the emulator, platform tools, and system image. The AVD keeps installed apps and sign-in state across launches.

Every `emulator start` builds the current phone APK before booting and ensures `hw.keyboard=yes` in the AVD configuration so the Mac keyboard remains attached.

After the home screen appears, open a second terminal and build, install, and launch the app.

```sh
./apps/android/emulator install
```

For browser sign-in, you can pass an official Firefox Android ARM64 release APK from Mozilla. The script installs it, sets Firefox as the default browser, and launches the app. Use the same install command without the APK on subsequent builds. [Mozilla Firefox Android releases](https://archive.mozilla.org/pub/fenix/releases/)

```sh
./apps/android/emulator install ~/Downloads/firefox-arm64.apk
```

### Make commands

Run these from the repository root. `make help` lists the targets.

```sh
make install              # npm ci
make dev                  # API and web development servers
make check                # formatting, tokens, types, and tests
make test                 # gateway tests with isolated local D1
make build                # backend and web production build
make start                # production-style API server
make d1-migrate-local    # apply D1 migrations to local storage
make d1-migrate-remote   # apply D1 migrations to the configured remote DB
make deploy-worker       # deploy Worker and container
make android-build        # phone and Wear OS debug APKs
make android-release      # timestamped phone and Wear OS release APKs
make android-release-desktop  # build release APKs and copy them to Desktop
make android-mobile-lint  # phone lint
make android-wear-lint    # Wear OS lint
make emulator-setup       # install SDK packages and create the AVD
make emulator-start       # build the phone APK and start the emulator
make emulator-install     # build, install, and launch the phone app
```

To install Firefox for browser sign-in, run `./apps/android/emulator install ~/Downloads/firefox-arm64.apk`.

The release targets save APKs in `apps/android/build/releases/` under the build timestamp. Both APK names use the same local `YYYY-MM-DD-HH-MM-SS` suffix, for example `mobile-release-2026-12-07-14-35-20.apk`. `make android-release-desktop` copies that build's APKs to `~/Desktop`. Set `ANDROID_RELEASE_DESKTOP` to use a different destination.

The remote migration and deployment targets act on the Cloudflare account and database selected by Wrangler. Confirm `wrangler.jsonc` points to the intended resources and authenticate Wrangler before running either target. Apply remote migrations before deploying code that needs the schema.

### Check the Cloudflare Access sign-in label

If the hosted login shows an unexpected application name, check the application matching the Ping Pong hostname and sign-in path in **Zero Trust → Access controls → Applications**. Its name controls the application label. [Cloudflare Access applications](https://developers.cloudflare.com/api/resources/zero_trust/subresources/access/subresources/applications/methods/update/)

If the unexpected label is the organization heading, inspect **Zero Trust → Reusable components → Custom pages → Access login page**. Organization branding applies across the account's Access applications. Verify the resulting login in a fresh private browser window. [Cloudflare Access login page](https://developers.cloudflare.com/cloudflare-one/reusable-components/custom-pages/access-login-page/)

## GitHub Actions

The [CI workflow](.github/workflows/ci.yml) runs the formatting, type, token, and gateway tests, builds the API, web app, and container, and lints and builds both Android apps. It runs on pull requests, pushes to `main`, and manual runs.

### Cloudflare deployments

1. In **Settings → Environments**, create `production` and restrict it to the `main` branch. Set the environment variable `CLOUDFLARE_ACCOUNT_ID` and the environment secret `CLOUDFLARE_API_TOKEN`.
2. Scope the API token to the deployment account with Workers Scripts, Containers, and D1 write access. Include Workers Routes write access for the zone when creating or changing a custom domain. [Cloudflare API token permissions](https://developers.cloudflare.com/fundamentals/api/reference/permissions/)
3. Verify that the production bindings in `wrangler.jsonc` and the live Worker's Access setup point to the intended resources. CI applies pending D1 migrations before deploying after successful checks on `main`. If migration `0011_game_event_history.sql` is still pending, CI stops. That migration clears competition and game history and requires a manual cutover with the Worker stopped.

For manual previews, create a `preview` GitHub environment with its own API token and account ID. Limit it to trusted branches or require approval. Add these environment variables for the separate preview resources.

| Variable                       | Value                                       |
| ------------------------------ | ------------------------------------------- |
| `CLOUDFLARE_PREVIEW_HOST`      | Preview custom hostname, without `https://` |
| `CLOUDFLARE_PREVIEW_D1_NAME`   | Preview D1 database name                    |
| `CLOUDFLARE_PREVIEW_D1_ID`     | Preview D1 database ID                      |
| `CLOUDFLARE_PREVIEW_R2_BUCKET` | Preview private R2 bucket name              |

Configure the preview hostname's Access application in the same Access team and use its own audience and session keys. Follow the [application-session setup](#stage-ping-pong-application-sessions) for details. In **Actions → CI → Run workflow**, select a branch. It deploys to the shared `ping-pong-preview` Worker after checks pass, and the latest manual deployment becomes the active preview.

### Android releases

Create an `android-release` GitHub environment restricted to version tags (`v*`). Add these environment secrets.

| Secret                       | Value                                                                                                                                                                 |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ANDROID_KEYSTORE_BASE64`    | Base64-encoded Android release keystore                                                                                                                               |
| `ANDROID_SIGNING_PROPERTIES` | Contents of the Gradle signing properties file without `storeFile`. Include `storePassword` and `keyAlias`, plus `keyPassword` if it differs from the store password. |

Before tagging a release, update `versionName` and increment `versionCode` in both Gradle modules. Use the same keystore and key for every release so existing installs can upgrade and the phone and watch can communicate. Pushing a version tag such as `v0.1.0` on a commit in `main` starts the [Android release workflow](.github/workflows/android-release.yml). It builds both signed APKs and attaches them with the license to a draft [GitHub Release](https://github.com/vitaliihonta/ping-pong/releases). Review the draft and publish it when ready.

## License

Ping Pong is available under the [BSD 3-Clause License](LICENSE).
