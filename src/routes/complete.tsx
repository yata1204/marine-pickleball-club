import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { Meta } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/complete")({
  validateSearch: z.object({ id: z.string().optional() }),
  head: () => Meta("予約完了", "ご予約が完了しました。"),
  component: Done,
});

function Done() {
  const { id } = Route.useSearch();
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <CheckCircle2 className="mx-auto size-14 text-primary" />
      <h1 className="mt-4 font-display text-2xl font-semibold">予約が完了しました</h1>
      {id && <p className="mt-2 text-sm text-muted-foreground">予約番号：{id.slice(0, 8)}</p>}
      <p className="mt-2 text-sm text-muted-foreground">ご入力のメールアドレス宛に予約内容をお送りします（現在はメール送信準備中のため記録のみ）。</p>
      <div className="mt-6 flex justify-center gap-3"><Button asChild className="rounded-full"><Link to="/mypage">マイページへ</Link></Button><Button asChild variant="outline" className="rounded-full"><Link to="/">一覧へ戻る</Link></Button></div>
    </div>
  );
}
