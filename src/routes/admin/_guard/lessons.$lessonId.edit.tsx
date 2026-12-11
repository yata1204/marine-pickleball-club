import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminGetLesson } from "@/lib/admin.functions";
import { PageHeader, Meta } from "@/components/SiteLayout";
import { LessonForm } from "@/components/LessonForm";
import { NotAdmin } from "@/components/AdminLayout";

export const Route = createFileRoute("/admin/_guard/lessons/$lessonId/edit")({
  head: () => Meta("レッスン編集", "レッスン内容を編集します。"),
  component: Edit,
});

function Edit() {
  const { lessonId } = Route.useParams();
  const fn = useServerFn(adminGetLesson);
  const q = useQuery({ queryKey: ["admin-lesson", lessonId], queryFn: () => fn({ data: { id: lessonId } }), retry: false });
  if (q.isError) return <NotAdmin />;
  if (q.isLoading) return <p className="p-10 text-center text-muted-foreground">読み込み中…</p>;
  if (!q.data) return <p className="p-10 text-center">レッスンが見つかりません。</p>;
  return (<><PageHeader eyebrow="Admin" title="レッスン編集" /><div className="mx-auto max-w-3xl px-4 py-8 sm:px-6"><LessonForm lesson={q.data.lesson} bookedCount={q.data.reservations.filter((r) => r.status === "booked").length} /></div></>);
}
