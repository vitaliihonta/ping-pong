# Ping Pong

A scaffold for native phone and watch apps and a TypeScript backend and web dashboard.

| Path                  | Project                                                                              |
| --------------------- | ------------------------------------------------------------------------------------ |
| `apps/backend`        | NestJS HTTP API with PostgreSQL and Kysely tooling                                   |
| `apps/web`            | React dashboard with Vite, React Router, TanStack Query, Tailwind CSS, and shadcn/ui |
| `apps/apple`          | Xcode project with an iPhone app and an embedded watchOS companion, both in SwiftUI  |
| `apps/android/mobile` | Android phone app in Kotlin and Jetpack Compose                                      |
| `apps/android/wear`   | Wear OS companion for Galaxy Watch in Kotlin and Compose for Wear OS                 |

Product requirements will define scoring, voice commands, watch-to-phone data transfer, authentication, and analytics. PostgreSQL migrations will live with the backend once the data model is defined. The phone and web dashboards will use the same API.

## Backend and web

Use Node.js 26.13.1 and npm 11.20.0. Open the repository root in your editor and run:

```sh
npm ci
npm run check
npm run dev
```

Open `http://localhost:5173` for the dashboard. Vite proxies `/api` to NestJS on port 3000. The dashboard checks `GET /api/health`, which returns `{"status":"ok"}`. Run `npm run dev:api` and `npm run dev:web` if you prefer separate terminals. Set `PORT` before starting development to change the API port. Pass `-- --port 5174` to `npm run dev:web` to change the dashboard port.

To serve the built dashboard and API on the same origin, run `npm run build` followed by `npm start` and open `http://localhost:3000`.

### Local PostgreSQL

The health endpoint and dashboard run independently of PostgreSQL. With Docker running, start the database and verify the Kysely connection:

```sh
docker compose up -d --wait
npm run db:check
```

The local database listens on `127.0.0.1:5433`. Set `DATABASE_URL` in your local environment to use a different connection. Run `docker compose down` to stop the service. Keep database credentials, Apple signing files, and Android keystores local. Use placeholders in any committed `.env.example`.

## Private Cloudflare deployment

The Worker serves as the entry point for the dashboard and API. It forwards
requests to one NestJS container after Cloudflare Access authenticates the
configured owner. The container sleeps after five idle minutes. The first
deployment serves the dashboard and health API without a hosted database.

1. Enable Workers Paid and Cloudflare Zero Trust in the target Cloudflare
   account. Start Docker and authenticate a current Wrangler CLI for that
   account.
2. Deploy from the project root with `npx wrangler@4.170.0 deploy`. The app
   denies all requests until Access and the owner email are configured.
3. In the Worker's **Settings → Domains & Routes**, enable Cloudflare Access
   on the production `workers.dev` URL. In the Access application, allow the
   exact owner email and remove any broader allow or bypass policies for the
   app. Keep preview URLs disabled.
4. Run `npx wrangler@4.170.0 secret put ACCESS_EMAIL` and enter that same
   email at the prompt.
5. In a private browser window, check that the dashboard and `/api/health`
   prompt for Access sign-in. Sign in as the owner and confirm that the
   dashboard reports **API connected**.

## iPhone and Apple Watch

Open `apps/apple/PingPong.xcodeproj` on a Mac with Xcode and both platform SDKs installed. Use the **PingPong** scheme for iPhone or **PingPongWatch** for a compatible watch simulator paired with an iPhone simulator. The deployment targets are iOS 17 and watchOS 10.

For physical devices, select your Apple development team for both targets and replace the example `PING_PONG_BUNDLE_ID` in the project build settings. The Watch app's bundle ID and companion reference are derived from that setting.

## Android and Galaxy Watch

Open `apps/android` in Android Studio with JDK 17 or newer and Android SDK Platform 36. Run the **mobile** module on an Android device or emulator and **wear** on a Wear OS device or emulator. The phone app targets devices from Android API 26 and the watch app from API 30.

Build both debug APKs from `apps/android` using the included Gradle wrapper.

```sh
cd apps/android
./gradlew :mobile:assembleDebug :wear:assembleDebug
```

Both apps use the same example application ID. When choosing a real ID, update both together and use the same signing identity so the Wear OS Data Layer can connect them when sync is implemented.
