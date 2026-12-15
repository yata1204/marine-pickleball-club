import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** 状態などで一覧を絞り込むボタンの並び */
export function FilterChips({ label, options, value, onChange }: { label: string; options: readonly (readonly [string, string])[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2 text-sm" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={value === v ? "rounded-full bg-primary px-3.5 py-1.5 font-medium text-primary-foreground" : "rounded-full border border-border bg-card px-3.5 py-1.5 text-muted-foreground hover:text-foreground"}>{text}</button>
      ))}
    </div>
  );
}

/** ページ送り。1ページに収まるときは表示しない */
export function Pager({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="ページ送り" className="flex items-center justify-center gap-3 text-sm">
      <Button type="button" size="sm" variant="outline" className="rounded-full" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft className="size-4" />前へ</Button>
      <span className="font-medium">{page} / {pages} ページ</span>
      <Button type="button" size="sm" variant="outline" className="rounded-full" disabled={page >= pages} onClick={() => onChange(page + 1)}>次へ<ChevronRight className="size-4" /></Button>
    </nav>
  );
}
