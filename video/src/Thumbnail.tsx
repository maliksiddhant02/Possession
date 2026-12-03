// The Devpost card image, 3:2: npx remotion still src/index.ts Thumbnail ../docs/thumbnail.png
// For YouTube, 16:9, add: --width=1920 (and save it as thumbnail-youtube.png)
import { AbsoluteFill, useVideoConfig } from "remotion";
import { useFonts } from "./Film.tsx";
import { C, FELL } from "./kit.tsx";
import { Stage } from "./Stage.tsx";

export const Thumbnail = () => {
  const { width } = useVideoConfig();
  if (!useFonts()) return null;
  return (
    <AbsoluteFill style={{ background: C.deep, overflow: "hidden" }}>
      {/* Stage always draws 1920 wide, so centre it and let the sides crop */}
      <div style={{ position: "absolute", left: (width - 1920) / 2, width: 1920, height: 1080 }}>
        <Stage cam={{ pos: [-45, 122, 212], look: [-4, 28, 0], fov: 36 }} light={0.6} led={1} planchette={{ x: 10, z: 59, y: 3, turn: -0.2, eye: "#ff5a70" }} />
      </div>
      <AbsoluteFill style={{ background: "linear-gradient(rgba(11,2,6,0.94) 18%, transparent 42%)" }} />
      <div style={{ position: "absolute", top: 10, width: "100%", textAlign: "center", fontFamily: FELL, fontSize: 350, lineHeight: 1, letterSpacing: "-0.02em", color: C.bone }}>Possession</div>
    </AbsoluteFill>
  );
};
