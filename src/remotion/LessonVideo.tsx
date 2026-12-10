import { useEffect, useState, type ReactNode } from "react";
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, useCurrentFrame } from "remotion";
import { SceneView } from "@/features/instructor/lesson-ai/SceneView";
import { DEFAULT_STYLE, FONT_FACES, type LayoutSet, type LessonStyle } from "@/features/instructor/lesson-ai/style/spec";
import { FPS, type LessonVideoProps, type LessonVideoScene } from "./props";

// a scene fades in and rises a little over 12 frames (0.4 s); the narration starts with it
const ENTER_FRAMES = 12;
const RISE_PX = 12;

/** Holds the first frame until the faces the style names are in; a font file is fetched only when text asks for it. */
function useFonts(scenes: LessonVideoScene[], style: LessonStyle) {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    const text = scenes.map((scene) => `${scene.heading} ${scene.lines.join(" ")} ${(scene.columns ?? []).flatMap((c) => [c.title, ...c.items]).join(" ")}`).join(" ") + " 0123456789 /";
    const code = scenes.map((scene) => scene.code ?? "").join(" ");
    void Promise.all([
      ...FONT_FACES[style.font].map((face) => document.fonts.load(face, text)),
      document.fonts.load('400 16px "JetBrains Mono Variable"', `${code} 0123456789 /`),
      document.fonts.load('700 16px "JetBrains Mono Variable"', `${code} 0123456789 /`),
    ])
      .catch(() => undefined)
      .then(() => document.fonts.ready)
      .then(() => continueRender(handle));
  }, [handle, scenes, style.font]);
}

function Enter({ children }: { children: ReactNode }) {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, ENTER_FRAMES], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity: progress, transform: `translateY(${(1 - progress) * RISE_PX}px)` }}>{children}</AbsoluteFill>;
}

/** One scene, its time inside the scene and its place in the lesson. */
function TimedScene({ scene, index, scenes, style, lessonSet, lessonTitle, progress }: {
  scene: LessonVideoScene; index: number; scenes: LessonVideoScene[]; style: LessonStyle; lessonSet?: LayoutSet | null; lessonTitle: string;
  progress: { weight: number; done: number }[];
}) {
  const frame = useCurrentFrame();
  const clock = {
    t: frame / FPS,
    sentences: (scene.sentenceFrames ?? []).map((start) => start / FPS),
    length: scene.durationInFrames / FPS,
  };
  const page = { index, total: scenes.length, lessonTitle, agenda: index === 0 ? scenes.slice(1).map((s) => s.heading) : undefined, progress };
  return <SceneView scene={scene} style={style} lessonSet={lessonSet} clock={clock} page={page} still className="h-full" />;
}

/** The lesson's narrated video: each scene is a `<Sequence>` of its own length with its narration; captions ship as VTT. */
export function LessonVideo({ language, scenes, audio, style, lessonSet, lessonTitle }: LessonVideoProps) {
  const look = style ?? DEFAULT_STYLE;
  useFonts(scenes, look);
  const frame = useCurrentFrame();
  const starts = scenes.map((_, index) => scenes.slice(0, index).reduce((sum, scene) => sum + scene.durationInFrames, 0));
  const progress = scenes.map((scene, index) => ({
    weight: scene.durationInFrames,
    done: Math.max(0, Math.min(1, (frame - starts[index]) / Math.max(1, scene.durationInFrames))),
  }));
  return (
    <AbsoluteFill className="antialiased" style={{ background: look.palette.bg }}>
      <div lang={language} className="contents">
        {scenes.map((scene, index) => {
          const narration = audio.find((track) => track.sceneId === scene.id);
          return (
            <Sequence key={scene.id} from={starts[index]} durationInFrames={scene.durationInFrames} name={scene.heading}>
              <Enter>
                <TimedScene scene={scene} index={index} scenes={scenes} style={look} lessonSet={lessonSet} lessonTitle={lessonTitle} progress={progress} />
              </Enter>
              {narration ? <Audio src={narration.src} /> : null}
            </Sequence>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}
