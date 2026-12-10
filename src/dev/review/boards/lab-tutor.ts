import type { ReviewBoard, ReviewPair } from "../types";

const LEARNER = "/learning/c-react?lessonId=l12";
const ENV = "lab+lab-env";
const W = `${ENV}+le-w`;

const state = (title: string, extra: string, note?: string, current?: string): ReviewPair => ({
  title,
  path: LEARNER,
  persona: "learner",
  note,
  variants: [
    ...(current !== undefined ? [{ label: "Hiện tại (đợt D)", flags: `${ENV}${current}` }] : []),
    { label: "Không gian làm lab (đề xuất)", flags: `${W}${extra}` },
  ],
});

/** Phase E, learner side: one lab workspace built from an IDE's layout and a lab console's urgency (flow 2026-11-15-lab-e-tutor-loop). */
export const labTutorBoard: ReviewBoard = {
  id: "lab-tutor",
  flow: "claude-dev/2026-11-15-lab-e-tutor-loop",
  title: "Bài lab · không gian làm lab, gia sư CozX (vòng 2, học viên)",
  intro:
    "Một không gian làm lab kiểu IDE, có thêm sự gấp gáp của lab console. Thanh biểu tượng bên trái mở từng panel (Nhiệm vụ, Tệp, CozX, Lần nộp); nút « hoặc ⌘B thu vào bên trái, bấm biểu tượng để mở lại. Tệp và trang xem trước là các tab chung một hàng; chuột phải trên tab có menu như VS Code (Đóng, Đóng các tab khác, Đóng các tab bên phải, Đóng tất cả, Sao chép đường dẫn, Hiện trong cây tệp). Bảng dưới có TERMINAL quản lý như VS Code (＋ mở nhóm mới, chia đôi, thùng rác để đóng, danh sách terminal bên phải khi có từ 2, kéo một terminal vào vùng terminal để chia, chuột phải có menu), CỔNG, phóng to và thu gọn (⌘J). Thanh tiêu đề luôn có đồng hồ, Kết thúc phiên, Nộp bài; thanh trạng thái máy ở đáy; dải cảnh báo hết giờ trên máy. CozX là một panel bên, chỉ đọc đoạn học viên bôi đen.",
  pairs: [
    state("Máy đang chạy · panel Nhiệm vụ", "", "So với màn hiện tại: cùng nội dung, máy rộng hơn, tệp, trang web và terminal cùng lúc.", ""),
    state("Thu vào bên trái (« hoặc ⌘B)", "+le-side-off", "Chỉ còn thanh biểu tượng; bấm biểu tượng để mở lại."),
    state("Hai terminal chia đôi trong một nhóm", "+le-split", "Danh sách bên phải: ┌ bash 1, └ bash 2 cùng nhóm. Rê chuột hiện nút đóng; chuột phải: Chia đôi, Terminal mới, Đóng terminal."),
    state("Hai nhóm terminal", "+le-term2", "＋ mở một nhóm mới; bấm tên trong danh sách để chuyển. Kéo bash 2 vào vùng terminal để chia đôi với bash 1."),
    state("Thu bảng dưới (⌘J)", "+le-panel-off", "Bảng terminal còn một dòng tiêu đề; bấm ⌃ hoặc ⌘J để mở lại. Trình soạn chiếm hết chiều cao."),
    state("Trang xem trước là một tab", "+le-preview", "Trang web :80 nằm cùng hàng với server.js và default; mở API sách :3000 từ bảng CỔNG thì thành thêm một tab."),
    state("Bảng CỔNG", "+le-ports", "Như Ports của VS Code: dịch vụ, cổng, địa chỉ trong máy, Xem trước (mở thành tab), mở tab trình duyệt mới."),
    state("Bảng KẾT QUẢ sau khi nộp", "+le-result-low+le-results", "Như Problems của VS Code: điểm, nhiệm vụ trượt lên đầu kèm lời nhắn, số đỏ trên tab; bấm một dòng mở panel Nhiệm vụ, rê chuột có Hỏi CozX. Nộp xong bảng tự chuyển sang KẾT QUẢ."),
    state("Bảng lệnh (⌘K)", "+le-palette", "Gõ để lọc (bỏ dấu cũng được): Nộp bài, Mở nhanh tệp, thu/mở panel, mở bảng kết quả, xem trước từng cổng, Hỏi CozX, Toàn màn hình, Phím tắt."),
    state("Mở nhanh tệp (⌘P)", "+le-quick", "Mọi tệp trong thư mục làm bài, kèm thư mục chứa; Enter mở thành tab."),
    state("Toàn màn hình (⌘⇧F)", "+le-full", "Ẩn header của player, không gian làm lab chiếm trọn cửa sổ; Esc hoặc ⌘⇧F để thoát."),
    state("Bảng phím tắt (?)", "+le-keys", "Mở bằng phím ? hoặc nút ⌨ ? ở thanh trạng thái."),
    state("Bôi đen lỗi → Hỏi CozX", "+le-ask+le-excerpt+assistant", "Nút hiện trên đoạn chọn (⌘I); panel CozX mở với đoạn trích trong khung hỏi."),
    state("Trả lời của gia sư", "+assistant+assistant-thread+lab-tutor-thread", "Giải thích nghĩa lỗi, chỉ bài 04:12, kết bằng câu hỏi gợi mở; từ chối viết cấu hình hộ."),
    state("Còn 8 phút", "+le-warn", "Dải cảnh báo trên máy và đồng hồ đổi màu.", "+le-warn"),
    state("Nộp xong 1/4", "+le-result-low", "Thẻ trượt có Hỏi CozX.", "+le-result-low"),
    state("Chưa có phiên", "+le-start", undefined, "+le-start"),
  ],
};
