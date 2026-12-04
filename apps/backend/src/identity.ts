import { apiError } from "./api-errors.ts";

export const identityHeader = "x-ping-pong-verified-email";

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function verifiedEmail(value: string | undefined) {
  const email = value && normalizeEmail(value);
  if (!email) {
    throw apiError(401, "AUTHENTICATION_REQUIRED", "Sign in to continue.");
  }
  return email;
}
