import { eq } from "drizzle-orm";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { db } from "../db/client.js";
import { users } from "../db/schema.js";
import { createUser } from "./users.js";

export const googleClientId = () => process.env.GOOGLE_CLIENT_ID?.trim() || null;

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export type GoogleProfile = { sub: string; email: string; name: string };

export class GoogleAuthError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

/** Verifies a Google Identity Services ID token (signature, audience, issuer, expiry). */
export async function verifyGoogleCredential(credential: string): Promise<GoogleProfile> {
  const clientId = googleClientId();
  if (!clientId) throw new GoogleAuthError(404, "Logowanie przez Google nie jest skonfigurowane");
  let payload;
  try {
    ({ payload } = await jwtVerify(credential, googleKeys, {
      audience: clientId,
      issuer: ["https://accounts.google.com", "accounts.google.com"],
    }));
  } catch {
    throw new GoogleAuthError(401, "Nie udało się zweryfikować logowania Google");
  }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!payload.sub || !email || payload.email_verified !== true) {
    throw new GoogleAuthError(401, "Konto Google nie ma zweryfikowanego adresu e-mail");
  }
  const name = typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : email.split("@")[0];
  return { sub: payload.sub, email, name };
}

/**
 * Finds the user linked to the Google account or creates a new one.
 * Existing password accounts are never linked automatically.
 */
export async function findOrCreateGoogleUser(profile: GoogleProfile) {
  const [linked] = await db.select({ id: users.id }).from(users).where(eq(users.googleSub, profile.sub));
  if (linked) return linked.id;
  const [sameEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, profile.email));
  if (sameEmail) throw new GoogleAuthError(409, "Konto z tym adresem już istnieje – zaloguj się e-mailem i hasłem");
  const { id } = await createUser(profile.email, profile.name, null, profile.sub);
  return id;
}
