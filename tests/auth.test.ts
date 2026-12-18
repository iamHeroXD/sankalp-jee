import { describe, expect, it } from "vitest";
import { loginSchema, recoverAccountSchema, signupSchema } from "@/lib/validation/schemas";
import {
  generateOpaqueInternalEmail,
  generateRecoveryKey,
  hashRecoveryKey,
  verifyRecoveryKey,
} from "@/lib/auth/identity";
import { checkMemoryRateLimit } from "@/lib/security/rate-limit";

describe("Authentication Validation & Security", () => {
  it("validates username/password signup rules and rejects weak passwords or mismatches", () => {
    const valid = signupSchema.safeParse({
      username: "arjun_jee27",
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(valid.success).toBe(true);

    const badChars = signupSchema.safeParse({
      username: "arjun@mail.com",
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(badChars.success).toBe(false);

    const tooShort = signupSchema.safeParse({
      username: "ab",
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(tooShort.success).toBe(false);

    const weakPass = signupSchema.safeParse({
      username: "arjun_27",
      password: "passwordonly",
      confirmPassword: "passwordonly",
    });
    expect(weakPass.success).toBe(false);

    const mismatch = signupSchema.safeParse({
      username: "arjun_27",
      password: "Password123",
      confirmPassword: "Password124",
    });
    expect(mismatch.success).toBe(false);
  });

  it("validates login and recovery schemas", () => {
    expect(loginSchema.safeParse({ username: "jee_aspirant", password: "x" }).success).toBe(true);
    expect(
      recoverAccountSchema.safeParse({
        username: "jee_aspirant",
        recoveryKey: "SNK-ABCD-EFGH-JKLM-NPQR",
        newPassword: "NewPassword99",
        confirmPassword: "NewPassword99",
      }).success
    ).toBe(true);
  });

  it("generates opaque non-predictable internal auth emails", () => {
    const email1 = generateOpaqueInternalEmail();
    const email2 = generateOpaqueInternalEmail();
    expect(email1).not.toEqual(email2);
    expect(email1).toMatch(/^id_[a-f0-9]{32}@auth\.internal\.sankalp\.local$/);
  });

  it("generates and verifies recovery keys in constant time", () => {
    const pepper = "test-pepper-at-least-16-chars";
    const key = generateRecoveryKey();
    expect(key).toMatch(/^SNK-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    const hash = hashRecoveryKey(key, pepper);
    expect(verifyRecoveryKey(key, hash, pepper)).toBe(true);
    expect(verifyRecoveryKey(key.toLowerCase(), hash, pepper)).toBe(true);
    expect(verifyRecoveryKey("SNK-0000-0000-0000-0000", hash, pepper)).toBe(false);
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-rl-${Date.now()}`;
    const now = 1_000_000;
    expect(checkMemoryRateLimit(key, 3, 60, now).allowed).toBe(true);
    expect(checkMemoryRateLimit(key, 3, 60, now + 1000).allowed).toBe(true);
    expect(checkMemoryRateLimit(key, 3, 60, now + 2000).allowed).toBe(true);
    const blocked = checkMemoryRateLimit(key, 3, 60, now + 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Resets after window passes
    expect(checkMemoryRateLimit(key, 3, 60, now + 61_000).allowed).toBe(true);
  });
});
