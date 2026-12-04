# Design

## Context

Cloudflare Access currently admits requests at the Worker. The Worker strips incoming credentials and supplies verified email to the private NestJS container. It separately authorizes competition event streams with an authenticated detail request. Android's Managed OAuth client stores an Access token without a renewal path.

## Goals and boundaries

Keep Cloudflare as the verifier when a user signs in and give Ping Pong ownership of the resulting session. Preserve the existing player identity and per-resource permissions. Cloudflare approval removal is handled by Access for future sign-ins under its policy. Existing Ping Pong sessions use their own lifecycle. Wear OS continues to use the paired phone without receiving session credentials.

## Decisions

### Separate Cloudflare sign-in from routine application access

Stage a dedicated application hostname with a path-scoped Access application for the sign-in and bootstrap paths. Keep the existing Access-protected origin for older clients during rollout. On the new origin, the Worker serves the static web shell and assets on explicit routes. Protected APIs and subscription requests reach the private container only through explicit routes guarded by application session checks. The container, database, and avatar gateways remain private. Confirm path-scoped Access and Android Managed OAuth resource discovery against the staging configuration before switching clients. [Cloudflare Access for Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)

On web, explicit sign-in enters the Access-protected route and returns to a validated same-origin route. On Android, retain the browser authorization-code flow with PKCE and state. Exchange the Access credential through a protected bootstrap request. The Worker takes identity only from the verified Access context for the intended application and strips caller-supplied identity headers. NestJS matches the normalized verified email to the existing profile. Approved users without a profile receive only a short-lived registration credential scoped to profile setup. Registration completes by establishing an ordinary app session.

### Issue per-client sessions with a fixed deadline

NestJS issues a signed access JWT with a one-hour lifetime capped by an absolute seven-day session deadline. Bind it to issuer, audience, session ID, and registered player ID. On a protected request, verify the signature and claims and check the authoritative session row for expiry or revocation before the handler runs. A session is scoped to one Android installation or browser profile. Sign-out revokes that session immediately for subsequent API calls and does not change other independently established sessions.

Use an opaque, high-entropy refresh credential. Persist session metadata and token digests in D1 via the private database gateway. Each refresh rotates the credential in a conditional atomic write without extending the original deadline. Keep consumed digests until session expiry for replay detection. Serialize refresh per client. Store the renewal operation ID before sending and reuse it on retry. For a short recovery window, accept an exact-operation retry with either the original credential or its still-current successor, since a browser can save the new cookie before the response reaches the caller. Return the same successor and keep the recoverable copy encrypted with a separate server secret until the recovery window expires. A different operation using a consumed token outside that recovery path revokes the session. Expiry and revocation also invalidate the recovery path. [RFC 9700 refresh token protection](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14)

### Store credentials where each platform can renew safely

Android retains the refresh credential and pending renewal ID in encrypted app-private storage using an Android Keystore key. The shared transport sends the access JWT as a bearer token. A single renewal in the session state holder restores access on launch and shares the result with waiting callers. Logout or account changes cancel pending work and clear the account's data.

Web uses first-party `Secure`, `HttpOnly`, host-only cookies with a scoped refresh-cookie path and a `SameSite` policy verified with the sign-in callback. Use same-origin checks on cookie-authenticated state-changing requests, including renewal and sign-out. Coordinate renewal across tabs with a shared lock and track only non-secret operation metadata in script-accessible storage. Browser tabs use the access cookie for the normal API and EventSource connection. [MDN cookie attributes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#attributes) · [MDN Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)

Treat temporary renewal failures as retryable. Retry a request after renewal only when the server explicitly rejected it before invoking its handler. On logout, clear local views immediately. If the server cannot be reached, show that remote sign-out is pending and block automatic restoration on that client until logout can be completed or the user explicitly signs in again.

### Reauthorize competition streams

Have the Worker pass the application credential to a private NestJS authorization check, using the same session and competition checks as normal reads. Bound the relay lease by both the session expiry and the existing short relay lease. A revoked session fails on reconnect, so a connection already open when sign-out occurs closes within the lease. Renew the app credential before reconnecting after expiry and refresh the saved snapshot on resume. This contract also supports invitation reads if the competition UI change ships first.

## Risks and mitigations

- **Accidental exposure at cutover.** Test the new origin without cookies or bearer credentials before directing users to it. Require a verified Access context for bootstrap, enforce authorization in NestJS, and verify that unauthenticated callers cannot reach protected data, event streams, or storage gateways.
- **Refresh races and response loss.** Test two browser tabs, parallel Android calls, response loss after commit, a reused old token, and logout racing renewal. Accept retries only for the recorded operation and current successor.
- **Credential handling.** Keep signing and recovery keys in server secrets. Keep credentials out of URLs, logs, telemetry, browser JavaScript, and watch messages. Plan signing-key rotation with overlap for outstanding access tokens.

## Migration plan

Apply the additive D1 session migration first. Deploy the new origin and guarded routes alongside the legacy Access origin. Verify the Cloudflare exchange, browser cookies, Android discovery, profile reuse, renewal after Access expiry, and anonymous denial in staging. Release web and the Android build against the new origin after those checks. Older clients stay on the legacy route during migration. Roll back by stopping the rollout and serving the existing Access-only clients and origin while preserving the additive schema. Verify rollback compatibility before redirecting production traffic.
