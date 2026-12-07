# Standalone Whisper container

This service runs the multilingual `base` and `small` Whisper models in separate, on-demand Cloudflare container instances. Each instance uses two vCPUs and keeps one model loaded. Model files ship in the image and are checked at build time. Instances have internet egress disabled and stop after five idle minutes.

The service has no public Cloudflare route or scoring and database access. The app Worker sends every voice clip through its `WHISPER` service binding to `ping-pong-whisper`. `WHISPER_MODEL` in the app Worker's `wrangler.jsonc` selects `small` by default and can also select `base`. Workers AI receives only the transcript and roster for Gemma command interpretation.

## Deploy both Workers

From the repository root, `make deploy-worker` publishes the private Whisper service before its caller. To publish individually, use the same order.

```sh
npx wrangler@4.170.0 deploy --config wrangler.whisper.jsonc
npx wrangler@4.170.0 deploy
```

## Verify the build locally

Run from the repository root.

```sh
docker build --platform linux/amd64 -t ping-pong-whisper deploy/whisper
docker run --rm --cpus=2 --memory=8g -e WHISPER_MODEL=base -p 127.0.0.1:8080:8080 ping-pong-whisper
```

From another terminal, run `curl --fail http://127.0.0.1:8080/health` and wait for `{"status":"ok"}`. Repeat with `WHISPER_MODEL=small` to check the second model. The directly exposed Docker port is for local development. The Cloudflare Worker exposes only the routes below.

Validate the standalone Wrangler configuration without publishing it.

```sh
npx --yes wrangler@4.170.0 deploy --config wrangler.whisper.jsonc --dry-run
```

Run the Worker and its containers locally with `npx --yes wrangler@4.170.0 dev --config wrangler.whisper.jsonc`. From another terminal, check `http://localhost:8787/base/health` and `http://localhost:8787/small/health`.

## Service binding API

- `GET /base/health` or `GET /small/health` starts the selected container and waits until its model is ready.
- `POST /base/transcribe` or `POST /small/transcribe` accepts `Content-Type: audio/wav` and up to six seconds of mono 16 kHz PCM in the scoring app's WAV format. The optional `X-Whisper-Prompt` header accepts `encodeURIComponent` of the two display names. The response is `{"text":"…"}`. `Server-Timing` reports time spent waiting for the container and time spent on the container inference request separately. The service limits each model instance to one request at a time.

For acceptance, compare the same clips on both models and Workers AI. Record warm and cold timings separately. Check English, Ukrainian and Czech, name accuracy, mid-command pauses, and natural undo before choosing a model for scoring.
