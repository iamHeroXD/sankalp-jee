import crypto from "crypto";
import { getServerEnv } from "@/lib/env";

/**
 * Generates an opaque, non-predictable synthetic email solely for Supabase Auth's internal email/password identity.
 * Never derived from the username and never returned to clients.
 */
export function generateOpaqueInternalEmail(): string {
  const randomId = crypto.randomBytes(16).toString("hex");
  return `id_${randomId}@auth.internal.sankalp.local`;
}

/**
 * Generates a human-readable one-time account recovery key (e.g. SNK-A1B2-C3D4-E5F6-G7H8).
 */
export function generateRecoveryKey(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const groups: string[] = [];
  for (let g = 0; g < 4; g += 1) {
    let chunk = "";
    for (let i = 0; i < 4; i += 1) {
      const idx = crypto.randomInt(0, alphabet.length);
      chunk += alphabet[idx];
    }
    groups.push(chunk);
  }
  return `SNK-${groups.join("-")}`;
}

export function normalizeRecoveryKey(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function hashRecoveryKey(rawKey: string, pepperOverride?: string): string {
  const pepper = pepperOverride ?? getServerEnv().AUTH_SECRET_PEPPER;
  const normalized = normalizeRecoveryKey(rawKey);
  return crypto.createHmac("sha256", pepper).update(normalized).digest("hex");
}

export function verifyRecoveryKey(
  rawKey: string,
  expectedHash: string,
  pepperOverride?: string
): boolean {
  const computed = hashRecoveryKey(rawKey, pepperOverride);
  const a = Buffer.from(computed, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}
