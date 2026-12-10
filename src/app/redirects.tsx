import { Navigate, useParams, useSearchParams } from "react-router";

/** /courses/:courseId/watch was already a redirect in the old app. */
export function WatchRedirect() {
  const { courseId } = useParams();
  const [params] = useSearchParams();
  const lessonId = params.get("lessonId");
  return <Navigate to={`/learning/${courseId}${lessonId ? `?lessonId=${lessonId}` : ""}`} replace />;
}

/** A path now opens selected on the paths page (ui-spec-paths.md § Routes). */
export function LearningPathRedirect() {
  const { id } = useParams();
  return <Navigate to={`/learning-paths?path=${encodeURIComponent(id ?? "")}`} replace />;
}

/** The old payment result page now lives at /orders/:orderId. */
export function ThankYouRedirect() {
  const { orderId } = useParams();
  return <Navigate to={`/orders/${orderId}`} replace />;
}
