import { Composition } from "remotion";
import { BEATS, Film } from "./Film.tsx";
import { B } from "./kit.tsx";

export const Root = () => <Composition id="Possession" component={Film} durationInFrames={Math.round(BEATS * B * 60)} fps={60} width={1920} height={1080} />;
