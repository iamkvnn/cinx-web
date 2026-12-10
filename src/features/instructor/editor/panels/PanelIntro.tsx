import { useEditor } from "../editor-context";
import type { CourseForm, CourseFormErrors } from "../lib/course-form";
import { GoalsCard } from "./GoalsCard";
import { IntroGallery } from "./IntroGallery";
import { IntroVideoCard } from "./IntroVideoCard";

/** Trang giới thiệu (ew-editor ?cover): the cover gallery, the optional intro video, the learning goals. */
export function PanelIntro({ form, errors, onChange }: { form: CourseForm; errors: CourseFormErrors; onChange: (patch: Partial<CourseForm>) => void }) {
  const { course } = useEditor();
  return (
    <div>
      <IntroGallery images={course.images ?? []} />
      <IntroVideoCard />
      <GoalsCard form={form} errors={errors} onChange={onChange} />
    </div>
  );
}
