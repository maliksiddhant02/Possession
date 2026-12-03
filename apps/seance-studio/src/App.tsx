import { lazy, Suspense } from "react";
import { useHashRoute } from "@possession/ui";
import { Studio } from "./Studio.tsx";

const Landing = lazy(() => import("./Landing.tsx").then((m) => ({ default: m.Landing })));

export function App() {
  const { path, query } = useHashRoute();
  if (path.startsWith("/studio")) return <Studio shared={query.get("s") ?? undefined} wish={query.get("wish") ?? undefined} install={query.has("install")} />;
  return (
    <Suspense fallback={null}>
      <Landing />
    </Suspense>
  );
}
