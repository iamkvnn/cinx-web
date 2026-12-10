import type { ReviewBoard, ReviewPair } from "../types";

const STUDIO = "/instructor/courses/c-db/edit?lesson=l-6-2";
const BASE = "lab-studio+lab-project-studio+sp-c";

/** One state of concept C beside the current CODE screen (or alone), on the open workspace. */
const state = (title: string, flags: string, note?: string): ReviewPair => ({
  title,
  path: STUDIO,
  persona: "instructor",
  note,
  variants: [{ label: "C · Project", flags: `${BASE}${flags}+open-lab` }],
});

/** PROJECT lab editor in the Studio, concept C (flow 2026-11-15-lab-c-project): SP1 and SP2 merged after round 1. */
export const labProjectStudioBoard: ReviewBoard = {
  id: "lab-project-studio",
  flow: "claude-dev/2026-11-15-lab-c-project",
  title: "Soạn bài lab PROJECT trong Studio (C)",
  intro:
    "Màn đã dựng: trình soạn chọn theo kiểu của bài (draft.kind = PROJECT), không cần cờ. Bài \"Lab: API tra cứu sách theo mã\" (Node 22 · Express API · Vitest): 8 tệp, 10 test (4 mẫu, 6 ẩn), v1 đã phát hành cho 38 học viên. Hai tab \"Đề bài & cài đặt\" và \"Project\"; Project là cây thư mục thường, một trình soạn có thanh tab cố định, và một panel dưới (Kết quả kiểm · Log build) gập sẵn. Không còn danh sách test: test là các tệp unit test, chip \"6/6\" cạnh tệp cho biết lời giải qua bao nhiêu.",
  pairs: [
    {
      title: "Xưởng mở: S3 hiện tại và C",
      path: STUDIO,
      persona: "instructor",
      note: "Cột trái là bài CODE đã làm ở đợt A để so. Bấm chuột phải vào tệp hoặc thư mục trong cây để thử menu: dòng được chọn giữ viền thương hiệu và nền hover cho tới khi menu đóng (chuột phải vào chỗ trống thì viền cả cây); rê chuột lên tên tệp để xem đường dẫn đầy đủ. Vai trò đổi ở chip trên đầu trình soạn.",
      variants: [
        { label: "Hiện tại (CODE)", flags: "lab-studio+open-lab" },
        { label: "C · Project", flags: `${BASE}+open-lab` },
      ],
    },
    {
      title: "Lab chưa có: chọn kiểu, rồi chọn stack",
      path: STUDIO,
      persona: "instructor",
      note: "Bài LAB mới hỏi một lần: Code (giữ màn bắt đầu của đợt A, có CozX) hoặc Project. Chọn Project mở xưởng ở bước chọn stack; chọn một stack là tạo bài (POST {kind, stackId}), máy chủ điền cây tệp mẫu rồi trình soạn mở ra.",
      variants: [
        { label: "Hỏi kiểu bài", flags: `${BASE}+sp-kind` },
        { label: "Chọn stack", flags: `${BASE}+sp-new+open-lab` },
      ],
    },
    state("Đang kiểm", "+sp-checking", "Panel dưới vẫn gập; nút phát hành ngủ."),
    state("Kiểm trượt", "+sp-failed", "Panel tự mở: tóm tắt (mã khởi đầu qua hết test hiện dấu x đỏ vì là lỗi), hai lỗi (mỗi dòng nhảy tới tệp) và test trượt kèm thông báo."),
    state("Đã phát hành, không có gì mới", "+sp-released"),
    state("Nhiều tệp đang mở", "+sp-many-tabs", "Thanh tab cố định chiều cao, không thanh cuộn dọc, cuộn ngang bằng con lăn, mép mờ và menu ⌄ liệt kê mọi tab."),
    state("Toàn màn hình", "+sp-fullscreen", "Nút trên đầu hộp thoại hoặc ⌘⇧F; nhớ theo trình duyệt. Áp dụng cho cả xưởng CODE."),
    {
      title: "Trang bài (thẻ tổng quan)",
      path: STUDIO,
      persona: "instructor",
      note: "Dòng sự kiện: \"Node 22 · Express API · 8 tệp · 10 test (4 mẫu, 6 ẩn)\", kèm kết quả lời giải và mã khởi đầu.",
      variants: [
        { label: "Trang bài", flags: BASE },
        { label: "Trang bài, lab mới", flags: `${BASE}+sp-new` },
      ],
    },
    {
      title: "Vai trò theo đường dẫn (đề xuất, mặc định bật)",
      path: STUDIO,
      persona: "instructor",
      note: "Tệp mới tự nhận vai trò từ đường dẫn: tests/**/*.hidden.test.* và tests/hidden/** là Test ẩn; tests/** và *.test.* là Test mẫu; còn lại là Học viên sửa. Có thông báo \"Đặt vai trò Test ẩn theo đường dẫn\" kèm \"Đổi\". Thử: tạo tests/api.hidden.test.js.",
      variants: [{ label: "C · Project", flags: `${BASE}+open-lab` }],
    },
  ],
};
