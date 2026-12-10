import type { CSSProperties } from "react";
import { fromHeight } from "./composed/geometry";
import { PART_NUMBERS } from "./style/components";
import { alpha, type Look } from "./style/looks";
import { rise, useFrame, useTween } from "./frame-context";
import { codeSteps, typedChars } from "./style/timing";

/** The instructor's logo, or the first letter of the brand on its colour when there is no logo (BR-AIS-10). */
export function BrandMark({ size, inverse = false }: { size: number; inverse?: boolean }) {
  const { look, assets } = useFrame();
  const { C, style } = look;
  const key = (inverse || look.dark ? style.logo?.dark : style.logo?.light) ?? style.logo?.light ?? style.logo?.dark;
  if (key) return <img alt="" src={assets?.[key] ?? key} style={{ height: `${size}cqw`, maxWidth: `${size * 4}cqw`, objectFit: "contain" }} />;
  return (
    <span className="grid place-items-center" style={{ width: `${size}cqw`, height: `${size}cqw`, borderRadius: look.r(size * 0.28), background: inverse ? "#FFFFFF" : C.brand, color: inverse ? C.brand : "#FFFFFF", fontSize: `${size * 0.56}cqw`, fontWeight: 800 }}>
      {style.name.trim().charAt(0).toUpperCase() || "·"}
    </span>
  );
}

const KEYWORDS = /^(SELECT|FROM|WHERE|ORDER|BY|DESC|ASC|AND|OR|NOT|IN|LIKE|BETWEEN|JOIN|LEFT|RIGHT|INNER|ON|GROUP|HAVING|LIMIT|AS|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|def|return|if|else|elif|for|while|in|import|from|class|const|let|var|function|async|await|true|false|null|None|True|False)$/;

