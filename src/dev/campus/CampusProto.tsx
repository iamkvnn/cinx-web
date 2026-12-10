import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import * as THREE from "three";
import { Armchair, Hand, Keyboard, Lock, MapPin, Presentation, Send, Trophy, Users } from "lucide-react";
import {
  ACCESSORIES, Avatar, createCampus, DEFAULT_LOOK, ghibliTheme, HAIR_STYLES, isoTheme, TOP_COLORS,
  type Accessory, type AvatarLook, type CampusHandle, type CampusSnapshot, type CampusTheme, type HairStyle,
} from "@/features/campus";
import { BOTS, QUIZ, SLIDES, TEXT, WORLD } from "@/features/campus/demo";

/**
 * Dev-only campus prototypes (/dev/campus/ghibli, /dev/campus/iso): the same campus in two looks, with bots and
 * a local quiz so the operator can choose a direction before the realtime service exists. Copy stays inline here,
 * as in the other dev pages; the real screen moves it to i18n.
 */

const HAIR_LABEL: Record<HairStyle, string> = { short: "Ngắn", bob: "Bob", long: "Dài", bun: "Búi", curly: "Xoăn", spiky: "Dựng", buzz: "Húi cua" };
// the everyday accessories only: seasonal ones are unlocked on the real campus
const ACCESSORY_LABEL: Partial<Record<Accessory, string>> = { none: "Không", cap: "Mũ lưỡi trai", beanie: "Mũ len", glasses: "Kính", headphones: "Tai nghe", sprout: "Mầm cây" };
const SPOT_LABEL: Record<CampusSnapshot["spot"], string> = { plaza: "Quảng trường", zone: "Khu của cô Lan", arena: "Đấu trường quiz", lecture: "Giảng đường", study: "Góc học nhóm" };
const EMOTES = ["👋", "🎉", "👏", "❓"];
/** Activity cards: under the location chip on a phone (the stick owns the bottom), bottom right on a wide screen. */
const CARD = "absolute inset-x-4 top-20 px-4 py-3 sm:inset-x-auto sm:top-auto sm:bottom-24 sm:right-4";
const PAD_BG = ["bg-[#ec6a5c]", "bg-[#4f8fe8]", "bg-[#f4b942]", "bg-[#55b86a]"];

type Variant = "ghibli" | "iso";

export function GhibliProto() {
  return <CampusProto variant="ghibli" />;
}

export function IsoProto() {
  return <CampusProto variant="iso" />;
}

function CampusProto({ variant }: { variant: Variant }) {
  const theme = useMemo(() => (variant === "ghibli" ? ghibliTheme() : isoTheme()), [variant]);
  const [me, setMe] = useState<{ name: string; look: AvatarLook } | null>(null);

  useEffect(() => {
    document.title = `Campus · ${variant === "ghibli" ? "Ghibli 3D" : "Isometric"} | Cinx`;
  }, [variant]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink font-learn text-fg">
      {me ? <Play key={variant} theme={theme} me={me} variant={variant} /> : <Pick theme={theme} variant={variant} onEnter={setMe} />}
    </div>
  );
}

function StyleSwitch({ variant }: { variant: Variant }) {
  const item = (v: Variant, label: string) => (
    <Link
      to={`/dev/campus/${v}`}
      aria-current={v === variant ? "page" : undefined}
      className="rounded-full px-3 py-1.5 text-sm font-semibold text-fg-muted transition-colors hover:text-fg aria-[current=page]:bg-ink aria-[current=page]:text-on-brand"
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Phong cách" className="flex gap-1 rounded-full bg-surface/90 p-1 shadow-md backdrop-blur">
      {item("ghibli", "Ghibli 3D")}
      {item("iso", "Isometric")}
    </nav>
  );
}

// ---- choosing an avatar -------------------------------------------------------------------------------------------

