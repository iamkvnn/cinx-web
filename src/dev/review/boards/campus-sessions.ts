import type { ReviewBoard } from "../types";

const ZONE = "cmp-a+cmp-study+cmp-ses";

/** Campus sessions (flow 2026-11-19-campus-sessions): the session UI in a zone, on demo data. */
export const campusSessionsBoard: ReviewBoard = {
  id: "campus-sessions",
  flow: "claude-dev/2026-11-19-campus-sessions",
  title: "Campus · phiên học chung: bảng gắn bên phải",
  intro:
    "Vòng 1 đã chốt hướng B: một bảng gắn bên phải thay chỗ bản đồ tròn, bài học mở ngay cạnh bảng. Phiên chạy trên dữ liệu mẫu, bấm được: mở phiên, tham gia, nhắn, ghim bài, mở bài học, rời. Nút phiên nằm trên thanh công cụ góc phải.",
  pairs: [
    {
      title: "Trong khu, chưa vào phiên",
      path: "/campus?zone=z-lan",
      persona: "learner",
      decision: "B đi, thêm tên bài ghim vào danh sách",
      note: "Mỗi phiên nói nhóm đang học bài gì, ai mở, mấy người. Một nút chính: Mở phiên.",
      variants: [
        { label: "Hiện tại", flags: "cmp-a+cmp-study" },
        { label: "Danh sách phiên", flags: ZONE },
        { label: "Chưa có phiên", flags: `${ZONE}+cmp-ses-none` },
        { label: "Form mở phiên", flags: `${ZONE}+cmp-ses-form` },
      ],
    },
    {
      title: "Đang trong phiên",
      path: "/campus?zone=z-lan",
      persona: "learner",
      note: "Người đang nói có vòng sáng, người tắt mic có dấu. Gập bảng thì còn một thanh nhỏ và bản đồ tròn trở lại.",
      variants: [
        { label: "Trò chuyện", flags: `${ZONE}+cmp-ses-in` },
        { label: "Bài học đã ghim", flags: `${ZONE}+cmp-ses-in+cmp-ses-lessons` },
        { label: "Gập lại", flags: `${ZONE}+cmp-ses-in+cmp-ses-folded` },
        { label: "Phiên do bạn mở (bấm mặt người để mời ra)", flags: `${ZONE}+cmp-ses-mine` },
        { label: "Ở đấu trường: bảng tự gập", path: "/campus", flags: "cmp-a+cmp-arena+cmp-ses+cmp-ses-in" },
      ],
    },
    {
      title: "Mở bài để học",
      path: "/campus?zone=z-lan",
      persona: "learner",
      note: "Bài học là trang học thật, mỗi người học trên tài khoản của mình; \"Mở tab mới\" ở đầu khung. Bảng phiên vẫn dùng được bên cạnh.",
      variants: [{ label: "Bài học cạnh bảng", flags: `${ZONE}+cmp-ses-in+cmp-ses-lesson` }],
    },
    {
      title: "Học riêng hai người",
      path: "/campus?zone=z-lan",
      persona: "learner",
      note: "Lời mời hiện 30 giây ở trên cùng, không chặn màn hình. Vào rồi thì cùng khung phiên, có ổ khoá.",
      variants: [
        { label: "Nhận lời mời", flags: `${ZONE}+cmp-ses-invite` },
        { label: "Phiên riêng", flags: `${ZONE}+cmp-ses-private` },
      ],
    },
    {
      title: "Nhân vật: năm kiểu áo",
      path: "/campus",
      persona: "learner",
      decision: "duyệt, làm tiếp đi",
      note: "Hàng \"Kiểu áo\" trong bảng nhân vật; thân đầy hơn, mỗi khối tối dần về phía dưới. Bản 2D vẽ cùng năm kiểu.",
      variants: [
        { label: "Bảng nhân vật", flags: "cmp-a+cmp-look" },
        { label: "Trong khu, 2D", path: "/campus?zone=z-lan", flags: "cmp-a+cmp-study+cmp-flat" },
      ],
    },
  ],
};
