import type { ReviewBoard, ReviewPair } from "../types";

const LEARNER = "/learning/c-react?lessonId=l12";
const ENV = "lab+lab-env";

const pair = (title: string, state: string, note?: string): ReviewPair => ({
  title,
  path: LEARNER,
  persona: "learner",
  note,
  variants: [{ label: "Hướng dẫn + máy (đã chốt)", flags: `${ENV}${state}` }],
});

/** ENVIRONMENT lab, learner screen as chosen: "Hướng dẫn + máy" (flow 2026-11-15-lab-d-environment). */
export const labEnvironmentBoard: ReviewBoard = {
  id: "lab-environment",
  flow: "claude-dev/2026-11-15-lab-d-environment",
  title: "Bài lab ENVIRONMENT · màn học viên (đã chốt)",
  intro:
    "Bài \"Dựng nginx làm reverse proxy cho API Node\": học viên bật một máy Ubuntu riêng (Node 22) trong tối đa 60 phút, làm 4 nhiệm vụ theo thứ tự tuỳ ý bằng terminal, trình soạn tệp và trang xem trước cổng 80, rồi bấm Nộp bài để hệ thống chấm từng nhiệm vụ trong máy. Mỗi phiên là một máy mới. Màn đã chốt (\"Hướng dẫn + máy\"): hướng dẫn cố định bên trái, cả máy gom vào một cửa sổ tối bên phải (Terminal, Tệp, Xem trước). Trong khung xem trước, terminal và tệp là bản mẫu chạy cục bộ, không mở socket; ngoài khung xem trước màn nối vào runner thật.",
  pairs: [
    {
      title: "Bài PROJECT hiện tại, bên cạnh màn ENVIRONMENT đã chốt (máy đang chạy)",
      path: LEARNER,
      persona: "learner",
      note: "Cùng ngôn ngữ thị giác với bài PROJECT. Chú ý vòng đồng hồ đếm ngược trên đầu cột hướng dẫn.",
      variants: [
        { label: "Bài PROJECT (phase C)", flags: "lab+lab-project+lp-c", path: "/learning/c-react?lessonId=l8" },
        { label: "Hướng dẫn + máy (đã chốt)", flags: ENV },
      ],
    },
    pair("Chưa có phiên", "+le-start", "Đọc đề được ngay, máy chỉ bật khi bấm Bắt đầu phiên. Thẻ nói rõ cấu hình, số phút một phiên, mạng ra ngoài qua proxy (rê chuột vào để xem danh sách) và phút máy còn lại."),
    pair("Đang xếp hàng (thứ 2)", "+le-queued", "Hệ thống đầy máy: vị trí trong hàng, một dòng nhắc rời trang quá 2 phút là mất chỗ, nút Rời hàng chờ."),
    pair("Đang dựng máy", "+le-starting", "Xếp hàng → Dựng máy → Chạy chuẩn bị → Sẵn sàng. Khi máy sẵn sàng bước cuối được giữ một nhịp rồi terminal hiện dần với dấu nhắc đầu tiên (tắt khi giảm chuyển động)."),
    pair("Máy chạy, mở tệp", "+le-files", "Thư mục /home/learner/lab; nginx/default là đường dẫn tắt thuộc root nên khoá, mở ra chỉ đọc kèm hướng dẫn dùng sudo nano trong terminal. Chuột phải vào tệp, thư mục hay khoảng trống: Tệp mới, Thư mục mới, Đổi tên (F2), Sao chép đường dẫn, Xoá (hỏi trước vì máy không hoàn tác được). Thư mục vendor thuộc root nên các mục sửa bị khoá, rê chuột vào để xem lý do."),
    pair("Xem trước cổng 80", "+le-preview", "Trang do nginx phục vụ, chạy trong khung iframe cô lập (không allow-same-origin). Là một tab của cửa sổ máy."),
    pair("Đang chấm bài nộp", "+le-submitting"),
    pair("Nộp xong: 3/4 nhiệm vụ đạt (7,5)", "+le-result", "Mỗi nhiệm vụ hiện đạt hay chưa kèm lời nhắn của phép kiểm tra (nhiệm vụ 3: thiếu gzip). Dấu ✓/✕ hiện ngay trên từng thẻ, lần lượt từng thẻ, và vòng điểm ở chân cột."),
    pair("Nộp xong: 1/4 nhiệm vụ đạt (2,5), chưa đạt", "+le-result-low", "Cả ba lời nhắn của phép kiểm tra (proxy_pass, gzip_types, header) hiện cùng lúc; Nộp lại và Hỏi CozX ở chân kết quả. Lưu ý: điểm đạt 7,5 nên 3/4 nhiệm vụ đã là đạt."),
    pair("Đã đạt 10/10", "+le-pass", "Điểm và nút bài tiếp; script giải của giảng viên không bao giờ tới học viên."),
    pair("Phiên đã hết giờ", "+le-ended", "Điểm cao nhất 7,5 vẫn được giữ; Bắt đầu phiên mới cho một máy mới tinh."),
    pair("Hết phút máy tháng này", "+le-quota", "Vẫn đọc được đề và các lần nộp; nút bắt đầu tắt kèm ngày có lại và đường tới trang gói."),
    pair("Còn dưới 10 phút", "+le-warn", "Đồng hồ chuyển màu cảnh báo dưới 10 phút, đỏ và nhấp nháy nhẹ dưới 3 phút."),
    pair("Máy không dựng được", "+le-failed", "Lỗi của hệ thống, không tính phút, có nút Thử lại."),
    {
      title: "D.2 · Máy chuẩn có dịch vụ: gợi ý labctl và \"Không có sudo\"",
      path: LEARNER,
      persona: "learner",
      note: "Cột phải là máy chuẩn mà công thức bật nginx và Redis: dòng sự kiện thêm \"Không có sudo\" (rê chuột để biết vì sao), và dưới phần giới thiệu có khung nhỏ \"Dùng labctl reload nginx để áp cấu hình\" kèm tên các dịch vụ. Bài không có dịch vụ thì không có khung này.",
      variants: [
        { label: "Máy đã chốt (không dịch vụ)", flags: ENV },
        { label: "Máy chuẩn có dịch vụ", flags: `${ENV}+le-services` },
      ],
    },
  ],
};
