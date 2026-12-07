import { Injectable } from "@nestjs/common";
import { apiError } from "../api-errors.ts";

@Injectable()
export class SpeechClient {
  async transcribe(
    audio: Buffer,
    players: readonly { id: string; name: string }[],
  ) {
    const response = await fetch(
      "http://ping-pong-speech.internal/transcribe",
      {
        method: "POST",
        headers: {
          "Content-Type": "audio/wav",
          "X-Voice-Players": encodeURIComponent(
            JSON.stringify(
              players.map(({ id, name }) => ({ id, name: name.slice(0, 160) })),
            ),
          ),
        },
        body: audio,
        signal: AbortSignal.timeout(12_000),
      },
    ).catch(() => undefined);
    if (response?.status === 400)
      throw apiError(
        400,
        "INVALID_VOICE_CLIP",
        "The microphone clip was invalid.",
      );
    if (response?.status === 429)
      throw apiError(
        409,
        "VOICE_BUSY",
        "Voice scoring is still processing. Try the command again.",
      );
    if (!response?.ok)
      throw apiError(
        503,
        "SPEECH_UNAVAILABLE",
        "Cloudflare voice scoring is unavailable. Arm voice again to retry.",
      );
    const payload = await response.json().catch(() => null);
    if (
      !payload ||
      typeof payload !== "object" ||
      !("text" in payload) ||
      typeof payload.text !== "string" ||
      !("command" in payload) ||
      !("playerId" in payload) ||
      (payload.command === "point"
        ? typeof payload.playerId !== "string"
        : (payload.command !== "undo" && payload.command !== "none") ||
          payload.playerId !== null)
    )
      throw apiError(
        503,
        "SPEECH_UNAVAILABLE",
        "Cloudflare voice scoring returned an invalid response.",
      );
    return {
      text: payload.text,
      command: payload.command,
      playerId: payload.playerId,
    };
  }
}
