import { Link } from "react-router";
import { gsap } from "gsap";
import { useTranslation } from "react-i18next";
import { skinThumb } from "@/shared/ui/learn/owl-skins";
import { SceneTabs, type Scene } from "./SceneTabs";

// the sample submission's code is code, not copy
const CODE: [string, string][] = [
  ["1", '<span class="k">@GetMapping</span>(<span class="s">"/orders/{id}"</span>)'],
  ["2", '<span class="k">public</span> ResponseEntity&lt;OrderDto&gt; find(<span class="k">long</span> id) {'],
  ["3", '  <span class="k">if</span> (id &lt;= 0) <span class="k">return</span> badRequest().build();'],
  ["4", '  <span class="k">return</span> service.find(id)'],
  ["5", "    .map(ResponseEntity::ok)"],
  ["6", '    .orElse(<span class="g">notFound().build()</span>);'],
  ["7", "}"],
];
const NOTE_LINE = 5;
const typeInto = (tl: gsap.core.Timeline, el: HTMLElement, text: string, at: number, duration: number) => {
  const n = { v: 0 };
  tl.to(n, { v: text.length, duration, ease: "none", onUpdate: () => { el.textContent = text.slice(0, Math.round(n.v)); } }, at);
};

/** Chapter 3: a question to the owl tutor confirmed by an instructor, then a sample submission graded line by line. */
export function HelpCard({ still, onGraded }: { still: boolean; onGraded: () => void }) {
  const { t } = useTranslation("home");
  const tests = t("chapters.help.tests", { returnObjects: true }) as string[];

  const scenes: Scene[] = [
    {
      label: t("chapters.help.tabs.tutor"),
      content: (
        <>
          <div className="ld-player">
            <img src="/landing/scenes/lesson.webp" alt="" />
            <div><b>{t("chapters.help.lesson")}</b><span>{t("chapters.help.course")}</span></div>
            <div className="ld-pbar"><i /></div>
          </div>
          <div className="ld-chat">
            <div className="ld-msg is-me"><span /></div>
            <div className="ld-msg is-owl"><img className="ld-ava" src={skinThumb("brown")} alt="" /><span className="ld-dots"><i /><i /><i /></span><span className="ld-txt" /></div>
            <div className="ld-ok"><span className="ld-initials">{t("chapters.help.reviewerInitials")}</span>{t("chapters.help.confirmed")}</div>
          </div>
        </>
      ),
      build(root) {
        const [q, a] = root.querySelectorAll<HTMLElement>(".ld-msg");
        const ok = root.querySelector<HTMLElement>(".ld-ok")!;
        const qText = q.querySelector<HTMLElement>("span")!, aText = a.querySelector<HTMLElement>(".ld-txt")!;
        qText.textContent = ""; aText.textContent = "";
        [q, a, ok].forEach((el) => el.classList.remove("is-in"));
        a.classList.remove("is-typing");
        gsap.set(root.querySelector(".ld-pbar i"), { xPercent: -82 });
        const tl = gsap.timeline();
        tl.to(root.querySelector(".ld-pbar i"), { xPercent: -54, duration: 1.4, ease: "none" }, 0);
        tl.call(() => q.classList.add("is-in"), undefined, 0.5);
        typeInto(tl, qText, t("chapters.help.question"), 0.6, 1.6);
        tl.call(() => a.classList.add("is-in", "is-typing"), undefined, 2.5);
        tl.call(() => a.classList.remove("is-typing"), undefined, 3.6);
        typeInto(tl, aText, t("chapters.help.answer"), 3.6, 2.6);
        tl.call(() => ok.classList.add("is-in"), undefined, 6.6);
        tl.to({}, { duration: 2.6 }, 6.8);
        return tl;
      },
    },
    {
      label: t("chapters.help.tabs.grading"),
      content: (
        <div className="ld-grade">
          <div className="ld-code">
            <div className="ld-file"><span>OrderController.java</span><span>{t("chapters.help.sample")}</span></div>
            {CODE.map(([n, html]) => <div key={n} className="ld-ln"><i>{n}</i><span dangerouslySetInnerHTML={{ __html: html }} /></div>)}
          </div>
          <div className="ld-tests">
            <ul>{tests.map((name) => <li key={name}><span className="ld-st" />{name}</li>)}</ul>
            <div className="ld-score">
              <svg viewBox="0 0 84 84" aria-hidden><circle className="bg" cx="42" cy="42" r="36" /><circle className="fg" cx="42" cy="42" r="36" /></svg>
              <b>–</b>
            </div>
          </div>
          <div className="ld-comment">
            <span className="ld-initials">{t("chapters.help.reviewerInitials")}</span>
            <div><b>{t("chapters.help.reviewer")} <span>· {t("chapters.help.role")}</span></b>{t("chapters.help.note")}</div>
          </div>
        </div>
      ),
      build(root) {
        const items = [...root.querySelectorAll<HTMLElement>(".ld-tests li")];
        const ring = root.querySelector<SVGCircleElement>(".ld-score .fg")!;
        const score = root.querySelector<HTMLElement>(".ld-score b")!;
        const line = root.querySelectorAll<HTMLElement>(".ld-ln")[NOTE_LINE];
        const comment = root.querySelector<HTMLElement>(".ld-comment")!;
        items.forEach((li) => (li.className = ""));
        ring.style.transition = "none"; ring.style.strokeDashoffset = "226"; void ring.getBoundingClientRect(); ring.style.transition = "";
        score.textContent = "–";
        comment.classList.remove("is-on"); line.classList.remove("is-on");
        const tl = gsap.timeline();
        items.forEach((li, i) => {
          tl.call(() => li.classList.add("is-run"), undefined, 0.3 + i * 0.6);
          tl.call(() => { li.classList.remove("is-run"); li.classList.add("is-ok"); }, undefined, 0.75 + i * 0.6);
        });
        tl.call(() => { ring.style.strokeDashoffset = String(226 * 0.1); score.innerHTML = "9<small>/10</small>"; onGraded(); }, undefined, 3);
        tl.call(() => { line.classList.add("is-on"); comment.classList.add("is-on"); }, undefined, 4);
        tl.to({}, { duration: 3.4 }, 4.2);
        return tl;
      },
    },
  ];

  return (
    <div className="ld-card" data-perch="top">
      <span className="ld-tag"><b>3</b>{t("chapters.help.tag")}</span>
      <h2>{t("chapters.help.title")}</h2>
      <p className="ld-card-lead">{t("chapters.help.lead")}</p>
      <SceneTabs scenes={scenes} still={still} />
      <div className="ld-foot">
        <small>{t("chapters.help.foot")}</small>
        <Link to="/courses" className="ld-btn tactile">{t("chapters.help.cta")}</Link>
      </div>
    </div>
  );
}
