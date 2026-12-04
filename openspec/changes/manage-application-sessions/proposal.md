# Proposal

## Why

The Android app asks players to sign in again too often. Today it stores a Cloudflare Managed OAuth access token and requires interactive sign-in once that token expires. Players should be able to reopen Ping Pong and continue while their application session can still be renewed.

## What Changes

- Use Cloudflare Access to confirm approved identities for registration and to verify identity when establishing a new session. Match returning players to their existing profiles.
- Have Ping Pong issue, renew, expire, and revoke its own sessions. Restore and renew a valid session without opening the browser during ordinary Android launches and resumes. Prompt for sign-in when the session can no longer be renewed, and let players retry temporary network failures.
- Enforce session validity and existing player permissions on protected requests. Sign-out ends the application session. For this release, removing Cloudflare Access approval blocks new sign-ins. Existing Ping Pong sessions follow Ping Pong's expiry and revocation rules independently of Cloudflare approval changes.
- Issue JWT access tokens that expire after one hour and revocable refresh tokens that expire after seven days. Android and web use a valid refresh token to obtain a new access token without interactive sign-in.
- Persist the refresh credential across app restarts and browser closes. The proposed storage is app-private storage encrypted with an Android Keystore key on Android and a persistent `Secure`, `HttpOnly`, `SameSite` cookie on web. [Android Keystore](https://developer.android.com/privacy-and-security/keystore) · [MDN cookie attributes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#attributes)

## Capabilities

### New Capabilities

- `application-sessions` covers establishing, restoring, renewing, expiring, and revoking Ping Pong sessions.

### Modified Capabilities

- `player-registration` defines how Cloudflare-confirmed identity is used for registration and how approved returning players reach their existing profiles.

## Impact

The Cloudflare Worker currently requires Access identity before forwarding protected requests and handles authorization for live competition streams. Review the route boundary so app-session requests and renewals can work after Access expiry while protected data and streams continue to require authorization. NestJS owns the application session lifecycle. Android restores and renews its app session, and responsive web needs a compatible session flow, including on iPhone. The paired Wear OS companion continues to use the phone as its app integration point.

## Design defaults

- The seven-day deadline starts at sign-in and stays fixed when the refresh token rotates. Sign-out revokes the current device or browser session.
- Stage the new app-session origin alongside the legacy Access origin to support older clients during rollout. [Design](design.md)
