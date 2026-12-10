import type { ReviewBoard } from "../types";

/** Applying to teach (flow 2026-12-09-instructor-apply): the chosen journey concept, state by state. */
export const teachBoard: ReviewBoard = {
  id: "teach",
  flow: "claude-dev/2026-12-09-instructor-apply",
  title: "Đăng ký làm giảng viên",
  intro: "Phương án A: khung đầu trang nêu ba bước, form bên trái, câu hỏi thường gặp bên phải. Bấm Mở riêng để điền thử.",
  pairs: [
    { title: "Gửi đơn", path: "/teach", persona: "learner", decision: "Chọn A (09/12)", variants: [{ label: "A · Hành trình", flags: "" }] },
    { title: "Đang chờ duyệt", path: "/teach", persona: "learner", variants: [{ label: "A", flags: "teach-pending" }] },
    { title: "Chưa được duyệt, gửi lại", path: "/teach", persona: "learner", variants: [{ label: "A", flags: "teach-rejected" }] },
    { title: "Khách chưa đăng nhập", path: "/teach", persona: "guest", variants: [{ label: "A", flags: "" }] },
  ],
};
