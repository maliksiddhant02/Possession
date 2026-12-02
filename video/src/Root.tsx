import { Composition } from "remotion";
import { B, Film, FPS, LENGTH_BEATS } from "./Film.tsx";

// Under 3 minutes is a hard rule; the cut is about 2:01.
export function Root() {
  return <Composition id="Possession" component={Film} durationInFrames={Math.round(LENGTH_BEATS * B * FPS)} fps={FPS} width={1920} height={1080} />;
}
