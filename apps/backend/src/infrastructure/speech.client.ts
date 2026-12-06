import { Injectable } from "@nestjs/common";
import { apiError } from "../api-errors.ts";

@Injectable()
export class SpeechClient {
  async transcribe(audio: Buffer, language: string) {
    const response = await fetch(
      "http://ping-pong-speech.internal/transcribe",
      {
        method: "POST",
        headers: { "Content-Type": "audio/wav", "X-Voice-Language": language },
        body: audio,
        signal: AbortSignal.timeout(8000),
      },
    ).catch(() => undefined);
    if (response?.status === 400)
      throw apiError(
        400,
        "INVALID_VOICE_CLIP",
        "The microphone clip was invalid.",
      );
    if (!response?.ok)
      throw apiError(
        503,
        "SPEECH_UNAVAILABLE",
        "Could not reach Whisper. Arm voice again to retry.",
      );
    const payload = await response.json().catch(() => null);
    if (
      !payload ||
      typeof payload !== "object" ||
      !("text" in payload) ||
      typeof payload.text !== "string"
    )
      throw apiError(
        503,
        "SPEECH_UNAVAILABLE",
        "Whisper returned an invalid response.",
      );
    return payload.text;
  }
}
