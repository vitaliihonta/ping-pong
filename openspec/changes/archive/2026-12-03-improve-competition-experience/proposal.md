# Proposal

## Why

The approved prototype gives competition setup and live scoring a clearer visual hierarchy. The production apps need shared player photos, durable elapsed time, and a way to stop one unfinished game while the competition continues.

## What Changes

- Apply the Uchiha design system to the responsive web and Android phone competition flows. It uses a navy header, cool light panels, rose-red actions, the paddle mark, and colorful status badges.
- Open the scoreboard after creating a game. Enlarge names, avatars, scores, and elapsed time. Dim the runner-up and leave a static spark halo around the winner's score after the celebration.
- Persist game timing and let the organizer abandon one active game while preserving its score and the other games.
- Let registered players upload, replace, and remove their own avatars. Keep private image files in R2 and their references in D1.
- Add the web wordmark and favicon plus Android phone and Wear OS launcher icons.

## Capabilities

### New Capabilities

### Modified Capabilities

- `competitions` — competition presentation, creation navigation, scoreboard timing and result treatment, and individual game abandonment.
- `player-registration` — durable self-managed avatars visible across the player directory and competition views.

## Impact

The web and Android phone apps gain updated visuals, profile photo controls, and new scoreboard behavior. The NestJS API gains avatar and abandon operations plus additive player and game fields. Deployment gains a Worker-owned private R2 binding, an internal gateway for the NestJS container, and versioned D1 migrations. One token source feeds the web and Android phone themes. Wear OS gains launcher artwork with no change to the phone pairing contract.
