import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidPassword, PASSWORD_ERROR, PASSWORD_REJECTED } from "./rules";

type Auth = Pick<SupabaseClient["auth"], "getUser" | "signInWithPassword" | "updateUser">;

/** Verify the current account's password before changing it. Recovery links use a separate flow. */
export async function changePassword(auth: Auth, currentPassword: string, password: string, confirmation: string): Promise<{ ok: boolean; error?: string }> {
  if (!isValidPassword(password)) return { ok: false, error: PASSWORD_ERROR };
  if (password !== confirmation) return { ok: false, error: "パスワードが一致しません" };
  const { data, error } = await auth.getUser();
  if (error || !data.user?.email) return { ok: false, error: "ログインし直してからお試しください。" };
  const verified = await auth.signInWithPassword({ email: data.user.email, password: currentPassword });
  if (verified.error) return { ok: false, error: verified.error.code === "invalid_credentials"
    ? "現在のパスワードが正しくありません。"
    : "現在のパスワードを確認できませんでした。時間をおいてもう一度お試しください。" };
  if (verified.data.user?.id !== data.user.id) return { ok: false, error: "ログインし直してからお試しください。" };
  const updated = await auth.updateUser({ password });
  if (updated.error) return { ok: false, error: updated.error.code === "weak_password" ? PASSWORD_REJECTED
    : updated.error.code === "same_password" ? "現在と同じパスワードは設定できません。別のパスワードを入力してください。"
    : "変更できませんでした。時間をおいてもう一度お試しください。" };
  return { ok: true };
}