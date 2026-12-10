import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Info, Trash2, TriangleAlert } from "lucide-react";
import { isPreviewFrame } from "@/shared/config/preview";
import type { LabPreviewKind } from "@/shared/types/lab-project";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { ConsoleDrawer, PreviewShell } from "./PreviewShell";
import { staticPage } from "./static-page";

// the Sandpack bundle is a chunk of its own: only a react-vite lab loads it
const SandpackPane = lazy(() => import("./SandpackPane"));

interface ConsoleLine { level: "log" | "warn" | "error"; text: string }

const LEVEL = {
  log: { icon: Info, cls: "text-white/70" },
  warn: { icon: TriangleAlert, cls: "text-warn" },
  error: { icon: TriangleAlert, cls: "text-bad" },
};

interface ProjectPreviewProps {
  kind: Exclude<LabPreviewKind, "none">;
  /** The learner's files, path to content. */
  files: Record<string, string>;
  expanded: boolean;
  onExpand?: () => void;
  className?: string;
}

/**
 * The page of a web lab: `static` runs the learner's index.html in a sandboxed iframe, `sandpack` bundles a React project
 * in the browser. A dev preview frame shows a fixed page instead, since the frame may not reach the bundler's host.
 */
export function ProjectPreview({ kind, files, expanded, onExpand, className }: ProjectPreviewProps) {
  const [fixture, setFixture] = useState<{ page: string; lines: ConsoleLine[] } | null>(null);
  const inFrame = import.meta.env.DEV && isPreviewFrame();
  useEffect(() => {
    if (!inFrame) return;
    void import("./cart-page").then((m) => setFixture({ page: m.CART_PAGE, lines: m.CART_CONSOLE }));
  }, [inFrame]);

  if (inFrame) {
    return fixture ? <DocPreview srcDoc={fixture.page} lines={fixture.lines} expanded={expanded} onExpand={onExpand} className={className} /> : <PreviewSkeleton className={className} />;
  }
  if (kind === "sandpack") {
    return (
      <Suspense fallback={<PreviewSkeleton className={className} />}>
        <SandpackPane files={files} expanded={expanded} onExpand={onExpand} className={className} />
      </Suspense>
    );
  }
  return <StaticPreview files={files} expanded={expanded} onExpand={onExpand} className={className} />;
}

function PreviewSkeleton({ className }: { className?: string }) {
  return <div aria-busy className={cn("flex flex-col gap-3 p-4", className)}><Skeleton className="h-8 rounded-full" /><Skeleton className="h-40 rounded-lg" /></div>;
}

function StaticPreview({ files, expanded, onExpand, className }: { files: Record<string, string>; expanded: boolean; onExpand?: () => void; className?: string }) {
  const srcDoc = useMemo(() => staticPage(files), [files]);
  return <DocPreview srcDoc={srcDoc} expanded={expanded} onExpand={onExpand} className={className} />;
}

/** An iframe on a document, with the console of lines it was given (none: no drawer). */
function DocPreview({ srcDoc, lines: given, expanded, onExpand, className }: { srcDoc: string; lines?: ConsoleLine[]; expanded: boolean; onExpand?: () => void; className?: string }) {
  const { t } = useTranslation("player");
  const [nonce, setNonce] = useState(0);
  const [lines, setLines] = useState(given ?? []);
  const newTab = () => {
    const url = URL.createObjectURL(new Blob([srcDoc], { type: "text/html" }));
    window.open(url, "_blank", "noopener");
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  return (
    <PreviewShell
      onReload={() => setNonce((n) => n + 1)}
      onNewTab={newTab}
      expanded={expanded}
      onExpand={onExpand}
      className={className}
      drawer={given ? (
        <ConsoleDrawer warnings={lines.filter((l) => l.level === "warn").length} errors={lines.filter((l) => l.level === "error").length}>
          {lines.map((l, i) => {
            const L = LEVEL[l.level];
            return <p key={i} className={cn("m-0 flex items-start gap-2 py-0.5", L.cls)}><L.icon aria-hidden className="mt-0.5 size-3 shrink-0" /><span className="min-w-0 break-words">{l.text}</span></p>;
          })}
          <Tooltip content={t("lab.project.preview.clear")}>
            <Button variant="ghost" size="iconSm" aria-label={t("lab.project.preview.clear")} onClick={() => setLines([])} className="absolute right-9 top-0.5 text-white/60 hover:bg-white/10 hover:text-white"><Trash2 aria-hidden /></Button>
          </Tooltip>
        </ConsoleDrawer>
      ) : undefined}
    >
      <iframe key={nonce} title={t("lab.project.preview.frame")} sandbox="allow-scripts" srcDoc={srcDoc} className="size-full border-0 bg-surface" />
    </PreviewShell>
  );
}
