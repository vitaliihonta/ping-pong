export const avatarHostname = "ping-pong-avatars.internal";
const avatarPath = /^\/avatars\/([a-f0-9-]{36}\/[a-f0-9-]{36}\.webp)$/;
const maxBytes = 256 * 1024;

export async function fetchAvatar(request, bucket) {
  const url = new URL(request.url);
  const key = avatarPath.exec(url.pathname)?.[1];
  if (url.origin !== `http://${avatarHostname}` || !key || url.search) {
    return new Response(null, { status: 404 });
  }

  switch (request.method) {
    case "GET": {
      const object = await bucket.get(key);
      return object
        ? new Response(object.body, {
            headers: { "Content-Type": "image/webp" },
          })
        : new Response(null, { status: 404 });
    }
    case "PUT": {
      const size = Number(request.headers.get("Content-Length"));
      if (!Number.isSafeInteger(size) || size <= 0 || size > maxBytes) {
        return new Response(null, { status: 413 });
      }
      if (request.headers.get("Content-Type") !== "image/webp") {
        return new Response(null, { status: 415 });
      }
      await bucket.put(key, await request.arrayBuffer());
      return new Response(null, { status: 204 });
    }
    case "DELETE":
      await bucket.delete(key);
      return new Response(null, { status: 204 });
    default:
      return new Response(null, { status: 405 });
  }
}
