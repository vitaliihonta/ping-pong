## Context

The web avatar is an inline grid with explicit dimensions. Chrome reproduced a 32 by 96 image box inside its 32 by 32 clipped frame when loading a 1:3 portrait source. Compose already constrains the image to its circular parent with Crop. The backend already normalizes uploaded photos into squares.

## Goals / Non-Goals

Center square, portrait, and landscape images at every existing avatar size. The upload size limit is outside this change.

## Decisions

- Make the circle a positioning container and position the image across the full width and height independently of grid tracks. Use an explicit center object position with cover cropping.
- Keep the grid for initials and preserve the existing failure handling and circular clipping.
- Apply the fix in the shared web style so the directory, rosters, and scoreboard all use it. There are no API or watch-to-phone contract changes.

## Risks / Trade-offs

Center cropping fills the circle and clips the outer edges of non-square images.
