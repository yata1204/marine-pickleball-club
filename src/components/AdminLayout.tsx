import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { useSession } from "@/hooks/use-session";
import { signOutAll } from "@/components/AuthWatcher";
import { linkCls, active } from "@/components/SiteLayout";

/** 運営用の画面枠。受講者用とは別のメニューと深緑の配色を使う */
export function AdminShell({ children }: { children: ReactNode }) {
  const { session, isAdmin } = useSession();
  const qc = useQueryClient(); const navigate = useNavigate();
  // ダイアログや通知は画面の外側に描かれるため、ページ全体に配色を適用する
  useEffect(() => { document.documentElement.classList.add("admin-theme"); return () => document.documentElement.classList.remove("admin-theme"); }, []);
  return (
    <div className="admin-theme flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-3 px-4 py-3 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto]">
          <Link to="/admin" className="flex min-w-0 items-center gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><ShieldCheck className="size-5" /></span>
            <span className="truncate font-display text-lg font-semibold tracking-tight sm:text-xl">Marine Pickleball Club</span>
            <span className="shrink-0 rounded-full border border-primary/60 px-2 py-0.5 text-xs font-medium text-primary">運営用</span>
          </Link>
          {session && isAdmin && (
            <nav className="flex min-w-0 flex-wrap gap-1 text-sm">
              <Link to="/admin" activeOptions={{ exact: true }} className={linkCls} activeProps={active}>ダッシュボード</Link>
              <Link to="/admin/notifications" className={linkCls} activeProps={active}>通知の記録</Link>
              <button type="button" className={linkCls} onClick={async () => { await signOutAll(qc); navigate({ to: "/admin/login", replace: true }); }}>ログアウト</button>
            </nav>
          )}
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border bg-secondary/40 py-6 text-center text-xs text-muted-foreground">
        運営者専用の画面です。通知メールは現在送信されず、記録のみ行われます。
      </footer>
    </div>
  );
}

export function NotAdmin() { return <p className="p-10 text-center">運営者アカウントでログインしてください。</p>; }
