export const speechHostname = "ping-pong-speech.internal";
const maxBytes = 44 + 6 * 16000 * 2;
const languages = new Set(["en", "uk", "cs"]);
const whisper = "@cf/openai/whisper-large-v3-turbo";

function isClip(bytes) {
  if (bytes.length <= 44 || bytes.length > maxBytes || bytes.length % 2 !== 0)
    return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return (
    view.getUint32(0) === 0x52494646 && // RIFF
    view.getUint32(4, true) === bytes.length - 8 &&
    view.getUint32(8) === 0x57415645 && // WAVE
    view.getUint32(12) === 0x666d7420 && // fmt
    view.getUint32(16, true) === 16 &&
    view.getUint16(20, true) === 1 &&
    view.getUint16(22, true) === 1 &&
    view.getUint32(24, true) === 16000 &&
    view.getUint32(28, true) === 32000 &&
    view.getUint16(32, true) === 2 &&
    view.getUint16(34, true) === 16 &&
    view.getUint32(36) === 0x64617461 && // data
    view.getUint32(40, true) === bytes.length - 44
  );
}

async function readClip(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(maxBytes);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return bytes.subarray(0, length);
      if (value.length > bytes.length - length) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, length);
      length += value.length;
    }
  } finally {
    reader.releaseLock();
  }
}

function base64(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}

export async function fetchSpeech(request, ai) {
  const url = new URL(request.url);
  if (url.href !== `http://${speechHostname}/transcribe`)
    return new Response(null, { status: 404 });
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const language = request.headers.get("X-Voice-Language");
  if (
    !languages.has(language) ||
    request.headers.get("Content-Type") !== "audio/wav"
  )
    return new Response(null, { status: 400 });

  const bytes = await readClip(request);
  if (!bytes || !isClip(bytes)) return new Response(null, { status: 400 });
  try {
    const result = await ai.run(whisper, {
      audio: base64(bytes),
      language,
      task: "transcribe",
      condition_on_previous_text: false,
    });
    if (typeof result?.text !== "string")
      return new Response(null, { status: 502 });
    // Drop oversized output instead of matching a truncated sentence.
    return Response.json({
      text: result.text.length <= 500 ? result.text : "",
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
