import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, Meta } from "@/components/SiteLayout";
import { LessonForm } from "@/components/LessonForm";

export const Route = createFileRoute("/_authenticated/admin/lessons/new")({
  head: () => Meta("レッスン登録", "新しいレッスンを登録します。"),
  component: () => (<><PageHeader eyebrow="Admin" title="レッスン登録" /><div className="mx-auto max-w-3xl px-4 py-8 sm:px-6"><LessonForm /></div></>),
});
