import { CourseQnA } from "@/features/community";

interface LessonQnAProps {
  courseId: string;
  lessonId: string;
  currentUserId: string | null;
  /** The tab label shows the lesson's count */
  onCount?: (n: number | null) => void;
}

/** Q&A under the lesson, full centre width (D48): the course's Q&A opened on this lesson. */
export function LessonQnA({ courseId, lessonId, currentUserId, onCount }: LessonQnAProps) {
  return <CourseQnA courseId={courseId} lessonId={lessonId} currentUserId={currentUserId} onCount={onCount} />;
}
