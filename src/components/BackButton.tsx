import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

/** 直前の画面へ戻る。直前の画面がなければログイン画面へ */
export function BackButton() {
  const router = useRouter(); const canGoBack = useCanGoBack(); const navigate = useNavigate();
  return (
    <Button type="button" variant="ghost" className="rounded-full" onClick={() => { if (canGoBack) router.history.back(); else navigate({ to: "/login" }); }}>
      <ArrowLeft className="size-4" />戻る
    </Button>
  );
}
