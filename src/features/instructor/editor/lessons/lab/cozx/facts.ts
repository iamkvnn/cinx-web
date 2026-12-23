import type { TFunction } from "i18next";
import { Braces, Clock, FileCode, FlaskConical, Lightbulb, ListChecks, Package, type LucideIcon } from "lucide-react";
import type { LabAiDraft } from "@/shared/types/lab";
import type { LabEnvironmentAiDraft } from "@/shared/types/lab-environment";
import type { LabProjectAiDraft } from "@/shared/types/lab-project";
import { recipeLine } from "../environment/model";
import { callOf, casesSummary, lineCount, RUNTIME_SHORT } from "../s3/model";

type T = TFunction<"studio">;

export interface AiFact { icon: LucideIcon; text: string }

export function codeFacts(t: T, p: LabAiDraft): AiFact[] {
  return [
    ...(p.mode === "FUNCTION" && p.signature ? [{ icon: Braces, text: t("editor.lab.start.factFunction", { call: callOf(p.signature), returns: p.signature.returnType }) }] : []),
    { icon: FileCode, text: t("editor.lab.start.factSolution", { language: RUNTIME_SHORT[p.runtimeId], count: lineCount(p.solutionCode) }) },
    { icon: FlaskConical, text: casesSummary(t, p.cases.length, p.cases.filter((k) => k.visible).length) },
    { icon: Lightbulb, text: t("editor.lab.count.hints", { count: p.hints.length }) },
  ];
}

export const projectFacts = (t: T, p: LabProjectAiDraft): AiFact[] => [
  { icon: FileCode, text: t("editor.labProject.count.files", { count: p.files.length }) },
  { icon: Lightbulb, text: t("editor.lab.count.hints", { count: p.hints?.length ?? 0 }) },
  { icon: Clock, text: t("editor.labEnv.overview.estimate", { count: p.estimatedMinutes }) },
];

export const environmentFacts = (t: T, p: LabEnvironmentAiDraft): AiFact[] => [
  { icon: ListChecks, text: t("editor.labEnv.count.tasks", { count: p.steps.length }) },
  ...(recipeLine(t, p.recipe) ? [{ icon: Package, text: recipeLine(t, p.recipe) }] : []),
  { icon: Clock, text: t("editor.labEnv.overview.estimate", { count: p.estimatedMinutes }) },
];
