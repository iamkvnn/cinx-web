import { CourseQnA } from "@/features/community";

interface LessonQnAProps {
  courseId: string;
  lessonId: string;
  currentUserId: string | null;
  /** The tab label shows the lesson's count */
  onCount?: (n: number | null) => void;
  /** A question named by the page's link */
  linkedQuestionId?: string;
  onCloseLinked?: () => void;
}

/** Q&A under the lesson, full centre width (D48): the course's Q&A opened on this lesson. */
export function LessonQnA({ lessonId, ...props }: LessonQnAProps) {
  return <CourseQnA {...props} lessonId={lessonId} />;
}
