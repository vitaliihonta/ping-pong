## Context

The web and Android phone header both show Competitions and Players. Authentication already determines whether those links are visible.

## Goals / Non-Goals

Keep both routes reachable with readable controls on small and wide screens. Existing competition and game returns keep their respective destinations.

## Decisions

- Below the web desktop breakpoint, use the installed Radix Popover for the disclosure, Escape, outside dismissal, and keyboard focus. Present the destinations as navigation links and close the popover when a link is followed.
- At the desktop breakpoint, show the same links in a sidebar beside a constrained main column. Use the existing active link styling and React Router's current-page state.
- Use Material 3 DropdownMenu with a labeled menu button in the Android header. Keep the existing model's destinations and loading states.
- Preserve the existing route and API contracts. This work has no watch-to-phone changes.

## Risks / Trade-offs

The phone menu adds one tap to switching sections. The two destinations remain visible on desktop.
