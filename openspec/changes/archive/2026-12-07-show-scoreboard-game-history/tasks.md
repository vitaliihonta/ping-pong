# Tasks

## 1. Backend and D1

- [x] 1.1 Add the authorized single-game history read and construct cumulative scores using the replay rules. Verify result access for spectators and locked games, cross-competition game ID rejection, a starting score of zero, repeated undo and redo, and a new point after undo in the isolated D1 suite.

## 2. Web

- [x] 2.1 Add a viewer-scoped history query and render matching rally rows below the score. Verify loading, retry, keyboard and screen-reader access, and a rematch during a pending read. Run the web type check and production build.

## 3. Android phone

- [x] 3.1 Add the history client and bind reads to the selected game and saved version. Render the timeline below the score and verify foreground refresh, large text, failure recovery, and a game switch during a pending read. Run `:mobile:assembleDebug` and `:mobile:lintDebug`.

## 4. Cross-client verification

- [x] 4.1 Follow one game on web and Android phone while a second device scores, undoes the winning point, redoes it, and opens a rematch. Verify each timeline agrees with its scoreboard and the source history remains readable.
