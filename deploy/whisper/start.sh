#!/bin/sh
set -eu

case "$WHISPER_MODEL" in
  base|small) ;;
  *) echo 'WHISPER_MODEL must be base or small' >&2; exit 64 ;;
esac

exec whisper-server --host 0.0.0.0 --port 8080 \
  --model "/models/ggml-${WHISPER_MODEL}-q5_1.bin" \
  --threads "$WHISPER_THREADS" --language auto --no-timestamps \
  --no-gpu --beam-size 1 --best-of 1 --no-fallback
