import { Navigate, useParams, useSearchParams } from "react-router";
import { CreateCourseDialog } from "./panels/CreateCourseDialog";
import { editorPath, type Selection } from "./editor-model";

/** /instructor/courses/create is an old link: the create dialog opens over the list. */
export function CreateCourseRedirect() {
  return <Navigate to="/instructor/courses?new=1" replace />;
}

/** Maps the old wizard's ?step=1|2|4 and ?lesson&t to a page or lesson; step 4 without a lesson means the first one. */
export function EditCourseRedirect() {
  const { courseId = "" } = useParams();
  const [params] = useSearchParams();
  const step = Number(params.get("step"));
  const lesson = params.get("lesson");
  const second = Number(params.get("t"));
  let selection: Selection = null;
  if (lesson) selection = { kind: "lesson", lessonId: lesson, second: params.get("t") !== null && Number.isFinite(second) && second >= 0 ? Math.floor(second) : null };
  else if (step === 1) selection = { kind: "page", page: "info" };
  else if (step === 2) selection = { kind: "page", page: "intro" };
  else if (step === 4) selection = { kind: "lesson", lessonId: "first", second: null };
  return <Navigate to={editorPath(courseId, selection)} replace />;
}

/** ?new=1 on the course list opens "Tạo khoá học mới" over it. */
export function CreateCourseGate() {
  const [params, setParams] = useSearchParams();
  if (params.get("new") !== "1") return null;
  return (
    <CreateCourseDialog
      onClose={() =>
        setParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.delete("new");
            return next;
          },
          { replace: true, preventScrollReset: true },
        )
      }
    />
  );
}
