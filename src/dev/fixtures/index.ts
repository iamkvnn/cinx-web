import type { AccessClaims } from "@/features/auth/claims";
import { assistantRoutes } from "./assistant";
import { assistantCompanionRoutes } from "./assistant-companion";
import { assistantModelsRoutes } from "./assistant-models";
import { authRoutes } from "./auth";
import { brandKitRoutes } from "./brand-kit";
import { campusRoutes } from "./campus";
import { campusBoardRoutes } from "./campus-board";
import { campusClubRoutes } from "./campus-clubs";
import { catalogRoutes } from "./catalog";
import { editorRoutes } from "./editor";
import { friendsRoutes } from "./friends";
import { instructorRoutes } from "./instructors";
import { labRoutes } from "./lab";
import { labEnvironmentRoutes } from "./lab-environment";
import { labEnvironmentStudioRoutes } from "./lab-environment-studio";
import { labProjectRoutes } from "./lab-project";
import { labProjectStudioRoutes } from "./lab-project-studio";
import { labStudioRoutes } from "./lab-studio";
import { landingRoutes } from "./landing";
import { lessonAiRoutes } from "./lesson-ai";
import { lessonStyleRoutes } from "./lesson-style";
import { playerRoutes } from "./player";
import { plansRoutes } from "./plans";
import { policiesRoutes } from "./policies";
import { profileRoutes } from "./profile";
import { reviewRoutes } from "./review";
import { shellRoutes } from "./shell";
import { stateRoutes } from "./states";
import { studioRoutes } from "./studio";
import { teachRoutes } from "./teach";
import type { FixtureContext, FixtureRoute, Persona } from "./types";
import { weekRoutes } from "./week";

/** The access-token payload each signed-in persona carries (see `features/auth/claims.ts`). */
export const PERSONA_CLAIMS: Record<Exclude<Persona, "guest">, AccessClaims> = {
  learner: {
    sub: "u-learner",
    name: "Trần Minh Anh",
    email: "minhanh@example.com",
    roles: ["LEARNER"],
    entitlements: ["assistant.agent.use.learner"],
  },
  instructor: {
    sub: "u-instructor",
    name: "Nguyễn Thị Hồng Nhung",
    email: "hongnhung@example.com",
    roles: ["LEARNER", "INSTRUCTOR"],
    entitlements: ["assistant.agent.use.learner", "assistant.agent.use.instructor"],
  },
};

/** Every route a frame answers, first match wins: state overrides, then pages, then the shell. */
export function fixtureRoutes(ctx: FixtureContext): FixtureRoute[] {
  return [...teachRoutes(ctx), ...stateRoutes(ctx), ...assistantModelsRoutes(ctx), ...lessonAiRoutes(ctx), ...brandKitRoutes(ctx), ...lessonStyleRoutes(ctx), ...assistantCompanionRoutes(ctx), ...labEnvironmentRoutes(ctx), ...labEnvironmentStudioRoutes(ctx), ...labProjectRoutes(ctx), ...labProjectStudioRoutes(ctx), ...labRoutes(ctx), ...labStudioRoutes(ctx), ...campusClubRoutes(ctx), ...campusBoardRoutes(ctx), ...campusRoutes(ctx), ...weekRoutes(ctx), ...studioRoutes(ctx), ...editorRoutes(ctx), ...plansRoutes(ctx), ...policiesRoutes(ctx), ...friendsRoutes(ctx), ...profileRoutes(ctx), ...authRoutes(ctx), ...reviewRoutes(ctx), ...landingRoutes(ctx), ...assistantRoutes(ctx), ...playerRoutes(ctx), ...instructorRoutes(ctx), ...catalogRoutes(ctx), ...shellRoutes(ctx)];
}
