# Design

## Context

InvitationPhoneClient currently requests a pending invitation reference or opens it on the phone. Creator exclusion makes that reference insufficient to discover the starter’s own game.

## Goals / Non-Goals

Keep authentication on the phone and scope each watch snapshot to one account and selected game.

## Decisions

Extend the Data Layer capability with a versioned game reference and snapshot/command requests. After the phone commits creation, publish its competition and game IDs. For an opponent, resolve the invitation against the signed-in phone account. Preserve the existing invitation handoff for older paired clients.

The phone returns names, IDs, score, outcome, revision, eligible controls and correction targets. Refresh while viewing via revision hints and fresh snapshots on resume/reconnect. Discard out-of-order replies. Clear cached data on account changes and mark a disconnected view stale.

Route button and future voice inputs through the same phone command handler with action ID, game and account binding, target player or correction target and expected history sequence for corrections. Recheck identity and eligibility on the phone and in NestJS. On uncertain delivery retain the action ID, refresh or retry and acknowledge only a confirmed commit.

## Risks / Trade-offs

An old or unavailable peer cannot answer a scoreboard request → negotiate capability, explain connection state and preserve the invitation handoff where available.
