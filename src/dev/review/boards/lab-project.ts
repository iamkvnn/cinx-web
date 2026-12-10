import type { ReviewBoard, ReviewPair } from "../types";

const LEARNER = "/learning/c-react?lessonId=l8";
const BASE = "lab+lab-project+lp-c";

const row = (title: string, state: string, note?: string): ReviewPair => ({ title, path: LEARNER, persona: "learner", note, variants: [{ label: "Bài PROJECT", flags: `${BASE}${state}` }] });

/** PROJECT lab, learner screen as built: beside the CODE lab, then its states (flow 2026-11-15-lab-c-project). */
export const labProjectBoard: ReviewBoard = {
  id: "lab-project",
  flow: "claude-dev/2026-11-15-lab-c-project",
  title: "Bài lab PROJECT · màn học viên",
  intro:
    "Bài \"API tra cứu sách theo mã\" (Node 22 · Express, Vitest + supertest): học viên sửa src/routes/books.js, có thể tạo thêm tệp, bấm Chạy thử để xem 4 test mẫu (đang sai 2) hoặc Nộp bài để chấm thêm 6 test ẩn. Bài nộp chỉ trả điểm và trạng thái từng test mẫu, không kèm thông báo; chi tiết lỗi chỉ hiện ở Chạy thử. Thanh dọc bên trái đổi giữa Đề bài, Tệp, Gợi ý, Lần nộp; bảng Kết quả, Log build nằm dưới và gập sẵn (⌘J). Thử bấm chuột phải trong cây tệp, Shift+F10, F2, Delete.",
  pairs: [
    {
      title: "Mặc định: mới mở, bảng kết quả gập sẵn",
      path: LEARNER,
      persona: "learner",
      note: "Đề bài chọn sẵn ở thanh dọc; chấm xanh/đỏ trên tab Kết quả cho biết lần chạy gần nhất. Bấm một tab để mở đúng tab đó, bấm lại tab đang mở để gập.",
      variants: [{ label: "Bài CODE (phase A)", flags: "lab" }, { label: "Bài PROJECT", flags: BASE }],
    },
    row("Sau lần chạy thử: bảng Kết quả mở", "+lp-open", "Xếp hàng → Đang chạy → Xong, test theo tệp, thông báo lỗi dưới test sai; cây tệp có số test đạt trên tệp test."),
    row("Lần đầu mở", "+lp-fresh", "Chưa chạy gì: ba bước làm bài trong Đề bài, bảng kết quả gập."),
    row("Đang chạy", "+lp-running"),
    row("Lỗi build", "+lp-build", "Tự mở tab Log build ở bước lỗi; tệp lỗi có chấm đỏ."),
    row("Nộp xong, chưa đạt", "+lp-submit", "6,0/10: chỉ trạng thái từng test mẫu, không có thông báo lỗi."),
    row("Đã đạt", "+lp-pass", "10/10 và nút bài tiếp; học viên không xem được lời giải."),
    row("Hết lượt chạy tháng này", "+lp-quota"),
    row("Chưa phát hành", "+lp-unreleased", "Giảng viên chưa phát hành bài: thẻ \"Bài lab chưa mở\" như bài CODE."),
    row("Nhiều tệp đang mở (8 tab)", "+lp-many-tabs", "Dải tab cố định chiều cao, không thanh cuộn: lăn chuột cuộn ngang, mờ hai mép, nút ⌄ liệt kê mọi tệp."),
    {
      title: "Xem trước (React + Vite): khung bên phải, nút Mở rộng",
      path: LEARNER,
      persona: "learner",
      note: "Khung trình duyệt nằm nửa phải vùng soạn code, bật tắt từ thanh công cụ. Nút Mở rộng (⌘⇧E) cho khung choán cả bàn làm việc như bảng artifact của Claude web; bấm lại nút hoặc Esc để thu nhỏ.",
      variants: [
        { label: "Chia đôi (mặc định)", flags: `${BASE}+lp-react` },
        { label: "Đã mở rộng", flags: `${BASE}+lp-react+lp-preview-expanded` },
      ],
    },
  ],
};
