import { Composition, Still } from "remotion";
import { BEATS, Film } from "./Film.tsx";
import { B } from "./kit.tsx";
import { Thumbnail } from "./Thumbnail.tsx";

export const Root = () => (
  <>
    <Composition id="Possession" component={Film} durationInFrames={Math.round(BEATS * B * 60)} fps={60} width={1920} height={1080} />
    <Still id="Thumbnail" component={Thumbnail} width={1620} height={1080} />
  </>
);
