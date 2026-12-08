// Prints a VAPID key pair for the push gateway's Worker secrets.
import { base64Url } from "./push-gateway.js";

const pair = await crypto.subtle.generateKey(
  { name: "ECDSA", namedCurve: "P-256" },
  true,
  ["sign"],
);
const publicKey = new Uint8Array(
  await crypto.subtle.exportKey("raw", pair.publicKey),
);
const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
console.log(`VAPID_PUBLIC_KEY=${base64Url(publicKey)}`);
console.log(`VAPID_PRIVATE_KEY=${d}`);
