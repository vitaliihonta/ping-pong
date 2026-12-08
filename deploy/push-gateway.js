export const pushHostname = "ping-pong-push.internal";
const maxSubscriptions = 20;
const maxPayloadBytes = 1024;
const recordSize = 4096;
const pushHosts = [
  /^web\.push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];
const encoder = new TextEncoder();

export function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function fromBase64Url(text) {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(
    atob(padded + "=".repeat((4 - (padded.length % 4)) % 4)),
    (char) => char.charCodeAt(0),
  );
}

function concat(...parts) {
  const bytes = new Uint8Array(
    parts.reduce((sum, part) => sum + part.length, 0),
  );
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
}

async function hkdf(salt, secret, info, bits) {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, [
    "deriveBits",
  ]);
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt, info },
      key,
      bits,
    ),
  );
}

// RFC 8291 message encryption with the aes128gcm content coding (RFC 8188).
export async function encryptPayload(payload, p256dh, auth) {
  const receiverKey = fromBase64Url(p256dh);
  const authSecret = fromBase64Url(auth);
  if (receiverKey.length !== 65 || authSecret.length !== 16) return null;
  const receiver = await crypto.subtle.importKey(
    "raw",
    receiverKey,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const sender = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const senderKey = new Uint8Array(
    await crypto.subtle.exportKey("raw", sender.publicKey),
  );
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: receiver },
      sender.privateKey,
      256,
    ),
  );
  const ikm = await hkdf(
    authSecret,
    shared,
    concat(encoder.encode("WebPush: info\0"), receiverKey, senderKey),
    256,
  );
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(
    salt,
    ikm,
    encoder.encode("Content-Encoding: aes128gcm\0"),
    128,
  );
  const nonce = await hkdf(
    salt,
    ikm,
    encoder.encode("Content-Encoding: nonce\0"),
    96,
  );
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, [
    "encrypt",
  ]);
  // A single record ends with the 0x02 delimiter and carries no padding.
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce },
      key,
      concat(payload, Uint8Array.of(2)),
    ),
  );
  const header = new Uint8Array(21);
  header.set(salt);
  new DataView(header.buffer).setUint32(16, recordSize);
  header[20] = senderKey.length;
  return concat(header, senderKey, ciphertext);
}

// RFC 8292 VAPID token for one push-service origin.
export async function vapidAuthorization(endpoint, env, now = Date.now()) {
  const publicKey = fromBase64Url(env.VAPID_PUBLIC_KEY);
  const signingKey = await crypto.subtle.importKey(
    "jwk",
    {
      kty: "EC",
      crv: "P-256",
      x: base64Url(publicKey.subarray(1, 33)),
      y: base64Url(publicKey.subarray(33, 65)),
      d: env.VAPID_PRIVATE_KEY,
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const json = (value) => base64Url(encoder.encode(JSON.stringify(value)));
  const unsigned = `${json({ typ: "JWT", alg: "ES256" })}.${json({
    aud: new URL(endpoint).origin,
    exp: Math.floor(now / 1000) + 12 * 60 * 60,
    sub: env.VAPID_SUBJECT,
  })}`;
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      signingKey,
      encoder.encode(unsigned),
    ),
  );
  return `vapid t=${unsigned}.${base64Url(signature)}, k=${env.VAPID_PUBLIC_KEY}`;
}

export function pushEndpointAllowed(endpoint) {
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === "https:" &&
      url.port === "" &&
      url.username === "" &&
      pushHosts.some((host) => host.test(url.hostname))
    );
  } catch {
    return false;
  }
}

function validSubscription(subscription) {
  return (
    subscription &&
    typeof subscription.endpoint === "string" &&
    typeof subscription.keys?.p256dh === "string" &&
    typeof subscription.keys?.auth === "string"
  );
}

async function deliver(subscription, body, ttl, urgency, env, send) {
  const { endpoint, keys } = subscription;
  if (!pushEndpointAllowed(endpoint)) return { endpoint, status: 0 };
  try {
    const encrypted = await encryptPayload(body, keys.p256dh, keys.auth);
    if (!encrypted) return { endpoint, status: 0 };
    const response = await send(endpoint, {
      method: "POST",
      redirect: "manual",
      headers: {
        Authorization: await vapidAuthorization(endpoint, env),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: String(ttl),
        Urgency: urgency,
      },
      body: encrypted,
      signal: AbortSignal.timeout(8_000),
    });
    await response.body?.cancel();
    return { endpoint, status: response.status };
  } catch {
    return { endpoint, status: 0 };
  }
}

export async function fetchPush(request, env, send = fetch) {
  const url = new URL(request.url);
  if (url.href !== `http://${pushHostname}/send`)
    return new Response(null, { status: 404 });
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT)
    return new Response(null, { status: 503 });
  const input = await request.json().catch(() => null);
  const ttl = input?.ttl;
  const urgency = input?.urgency;
  const body = encoder.encode(JSON.stringify(input?.payload ?? null));
  if (
    !Array.isArray(input?.subscriptions) ||
    input.subscriptions.length > maxSubscriptions ||
    !input.subscriptions.every(validSubscription) ||
    !input.payload ||
    typeof input.payload !== "object" ||
    body.length > maxPayloadBytes ||
    !Number.isInteger(ttl) ||
    ttl < 0 ||
    ttl > 86_400 ||
    !["very-low", "low", "normal", "high"].includes(urgency)
  )
    return new Response(null, { status: 400 });
  const results = await Promise.all(
    input.subscriptions.map((subscription) =>
      deliver(subscription, body, ttl, urgency, env, send),
    ),
  );
  return Response.json({ results });
}
