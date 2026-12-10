import { Composition, type CalculateMetadataFunction } from "remotion";
import { LessonVideo } from "./LessonVideo";
import { FPS, HEIGHT, WIDTH, type LessonVideoProps } from "./props";

// the length is the scenes' own: the worker measured each narration and sized its scene
const calculateMetadata: CalculateMetadataFunction<LessonVideoProps> = ({ props }) => ({
  durationInFrames: Math.max(1, props.scenes.reduce((sum, scene) => sum + scene.durationInFrames, 0)),
});

const preview: LessonVideoProps = { lessonTitle: "", language: "vi", scenes: [], audio: [] };

export function Root() {
  return <Composition id="LessonVideo" component={LessonVideo} width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={1} defaultProps={preview} calculateMetadata={calculateMetadata} />;
}
