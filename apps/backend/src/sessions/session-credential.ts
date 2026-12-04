import { createHash, randomBytes } from "node:crypto";

export const newCredential = () => randomBytes(32).toString("base64url");
export const credentialDigest = (credential: string) =>
  createHash("sha256").update(credential).digest("hex");