/** A light colouring for any language: keywords, strings, numbers. It reads; it does not parse. */
function Colored({ text }: { text: string }) {
  const { look } = useFrame();
  const { C } = look;
  // printed code sits on the page itself: page roles instead of the dark block's code roles
  const paper = look.parts.code === "paper";
  const keyword = paper ? C.brand : C.keyword;
  const parts = text.split(/('[^']*'?|"[^"]*"?|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/);
  return (
    <>
      {parts.map((part, at) => {
        if (!part) return null;
        const color = /^['"]/.test(part) ? (paper ? C.muted : C.string) : /^\d/.test(part) ? (paper ? C.brand : C.number) : KEYWORDS.test(part) ? keyword : undefined;
        return <span key={at} style={{ color, fontWeight: color === keyword ? 700 : undefined }}>{part}</span>;
      })}
    </>
  );
}

/** The block around the code lines in the course's code style (`components.json` › code); the line numbers go in `gutter`. */
function codeFrame(look: Look): { box: CSSProperties; bar: boolean; gutter: boolean; text: string } {
  const { C } = look;
  const n = PART_NUMBERS.code;
  switch (look.parts.code) {
    case "terminal": return { box: { background: C.codeBg, borderRadius: look.r(1.2), boxShadow: look.shadow(0.6), overflow: "hidden" }, bar: true, gutter: false, text: look.codeText };
    case "numbered": return { box: { background: C.codeBg, borderRadius: look.r(0.8), padding: "1.6cqw 2.2cqw 2.2cqw 0" }, bar: false, gutter: true, text: look.codeText };
    case "paper": return { box: { padding: "0.4cqw 0" }, bar: false, gutter: true, text: C.ink };
    case "slab": return { box: { background: C.codeBg, padding: "1.8cqw 2.4cqw 2.4cqw", borderLeft: `${fromHeight(n.rule)}cqw solid ${C.accent}` }, bar: false, gutter: false, text: look.codeText };
    default: return { box: { background: C.codeBg, borderRadius: look.r(1.4), padding: "1.6cqw 2.2cqw 2.6cqw", boxShadow: look.shadow(0.6), border: `1px solid ${alpha("#FFFFFF", 0.06)}` }, bar: false, gutter: false, text: look.codeText };
  }
}

/** The code block: lines typed in on their step's sentence, the part being spoken highlighted with its label. */
/** `size` is cqw, or any CSS length (a layout-set region scales it while fitting). */
export function CodeBlock({ size = 1.75 }: { size?: number | string }) {
  const { look, scene, clock } = useFrame();
  const { C } = look;
  const tween = useTween();
  const lines = (scene.code ?? "").split("\n");
  const steps = codeSteps(scene, lines.length, lines.map((line) => line.length));
  const frame = codeFrame(look);
  const n = PART_NUMBERS.code;
  const dark = look.parts.code !== "paper";
  const numberColour = dark ? alpha("#FFFFFF", 0.38) : C.muted;
  const body = (
    <div style={frame.bar ? { padding: "1.4cqw 2.2cqw 2.4cqw" } : undefined}>
      {lines.map((line, at) => {
        const typed = clock ? typedChars(steps.typeAt[at], at, lines.length, line.length, clock, steps.typeAfter[at]) : line.length;
        const typing = clock && typed > 0 && typed < line.length;
        const focus = clock && typed >= line.length ? steps.focusAt(at, clock) : null;
        const shown = line.slice(0, typed);
        const from = focus ? shown.indexOf(focus.text) : -1;
        return (
          <div key={at} style={{ lineHeight: 1.55, minHeight: "1.55em", display: frame.gutter ? "flex" : undefined }}>
            {frame.gutter ? <span aria-hidden style={{ flexShrink: 0, width: `${fromHeight(n.gutter)}cqw`, paddingLeft: "0.6em", paddingRight: "0.9em", boxSizing: "content-box", textAlign: "right", color: numberColour, boxShadow: focus && dark ? `inset -${fromHeight(n.rule) * 0.5}cqw 0 ${C.accent}` : undefined }}>{at + 1}</span> : null}
            <span style={{ minWidth: 0 }}>
            {from < 0 || !focus ? <span style={{ whiteSpace: "pre" }}><Colored text={shown} /></span> : (
              <>
                {/* the code itself never wraps; only the note may drop under it */}
                <span style={{ whiteSpace: "pre" }}>
                  <Colored text={shown.slice(0, from)} />
                  <span style={{ borderRadius: "0.4cqw", background: alpha(C.accent, 0.24 * focus.p), boxShadow: `inset 0 -0.16cqw 0 ${alpha(C.accent, focus.p)}` }}>
                    <Colored text={focus.text} />
                  </span>
                  <Colored text={shown.slice(from + focus.text.length)} />
                </span>
                {/* the note sits at the line's end, or under it when the block has no room left, so it never runs past the block */}
                {focus.label ? (
                  <span className="inline-block whitespace-nowrap" style={{ marginLeft: "0.9em", padding: "0.22em 0.65em", borderRadius: look.pill, background: C.accent, color: C.accentInk, fontFamily: look.sans, fontSize: "0.62em", fontWeight: 700, verticalAlign: "0.15em", opacity: focus.p }}>{focus.label}</span>
                ) : null}
              </>
            )}
            {typing && Math.floor((clock?.t ?? 0) * 2.5) % 2 === 0 ? <span style={{ display: "inline-block", width: "0.55em", height: "1.05em", marginLeft: 1, verticalAlign: "-0.15em", background: dark ? C.keyword : C.brand }} /> : null}
            </span>
          </div>
        );
      })}
    </div>
  );
  return (
    <div style={{ ...frame.box, fontFamily: look.mono, fontSize: typeof size === "number" ? `${size}cqw` : size, color: frame.text, ...rise(tween(0.4, 0.6), 1.7) }}>
      {frame.bar ? (
        <div className="flex items-center" style={{ height: `${fromHeight(n.bar)}cqw`, padding: "0 1.6cqw", gap: "0.7cqw", background: alpha("#FFFFFF", 0.07) }}>
          {[C.accent, C.keyword, C.string].map((colour, at) => <span key={at} style={{ width: `${fromHeight(n.dot)}cqw`, height: `${fromHeight(n.dot)}cqw`, borderRadius: "50%", background: colour }} />)}
        </div>
      ) : null}
      {body}
    </div>
  );
}
