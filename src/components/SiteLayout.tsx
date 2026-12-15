import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode, SelectHTMLAttributes } from "react";
import { ChevronDown, Leaf } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/hooks/use-session";
import { signOutAll } from "@/components/AuthWatcher";

export const SITE_NAME = "Marine Pickleball Club";
export const linkCls = "whitespace-nowrap rounded-full px-3 py-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground";
export const active = { className: "bg-secondary !text-foreground font-medium" };

export function SiteLayout({ children }: { children: ReactNode }) {
  const { member } = useSession();
  const qc = useQueryClient();
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Leaf className="size-5" /></span>
            <span className="hidden truncate font-display text-xl font-semibold tracking-tight sm:inline">Marine Pickleball Club</span>
          </Link>
          <nav className="flex gap-1 text-sm">
            <Link to="/" activeOptions={{ exact: true }} className={linkCls} activeProps={active}>レッスン</Link>
            {member ? <><Link to="/mypage" className={linkCls} activeProps={active}>マイページ</Link>
              <button type="button" className={linkCls} onClick={async () => { await signOutAll(qc); navigate({ to: "/login", replace: true }); }}>ログアウト</button></>
              : <Link to="/login" className={linkCls} activeProps={active}>ログイン</Link>}
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border/60 bg-secondary/40 py-6 text-center text-xs text-muted-foreground">
        PayPay決済はテスト用の仮画面です。通知メールは現在送信されず、記録のみ行われます。
      </footer>
    </div>
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="greenhouse-hero border-b border-border/60">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {eyebrow && <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">{eyebrow}</p>}
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        {children && <div className="mt-3 max-w-2xl text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}

export function UndefinedNote({ items }: { items: string[] }) {
  return (
    <div className="rounded-2xl border border-dashed border-accent/60 bg-accent/10 p-4 text-sm">
      <p className="font-medium text-accent-foreground">未定義の仕様</p>
      <ul className="mt-1 list-disc pl-5 text-muted-foreground">{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  );
}

export function LevelBadge({ level }: { level: string }) {
  return <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">{level}</span>;
}

export const inputCls = "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-ring";

/** プルダウン。下矢印はパスワードの目のボタンと同じ位置に置く */
export function SelectInput({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select {...props} className={cn(inputCls, "appearance-none pr-12", className)}>{children}</select>
      <span className="pointer-events-none absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground"><ChevronDown className="size-4" aria-hidden="true" /></span>
    </span>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1.5 text-sm"><span className="font-medium">{label}</span>{children}</label>;
}

export function Meta(title: string, description: string) {
  return { meta: [{ title: `${title}｜${SITE_NAME}` }, { name: "description", content: description }, { property: "og:title", content: `${title}｜${SITE_NAME}` }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
}
