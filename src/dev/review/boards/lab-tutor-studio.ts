import type { ReviewBoard, ReviewPair } from "../types";

const STUDIO = "/instructor/courses/c-db/edit?lesson=l-6-2";
const BASE = "lab-studio+lab-env-studio";

const pair = (title: string, extra: string, note?: string, current = true): ReviewPair => ({
  title,
  path: STUDIO,
  persona: "instructor",
  note,
  variants: [
    ...(current ? [{ label: "Hiện tại (đợt D)", flags: `${BASE}${extra}` }] : []),
    { label: "Đề xuất (đợt E)", flags: `${BASE}+se-e${extra}` },
  ],
});

/** Phase E, Studio side: templates, the YAML package, preview ports, the tutor switch, the recipe's own app (flow 2026-11-15-lab-e-tutor-loop). */
export const labTutorStudioBoard: ReviewBoard = {
  id: "lab-tutor-studio",
  flow: "claude-dev/2026-11-15-lab-e-tutor-loop",
  title: "Bài lab · Studio: bài mẫu, gói YAML, môi trường, tệp, nhiệm vụ (đã duyệt, vòng 8)",
  intro:
    "Đã duyệt 2026-11-16. Bốn tab: Đề bài (giới thiệu, Phiên làm bài, Chấm điểm, CozX) · Môi trường (một trang có mục lục: loại máy, ảnh máy, gói, dịch vụ, cổng, script) · Tệp (cây và trình soạn của học viên, tải lên) · Nhiệm vụ. Máy thử là bảng dưới. Menu ⋯ xuất và nhập gói YAML; thư viện bài mẫu dưới chỗ chọn kiểu bài.",
  pairs: [
    pair("Chọn kiểu bài + bài mẫu", "+se-kind", "7 mẫu do cinx soạn (3 Máy Linux, 2 Project, 2 Code), lọc theo kiểu; Dùng mẫu tạo bản nháp cho bài này."),
    pair("Tab Đề bài", "+se-statement+open-lab", "Bốn tab, mỗi tab một việc: Đề bài · Môi trường · Tệp · Nhiệm vụ. Đề bài: soạn giới thiệu bên trái, xem như học viên bên phải; cuộn xuống là cấu hình cơ bản của bài: Phiên làm bài, Chấm điểm, CozX trong bài lab."),
    pair("Tab Môi trường (một trang, có mục lục)", "+open-lab+se-recipe", "Loại máy · Ảnh máy · Gói cài sẵn · Dịch vụ · Cổng xem trước · Script chuẩn bị. Mục lục bên trái (thu gọn được bằng «) nhảy tới mục mà chỉ cuộn khung này, sáng theo mục đang xem. Máy thử là một dòng ở đáy khi chưa mở."),
    pair("Tab Môi trường · popup chọn gói", "+open-lab+se-pkg-open", "Như chọn cấu hình EC2/GCP: tìm, lọc nhóm, mô tả từng gói, đánh dấu gói có sẵn.", false),
    pair("Tab Tệp (đúng cây tệp và trình soạn của học viên)", "+open-lab+se-recipe+se-tab-files", "Tệp mới, Thư mục mới, Đổi tên (F2), Xoá, Sao chép đường dẫn, lồng thư mục; Tải tệp lên và Tải cả thư mục lên ở chân cây, hoặc kéo thả vào cây. Công tắc Chạy được cho tệp đang mở.", false),
    pair("Tab Nhiệm vụ", "+open-lab+se-tab-tasks", "Danh sách nhiệm vụ chỉ ở tab này; bên phải soạn đề nhiệm vụ, gợi ý, script kiểm và script giải.", false),
    pair("Nhiệm vụ + máy thử đang chạy", "+open-lab+se-tab-tasks+se-machine", "Máy thử là bảng dưới (tối thiểu 260px, kéo để đổi chiều cao, ⌄ hoặc ⌘J để thu), dùng chung cho Máy, Tệp, Nhiệm vụ.", false),
    pair("Nhập gói YAML: xem trước thay đổi", "+se-import+open-lab", "Mở từ ⋯ › Nhập gói YAML…; bảng so bản nháp hiện tại với gói, dòng đổi được tô; Thay bản nháp không đụng bản đã phát hành.", false),
    pair("Nhập gói YAML: gói có lỗi", "+se-import-error+open-lab", "Gói không qua bộ kiểm của server (máy root khi gói Studio chưa có, gói apt không được phép): không nhập được, chỉ ra từng lỗi.", false),
  ],
};
