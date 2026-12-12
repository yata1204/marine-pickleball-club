import { describe, expect, it, vi } from "vitest";
import type { AuthChangeEvent, Session, SupabaseClient } from "@supabase/supabase-js";
import { checkPasswordRecovery } from "@/lib/password-recovery";

type Auth = Pick<SupabaseClient["auth"], "initialize" | "getSession" | "onAuthStateChange">;
const session: Session = {
  access_token: "test-only", refresh_token: "test-only", token_type: "bearer", expires_in: 3600,
  user: { id: "test-user", app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: "2026-12-12" },
};

function mockAuth() {
  let notify: (event: AuthChangeEvent, session: Session | null) => void = () => {};
  const unsubscribe = vi.fn();
  const auth: Auth = {
    initialize: vi.fn<Auth["initialize"]>().mockResolvedValue({ error: null }),
    getSession: vi.fn<Auth["getSession"]>().mockResolvedValue({ data: { session }, error: null }),
    onAuthStateChange: vi.fn<Auth["onAuthStateChange"]>().mockImplementation((callback) => {
      notify = callback;
      return { data: { subscription: { id: "test-subscription", callback, unsubscribe } } };
    }),
  };
  return { auth, unsubscribe, emit: (event: AuthChangeEvent, value: Session | null) => notify(event, value) };
}

describe("Password recovery", () => {
  it("waits for link initialization before reading the session or enabling the form", async () => {
    const { auth } = mockAuth();
    let resolve!: (value: { error: null }) => void;
    vi.mocked(auth.initialize).mockReturnValue(new Promise((r) => { resolve = r; }));
    const update = vi.fn();
    checkPasswordRecovery(auth, new URL("https://example.test/reset-password#type=recovery&access_token=test-only"), update);
    expect(update).not.toHaveBeenCalled();
    expect(auth.getSession).not.toHaveBeenCalled();
    resolve({ error: null });
    await vi.waitFor(() => expect(update).toHaveBeenCalledWith("ready"));
  });

  it("does not overwrite PASSWORD_RECOVERY with a later empty session result", async () => {
    const { auth, emit } = mockAuth();
    let resolve!: (value: Awaited<ReturnType<Auth["getSession"]>>) => void;
    vi.mocked(auth.getSession).mockReturnValue(new Promise((r) => { resolve = r; }));
    const update = vi.fn();
    checkPasswordRecovery(auth, new URL("https://example.test/reset-password"), update);
    await vi.waitFor(() => expect(auth.getSession).toHaveBeenCalled());
    emit("PASSWORD_RECOVERY", session);
    resolve({ data: { session: null }, error: null });
    await Promise.resolve();
    expect(update.mock.calls).toEqual([["ready"]]);
  });

  it("shows expiry only for an explicit otp_expired response, even if a session exists", () => {
    const { auth, emit } = mockAuth();
    const update = vi.fn();
    checkPasswordRecovery(auth, new URL("https://example.test/reset-password#error_code=otp_expired"), update);
    emit("PASSWORD_RECOVERY", session);
    expect(update.mock.calls).toEqual([["invalid"]]);
    expect(auth.initialize).not.toHaveBeenCalled();
  });

  it("does not call a missing session an expired link", async () => {
    const { auth } = mockAuth();
    vi.mocked(auth.getSession).mockResolvedValue({ data: { session: null }, error: null });
    const update = vi.fn();
    checkPasswordRecovery(auth, new URL("https://example.test/reset-password"), update);
    await vi.waitFor(() => expect(update).toHaveBeenCalledWith("unconfirmed"));
    expect(update).not.toHaveBeenCalledWith("invalid");
  });

  it("reports initialization failure rather than silently hiding the error", async () => {
    const { auth } = mockAuth();
    vi.mocked(auth.initialize).mockRejectedValue(new Error("test connection failure"));
    const update = vi.fn();
    checkPasswordRecovery(auth, new URL("https://example.test/reset-password"), update);
    await vi.waitFor(() => expect(update).toHaveBeenCalledWith("failed"));
    expect(auth.getSession).not.toHaveBeenCalled();
  });

  it("ignores initialization results and unsubscribes after leaving the page", async () => {
    const { auth, unsubscribe } = mockAuth();
    const update = vi.fn();
    const cleanup = checkPasswordRecovery(auth, new URL("https://example.test/reset-password"), update);
    cleanup();
    await Promise.resolve();
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(update).not.toHaveBeenCalled();
  });
});