import { Component, useCallback, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { auditStage, type AuditIssue } from "./audit";
import { sections } from "./sections";
import type { GallerySection, Specimen } from "./types";
import "./gallery.css";

const WIDTHS = [
  { id: "full", label: "Toàn màn hình" },
  { id: "1280", label: "1280" },
  { id: "1024", label: "1024" },
  { id: "768", label: "768" },
  { id: "390", label: "390" },
  { id: "360", label: "360" },
] as const;

// page-wide components read wrong in a 420px card, so these names take the full row
const WIDE_NAME = /Table|Bar\b|TopBar|FilterBar|BulkBar|Nav|Footer|Header|Hero|Strip|Shell|Chart|Banner|Road|Toolbar|Pagination/;

const KIND_LABEL: Record<AuditIssue["kind"], string> = {
  overflow: "Cắt chữ",
  spill: "Tràn khung",
  "default-style": "Style mặc định",
  font: "Sai font",
  unnamed: "Thiếu tên",
  "tiny-target": "Vùng chạm nhỏ",
  contrast: "Tương phản thấp",
  squeezed: "Chữ bị bóp",
  overlap: "Chồng chéo",
  "tiny-text": "Chữ quá nhỏ",
  covered: "Bị che",
  "page-scroll": "Cuộn ngang",
  wrap: "Nhãn xuống dòng",
  misaligned: "Lệch mép",
  "diacritic-clip": "Cắt dấu",
  clipped: "Bị khung cắt",
};

class SpecimenBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[gallery] specimen crashed", error, info.componentStack);
  }
  render() {
    if (this.state.error) return <div className="gal-crash">Component lỗi khi render: {this.state.error.message}</div>;
    return this.props.children;
  }
}

function SpecimenCard({ specimen, audit, onlyIssues, runKey }: { specimen: Specimen; audit: boolean; onlyIssues: boolean; runKey: number }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [issues, setIssues] = useState<AuditIssue[]>([]);
  const [measured, setMeasured] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.querySelectorAll(".gal-flag").forEach((el) => el.classList.remove("gal-flag"));
    if (!audit) {
      setIssues([]);
      setMeasured(false);
      return;
    }
    // components settle (fonts, lazy images, effects) before they are measured
    const timer = window.setTimeout(() => {
      const found = auditStage(stage);
      found.forEach((i) => i.el.classList.add("gal-flag"));
      setIssues(found);
      setMeasured(true);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [audit, runKey]);

  // the stage must stay mounted to be measured, so a clean card is hidden only after its audit ran
  const hidden = onlyIssues && audit && measured && issues.length === 0;
  const counts = issues.reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.kind]: (acc[i.kind] ?? 0) + 1 }), {});

  return (
    <article className={specimen.wide || specimen.bleed || WIDE_NAME.test(specimen.name) ? "gal-card gal-card--wide" : "gal-card"} data-issues={issues.length} hidden={hidden}>
      <header className="gal-card-head">
        <div className="gal-card-title">
          <h3>{specimen.name}</h3>
          <code>{specimen.source}</code>
        </div>
        {audit ? (
          <span className={issues.length ? "gal-badge bad" : "gal-badge ok"}>{issues.length ? `${issues.length} lỗi` : "Ổn"}</span>
        ) : null}
      </header>
      {specimen.note ? <p className="gal-note">{specimen.note}</p> : null}
      <div ref={stageRef} className={`gal-stage gal-stage--${specimen.surface ?? "canvas"}${specimen.bleed ? " gal-stage--bleed" : ""}`}>
        <SpecimenBoundary>{specimen.render()}</SpecimenBoundary>
      </div>
      {audit && issues.length ? (
        <details className="gal-issues">
          <summary>{Object.entries(counts).map(([k, n]) => `${KIND_LABEL[k as AuditIssue["kind"]]} ${n}`).join(" · ")}</summary>
          <ul>{issues.slice(0, 30).map((i, n) => <li key={n}><b>{KIND_LABEL[i.kind]}</b> {i.detail}</li>)}</ul>
        </details>
      ) : null}
    </article>
  );
}

