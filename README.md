# Ping Pong

A scaffold for native phone and watch apps and a TypeScript backend and web dashboard.

| Path | Project |
| --- | --- |
| `apps/backend` | Cloudflare Worker with a TypeScript entry point, an API health route, and static asset hosting for the dashboard |
| `apps/web` | React and TypeScript dashboard shell built with Vite |
| `apps/apple` | Xcode project with an iPhone app and an embedded watchOS companion, both in SwiftUI |
| `apps/android/mobile` | Android phone app in Kotlin and Jetpack Compose |
| `apps/android/wear` | Wear OS companion for Galaxy Watch in Kotlin and Compose for Wear OS |

Product requirements will define scoring, voice commands, watch-to-phone data transfer, authentication, and analytics. D1 migrations can live with the Worker once the data model is defined. The phone and web dashboards will use the same API.

## Backend and web

Use Node.js 24 LTS. Node.js 22.12 or newer within the 22.x line also works with the workspace toolchain.

Open the repository root in VS Code or your preferred editor and run the following commands from that folder.

```sh
npm ci
npm run check
npm run dev
```

Open `http://localhost:3000` for the dashboard shell. The Worker serves the built dashboard and the API from the same origin. Check `GET /api/health` for `{"status":"ok"}`. Run `npm run build` to rebuild the dashboard after editing its source. If port 3000 is occupied, use `npm run dev -- --port 3001` and open `http://localhost:3001`.

Keep local Worker secrets in `apps/backend/.dev.vars`. Keep Apple signing files and Android keystores local. If you add an `.env.example`, use placeholders for all credential values.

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
