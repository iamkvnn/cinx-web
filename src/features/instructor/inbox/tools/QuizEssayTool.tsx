import { QuizEssayGrader } from "./QuizEssayGrader";
import type { ToolProps } from "./tool-props";

/** Tự luận quiz (qe-essay ?b): the shared grader as a Hộp việc tool; the group's target is the quiz lesson. */
export function QuizEssayTool({ group, now, onFinished }: ToolProps) {
  return (
    <QuizEssayGrader
      layout="tool"
      courseId={group.courseId}
      courseTitle={group.courseTitle}
      lessonId={group.targetId}
      quizTitle={group.title}
      expected={group.count}
      now={now}
      onFinished={onFinished}
      focusKey={group.key}
    />
  );
}