function AvatarPreview({ theme, look, name }: { theme: CampusTheme; look: AvatarLook; name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(240, 240);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(theme.hemi.sky, theme.hemi.ground, 1.4));
    const sun = new THREE.DirectionalLight("#ffffff", 2.4);
    sun.position.set(3, 5, 4);
    scene.add(sun);
    const avatar = new Avatar(theme, name.trim() || "Bạn", look);
    scene.add(avatar.root);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.18, 24), theme.material(theme.colors.grass));
    base.position.y = -0.09;
    scene.add(base);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 1.9, 5.2);
    camera.lookAt(0, 1.0, 0);
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const dt = clock.getDelta();
      avatar.root.rotation.y += dt * 0.9;
      // beyond name range: the name field beside it already shows the name
      avatar.update(dt, 25);
      renderer.render(scene, camera);
    });
    return () => {
      renderer.setAnimationLoop(null);
      avatar.dispose();
      base.geometry.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [theme, look, name]);
  return <div ref={ref} className="size-60" aria-hidden />;
}

function Pick({ theme, variant, onEnter }: { theme: CampusTheme; variant: Variant; onEnter: (me: { name: string; look: AvatarLook }) => void }) {
  const [name, setName] = useState("Nolan");
  const [look, setLook] = useState<AvatarLook>(DEFAULT_LOOK);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onEnter({ name: name.trim() || "Bạn", look });
  };
  const chip = "rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors aria-pressed:border-brand aria-pressed:bg-brand-subtle aria-pressed:text-brand border-line text-fg-muted hover:border-line-strong";

  return (
    <div
      className="flex h-full items-start justify-center overflow-y-auto p-4 pt-18 md:items-center md:pt-4"
      style={{ background: variant === "ghibli" ? "linear-gradient(180deg,#3f97d8 0%,#bfe9ec 55%,#a5d65a 100%)" : "linear-gradient(160deg,#dde6f3 0%,#c9d8ee 100%)" }}
    >
      <div className="absolute right-4 top-4"><StyleSwitch variant={variant} /></div>
      <form onSubmit={submit} className="grid w-full max-w-3xl gap-6 rounded-xl bg-surface p-6 shadow-lg md:grid-cols-[240px_1fr]">
        <div className="flex flex-col items-center gap-2">
          <div className="rounded-lg bg-soft"><AvatarPreview theme={theme} look={look} name={name} /></div>
          <p className="text-xs text-fg-subtle">Nhân vật xoay để bạn xem mọi phía</p>
        </div>
        <div className="flex flex-col gap-5">
          <div>
            <p className="text-sm font-semibold text-brand">Campus Cinx · bản thử {variant === "ghibli" ? "Ghibli 3D" : "Isometric"}</p>
            <h1 className="mt-1 text-3xl font-extrabold">Chọn nhân vật của bạn</h1>
            <p className="mt-1 text-base text-fg-muted">Gặp bạn học ở Quảng trường, rồi qua cổng phía bắc vào khu của giảng viên để thi quiz, nghe giảng và học nhóm.</p>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Tên hiển thị
            <input value={name} maxLength={18} onChange={(e) => setName(e.target.value)} className="rounded-ctl border border-line-strong px-3 py-2 text-base font-normal outline-none focus:border-brand" />
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">Kiểu tóc</legend>
            <div className="flex flex-wrap gap-2">
              {HAIR_STYLES.map((s) => (
                <button key={s} type="button" aria-pressed={look.hair === s} onClick={() => setLook({ ...look, hair: s })} className={chip}>{HAIR_LABEL[s]}</button>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">Màu áo</legend>
            <div className="flex flex-wrap gap-2">
              {TOP_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Màu ${c}`}
                  aria-pressed={look.top === c}
                  onClick={() => setLook({ ...look, top: c })}
                  className="size-9 rounded-full border-2 border-surface shadow-sm ring-2 ring-transparent transition-transform hover:scale-110 aria-pressed:ring-brand"
                  style={{ background: c }}
                />
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">Phụ kiện</legend>
            <div className="flex flex-wrap gap-2">
              {ACCESSORIES.map((h) => (
                <button key={h} type="button" aria-pressed={look.accessory === h} onClick={() => setLook({ ...look, accessory: h })} className={chip}>{ACCESSORY_LABEL[h]}</button>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="mt-1 self-start rounded-ctl bg-brand px-5 py-2.5 text-lg font-bold text-on-brand shadow-sm transition-colors hover:bg-brand-hover">
            Vào Quảng trường
          </button>
        </div>
      </form>
    </div>
  );
}

// ---- in the campus ------------------------------------------------------------------------------------------------

function Play({ theme, me, variant }: { theme: CampusTheme; me: { name: string; look: AvatarLook }; variant: Variant }) {
  const stage = useRef<HTMLDivElement>(null);
  const handle = useRef<CampusHandle | null>(null);
  const chat = useRef<HTMLInputElement>(null);
  const [snap, setSnap] = useState<CampusSnapshot | null>(null);
  const [message, setMessage] = useState("");
  // the key list helps at a keyboard; a touch screen has the stick instead
  const [help, setHelp] = useState(() => !window.matchMedia("(pointer: coarse)").matches);

  useEffect(() => {
    const h = createCampus(stage.current!, { theme, me, world: WORLD, text: TEXT, bots: BOTS, quiz: QUIZ, slides: SLIDES, onSnapshot: (next) => {
      setSnap(next);
      // lets a Playwright walk read where the avatar is
      (window as Window & { __campus?: CampusSnapshot }).__campus = next;
    } });
    handle.current = h;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && document.activeElement !== chat.current) {
        e.preventDefault();
        chat.current?.focus();
      }
      if (e.key === "Escape") chat.current?.blur();
    };
    window.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => setHelp(false), 9000);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
      h.dispose();
      handle.current = null;
    };
  }, [theme, me]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    handle.current?.say(message);
    setMessage("");
    chat.current?.blur();
  };

  const s = snap;
  const glass = "rounded-lg bg-surface/90 shadow-md backdrop-blur";

  return (
    <>
      <div ref={stage} className="absolute inset-0" />

      {/* where am I */}
      <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-2">
        <div className={`${glass} pointer-events-auto flex items-center gap-3 px-4 py-2.5`}>
          <MapPin className="size-5 text-brand" aria-hidden />
          <div>
            <p className="text-base font-bold leading-tight">{s?.area === "plaza" ? `Quảng trường · Kênh #${s.channel}` : "Khu của cô Lan"}</p>
            <p className="flex items-center gap-1.5 text-xs text-fg-muted">
              <span className="size-2 rounded-full bg-ok" />
              {s ? `${s.online}/${s.capacity} người đang ở đây` : "Đang kết nối…"}
              {s && s.area === "zone" && s.spot !== "zone" && <> · {SPOT_LABEL[s.spot]}</>}
            </p>
          </div>
        </div>
        {s && s.nearby.length > 0 && (
          <div className={`${glass} hidden w-56 px-4 py-3 sm:block`}>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-fg-subtle"><Users className="size-3.5" aria-hidden />Gần bạn · nghe được chat</p>
            <ul className="flex flex-col gap-1.5">
              {s.nearby.slice(0, 5).map((n) => (
                <li key={n.name} className="flex items-center gap-2 text-sm font-medium">
                  <span className="size-3 rounded-full ring-2 ring-surface" style={{ background: n.color }} />{n.name}
                </li>
              ))}
              {s.nearby.length > 5 && <li className="text-xs text-fg-subtle">và {s.nearby.length - 5} người khác</li>}
            </ul>
          </div>
        )}
      </div>

      <div className="absolute right-4 top-4 flex items-center gap-2">
        <div className="hidden sm:block"><StyleSwitch variant={variant} /></div>
        <button type="button" aria-pressed={help} onClick={() => setHelp(!help)} className={`${glass} grid size-10 place-items-center rounded-full text-fg-muted hover:text-fg`} aria-label="Phím điều khiển">
          <Keyboard className="size-5" aria-hidden />
        </button>
      </div>
      {help && (
        <div className={`${glass} absolute right-4 top-18 w-72 px-4 py-3 text-sm`}>
          <p className="mb-2 font-bold">Điều khiển</p>
          <ul className="flex flex-col gap-1 text-fg-muted">
            <li><b className="text-fg">WASD / mũi tên</b> đi lại{variant === "iso" ? ", hoặc bấm vào nền để đi tới" : ", kéo chuột để xoay camera"}</li>
            <li><b className="text-fg">Lăn chuột</b> phóng to, thu nhỏ</li>
            <li><b className="text-fg">Enter</b> chat với người gần bạn</li>
            <li><b className="text-fg">1–4</b> biểu cảm · <b className="text-fg">E</b> ngồi · <b className="text-fg">H</b> giơ tay</li>
          </ul>
        </div>
      )}

      {/* a gate ahead */}
      {s?.gate && (
        <div className={`${glass} absolute inset-x-4 top-20 flex items-center gap-3 px-4 py-2.5 sm:inset-x-auto sm:left-1/2 sm:top-4 sm:-translate-x-1/2 ${s.gate.blocked ? "ring-2 ring-warn" : ""}`}>
          {s.gate.locked ? <Lock className="size-5 text-warn" aria-hidden /> : <span className="size-2.5 animate-pulse rounded-full bg-pop" />}
          <div>
            <p className="text-sm font-bold">{s.gate.label}</p>
            <p className="text-xs text-fg-muted">{s.gate.locked ? s.gate.sub : `${s.gate.sub} · đi qua cổng để vào`}</p>
          </div>
        </div>
      )}

      {/* what this spot offers */}
      {s?.spot === "arena" && <QuizCard s={s} glass={glass} />}
      {s?.spot === "lecture" && (
        <div className={`${glass} ${CARD} sm:w-80`}>
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-bad"><span className="size-2 animate-pulse rounded-full bg-bad" />Đang chiếu</p>
          <p className="mt-1 flex items-center gap-2 text-base font-bold"><Presentation className="size-4 text-fg-muted" aria-hidden />{s.lecture.title}</p>
          <p className="text-xs text-fg-muted">Slide {s.lecture.slide + 1}/{s.lecture.total} · {s.lecture.viewers} người đang ngồi xem</p>
          <div className="mt-3 flex gap-2">
            <ActionButton icon={<Armchair className="size-4" />} label={s.sitting ? "Đứng dậy" : "Ngồi xuống"} hint="E" disabled={!s.sitting && !s.canSit} onClick={() => handle.current?.toggleSit()} />
            <ActionButton icon={<Hand className="size-4" />} label={s.hand ? "Hạ tay" : "Giơ tay"} hint="H" active={s.hand} onClick={() => handle.current?.toggleHand()} />
          </div>
        </div>
      )}

      {/* chat and emotes */}
      <div className="absolute inset-x-4 bottom-4 flex flex-col items-center gap-2 sm:inset-x-auto sm:left-1/2 sm:w-160 sm:-translate-x-1/2 sm:flex-row">
        <div className={`${glass} flex gap-1 p-1.5`}>
          {EMOTES.map((e, i) => (
            <button key={e} type="button" onClick={() => handle.current?.emote(e)} title={`Phím ${i + 1}`} className="grid size-10 place-items-center rounded-md text-xl transition-transform hover:scale-110 hover:bg-soft">
              {e}
            </button>
          ))}
        </div>
        <form onSubmit={send} className={`${glass} flex w-full min-w-0 flex-1 items-center gap-2 py-1.5 pl-4 pr-1.5`}>
          <input
            ref={chat}
            value={message}
            maxLength={120}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Nhấn Enter để nói với người gần bạn…"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-fg-subtle"
          />
          <button type="submit" aria-label="Gửi" className="grid size-10 place-items-center rounded-md bg-brand text-on-brand hover:bg-brand-hover"><Send className="size-4" aria-hidden /></button>
        </form>
      </div>

      <Joystick onMove={(x, y) => handle.current?.setStick(x, y)} />

      {/* moving between rooms */}
      <div className={`pointer-events-none absolute inset-0 grid place-items-center bg-ink transition-opacity duration-300 ${s?.transition ? "opacity-100" : "opacity-0"}`}>
        <p className="text-xl font-bold text-on-brand">{s?.area === "plaza" ? "Đang vào Khu của cô Lan…" : "Đang về Quảng trường…"}</p>
      </div>
    </>
  );
}

function QuizCard({ s, glass }: { s: CampusSnapshot; glass: string }) {
  const q = s.quiz;
  const reveal = q.phase === "reveal";
  const right = reveal && q.myPad === q.answer;
  return (
    <div className={`${glass} ${CARD} sm:w-90`}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase text-fg-subtle">Câu {q.index + 1}/{q.total} · đứng vào ô để chọn</p>
        <p className={`text-lg font-extrabold tabular-nums ${reveal ? "text-ok" : q.left < 4 ? "text-bad" : "text-fg"}`}>{reveal ? "Đáp án" : `${Math.ceil(q.left)}s`}</p>
      </div>
      <p className="mt-1 text-base font-bold">{q.question}</p>
      <ul className="mt-2 grid grid-cols-2 gap-1.5">
        {q.options.map((o, i) => (
          <li
            key={o}
            className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold text-on-brand ${PAD_BG[i]} ${reveal && i !== q.answer ? "opacity-30" : ""} ${q.myPad === i ? "ring-2 ring-ink ring-offset-1" : ""}`}
          >
            <b>{"ABCD"[i]}</b><span className="truncate">{o}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-fg-muted">
        {q.myPad < 0 ? "Bạn chưa đứng vào ô nào" : reveal ? (right ? "Chính xác, +100 điểm" : "Chưa đúng, câu sau nhé") : `Bạn đang chọn ${"ABCD"[q.myPad]}`}
      </p>
      {q.leaderboard.length > 0 && (
        <div className="mt-3 border-t border-line pt-2">
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase text-fg-subtle"><Trophy className="size-3.5 text-star" aria-hidden />Bảng xếp hạng</p>
          <ol className="flex flex-col gap-0.5 text-sm">
            {q.leaderboard.map((r, i) => (
              <li key={r.name} className={`flex justify-between ${r.me ? "font-bold text-brand" : ""}`}><span>{i + 1}. {r.name}</span><span className="tabular-nums">{r.score}</span></li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function ActionButton({ icon, label, hint, onClick, disabled, active }: { icon: React.ReactNode; label: string; hint: string; onClick: () => void; disabled?: boolean; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className="flex items-center gap-2 rounded-ctl border border-line-strong bg-surface px-3 py-1.5 text-sm font-semibold hover:border-brand disabled:opacity-40 aria-pressed:border-warn aria-pressed:bg-warn-subtle"
    >
      {icon}{label}<kbd className="rounded-sm bg-soft px-1.5 text-xs text-fg-subtle">{hint}</kbd>
    </button>
  );
}

/** A thumb stick for touch screens; hidden where a mouse is the main pointer. */
function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const origin = useRef<{ x: number; y: number } | null>(null);
  const R = 46;
  const move = (cx: number, cy: number) => {
    if (!origin.current) return;
    let dx = cx - origin.current.x, dy = cy - origin.current.y;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R; }
    setKnob({ x: dx, y: dy });
    onMove(dx / R, -dy / R);
  };
  const end = () => {
    origin.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };
  return (
    <div
      className="absolute bottom-36 left-6 hidden size-32 touch-none rounded-full bg-surface/40 ring-2 ring-surface/60 backdrop-blur pointer-coarse:block"
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        origin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => move(e.clientX, e.clientY)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span className="absolute left-1/2 top-1/2 size-14 rounded-full bg-surface shadow-md" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
    </div>
  );
}
