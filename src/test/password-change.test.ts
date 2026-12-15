import { describe, expect, it, vi } from "vitest";
import { AuthApiError } from "@supabase/supabase-js";
import { changePassword } from "@/lib/password-change";

const user = { id: "member-1", email: "member@example.test" };
function mockAuth() {
  return {
    getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
    signInWithPassword: vi.fn().mockResolvedValue({ data: { user }, error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
  };
}

describe("My Page password change", () => {
  it("refuses a wrong current password without updating", async () => {
    const auth = mockAuth();
    auth.signInWithPassword.mockResolvedValue({ data: { user: null }, error: new AuthApiError("Invalid", 400, "invalid_credentials") });
    expect(await changePassword(auth, "wrong-password", "Newpass123", "Newpass123")).toEqual({ ok: false, error: "現在のパスワードが正しくありません。" });
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("updates only after verifying the signed-in account's current password", async () => {
    const auth = mockAuth();
    expect(await changePassword(auth, "Current123", "Newpass123", "Newpass123")).toEqual({ ok: true });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: user.email, password: "Current123" });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "Newpass123" });
    expect(auth.signInWithPassword.mock.invocationCallOrder[0]).toBeLessThan(auth.updateUser.mock.invocationCallOrder[0]!);
  });
  it("refuses an invalid new password before authentication", async () => {
    const auth = mockAuth();
    expect((await changePassword(auth, "Current123", "abcdefgh", "abcdefgh")).ok).toBe(false);
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("refuses verification of a different account", async () => {
    const auth = mockAuth();
    auth.signInWithPassword.mockResolvedValue({ data: { user: { ...user, id: "other" } }, error: null });
    expect((await changePassword(auth, "Current123", "Newpass123", "Newpass123")).ok).toBe(false);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("does not update when the login session cannot be verified", async () => {
    const auth = mockAuth();
    auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    expect((await changePassword(auth, "Current123", "Newpass123", "Newpass123")).ok).toBe(false);
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("refuses a mismatched confirmation before reauthentication or updating", async () => {
    const auth = mockAuth();
    expect(await changePassword(auth, "Current123", "Newpass123", "Different123")).toEqual({ ok: false, error: "パスワードが一致しません" });
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("requires confirmation even when the new password is valid", async () => {
    const auth = mockAuth();
    expect((await changePassword(auth, "Current123", "Newpass123", "")).ok).toBe(false);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
});