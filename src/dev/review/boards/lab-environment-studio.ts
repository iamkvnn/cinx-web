import type { ReviewBoard, ReviewPair } from "../types";

const STUDIO = "/instructor/courses/c-db/edit?lesson=l-6-2";
const SE = "lab-studio+lab-env-studio";

/** One state of the environment workspace. */
const state = (title: string, flags: string, note?: string): ReviewPair => ({
  title,
  path: STUDIO,
  persona: "instructor",
  note,
  variants: [{ label: "Soạn bên máy thật (đã chốt)", flags: `${SE}${flags}` }],
});

/** ENVIRONMENT lab, Studio as chosen: "Soạn bên máy thật" (flow 2026-11-15-lab-d-environment). */
export const labEnvironmentStudioBoard: ReviewBoard = {
  id: "lab-environment-studio",
  flow: "claude-dev/2026-11-15-lab-d-environment",
  title: "Bài lab ENVIRONMENT · Studio (đã chốt)",
  intro:
    "Bài \"Dựng nginx làm reverse proxy cho API Node\" (ảnh Ubuntu 24.04 · Node 22, 4 nhiệm vụ, phiên 60 phút, cổng 80) trong Studio, v1 đã phát hành cho 38 học viên. Màn đã chốt giữ khung của bài PROJECT (hộp thoại toàn màn hình, tab \"Đề bài & cài đặt\", chip kiểm, Phát hành vN, ⌘S · N · ⌘J · ⌘⇧F · ⌘⇧↵) và thêm tab \"Máy & nhiệm vụ\": \"Chuẩn bị máy\" ghim trên cùng, rồi các nhiệm vụ, mỗi nhiệm vụ có script kiểm và script giải. Lưu không bao giờ kiểm: nút \"Kiểm tra\" chạy trên máy tạm (Chuẩn bị, Trước phải trượt, Giải, Sau phải đạt) và kết quả gắn với bản nháp đã kiểm. Máy thử đặt cạnh bản soạn: chạy từng script trên máy thật và chip trên dòng nhiệm vụ lật theo kết quả.",
  pairs: [
    {
      title: "Xưởng mở: PROJECT hiện tại bên cạnh màn ENVIRONMENT đã chốt",
      path: STUDIO,
      persona: "instructor",
      note: "Cột trái là bài PROJECT đã làm ở đợt C. Danh sách nhiệm vụ trái, trình soạn giữa, khung máy thử bên phải (kéo thanh chia để đổi độ rộng, ⌘J để thu gọn), dòng nhiệm vụ có huy hiệu Trước ✕ · Sau ✓. Thử kéo thả hoặc ⌥↑ ⌥↓ để đổi thứ tự nhiệm vụ, F2 đổi tên, chuột phải mở menu.",
      variants: [
        { label: "Hiện tại (PROJECT)", flags: "lab-studio+lab-project-studio+sp-c+open-lab" },
        { label: "Soạn bên máy thật (đã chốt)", flags: `${SE}+open-lab` },
      ],
    },
    {
      title: "Trang bài (thẻ tổng quan) và bài mới chưa chọn kiểu",
      path: STUDIO,
      persona: "instructor",
      note: "Dòng sự kiện \"Ubuntu 24.04 · Node 22 · 4 nhiệm vụ · phiên 60 phút · cổng 80\", rồi danh sách nhiệm vụ với chấm kết quả; bấm một dòng để mở xưởng đúng chỗ. Cột phải: bài LAB mới hỏi kiểu, lựa chọn thứ ba là \"Máy Linux (Environment)\".",
      variants: [
        { label: "Trang bài", flags: SE },
        { label: "Hỏi kiểu bài", flags: `${SE}+se-kind` },
      ],
    },
    state("Chọn máy cho bài mới", "+se-new+open-lab", "Năm ảnh gốc là năm thẻ gọn kèm công cụ cài sẵn; chọn một thẻ là tạo bài (POST {kind, imageId}) với một nhiệm vụ và script chuẩn bị mẫu."),
    state("Đang kiểm", "+se-checking+open-lab", "Chip đổi theo từng bước (Đang kiểm · Giải); bấm chip để xem đường ống Chuẩn bị → Trước → Giải → Sau chạy tới đâu."),
    state("Kiểm trượt: script kiểm đạt ngay trên máy mới", "+se-failed+open-lab", "Script kiểm của nhiệm vụ 3 soi nhầm cổng 3000 nên đạt trước khi làm gì. Chip \"1 lỗi\" mở danh sách, dòng nhiệm vụ 3 có huy hiệu đỏ."),
    state("Đã phát hành, chưa có gì mới", "+se-released+open-lab"),
    state("Máy thử đang mở", "+se-machine+open-lab", "Khung phải có terminal tối và hàng \"Chạy script kiểm / giải / chạy lại chuẩn bị\" cho nhiệm vụ đang chọn; chạy xong, chip trên dòng nhiệm vụ lật sang Kiểm đạt hoặc Kiểm trượt. Gõ thử `ls`, `curl -s localhost:3000/api/books` trong terminal."),
    state("Toàn màn hình", "+se-fullscreen+open-lab", "Nút trên đầu hộp thoại hoặc ⌘⇧F; nhớ theo trình duyệt, dùng chung với các xưởng khác."),
    {
      title: "D.2 · Chuẩn bị máy: công thức cho Máy chuẩn, script root cho Máy có root",
      path: STUDIO,
      persona: "instructor",
      note: "Cột trái là mục \"Chuẩn bị máy\" của màn đã chốt (một script chạy bằng root). Cột giữa là Máy chuẩn: biểu mẫu công thức gồm Gói cài sẵn (chọn từ danh sách cho phép, có ô tìm), Dịch vụ (thẻ nginx và Redis theo ảnh, bật và cho học viên sửa cấu hình, hiện tệp cấu hình và cổng), Tệp (danh sách bên trái, trình soạn bên phải, bật Chạy được) và Script của học viên (không có root). Giới hạn hiện ngay cạnh số đang dùng. Cột phải là Máy có root: cùng biểu mẫu (tuỳ chọn) nằm trên script chuẩn bị chạy bằng root.",
      variants: [
        { label: "Hiện tại (script root)", flags: `${SE}+open-lab+se-setup` },
        { label: "Máy chuẩn: công thức", flags: `${SE}+se-recipe+se-setup+open-lab` },
        { label: "Máy có root: công thức + script", flags: `${SE}+se-root+se-setup+open-lab` },
      ],
    },
    {
      title: "D.2 · Loại máy trong cài đặt: ROOT mở theo gói Studio, khoá ở gói thấp",
      path: STUDIO,
      persona: "instructor",
      note: "Thẻ \"Loại máy\" nằm dưới thẻ chọn ảnh. Máy chuẩn là mặc định (\"không ai là root; chuẩn bị bằng công thức\"). Máy có root ghi rõ \"chỉ gói Studio; chạy trên gVisor; mỗi bản phát hành chờ admin duyệt\". Ở gói thấp, lựa chọn root bị khoá, có ⓘ giải thích và đường tới trang gói giảng viên (mở tab mới). Dòng cuối thẻ cho biết máy đang dùng công thức hay công thức cộng script root.",
      variants: [
        { label: "Gói Studio (root mở)", flags: `${SE}+se-settings+open-lab` },
        { label: "Gói thấp (root khoá)", flags: `${SE}+se-root-locked+se-settings+open-lab` },
      ],
    },
    {
      title: "D.2 · Phát hành máy có root: chờ admin duyệt, hoặc bị từ chối",
      path: STUDIO,
      persona: "instructor",
      note: "Nút phát hành của máy có root đọc là \"Gửi duyệt vN\". Sau khi gửi, đầu xưởng có dấu \"v2 chờ admin duyệt\" (học viên vẫn học v1) và nút phát hành nằm ngủ. Bị từ chối thì dấu đỏ \"v2 bị từ chối\" mở ra lý do của admin; lịch sử phiên bản (nút đồng hồ) cũng ghi trạng thái từng bản. Máy chuẩn vẫn phát hành ngay như trước.",
      variants: [
        { label: "Chờ admin duyệt", flags: `${SE}+se-review-pending+open-lab` },
        { label: "Bị từ chối kèm lý do", flags: `${SE}+se-review-rejected+open-lab` },
      ],
    },
    {
      title: "D.2 · Máy thử tính theo gói: còn phút, và khi hết phút",
      path: STUDIO,
      persona: "instructor",
      note: "Máy thử giờ trừ vào phút máy thử của gói (còn 480 phút tháng này, hiện ở thanh máy và thẻ mở máy). Hết phút thì khung phải là thẻ \"Hết phút máy thử tháng này\": nêu số phút còn, mở một máy cần ít nhất 5 phút, bao giờ tính lại, và đường tới trang gói. \"Kiểm tra\" trên máy tạm vẫn chạy.",
      variants: [
        { label: "Máy thử đang mở, còn 480 phút", flags: `${SE}+se-machine+open-lab` },
        { label: "Hết phút máy thử", flags: `${SE}+se-quota+open-lab` },
      ],
    },
  ],
};
