import { createRoot } from "react-dom/client";
import "@possession/ui";
import { App } from "./App.tsx";

// No StrictMode: drei's <Html> overlays create their own React roots, and StrictMode's dev-only
// double mount makes React 19 warn about unmounting a root mid-render.
createRoot(document.getElementById("root")!).render(<App />);
