import globalsCss from "@/styles/globals.css?raw";

/** Edge-case strings shared by the primitive specimens. */
export const LONG_WORD = "Họclậptrình_TypeScript_nângcao_khôngcókhoảngtrắng_https://cinx.vn/khoa-hoc/typescript-nang-cao-cho-nguoi-di-lam";
export const LONG_TITLE = "Khoá học lập trình Fullstack JavaScript từ con số không đến khi đi làm: React, Node.js, cơ sở dữ liệu và triển khai thực tế";
export const LONG_URL = "https://cinx.vn/khoa-hoc/lap-trinh-fullstack-javascript-tu-con-so-khong-den-khi-di-lam?utm_source=gallery&utm_medium=dev&ref=abcdefghijklmnopqrstuvwxyz0123456789";

/** A fixed day so the date specimens look the same on every load. */
export const FIXED_DAY = new Date(2026, 9, 13, 9, 30);

export const COURSE_OPTIONS = [
  { value: "react", label: "React căn bản cho người mới" },
  { value: "node", label: "Node.js và Express thực chiến" },
  { value: "sql", label: "Cơ sở dữ liệu SQL" },
  { value: "long", label: LONG_TITLE },
];

export const MARKDOWN_SAMPLE = [
  "# Học lập trình với Cinx",
  "## Mục tiêu khoá học",
  "### Tuần 1: Làm quen",
  "Đoạn văn có **chữ đậm**, *chữ nghiêng* và `const x = 1` trong dòng.",
  "- Cài đặt Node.js",
  "- Viết chương trình đầu tiên",
  "1. Đọc tài liệu",
  "2. Làm bài tập",
  "```ts",
  "function chao(ten: string) {",
  "  return `Xin chào, ${ten}!`;",
  "}",
  "```",
  "| Bài | Thời lượng |",
  "| --- | --- |",
  "| Giới thiệu | 12 phút |",
  `Liên kết dài: ${LONG_URL}`,
].join("\n");

export interface CourseRow {
  id: string;
  title: string;
  students: number;
  revenue: number;
  status: "PUBLISHED" | "DRAFT" | "ARCHIVED";
}

export const COURSE_ROWS: CourseRow[] = [
  { id: "c1", title: "React căn bản cho người mới", students: 1284, revenue: 45_600_000, status: "PUBLISHED" },
  { id: "c2", title: "Node.js và Express thực chiến", students: 342, revenue: 12_300_000, status: "DRAFT" },
  { id: "c3", title: LONG_TITLE, students: 9, revenue: 0, status: "ARCHIVED" },
  { id: "c4", title: LONG_WORD, students: 0, revenue: 0, status: "DRAFT" },
];

export interface Token {
  name: string;
  value: string;
}

/** Colour tokens of the @theme block in globals.css, read from the source so the swatches never drift. */
export const COLOR_TOKENS: Token[] = (() => {
  const theme = globalsCss.match(/@theme\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  return [...theme.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map((m) => ({ name: m[1], value: m[2].trim() }));
})();

const lum = (hex: string) => {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio of two hex colours; null when either is not a plain hex. */
export function contrast(a: string, b: string): number | null {
  if (!/^#[0-9a-f]{3,6}$/i.test(a) || !/^#[0-9a-f]{3,6}$/i.test(b)) return null;
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
