import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listMyBookedLessonIds, listMyWatches } from "@/lib/member.functions";
import { useSession } from "./use-session";

/** ログイン中の受講者が予約済みのレッスンID。未ログイン・運営者は空 */
export function useBookedLessons() {
  const { member } = useSession();
  const list = useServerFn(listMyBookedLessonIds);
  const uid = member?.user.id;
  const q = useQuery({ queryKey: ["my-booked-lessons", uid], queryFn: () => list(), enabled: !!uid });
  return uid ? (q.data ?? []) : [];
}

/** ログイン中の受講者が登録している空き枠通知（開催前のレッスンのみ）。未ログイン・運営者は空 */
export function useWatches() {
  const { member } = useSession();
  const list = useServerFn(listMyWatches);
  const uid = member?.user.id;
  const q = useQuery({ queryKey: ["my-watches", uid], queryFn: () => list(), enabled: !!uid });
  return uid ? (q.data ?? []) : [];
}
