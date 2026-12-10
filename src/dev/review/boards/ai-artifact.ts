import type { ReviewBoard, ReviewPair } from "../types";

const LESSON = "/instructor/courses/c-db/edit?lesson=l-5-3";

const row = (title: string, variants: [string, string][], note?: string, path = LESSON): ReviewPair => ({
  title,
  path,
  persona: "instructor",
  note,
  variants: variants.map(([label, flags]) => ({ label, flags: flags || undefined })),
});

/** CozX's draft as an artifact beside its chat (flow 2026-11-24-ai-lesson-authoring, concept D), on the fixtures of the real endpoints and events. */
export const aiArtifactBoard: ReviewBoard = {
  id: "ai-artifact",
  flow: "claude-dev/2026-11-24-ai-lesson-authoring",
  title: "Bản nháp là artifact của CozX",
  intro:
    "Vòng 5, phương án D: bản nháp nằm trong CozX như Claude mở một tài liệu bên cạnh chat. Trong chat là thẻ bản nháp; bấm vào thì panel mở cạnh cột CozX, kéo mép trái để đổi độ rộng, hoặc bấm Mở rộng để che cả trình soạn lẫn chat; Thu hẹp gọi chat lại. Hai cách xem Xem thử / Kịch bản, menu phiên bản như lịch sử của artifact. Esc đóng panel. Dữ liệu là fixtures của API thật: hội thoại, bản nháp, phiên bản, bản dựng.",
  pairs: [
    row("D1 · CozX đang viết: thẻ trong chat, mở cạnh chat", [["Thẻ trong chat", "co-writing"], ["Mở cạnh chat", "co-writing+co-art-side"]], "Panel hiện từng cảnh khi CozX viết xong; dải cảnh còn lại là khung chờ."),
    row("D2 · Bản nháp xong", [["Thẻ (panel đóng)", "co-draft"], ["Cạnh chat · Xem thử", "co-draft+co-art-side"], ["Cạnh chat · Kịch bản", "co-draft+co-art-side+co-art-script"]], "Bấm \"Xem\" trên thẻ \"Đã viết lại cảnh 3\" mở panel đúng cảnh đó."),
    row("D3 · Kéo rộng và mở rộng", [["Mặc định 640px", "co-draft+co-art-side"], ["Mở rộng, che cả chat", "co-draft+co-art-wide"]], "Kéo mép trái panel để đổi độ rộng (bấm đúp: về mặc định); kéo khe giữa panel và chat để đổi độ rộng chat. Mở rộng như Claude: panel che cả trình soạn lẫn chat; Thu hẹp đưa panel về 640px, chat hiện lại."),
    row("D4 · Phiên bản, xin phép, thu gọn", [["Xem phiên bản 1", "co-draft+co-art-side+co-art-v1"], ["Xin phép dựng", "co-permit+co-art-side"], ["Cột CozX thu gọn", "co-draft+co-art-side+co-rail"]]),
  ],
};
