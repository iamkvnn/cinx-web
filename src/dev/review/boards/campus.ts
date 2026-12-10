import type { ReviewBoard } from "../types";

/** Campus design, round 2 (flow 2026-11-02-campus-3d): "Sân chơi ấm" made more eye-catching, the week-first Studio page. */
export const campusBoard: ReviewBoard = {
  id: "campus",
  flow: "claude-dev/2026-11-02-campus-3d",
  title: "Campus 3D · vòng 2: Sân chơi ấm nổi bật hơn · Studio lịch trước",
  intro:
    "Vòng 1 đã chốt: màn học viên theo A, Studio theo B. Vòng 2: sảnh nắng chiều có hạt sáng, vé đang diễn ra có viền sáng chạy, khu thành huy hiệu, lịch gọn 3 mục; HUD mờ đi khi bạn đi lại; chip XP sau mỗi ván; bảng chủ khu. Thế giới vẫn chạy giả lập offline.",
  pairs: [
    {
      title: "Sảnh Campus",
      path: "/campus",
      persona: "learner",
      decision: "A, nổi bật hơn mà không rối",
      note: "Ba khối nổi và chỉ ba: đang diễn ra, khu của bạn, sắp diễn ra; nhân vật và nút Vào ở dưới.",
      variants: [
        { label: "Hiện tại (prototype)", path: "/dev/campus/iso" },
        { label: "Vòng 2", flags: "cmp-a" },
      ],
    },
    {
      title: "Quảng trường · Đấu trường · Tổng kết",
      path: "/campus",
      persona: "learner",
      note: "Ô đáp án lớn hơn, vòng đếm ngược lớn hơn; HUD mờ khi đi lại (bấm \"Mở riêng\" rồi giữ W để thấy). Tổng kết cộng XP vào chip ở thẻ vị trí. Bản đồ tròn góc phải xoay theo camera, bấm để đi tới; M mở bản đồ lớn với danh sách địa điểm và chỗ đông vui.",
      variants: [
        { label: "Quảng trường", flags: "cmp-a+cmp-world" },
        { label: "Bản đồ lớn", flags: "cmp-a+cmp-world+cmp-map" },
        { label: "Đấu trường", flags: "cmp-a+cmp-arena" },
        { label: "Tổng kết", flags: "cmp-a+cmp-summary" },
      ],
    },
    {
      title: "Bản 2D (thử song song 3D)",
      path: "/campus",
      persona: "learner",
      note: "Cùng engine, HUD, chat và bản đồ; vẽ bằng Canvas 2D từ trên xuống, không cần WebGL. Nút góc nhìn có thêm \"2D\".",
      variants: [
        { label: "Sảnh 2D", flags: "cmp-a+cmp-flat" },
        { label: "Quảng trường 2D", flags: "cmp-a+cmp-world+cmp-flat" },
        { label: "Đấu trường 2D", flags: "cmp-a+cmp-arena+cmp-flat" },
      ],
    },
    {
      title: "Chủ khu trong khu của mình",
      path: "/campus?zone=z-nhung",
      persona: "instructor",
      note: "Nút \"Bảng chủ khu\" dưới thẻ vị trí; bảng có ba tab: soạn và bắt đầu quiz (hạn mức gói), giảng đường (bài học, slide, phát/dừng), mời người ra.",
      variants: [
        { label: "Trong khu", flags: "cmp-a+cmp-host" },
        { label: "Bảng chủ khu", flags: "cmp-a+cmp-host+cmp-hostopen" },
      ],
    },
    {
      title: "Studio · Khu campus",
      path: "/instructor/campus",
      persona: "instructor",
      decision: "B · Lịch trước",
      note: "Dòng meta có icon (đang trong khu, học viên có thể vào, ván quiz tháng này); khối sự kiện tô theo loại; gói Free hiện thẻ nâng cấp.",
      variants: [
        { label: "Gói Plus", flags: "cmp-a" },
        { label: "Gói Free", flags: "cmp-a+cmp-free" },
        { label: "Chưa có khu", flags: "cmp-a+cmp-nozone" },
      ],
    },
    {
      title: "Lối vào từ Học tập của tôi",
      path: "/my-learning",
      persona: "learner",
      variants: [
        { label: "Hiện tại" },
        { label: "Có Campus", flags: "cmp-a" },
      ],
    },
  ],
};
