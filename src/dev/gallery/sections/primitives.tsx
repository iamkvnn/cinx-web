import { Link } from "react-router";
import { ArrowRight, BookOpen, Download, GraduationCap, Plus, Search, Star, Trash2, Users } from "lucide-react";
import { FullPageSpinner } from "@/shared/components/FullPageSpinner";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { Image } from "@/shared/ui/Image";
import { Markdown } from "@/shared/ui/Markdown";
import { btn, chip, ctl, field, label as labelClass, panel, type ButtonVariant } from "@/features/instructor/ui/classes";
import { card as planCard, eyebrow, ghostButton, primaryButton, textButton } from "@/features/plans/components/plans-ui";
import { COLOR_TOKENS, contrast, LONG_TITLE, LONG_URL, LONG_WORD, MARKDOWN_SAMPLE, type Token } from "../mocks/primitives";
import { ConfirmDemo, DropdownDemo, PopoverDemo, ToastDemo } from "../mocks/primitives-demos";
import type { GallerySection } from "../types";

const GROUP = "Dùng chung" as const;
const row = "flex flex-wrap items-center gap-3";

const LEARNER_TOKENS = new Set(["canvas", "surface", "soft", "line", "line-strong", "fg", "fg-muted", "fg-subtle", "brand", "brand-hover", "brand-subtle", "brand-depth", "on-brand", "pop", "pop-subtle", "pop-depth", "on-pop", "ink", "ok", "ok-subtle", "ok-strong", "bad", "bad-strong", "bad-subtle", "warn", "warn-subtle", "warn-strong", "star", "ink-depth", "ai", "ai-subtle", "scrim"]);