function GalleryBody({ list, audit, onlyIssues, runKey }: { list: GallerySection[]; audit: boolean; onlyIssues: boolean; runKey: number }) {
  if (!list.length) return <p className="gal-empty">Không có mục nào khớp bộ lọc.</p>;
  return (
    <div className="gal-sections">
      {list.map((section) => (
        <section key={section.id} id={section.id} className="gal-section">
          <h2>
            {section.title} <small>{section.group} · {section.specimens.length} mẫu</small>
          </h2>
          <div className="gal-grid">
            {section.specimens.map((s) => <SpecimenCard key={s.name} specimen={s} audit={audit} onlyIssues={onlyIssues} runKey={runKey} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

/**
 * Dev-only component gallery (/dev/components): every shared and feature component in its states, measured in place.
 * A width other than "full" renders the same page in an iframe of that width, so media queries apply for real.
 */
export function GalleryPage() {
  const [params, setParams] = useSearchParams();
  const framed = params.get("frame") === "1";
  const width = params.get("w") ?? "full";
  const audit = params.get("audit") === "1";
  const onlyIssues = params.get("only") === "1";
  const oneCol = params.get("c") === "1";
  const q = params.get("q") ?? "";
  const group = params.get("g") ?? "all";
  const [runKey, setRunKey] = useState(0);

  const set = useCallback(
    (key: string, value: string | null) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
        return next;
      }, { replace: true, preventScrollReset: true }),
    [setParams],
  );

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return sections
      .filter((s) => group === "all" || s.group === group)
      .map((s) => ({
        ...s,
        specimens: needle ? s.specimens.filter((sp) => `${s.title} ${sp.name} ${sp.source}`.toLowerCase().includes(needle)) : s.specimens,
      }))
      .filter((s) => s.specimens.length);
  }, [q, group]);

  useEffect(() => {
    document.title = "Component gallery | Cinx";
    // some specimens focus or scrollIntoView on mount; start the gallery at the top unless a section is linked
    if (location.hash) return;
    const timer = window.setTimeout(() => {
      window.scrollTo(0, 0);
      (document.activeElement as HTMLElement | null)?.blur?.();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  if (framed) {
    return (
      <div className={oneCol ? "gal gal--framed gal--one" : "gal gal--framed"}>
        <GalleryBody list={list} audit={audit} onlyIssues={onlyIssues} runKey={runKey} />
      </div>
    );
  }

  const frameSrc = (() => {
    const p = new URLSearchParams(params);
    p.set("frame", "1");
    p.delete("w");
    return `/dev/components?${p.toString()}`;
  })();
  const total = sections.reduce((n, s) => n + s.specimens.length, 0);

  return (
    <div className={oneCol ? "gal gal--one" : "gal"}>
      <header className="gal-bar">
        <div className="gal-bar-title">
          <b>Component gallery</b>
          <span>{sections.length} nhóm · {total} mẫu · chỉ có ở môi trường dev</span>
        </div>
        <div className="gal-bar-controls">
          <label className="gal-field">
            <span>Tìm</span>
            <input value={q} onChange={(e) => set("q", e.target.value)} placeholder="Button, CourseCard…" />
          </label>
          <label className="gal-field">
            <span>Nhóm</span>
            <select value={group} onChange={(e) => set("g", e.target.value === "all" ? null : e.target.value)}>
              <option value="all">Tất cả</option>
              <option value="Dùng chung">Dùng chung</option>
              <option value="Learner">Learner</option>
              <option value="Studio">Studio</option>
            </select>
          </label>
          <div className="gal-seg" role="group" aria-label="Bề rộng khung">
            {WIDTHS.map((w) => (
              <button key={w.id} type="button" aria-pressed={width === w.id} onClick={() => set("w", w.id === "full" ? null : w.id)}>{w.label}</button>
            ))}
          </div>
          <button type="button" className="gal-toggle" aria-pressed={oneCol} onClick={() => set("c", oneCol ? null : "1")}>1 cột</button>
          <button type="button" className="gal-toggle" aria-pressed={audit} onClick={() => set("audit", audit ? null : "1")}>Audit</button>
          <button type="button" className="gal-toggle" aria-pressed={onlyIssues} disabled={!audit} onClick={() => set("only", onlyIssues ? null : "1")}>Chỉ mục có lỗi</button>
          <button type="button" className="gal-toggle" disabled={!audit} onClick={() => setRunKey((k) => k + 1)}>Chạy lại</button>
        </div>
      </header>
      <div className="gal-layout">
        <nav className="gal-toc" aria-label="Mục lục">
          {(["Dùng chung", "Learner", "Studio"] as const).map((g) => {
            const items = list.filter((s) => s.group === g);
            if (!items.length) return null;
            return (
              <div key={g}>
                <p>{g}</p>
                {items.map((s) => <a key={s.id} href={`#${s.id}`}>{s.title}<span>{s.specimens.length}</span></a>)}
              </div>
            );
          })}
        </nav>
        <main className="gal-main">
          {width === "full" ? (
            <GalleryBody list={list} audit={audit} onlyIssues={onlyIssues} runKey={runKey} />
          ) : (
            <div className="gal-frame-wrap">
              <iframe key={`${width}-${runKey}`} title={`Gallery ${width}px`} src={frameSrc} style={{ width: `${width}px` }} className="gal-frame" />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
