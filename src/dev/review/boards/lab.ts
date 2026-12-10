import type { ReviewBoard } from "../types";

const LEARNER = "/learning/c-react?lessonId=l8";
const STUDIO = "/instructor/courses/c-db/edit?lesson=l-6-2";

/** The coding lab as built (flow 2026-11-14-lab-a-code-io): both screens on fixtures in learning's shapes. */
export const labBoard: ReviewBoard = {
  id: "lab",
  flow: "claude-dev/2026-11-14-lab-a-code-io",
  title: "Bài lab (CODE) · màn học viên",
  intro:
    "Bài \"Gộp các ca học trùng giờ\" (Python, đã nộp 2 lần, điểm cao nhất 7/10, cần 8). Bấm Chạy thử hoặc Nộp bài: kết quả về sau vài giây (xếp hàng → đang chạy → xong). Trên điện thoại chỉ đọc đề và xem kết quả.",
  pairs: [
    {
      title: "Các trạng thái",
      path: LEARNER,
      persona: "learner",
      variants: [
        { label: "Đang làm dở", flags: "lab" },
        { label: "Lần đầu mở", flags: "lab+lab-fresh" },
        { label: "Đang chạy", flags: "lab+lab-open-running" },
        { label: "Nộp đạt", flags: "lab+lab-pass+lab-open-passed" },
        { label: "Chưa đạt, sai test mẫu", flags: "lab+lab-open-failed" },
        { label: "Lỗi biên dịch", flags: "lab+lab-compile+lab-open-compile" },
        { label: "Hết lượt chạy", flags: "lab+lab-quota" },
        { label: "Chưa phát hành", flags: "lab+lab-unreleased" },
      ],
    },
  ],
};

/** The Studio lab editor as built. */
export const labStudioBoard: ReviewBoard = {
  id: "lab-studio",
  flow: "claude-dev/2026-11-14-lab-a-code-io",
  title: "Soạn bài lab trong Studio",
  intro:
    "Bài \"Lab: xếp hạng sách mượn nhiều nhất\" của khoá CSDL: 4 ngôn ngữ (JavaScript chưa có lời giải mẫu), 10 test (3 mẫu, 7 ẩn), bản v1 đã phát hành cho 38 học viên. Mỗi lần lưu, máy chủ điền đầu ra mong đợi, sinh mã khởi đầu và kiểm lại; kết quả về sau vài giây.",
  pairs: [
    {
      title: "Các trạng thái",
      path: STUDIO,
      persona: "instructor",
      note: "Một màn: đề, lời giải mẫu, đầu vào các test. Phát hành một nút. Lab trống bắt đầu bằng CozX viết nháp.",
      variants: [
        { label: "Trang bài", flags: "lab-studio" },
        { label: "Xưởng mở: đã kiểm, sẵn sàng v2", flags: "lab-studio+open-lab" },
        { label: "Lab vừa tạo: CozX viết nháp", flags: "lab-studio+lab-s-new+open-lab" },
        { label: "Đang kiểm", flags: "lab-studio+lab-s-checking+open-lab" },
        { label: "Kiểm trượt", flags: "lab-studio+lab-s-failed+open-lab" },
        { label: "Lời giải không biên dịch", flags: "lab-studio+lab-s-compile+open-lab" },
        { label: "Đã phát hành, không có gì mới", flags: "lab-studio+lab-s-released+open-lab" },
        { label: "Kiểu chương trình (stdin/stdout)", flags: "lab-studio+lab-s-program+open-lab" },
      ],
    },
  ],
};
