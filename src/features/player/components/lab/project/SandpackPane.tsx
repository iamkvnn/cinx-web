import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader } from "lucide-react";
import { SandpackConsole, SandpackPreview, SandpackProvider, useSandpack } from "@codesandbox/sandpack-react";
import { ConsoleDrawer, PreviewShell } from "./PreviewShell";
import { sandpackFiles } from "./static-page";

interface SandpackPaneProps {
  files: Record<string, string>;
  expanded: boolean;
  onExpand?: () => void;
  className?: string;
}

function Inner({ expanded, onExpand, className }: Omit<SandpackPaneProps, "files">) {
  const { t } = useTranslation("player");
  const { dispatch, listen } = useSandpack();
  // Sandpack's own overlay waits for a "done" sent to its client id, which a StrictMode remount never gets; this one listens to every client
  const [ready, setReady] = useState(false);
  useEffect(
    () =>
      listen((m) => {
        if (m.type === "start" && m.firstLoad) setReady(false);
        if (m.type === "done") setReady(true);
      }),
    [listen],
  );
  return (
    <PreviewShell
      onReload={() => dispatch({ type: "refresh" })}
      expanded={expanded}
      onExpand={onExpand}
      className={className}
      drawer={<ConsoleDrawer><SandpackConsole showHeader={false} resetOnPreviewRestart className="!bg-transparent" /></ConsoleDrawer>}
    >
      <SandpackPreview showNavigator={false} showRefreshButton={false} showOpenInCodeSandbox={false} style={{ height: "100%" }} />
      {ready ? null : (
        <div role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-surface text-sm text-fg-subtle">
          <Loader className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
          {t("lab.project.preview.loading")}
        </div>
      )}
    </PreviewShell>
  );
}

/**
 * `react-vite` preview: Sandpack's `react-ts` template, which runs on the browser bundler (environment `create-react-app`);
 * the `vite-*` templates need Nodebox, which the design rules out. The lab's files are mapped in; the page re-bundles half a second after typing.
 */
export default function SandpackPane({ files, ...rest }: SandpackPaneProps) {
  const mapped = useMemo(() => sandpackFiles(files), [files]);
  return (
    <SandpackProvider
      template="react-ts"
      theme="light"
      files={mapped}
      customSetup={{ dependencies: { react: "19.1.0", "react-dom": "19.1.0" } }}
      options={{ recompileMode: "delayed", recompileDelay: 500, autorun: true }}
      className="lp-sandpack flex min-h-0 flex-1 flex-col"
      style={{ height: "100%" }}
    >
      <Inner {...rest} />
    </SandpackProvider>
  );
}
