# Ping Pong to-do list

## Competition creation and roster

- [ ] Suggest competition names based on the current date or the selected competitors.
- [ ] Preselect the organizer when creating a competition and let them deselect themselves.
- [ ] Suggest the organizer’s friends in the roster picker. Let the organizer deselect suggestions before confirming the roster.

## Match and game flow

- [ ] Show **Rematch** only to the original match organizer. Currently, another player can create a rematch that only the original organizer can manage.
- [ ] Streamline the match flow for a two-player roster so users don’t have to choose the same opponent each time.
- [ ] Show a switch-hands reminder on the game screen every two sets when playing to 11 and every five sets when playing to 21. Defer voice notifications.
- [ ] Have Android and web react to server events so a match-number change on one device appears automatically on the other in real time.

## Navigation and screen design

- [ ] Explore navigation after competition creation. Review the current **Back to competitions** text button and consider a small back arrow as one option.
- [ ] Use a hamburger menu in the native Android app and on mobile web. Consider a sidebar for desktop web.
- [ ] Put add-game actions above the roster on Android and mobile web for both two-player and larger competitions.
- [ ] Simplify the play screen around the players, current score, and add-point buttons. Remove the **Scoreboard** heading and the separate **Live** label. Use color on the timer to indicate its state, for example yellow while live and red when stopped. Give **Abandon game** more visual emphasis.

## Player profiles and friendships

- [ ] Fix how player avatars are centered.
- [ ] Revisit the 5 MB avatar upload limit. Explore accepting larger images and compressing them on the server.
- [ ] Let registered players send friend requests to other registered players. They become friends when the recipient accepts.
