# Tasks

## 1. NestJS identity and session persistence

- [x] 1.1 Add the D1 migration and session DAO through the existing private database gateway. Run isolated D1 tests for migration on existing profiles, expiry, rotation compare-and-swap, and revocation without affecting another session.
- [x] 1.2 Implement verified-identity bootstrap, scoped registration, and profile reuse. Verify existing players keep their IDs, incomplete registrations cannot read protected data, and an unverified request cannot establish a session.
- [x] 1.3 Add signed access tokens and shared session authorization for protected APIs. With a controlled clock, verify invalid signature and claim rejection, one-hour token expiry, the seven-day cutoff, and current-session sign-out.
- [x] 1.4 Implement refresh rotation and bounded retry recovery. Test concurrent refresh, a dropped response after commit, an expired retry record, token reuse, and sign-out racing renewal.

## 2. Cloudflare Worker and deployment boundaries

- [ ] 2.1 Stage the new app origin and path-scoped Access bootstrap beside the legacy origin. Verify approved and rejected sign-in, Android Managed OAuth discovery and exchange, the static web entry point, and the legacy client's health check.
- [x] 2.2 Route app-session requests to the private NestJS container and enforce the web origin policy. Add Worker coverage for anonymous access, untrusted identity headers, off-origin cookie mutations, and reachable public assets while data and gateway routes stay private.
- [x] 2.3 Authorize competition event streams through NestJS and cap the relay lease. Verify valid streams, expiry and reconnect, rejection after revocation, and absence of events before authorization.

## 3. React web

- [ ] 3.1 Implement explicit sign-in, first-party cookies, session restoration and cross-tab refresh coordination. Verify reload and restart, a pair of tab refreshes, and cookie attributes in a desktop browser and Safari on iPhone.
- [x] 3.2 Integrate renewal with shared HTTP and live subscriptions. Verify a missed renewal response and temporary outage recover, that data and streams resume, and that failed mutations are retried only after a pre-handler authentication rejection.
- [x] 3.3 Integrate local and server sign-out. Verify an offline logout stays locally signed out after reload, private state clears across tabs, and a completed logout stops restoration.

## 4. Android phone

- [ ] 4.1 Integrate Managed OAuth bootstrap with installation-scoped encrypted credential storage. Verify a new registrant, an existing profile, process restart, and rejected callback state.
- [ ] 4.2 Implement shared renewal, retry classification, and sign-out in the session state holder and HTTP transport. Verify concurrent requests use one renewal, temporary failures keep the session recoverable, and account changes clear cached data and cancel pending work. Run phone debug assembly and lint.

## 5. Staging and rollout verification

- [ ] 5.1 Apply the migration, document the Access policy and signing-key setup, and verify the legacy rollback path. With an approved browser user and Android tester, exercise application renewal after Access expiry, competition stream reconnect, sign-out on one device, and expiry at the seven-day deadline using a staging clock or shortened test lifetime.
