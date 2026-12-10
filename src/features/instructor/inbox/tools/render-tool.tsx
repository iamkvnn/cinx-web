import { CertificateTool } from "./CertificateTool";
import { GradeTool } from "./GradeTool";
import { LinkOutTool } from "./LinkOutTool";
import { QuestionTool } from "./QuestionTool";
import { QuizEssayTool } from "./QuizEssayTool";
import { ReviewTool } from "./ReviewTool";
import type { ToolProps } from "./tool-props";

/**
 * The tool of the open group: in place for every kind but a rejected course, which links out to the editor.
 * Shared by Hộp việc and a course's Việc page.
 */
export function renderTool(props: ToolProps) {
  switch (props.group.kind) {
    case "GRADING":
      return <GradeTool key={props.group.key} {...props} />;
    case "QUESTIONS":
      return <QuestionTool key={props.group.key} {...props} />;
    case "REVIEWS":
      return <ReviewTool key={props.group.key} {...props} />;
    case "CERTIFICATES":
      return <CertificateTool key={props.group.key} {...props} />;
    case "QUIZ_ESSAYS":
      return <QuizEssayTool key={props.group.key} {...props} />;
    default:
      return <LinkOutTool key={props.group.key} {...props} />;
  }
}
