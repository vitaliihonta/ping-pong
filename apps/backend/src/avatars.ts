import sharp from "sharp";
import { apiError } from "./api-errors.ts";

const gateway = "http://ping-pong-avatars.internal/avatars/";

export async function normalizeAvatar(bytes: unknown) {
  if (!Buffer.isBuffer(bytes) || !bytes.length) {
    throw apiError(400, "INVALID_AVATAR", "Choose a photo to upload.");
  }
  try {
    const image = sharp(bytes, { limitInputPixels: 24_000_000 });
    const { format } = await image.metadata();
    if (format && ["jpeg", "png", "webp", "heif", "gif"].includes(format)) {
      return await image
        .rotate()
        .resize(256, 256, { fit: "cover" })
        .webp({ quality: 82 })
        .toBuffer();
    }
  } catch {
    // All rejected images receive the same validation message.
  }
  throw apiError(
    400,
    "INVALID_AVATAR",
    "Choose a supported photo under 24 megapixels.",
  );
}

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
