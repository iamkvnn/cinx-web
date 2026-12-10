import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Loader, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { LearningPathApi } from "@/shared/api/endpoints/learning-api";
import { StateCard } from "@/shared/ui/learn/StateCard";
import type { LearningPathDraftPayload } from "@/shared/types";
import { useInvalidatePaths } from "../lib/paths-data";
import { draftTypeOf, lessonsOfCourses } from "../workspace/assistant-draft";
import { curriculumQuery } from "../workspace/workspace-data";

/**
 * /learning-paths/new?start=ai|template|manual|edit|copy[&template=<featuredId>][&path=<pathId>]:
 * a template, an edit or a copy becomes an assistant draft right away; the other starts open an empty workspace,
 * whose session begins with the first AI turn or manual change. Either way this entry is replaced (Back does not repeat it).
 */
export function NewPathRoute() {
  const { t } = useTranslation("paths");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const invalidate = useInvalidatePaths();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const start = params.get("start") ?? "ai";
    const template = params.get("template");
    const path = params.get("path");
    const lessonsOf = async (courseIds: string[]) => {
      const lists = await Promise.all(courseIds.map((id) => queryClient.fetchQuery(curriculumQuery(id))));
      const byCourse = new Map(courseIds.map((id, i) => [id, lists[i]]));
      return lessonsOfCourses(courseIds, (id) => byCourse.get(id));
    };

    async function seed(): Promise<LearningPathDraftPayload | null> {
      if (start === "template" && template) {
        const featured = (await FeaturedApi.getFeaturedPath(template)).data;
        if (!featured) throw new Error("template not found");
        return { title: featured.name, description: featured.description ?? null, items: await lessonsOf(featured.courses.map((c) => c.id!).filter(Boolean)) };
      }
      if ((start === "edit" || start === "copy") && path) {
        const existing = (await LearningPathApi.getLearningPath(path)).data;
        if (!existing) throw new Error("path not found");
        const items = [...(existing.items ?? [])]
          .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
          .flatMap((i) => (i.courseId && i.lessonId ? [{ courseId: i.courseId, lessonId: i.lessonId }] : []));
        return { title: existing.title ?? "", description: existing.description ?? null, items, ...(start === "edit" ? { pathId: path } : {}) };
      }
      return null;
    }

    // an empty template or manual start opens the library on the right tab
    const open = start === "template" && !template ? "?lib=templates" : start === "manual" ? "?lib=mine" : start === "ai" ? "?focus=ai" : "";
    seed()
      .then(async (payload) => {
        if (!payload) {
          void navigate(`/learning-paths/workspace/new${open}`, { replace: true });
          return;
        }
        const draft = await AssistantApi.createDraft({ type: draftTypeOf(payload), payload });
        await invalidate();
        void navigate(`/learning-paths/workspace/${draft.sessionId}`, { replace: true });
      })
      .catch(() => setFailed(true));
  }, [params, navigate, invalidate, queryClient]);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <main className="grid flex-1 place-items-center p-8">
        {failed ? (
          <StateCard
            tone="error"
            icon={<TriangleAlert />}
            title={t("ws.createFailed")}
            actions={<Link to="/learning-paths" className="tactile inline-flex h-11 items-center rounded-[14px] bg-brand px-5 text-sm font-extrabold text-on-brand">{t("ws.back")}</Link>}
          />
        ) : (
          <p role="status" className="flex items-center gap-2 text-sm font-bold text-fg-muted [&_svg]:size-4 [&_svg]:animate-spin">
            <Loader />
            {t("ws.creating")}
          </p>
        )}
      </main>
    </div>
  );
}
