import type { PinnableLesson, SessionInvite, SessionRow, SessionView } from "./types";

/** Sessions for the design preview and the offline simulation: a busy zone, at a realistic volume. */
const C = { vy: "#ec6a5c", khoa: "#4f6fe8", minh: "#3fae5f", linh: "#8b6cf0", lan: "#f6a13a", duc: "#2aa7a1", me: "#5b5bd6" };

export const SESSION_ROWS: SessionRow[] = [
  { id: "s1", title: "Ôn useEffect trước quiz tuần 4", ownerName: "Thảo Vy", members: 6, faces: [{ name: "Thảo Vy", color: C.vy }, { name: "Đăng Khoa", color: C.khoa }, { name: "Nhật Minh", color: C.minh }, { name: "Khánh Linh", color: C.linh }], studying: "Bài 4 · useEffect và vòng đời component" },
  { id: "s2", title: "Làm lab Todo App cùng nhau", ownerName: "Hoàng Đức", members: 3, faces: [{ name: "Hoàng Đức", color: C.duc }, { name: "Phương Anh", color: C.lan }, { name: "Gia Bảo", color: C.khoa }], studying: "Lab 2 · Todo App với useReducer" },
  { id: "s3", title: "Hỏi đáp với cô Lan về đồ án cuối khoá", ownerName: "Cô Lan", members: 9, faces: [{ name: "Cô Lan", color: C.lan }, { name: "Tuấn Kiệt", color: C.minh }, { name: "Bảo Ngọc", color: C.vy }, { name: "Quốc Huy", color: C.linh }] },
  { id: "s4", title: "Nhóm mới bắt đầu: JSX và props", ownerName: "Mai Chi", members: 2, faces: [{ name: "Mai Chi", color: C.linh }, { name: "Thanh Tùng", color: C.duc }], studying: "Bài 1 · JSX là gì" },
];

export const SESSION_IN: SessionView = {
  id: "s1",
  title: "Ôn useEffect trước quiz tuần 4",
  private: false,
  owner: "vy",
  me: "me",
  members: [
    { id: "vy", name: "Thảo Vy", color: C.vy, mic: true, speaking: true },
    { id: "me", name: "Vũ Ngọc Minh Anh", color: C.me, mic: true, speaking: false },
    { id: "khoa", name: "Đăng Khoa", color: C.khoa, mic: false, speaking: false },
    { id: "minh", name: "Nhật Minh", color: C.minh, mic: true, speaking: false },
    { id: "linh", name: "Khánh Linh", color: C.linh, mic: false, speaking: false },
    { id: "duc", name: "Nguyễn Hoàng Minh Đức", color: C.duc, mic: false, speaking: false },
  ],
  pins: [
    { courseId: "c-react", lessonId: "l5", title: "Bài 4 · useEffect và vòng đời component", type: "VIDEO", by: "vy" },
    { courseId: "c-react", lessonId: "l6", title: "Quiz · Hook cơ bản", type: "QUIZ", by: "khoa" },
    { courseId: "c-react", lessonId: "l7", title: "Lab 2 · Todo App với useReducer", type: "LAB", by: "me" },
  ],
  chat: [
    { id: 1, from: "vy", name: "Thảo Vy", text: "Mọi người mở bài 4 nha, mình ghim rồi. Xem tới đoạn cleanup thì dừng lại bàn.", at: 0 },
    { id: 2, from: "khoa", name: "Đăng Khoa", text: "Ok. Mình hay quên mảng phụ thuộc nên effect chạy hoài 😅", at: 40 },
    { id: 3, from: "minh", name: "Nhật Minh", text: "Phút 12:34 có ví dụ đúng lỗi đó luôn.", at: 95 },
    { id: 4, from: "me", name: "Vũ Ngọc Minh Anh", text: "Xem xong mình làm quiz chung không? Mình ghim thêm lab 2 để ai rảnh thì làm.", at: 150 },
    { id: 5, from: "linh", name: "Khánh Linh", text: "Có. Cho mình 5 phút xem nốt.", at: 190 },
    { id: 6, from: "vy", name: "Thảo Vy", text: "Ai xong thì bật mic nói mình biết nhé.", at: 230 },
  ],
};

export const SESSION_PRIVATE: SessionView = {
  ...SESSION_IN,
  id: "s9",
  title: "",
  private: true,
  members: SESSION_IN.members.slice(0, 2),
  pins: SESSION_IN.pins.slice(0, 1),
  chat: SESSION_IN.chat.filter((l) => l.from === "vy" || l.from === "me"),
};

export const SESSION_INVITE: SessionInvite = { from: "khoa", name: "Đăng Khoa", color: C.khoa, left: 22 };

export const PINNABLE: PinnableLesson[] = [
  { courseId: "c-react", lessonId: "l4", title: "Bài 3 · useState và form", type: "VIDEO", section: "Chương 2 · Hook cơ bản" },
  { courseId: "c-react", lessonId: "l8", title: "Bài 5 · useRef và DOM", type: "VIDEO", section: "Chương 2 · Hook cơ bản" },
  { courseId: "c-react", lessonId: "l9", title: "Bài đọc · Quy tắc của Hook", type: "ARTICLE", section: "Chương 2 · Hook cơ bản" },
  { courseId: "c-react", lessonId: "l10", title: "Bài 6 · Context và useContext", type: "VIDEO", section: "Chương 3 · Chia sẻ state" },
];
