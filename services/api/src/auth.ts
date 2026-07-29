import { createHmac, timingSafeEqual } from "node:crypto";

const SECRET = process.env.AUTH_SECRET ?? "change-me-in-local-env-only";

function sign(actorId: string): string {
  return createHmac("sha256", SECRET).update(actorId).digest("hex");
}

export function signActorToken(actorId: string): string {
  return `${actorId}.${sign(actorId)}`;
}

/** Constant-time verification; returns the actor ID only if the signature matches. */
export function verifyActorToken(token: string | undefined | null): string | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot === -1) return null;
  const actorId = token.slice(0, dot);
  const providedSig = token.slice(dot + 1);
  const expectedSig = sign(actorId);
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return null;
  return timingSafeEqual(a, b) ? actorId : null;
}
