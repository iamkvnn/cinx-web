import type { CampusText, QuizQuestion, Slide, WorldCopy } from "./index";

/** The offline simulation behind the campus until the rooms are wired: a React quiz, a lecture's slides, chatty bots. */

export const WORLD: WorldCopy = {
  zones: [
    { id: "z-lan", label: "Khu của cô Lan", sub: "React từ con số 0 · bạn có khoá này", locked: false },
    { id: "z-minh", label: "Khu của thầy Minh", sub: "Cần có khoá học của thầy Minh", locked: true },
  ],
  back: { label: "Quảng trường", sub: "Về nơi mọi người gặp nhau", locked: false },
  labels: { library: "Thư viện khoá học", notice: "Lịch sự kiện", directory: "Bảng chỉ đường", board: "Bảng tin" },
  zoneTitle: "Khu của cô Lan",
  zoneSub: "Đấu trường · Giảng đường · Góc học nhóm",
  notice: {
    title: "Hôm nay ở Campus",
    lines: ["19:00 · Quiz React tuần 4", "20:00 · Đêm hỏi đáp AI", "Cả ngày · Góc học nhóm mở", "Mới: khu của thầy Minh"],
  },
};

export const TEXT: CampusText = {
  question: (i, n) => `Câu ${i}/${n}`,
  answer: (letter) => `Đáp án ${letter}`,
  live: "ĐANG CHIẾU",
  waiting: "Chờ chủ khu mở ván quiz",
};

export const QUIZ: QuizQuestion[] = [
  { question: "Hook nào dùng để lưu state trong component?", options: ["useEffect", "useState", "useMemo", "useRef"], answer: 1 },
  { question: "Thuộc tính nào giúp React nhận ra phần tử trong danh sách?", options: ["id", "name", "key", "ref"], answer: 2 },
  { question: "useEffect với mảng phụ thuộc rỗng [] chạy khi nào?", options: ["Mỗi lần render", "Không bao giờ", "Khi unmount", "Sau lần render đầu"], answer: 3 },
  { question: "Truyền dữ liệu từ cha xuống con bằng gì?", options: ["props", "state", "context", "reducer"], answer: 0 },
  { question: "Hook nào ghi nhớ một hàm giữa các lần render?", options: ["useMemo", "useId", "useCallback", "useTransition"], answer: 2 },
];

export const SLIDES: Slide[] = [
  { title: "Bài 4 · useEffect và vòng đời", bullets: ["Effect chạy sau khi render", "Mảng phụ thuộc quyết định khi nào chạy lại", "Hàm dọn dẹp chạy trước lần sau"] },
  { title: "Khi nào cần effect?", bullets: ["Đồng bộ với hệ thống bên ngoài", "Gọi API, subscribe, timer", "Không dùng để tính dữ liệu từ props"] },
  { title: "Lỗi hay gặp", bullets: ["Quên phụ thuộc → dữ liệu cũ", "Đặt object mới vào phụ thuộc", "Vòng lặp setState trong effect"] },
  { title: "Bài tập", bullets: ["Viết hook useWindowSize", "Dọn listener khi unmount", "Nộp trước thứ Sáu"] },
];

export const BOTS = {
  names: ["Minh Anh", "Bảo", "Thảo Vy", "Khoa", "Ngọc", "Huy", "Lan Chi", "Tùng", "Mai", "Phúc", "Quân", "Yến", "Đức", "Trâm", "Nam", "Hà", "Vy", "Long", "Thư", "Sơn", "Nhi", "Tâm", "Hưng", "My", "Duy", "Linh"],
  lines: [
    "Có ai học khoá React của cô Lan không?",
    "Tối nay 8h có hỏi đáp AI đó mọi người!",
    "Mình vừa lên streak 30 ngày 🔥",
    "Ai lập nhóm ôn thi cuối tuần không?",
    "Câu vừa rồi khó ghê",
    "Góc học nhóm đang có bàn trống nè",
    "Ê slide bài 4 hay quá",
    "Lần đầu vào campus, đẹp thật",
    "Có ai làm bài tập useWindowSize chưa?",
  ],
  replies: ["Chào bạn! 👋", "Đúng rồi đó", "Mình cũng vậy nè", "Haha thật hả", "Qua đấu trường chơi quiz đi", "Bạn học khoá nào thế?", "Cố lên nha!", "Hay quá"],
  statuses: { "Minh Anh": "Ôn React tuần 4, ai cùng không?", "Thảo Vy": "Tìm bạn học nhóm", "Khoa": "Đang ôn thi", "Lan Chi": "Đang tập trung, nhắn sau nhé" } as Record<string, string>,
};