function swatchGrid(tokens: Token[]) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
      {tokens.map((t) => {
        const white = contrast(t.value, "#ffffff");
        const ink = contrast(t.value, "#14132b");
        const onText = white !== null && ink !== null && white > ink ? "#ffffff" : "#14132b";
        const best = white !== null && ink !== null ? Math.max(white, ink) : null;
        return (
          <div key={t.name} className="overflow-hidden rounded-lg bg-surface shadow-[0_0_0_1px_var(--color-line)]">
            <div className="flex h-14 items-end p-2 text-xs font-bold" style={{ background: `var(--color-${t.name}, ${t.value})`, color: onText }}>
              Học lập trình
            </div>
            <div className="grid gap-0.5 p-2">
              <code className="truncate font-code text-[11px] font-semibold text-fg">{t.name}</code>
              <code className="truncate font-code text-[11px] text-fg-muted">{t.value}</code>
              <span className="text-[11px] text-fg-muted">{best === null ? "tham chiếu biến" : `chữ ${onText === "#ffffff" ? "trắng" : "fg"} ${best.toFixed(1)}:1${best < 4.5 ? " ⚠" : ""}`}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const BTN_VARIANTS = ["primary", "tactile", "secondary", "soft", "ghost", "ok", "danger", "dangerSoft", "link"] as const;
const STUDIO_VARIANTS: ButtonVariant[] = ["primary", "ok", "ghost", "soft", "bad", "badSolid", "plain"];

const tokenSection: GallerySection = {
  id: "tokens",
  title: "Token & kiểu chữ",
  group: GROUP,
  specimens: [
    { name: "Bảng màu Chàm (learner và studio)", source: "src/styles/globals.css", note: "Swatch đọc thẳng từ khối @theme; tỉ lệ là chữ tốt nhất (trắng hoặc fg) trên nền đó.", render: () => swatchGrid(COLOR_TOKENS.filter((t) => LEARNER_TOKENS.has(t.name))) },
    {
      name: "Thang chữ toàn cục h1–h6, p",
      source: "src/styles/globals.css",
      surface: "surface",
      note: "Chỉ h1, h2, p có style base; h3–h6 rơi về preflight (cỡ chữ thân).",
      render: () => (
        <div className="grid gap-3">
          <h1>H1 · Học lập trình cùng Cinx</h1>
          <h2>H2 · Khoá học nổi bật tuần này</h2>
          <h3>H3 · Bài 3: Biến và kiểu dữ liệu</h3>
          <h4>H4 · Mục tiêu bài học</h4>
          <h5>H5 · Ghi chú</h5>
          <h6>H6 · Chú thích nhỏ</h6>
          <p>p · Đoạn văn mặc định của ứng dụng: mô tả khoá học, hướng dẫn và nội dung thường.</p>
        </div>
      ),
    },
    {
      name: "Chữ learner (font-learn): thân, meta, nhãn, mono",
      source: "src/styles/globals.css",
      surface: "surface",
      render: () => (
        <div className="grid gap-3 font-learn text-fg">
          <p className="text-[28px] font-extrabold leading-tight">Tiêu đề trang 28 · Khoá học của tôi</p>
          <p className="text-lg font-bold">Tiêu đề thẻ 18 · React căn bản cho người mới</p>
          <p className="text-[15px] font-medium leading-relaxed">Thân 15 · Bạn đã hoàn thành 12/40 bài học, tiếp tục để giữ chuỗi ngày học.</p>
          <p className="text-[13px] font-semibold text-fg-muted">Meta 13 · 12 bài · 3 giờ 20 phút · Cập nhật 13/10/2026</p>
          <p className="text-xs text-fg-subtle">Meta nhỏ 12 · fg-subtle</p>
          <span className={labelClass}>Nhãn mục · uppercase</span>
          <span className={eyebrow}>EYEBROW · GÓI HỌC</span>
          <code className="font-code text-[13px]">font-code · const khoaHoc = await layKhoaHoc(id);</code>
          <p className="text-[15px] font-medium">Rất dài: {LONG_WORD}</p>
        </div>
      ),
    },
    {
      name: "Bo góc",
      source: "src/styles/globals.css",
      render: () => (
        <div className={row}>
          {["rounded-sm", "rounded-md", "rounded-lg", "rounded-xl", "rounded-[11px]", "rounded-[14px]", "rounded-2xl", "rounded-[20px]", "rounded-full"].map((r) => (
            <div key={r} className={cn("grid size-24 place-items-center bg-surface text-center font-code text-[11px] text-fg shadow-[0_0_0_1px_var(--color-line-strong)]", r)}>{r}</div>
          ))}
        </div>
      ),
    },
    {
      name: "Bóng đổ",
      source: "src/styles/globals.css",
      note: "Gồm cạnh tactile và viền hairline dùng thay border.",
      render: () => (
        <div className="flex flex-wrap gap-5 p-2">
          {[
            ["shadow-xs", "shadow-xs"],
            ["shadow-sm", "shadow-sm"],
            ["shadow-md", "shadow-md"],
            ["shadow-lg", "shadow-lg"],
            ["shadow-2xl", "shadow-2xl"],
            ["hairline", "shadow-[0_0_0_1px_var(--color-line)]"],
            ["plans card", "shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]"],
            ["tactile", "tactile bg-brand text-on-brand"],
          ].map(([name, cls]) => (
            <div key={name} className={cn("grid h-20 w-28 place-items-center rounded-xl bg-surface font-code text-[11px] text-fg", cls)}>{name}</div>
          ))}
        </div>
      ),
    },
    {
      name: "Vòng focus (mẫu tĩnh)",
      source: "src/shared/ui/Button.tsx",
      note: "Lớp ring áp sẵn để xem, không gọi focus() khi tải trang.",
      render: () => (
        <div className={row}>
          <Button className="ring-2 ring-brand/40 ring-offset-2">Button (ring brand/40)</Button>
          <Button variant="tactile" className="ring-2 ring-brand/30 ring-offset-2">Tactile (ring brand/30)</Button>
          <button type="button" className={cn(btn("primary"), "ring-[3px] ring-brand/30")}>btn() ring 3px</button>
          <input aria-label="Ô nhập đang focus" className="h-10 rounded-lg border border-brand bg-surface px-3 text-sm text-fg ring-2 ring-brand/20" defaultValue="Ô nhập đang focus" />
        </div>
      ),
    },
  ],
};

const buttonSection: GallerySection = {
  id: "button",
  title: "Button",
  group: GROUP,
  specimens: [
    { name: "Tất cả variant", source: "src/shared/ui/Button.tsx", surface: "surface", render: () => <div className={row}>{BTN_VARIANTS.map((v) => <Button key={v} variant={v}>{v}</Button>)}</div> },
    { name: "Variant trên nền ink", source: "src/shared/ui/Button.tsx", surface: "ink", note: "Tactile trên nền ink.", render: () => <div className={row}>{BTN_VARIANTS.map((v) => <Button key={v} variant={v}>{v}</Button>)}</div> },
    { name: "Kích thước sm · md · lg · icon", source: "src/shared/ui/Button.tsx", render: () => <div className={row}><Button size="sm">Nhỏ</Button><Button size="md">Vừa</Button><Button size="lg">Lớn</Button><Button size="icon" aria-label="Thêm bài học"><Plus className="size-4" /></Button><Button size="icon" variant="secondary" aria-label="Tìm kiếm"><Search className="size-4" /></Button></div> },
    { name: "Disabled", source: "src/shared/ui/Button.tsx", render: () => <div className={row}>{BTN_VARIANTS.map((v) => <Button key={v} variant={v} disabled>{v}</Button>)}</div> },
    { name: "Loading", source: "src/shared/ui/Button.tsx", note: "loading thêm spinner và tắt nút.", render: () => <div className={row}><Button loading>Đang lưu…</Button><Button variant="secondary" loading>Đang tải</Button><Button variant="tactile" loading>Đang ghi danh</Button><Button size="sm" variant="danger" loading>Đang xoá</Button></div> },
    { name: "Có icon", source: "src/shared/ui/Button.tsx", render: () => <div className={row}><Button><Plus className="size-4" />Tạo khoá học</Button><Button variant="secondary"><Download className="size-4" />Tải chứng chỉ</Button><Button variant="tactile">Học tiếp<ArrowRight className="size-4" /></Button><Button variant="danger"><Trash2 className="size-4" />Xoá</Button></div> },
    { name: "asChild (Link)", source: "src/shared/ui/Button.tsx", render: () => <div className={row}><Button asChild><Link to="/dev/components#button">Xem khoá học</Link></Button><Button asChild variant="soft"><Link to="/dev/components#button">Lộ trình học</Link></Button></div> },
    { name: "Nhãn dài, chữ không khoảng trắng", source: "src/shared/ui/Button.tsx", note: "whitespace-nowrap: nhãn dài đẩy tràn khung chứa hẹp.", render: () => <div className="grid max-w-xs gap-3"><Button>{LONG_TITLE}</Button><Button variant="secondary">{LONG_WORD}</Button><Button variant="tactile" className="w-full">Ghi danh ngay</Button></div> },
    { name: "Prop content thay children", source: "src/shared/ui/Button.tsx", render: () => <Button content="Ghi danh khoá học" variant="secondary" /> },
  ],
};

const recipeSection: GallerySection = {
  id: "class-recipes",
  title: "Công thức class (tactile, btn(), plans-ui)",
  group: GROUP,
  specimens: [
    {
      name: "tactile (brand, pop, disabled)",
      source: "src/styles/globals.css",
      note: "Bấm giữ để thấy nút lún 3px.",
      render: () => (
        <div className={row}>
          <button type="button" className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">Học tiếp<ArrowRight className="size-4" /></button>
          <button type="button" className="tactile inline-flex h-12 items-center gap-2 rounded-[14px] bg-pop px-5 text-[15px] font-extrabold text-on-pop [--depth:var(--color-pop-depth)]">Thanh toán 199.000 ₫</button>
          <button type="button" disabled className="tactile inline-flex h-11 items-center rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand disabled:opacity-60">Đang xử lý</button>
        </div>
      ),
    },
    { name: "btn() md: mọi variant", source: "src/features/instructor/ui/classes.ts", surface: "surface", render: () => <div className={row}>{STUDIO_VARIANTS.map((v) => <button key={v} type="button" className={btn(v)}><BookOpen />{v}</button>)}</div> },
    { name: "btn() sm: mọi variant", source: "src/features/instructor/ui/classes.ts", surface: "surface", render: () => <div className={row}>{STUDIO_VARIANTS.map((v) => <button key={v} type="button" className={btn(v, "sm")}>{v}</button>)}</div> },
    { name: "btn() disabled", source: "src/features/instructor/ui/classes.ts", surface: "surface", render: () => <div className={row}>{STUDIO_VARIANTS.map((v) => <button key={v} type="button" disabled className={btn(v)}>{v}</button>)}</div> },
    { name: "btn() nhãn dài trong khung hẹp", source: "src/features/instructor/ui/classes.ts", note: "shrink-0 + nowrap: không co lại.", render: () => <div className="flex max-w-xs gap-2"><button type="button" className={btn("primary")}>{LONG_TITLE}</button></div> },
    {
      name: "ctl, chip, field, panel, label",
      source: "src/features/instructor/ui/classes.ts",
      render: () => (
        <div className={cn(panel, "grid gap-4 p-4")}>
          <span className={labelClass}>Bộ lọc</span>
          <div className={row}>
            <button type="button" className={ctl}><GraduationCap />Tất cả khoá học</button>
            <button type="button" className={ctl}><Users />30 ngày qua</button>
          </div>
          <div className={row}>
            <button type="button" aria-pressed className={chip(true)}><Star />Đã ghim</button>
            <button type="button" className={chip()}>Câu hỏi</button>
            <button type="button" className={chip()}>Bài nộp</button>
          </div>
          <textarea aria-label="Câu trả lời" className={field} rows={3} placeholder="Nhập câu trả lời cho học viên…" />
          <textarea aria-label="Câu trả lời dài" className={field} rows={2} defaultValue={LONG_WORD} />
        </div>
      ),
    },
    {
      name: "plans-ui: primary · ghost · text",
      source: "src/features/plans/components/plans-ui.ts",
      render: () => (
        <div className={cn(planCard, "grid max-w-sm gap-3 p-5")}>
          <span className={eyebrow}>GÓI NĂM</span>
          <a href="#class-recipes" className={primaryButton}>Nâng cấp ngay</a>
          <a href="#class-recipes" className={ghostButton}>So sánh các gói</a>
          <a href="#class-recipes" className={textButton}>Huỷ gia hạn</a>
        </div>
      ),
    },
    {
      name: "plans-ui: aria-disabled",
      source: "src/features/plans/components/plans-ui.ts",
      render: () => (
        <div className={cn(planCard, "grid max-w-sm gap-3 p-5")}>
          <a href="#class-recipes" aria-disabled="true" className={primaryButton}>Gói hiện tại</a>
          <a href="#class-recipes" aria-disabled="true" className={ghostButton}>Đang xử lý</a>
          <a href="#class-recipes" aria-disabled="true" className={textButton}>Không khả dụng</a>
        </div>
      ),
    },
    {
      name: "pb-fab",
      source: "src/styles/globals.css",
      note: "Vùng gạch là khoảng chừa cho nút trợ lý nổi (--fab-clearance).",
      render: () => (
        <div className="pb-fab rounded-lg bg-[repeating-linear-gradient(45deg,var(--color-soft)_0_6px,transparent_6px_12px)] shadow-[0_0_0_1px_var(--color-line)]">
          <div className="bg-surface p-4 text-sm text-fg">Hàng cuối của trang · Chân trang learner</div>
        </div>
      ),
    },
    {
      name: "quiet-scroll (nghỉ · đang cuộn)",
      source: "src/styles/globals.css",
      render: () => (
        <div className="grid grid-cols-2 gap-3">
          {["", "is-scrolling"].map((state) => (
            <div key={state || "idle"} className={cn("quiet-scroll h-32 overflow-y-auto rounded-lg bg-surface p-3 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)]", state)}>
              {Array.from({ length: 12 }, (_, i) => <div key={i} className="py-1">Danh mục {i + 1} · Lập trình</div>)}
            </div>
          ))}
        </div>
      ),
    },
  ],
};

const overlaySection: GallerySection = {
  id: "menus",
  title: "DropdownMenu & Popover",
  group: GROUP,
  specimens: [
    { name: "DropdownMenu đóng", source: "src/shared/ui/DropdownMenu.tsx", note: "Bấm để mở: mục thường, checkbox, menu con, disabled, chữ dài, nguy hiểm.", render: () => <DropdownDemo /> },
    { name: "DropdownMenu mở sẵn", source: "src/shared/ui/DropdownMenu.tsx", note: "defaultOpen + modal={false}; menu nằm trong portal nên Audit không đo được nó.", render: () => <div className="h-[380px]"><DropdownDemo open /></div> },
    { name: "Popover đóng", source: "src/shared/ui/Popover.tsx", render: () => <PopoverDemo /> },
    { name: "Popover mở sẵn", source: "src/shared/ui/Popover.tsx", note: "Portal: nằm ngoài khung đo của Audit.", render: () => <div className="h-[200px]"><PopoverDemo open /></div> },
  ],
};

const contentSection: GallerySection = {
  id: "content",
  title: "Markdown & Image",
  group: GROUP,
  specimens: [
    { name: "Markdown đầy đủ", source: "src/shared/ui/Markdown.tsx", surface: "surface", note: "Bảng và liên kết không được hỗ trợ: hiện thành chữ thô.", render: () => <Markdown text={MARKDOWN_SAMPLE} /> },
    { name: "Markdown chữ không khoảng trắng", source: "src/shared/ui/Markdown.tsx", surface: "surface", render: () => <Markdown text={`**${LONG_WORD}**\n\n${LONG_URL}`} /> },
    { name: "Markdown rỗng", source: "src/shared/ui/Markdown.tsx", note: "text rỗng trả về null.", render: () => <Markdown text="" /> },
    { name: "Image", source: "src/shared/ui/Image.tsx", render: () => <Image src="/courses/course-08.png" alt="Ảnh bìa khoá học React" className="h-40 w-full max-w-xs rounded-xl object-cover" /> },
    { name: "Image fill", source: "src/shared/ui/Image.tsx", render: () => <div className="relative h-40 max-w-xs overflow-hidden rounded-xl"><Image fill src={{ src: "/courses/course-09.png" }} alt="Ảnh bìa khoá học Node.js" className="object-cover" priority /></div> },
    { name: "Image src hỏng", source: "src/shared/ui/Image.tsx", note: "Không có fallback: trình duyệt hiện icon ảnh vỡ + alt.", render: () => <Image src="/courses/khong-ton-tai.png" alt="Ảnh bìa bị lỗi" className="h-40 w-full max-w-xs rounded-xl bg-soft object-cover" /> },
    { name: "Image src hỏng, alt rỗng", source: "src/shared/ui/Image.tsx", render: () => <Image src="/courses/khong-ton-tai.png" className="h-24 w-40 rounded-xl bg-soft" /> },
  ],
};

const feedbackSection: GallerySection = {
  id: "feedback",
  title: "Toast, ConfirmModal, Spinner",
  group: GROUP,
  specimens: [
    { name: "ToastContainer", source: "src/shared/ui/shared/ToastContainer.tsx", note: "Đẩy toast qua toast-store; container gắn sẵn ở AppProviders (góc dưới phải).", render: () => <ToastDemo /> },
    { name: "ConfirmModal", source: "src/shared/ui/shared/ConfirmModal.tsx", note: "Mở qua confirm-store; modal gắn sẵn ở AppProviders.", render: () => <ConfirmDemo /> },
    {
      name: "FullPageSpinner có nhãn",
      source: "src/shared/components/FullPageSpinner.tsx",
      note: "Component dùng min-h-screen; khung 256px ghi đè min-height để xem được.",
      bleed: true,
      render: () => <div className="h-64 overflow-hidden [&>div]:h-full [&>div]:min-h-full"><FullPageSpinner label="Đang tải khoá học…" /></div>,
    },
    { name: "FullPageSpinner không nhãn", source: "src/shared/components/FullPageSpinner.tsx", bleed: true, render: () => <div className="h-40 overflow-hidden [&>div]:h-full [&>div]:min-h-full"><FullPageSpinner /></div> },
  ],
};

export const primitiveSections: GallerySection[] = [tokenSection, buttonSection, recipeSection, overlaySection, contentSection, feedbackSection];
