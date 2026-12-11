import { useState } from "react";
import { AppLoadingState } from "@/shared/components/feedback/AppLoadingState";
import { LoadingState } from "@/shared/components/feedback/AsyncState";

/**
 * The branded full-screen loader only covers the first start of the app. Once the admin
 * layout is on screen, opening another page keeps the layout and shows a skeleton instead.
 */
export function RouteLoadingState() {
  const [shellVisible] = useState(() => typeof document !== "undefined" && Boolean(document.querySelector(".topbar")));
  return shellVisible ? <LoadingState layout="table" /> : <AppLoadingState />;
}
