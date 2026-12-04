## 1. Baseline verification

- [x] 1.1 Inventory the committed API and client behaviors, including the completed deltas on the feature stack. Run the existing suite and add characterization cases only for gaps around the behaviors being moved.

## 2. NestJS and local D1

- [x] 2.1 Move competition reads and commands behind the competition application module while keeping HTTP contracts and authorization unchanged.
- [x] 2.2 Encapsulate ordered D1 batches and simplify pure input and view transformations. Verify conflict codes, unknown and duplicate players, retry idempotency, and concurrent terminal transitions.
- [x] 2.3 Isolate the relevant local D1 test scenarios where it improves maintainability. Keep real D1 as the integration test adapter and review the identity, friendship, avatar, and Worker modules for concrete cleanup opportunities.

## 3. Web

- [x] 3.1 Consolidate saved competition updates and refresh handling around the existing TanStack Query keys. Keep prompts, navigation, and form state with their screens.
- [x] 3.2 Group roster and score presentation logic where it removes duplication. Verify creation, rematch, scoring, expiry or refresh errors, and delayed results across route changes in the normal browser flow.

## 4. Android phone and Wear OS

- [x] 4.1 Give competition state and request reconciliation a focused owner that preserves point-action IDs and coordinates with the existing account state and lifecycle.
- [x] 4.2 Split competition presentation where responsibilities differ and verify the corresponding phone flows, including refresh after a pending point, session changes, and navigation away from a request.
- [x] 4.3 Confirm the audit leaves the current Wear OS shell working and verify build and lint for the affected native targets.

## 5. End-to-end verification

- [x] 5.1 Run repository checks, Android build and lint, and the existing web and phone competition flows against local D1 where supported. Exercise one competition across both clients and compare scoring, rematches, abandonment, and persisted outcomes before and after the refactor.
