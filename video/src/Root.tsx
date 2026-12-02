import { AbsoluteFill, Composition } from "remotion";

// Placeholder scene until the cut is planned. Under 3 minutes is a hard rule: 30 fps * 170 s.
function Possession() {
  return <AbsoluteFill style={{ background: "#170b26" }} />;
}

export function Root() {
  return <Composition id="Possession" component={Possession} durationInFrames={30 * 170} fps={30} width={1920} height={1080} />;
}
