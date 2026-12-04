import { apiError } from "../../api-errors.ts";

const gateway = "http://ping-pong-avatars.internal/avatars/";

export async function avatarStorage(
  key: string,
  method: "GET" | "PUT" | "DELETE",
  bytes?: Buffer,
) {
  const response = await fetch(gateway + key, {
    method,
    signal: AbortSignal.timeout(5000),
    ...(bytes && {
      headers: { "Content-Type": "image/webp" },
      body: Uint8Array.from(bytes),
    }),
  }).catch(() => null);
  if (
    !response ||
    (!response.ok && !(method === "GET" && response.status === 404))
  ) {
    await response?.body?.cancel();
    throw apiError(
      503,
      "AVATAR_STORAGE_UNAVAILABLE",
      "Photo storage is unavailable. Try again.",
    );
  }
  return response;
}
