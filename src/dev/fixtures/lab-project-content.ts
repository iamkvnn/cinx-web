import type { LabProjectFile, LabStack } from "@/shared/types/lab-project";

/** The two PROJECT labs the fixtures serve: `node-api` (default) and `react-vite` (flag `lp-react`). Lab content is Vietnamese by design. */

export const NODE_STACK: Pick<LabStack, "id" | "label" | "testFramework" | "preview" | "libraries"> = {
  id: "node-api",
  label: "Node 22 · Express API",
  testFramework: "Vitest",
  preview: "none",
  libraries: ["express 5.1", "supertest 7.1", "vitest 3.2"],
};

export const REACT_STACK: typeof NODE_STACK = {
  id: "react-vite",
  label: "React 19 · Vite",
  testFramework: "Vitest + Testing Library",
  preview: "sandpack",
  libraries: ["react 19.1", "vite 7.0", "@testing-library/react 16.3", "vitest 3.2"],
};

export const NODE_TITLE = "Lab: API tra cứu sách theo mã";
export const REACT_TITLE = "Giỏ hàng: tổng tiền và mã giảm giá";

export const NODE_STATEMENT = `Thư viện trường đang có một **API nhỏ** để tra cứu sách trên kệ. Server đã dựng sẵn bằng Express, dữ liệu nằm trong \`src/data/books.json\`; việc của bạn là viết hai đường dẫn trong \`src/routes/books.js\` cho đúng đặc tả bên dưới.

Mỗi cuốn sách có một **mã** dạng \`BK-001\`. Mã được in trên gáy sách bằng chữ in hoa, nhưng thủ thư hay gõ thường hoặc gõ thừa khoảng trắng, nên API phải chịu được điều đó.

### Việc cần làm
Hoàn thành hai route trong \`src/routes/books.js\` (các \`TODO\` đánh số sẵn trong tệp):
- \`GET /books/:code\` trả về \`200\` và sách nằm trong trường \`data\` khi mã tồn tại.
- Mã được **chuẩn hoá** trước khi tìm: bỏ khoảng trắng hai đầu và đổi thành chữ in hoa, nên \`bk-001\` và \`" BK-001 "\` đều tìm ra \`BK-001\`.
- Không có sách với mã đó thì trả \`404\` với \`error.code\` là \`BOOK_NOT_FOUND\` trong thân JSON. Dùng \`notFound()\` trong \`src/lib/http-error.js\`, đừng tự viết JSON lỗi.
- \`GET /books?q=react\` trả về các sách có **tiêu đề chứa** \`q\`, không phân biệt hoa thường. Không có \`q\` thì trả toàn bộ.

### Ví dụ
\`GET /books/bk-003\` trả về:

\`\`\`json
{ "data": { "code": "BK-003", "title": "React 19 thực chiến", "author": "Lê Thu Hà", "year": 2025, "copies": 2 } }
\`\`\`

\`GET /books/BK-999\` trả về \`404\` với \`error.code = "BOOK_NOT_FOUND"\`.

### Lưu ý
- Tệp **chỉ đọc** (có biểu tượng khoá) là phần dựng sẵn của bài; bạn không sửa được, nhưng nên đọc \`src/app.js\` để biết lỗi được trả ra thế nào.
- Bạn được tạo thêm tệp của riêng mình, ví dụ \`src/lib/normalize-code.js\`, để tách logic cho gọn.
- Bấm **Chạy thử** để chạy 4 test mẫu và xem thông báo lỗi chi tiết. **Nộp bài** chấm thêm 6 test ẩn và ghi điểm, nhưng không hiện chi tiết từng test.

> Mẹo: làm lần lượt từng \`TODO\`, mỗi xong một bước thì Chạy thử để thấy thêm một test sáng lên.`;

export const NODE_HINTS = [
  "Mã trong URL luôn là chuỗi: `req.params.code.trim().toUpperCase()` là đủ để chuẩn hoá, và nên tách thành một hàm nhỏ để dùng lại.",
  "`Array.prototype.find` trả về `undefined` khi không thấy. Kiểm tra giá trị đó trước khi `res.json`, rồi gọi `next(notFound(...))` để `app.js` biến nó thành JSON lỗi.",
  "Với `?q=`, đổi cả tiêu đề lẫn `q` về chữ thường rồi dùng `includes`. Nhớ `q` có thể là `undefined` khi người dùng không gửi gì.",
];

const BOOKS_JSON = `[
  { "code": "BK-001", "title": "Lập trình JavaScript căn bản", "author": "Nguyễn Văn An", "year": 2021, "copies": 3 },
  { "code": "BK-002", "title": "Node.js và Express từ số 0", "author": "Trần Quốc Bảo", "year": 2023, "copies": 1 },
  { "code": "BK-003", "title": "React 19 thực chiến", "author": "Lê Thu Hà", "year": 2025, "copies": 2 },
  { "code": "BK-004", "title": "Cấu trúc dữ liệu và giải thuật", "author": "Phạm Minh Khôi", "year": 2019, "copies": 4 },
  { "code": "BK-005", "title": "Thiết kế cơ sở dữ liệu với MySQL", "author": "Võ Ngọc Lan", "year": 2022, "copies": 2 },
  { "code": "BK-006", "title": "Học React qua 20 dự án nhỏ", "author": "Đặng Hoàng Nam", "year": 2024, "copies": 0 }
]
`;

const NODE_PACKAGE = `{
  "name": "tra-cuu-sach",
  "private": true,
  "type": "module",
  "scripts": { "test": "vitest run" },
  "dependencies": { "express": "5.1.0" },
  "devDependencies": { "supertest": "7.1.0", "vitest": "3.2.4" }
}
`;

const NODE_VITEST = `import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["tests/**/*.test.js"], testTimeout: 5000 },
});
`;

const NODE_APP = `import express from "express";
import { booksRouter } from "./routes/books.js";
import { HttpError } from "./lib/http-error.js";

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/books", booksRouter);

  // lỗi có chủ đích thành JSON thống nhất, lỗi lạ thành 500
  app.use((err, _req, res, _next) => {
    const status = err instanceof HttpError ? err.status : 500;
    res.status(status).json({ error: { code: err.code ?? "INTERNAL", message: err.message } });
  });
  return app;
}
`;

const NODE_HTTP_ERROR = `export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const notFound = (code, message) => new HttpError(404, code, message);
export const badRequest = (code, message) => new HttpError(400, code, message);
`;

export const NODE_STARTER_BOOKS = `import { Router } from "express";
import books from "../data/books.json" with { type: "json" };
import { notFound } from "../lib/http-error.js";

export const booksRouter = Router();

// GET /books?q=react: danh sách sách, lọc theo từ khoá trong tiêu đề
booksRouter.get("/", (req, res) => {
  const { q } = req.query;
  // TODO 1: nếu có q, chỉ giữ sách có tiêu đề chứa q (không phân biệt hoa thường)
  res.json({ data: books });
});

// GET /books/:code: một cuốn theo mã, ví dụ BK-001
booksRouter.get("/:code", (req, res, next) => {
  // TODO 2: chuẩn hoá mã (bỏ khoảng trắng hai đầu, viết hoa) rồi mới tìm
  const book = books.find((b) => b.code === req.params.code);
  // TODO 3: không thấy sách thì next(notFound("BOOK_NOT_FOUND", ...))
  res.json({ data: book });
});
`;

/** The learner's work in progress: TODO 3 done, the other two not yet. */
export const NODE_WORK_BOOKS = `import { Router } from "express";
import books from "../data/books.json" with { type: "json" };
import { notFound } from "../lib/http-error.js";

export const booksRouter = Router();

// GET /books?q=react: danh sách sách, lọc theo từ khoá trong tiêu đề
booksRouter.get("/", (req, res) => {
  const { q } = req.query;
  // TODO 1: nếu có q, chỉ giữ sách có tiêu đề chứa q (không phân biệt hoa thường)
  res.json({ data: books });
});

// GET /books/:code: một cuốn theo mã, ví dụ BK-001
booksRouter.get("/:code", (req, res, next) => {
  // TODO 2: chuẩn hoá mã (bỏ khoảng trắng hai đầu, viết hoa) rồi mới tìm
  const book = books.find((b) => b.code === req.params.code);
  if (!book) return next(notFound("BOOK_NOT_FOUND", \`Không có sách với mã \${req.params.code}\`));
  res.json({ data: book });
});
`;

export const NODE_SOLUTION_BOOKS = `import { Router } from "express";
import books from "../data/books.json" with { type: "json" };
import { notFound } from "../lib/http-error.js";
import { normalizeCode } from "../lib/normalize-code.js";

export const booksRouter = Router();

// GET /books?q=react: danh sách sách, lọc theo từ khoá trong tiêu đề
booksRouter.get("/", (req, res) => {
  const q = String(req.query.q ?? "").trim().toLowerCase();
  const data = q ? books.filter((b) => b.title.toLowerCase().includes(q)) : books;
  res.json({ data });
});

// GET /books/:code: một cuốn theo mã, ví dụ BK-001
booksRouter.get("/:code", (req, res, next) => {
  const code = normalizeCode(req.params.code);
  const book = books.find((b) => b.code === code);
  if (!book) return next(notFound("BOOK_NOT_FOUND", \`Không có sách với mã \${code}\`));
  res.json({ data: book });
});
`;

export const NODE_OWN_FILE = { path: "src/lib/normalize-code.js", content: `// mã sách luôn in hoa, không khoảng trắng thừa
export const normalizeCode = (raw) => String(raw).trim().toUpperCase();
` };

/** A syntax slip: the \`if\` on the not-found line lost its closing parenthesis. */
export const NODE_BROKEN_BOOKS = NODE_WORK_BOOKS.replace(
  "if (!book) return next(notFound(\"BOOK_NOT_FOUND\", `Không có sách với mã ${req.params.code}`));",
  "if (!book) return next(notFound(\"BOOK_NOT_FOUND\", `Không có sách với mã ${req.params.code}`);",
);

export const NODE_TEST_FILE = "tests/books.visible.test.js";

const NODE_TEST = `import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp();

describe("GET /books/:code", () => {
  it("trả về sách khi mã tồn tại", async () => {
    const res = await request(app).get("/books/BK-003");
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe("React 19 thực chiến");
  });

  it("trả 404 khi không có sách với mã đó", async () => {
    const res = await request(app).get("/books/BK-999");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("BOOK_NOT_FOUND");
  });

  it("chấp nhận mã viết thường và có khoảng trắng thừa", async () => {
    const res = await request(app).get("/books/%20bk-001%20");
    expect(res.status).toBe(200);
    expect(res.body.data.code).toBe("BK-001");
  });
});

describe("GET /books", () => {
  it("lọc theo từ khoá, không phân biệt hoa thường", async () => {
    const res = await request(app).get("/books?q=REACT");
    expect(res.body.data).toHaveLength(2);
  });
});
`;

export const NODE_TEST_NAMES = [
  "trả về sách khi mã tồn tại",
  "trả 404 khi không có sách với mã đó",
  "chấp nhận mã viết thường và có khoảng trắng thừa",
  "lọc theo từ khoá, không phân biệt hoa thường",
];

export const NODE_FILES: LabProjectFile[] = [
  { path: "package.json", role: "STACK", content: NODE_PACKAGE },
  { path: "vitest.config.js", role: "STACK", content: NODE_VITEST },
  { path: "src/app.js", role: "READ_ONLY", content: NODE_APP },
  { path: "src/routes/books.js", role: "EDITABLE", content: NODE_STARTER_BOOKS },
  { path: "src/data/books.json", role: "READ_ONLY", content: BOOKS_JSON },
  { path: "src/lib/http-error.js", role: "READ_ONLY", content: NODE_HTTP_ERROR },
  { path: NODE_TEST_FILE, role: "VISIBLE_TEST", content: NODE_TEST },
];

// ---------- react-vite ----------

export const REACT_STATEMENT = `Trang **giỏ hàng** của cửa hàng khoá học đã có khung: \`App.tsx\` truyền danh sách sản phẩm vào \`Cart\`. Bạn hoàn thiện \`src/components/Cart.tsx\` để giỏ hàng tính tiền đúng và nhận **mã giảm giá**.

### Việc cần làm
- Hiện **tổng tiền** của các sản phẩm (đơn giá nhân số lượng), định dạng bằng \`formatVnd\` trong \`src/lib/money.ts\`.
- Nút **+** tăng số lượng của từng dòng, tổng tiền cập nhật ngay.
- Ô **Mã giảm giá**: nhập \`GIAM10\` rồi bấm "Áp dụng" thì tổng giảm 10%; hiện dòng "Đã giảm …" bên dưới.
- Mã không có thật thì hiện thông báo \`role="alert"\`: "Mã giảm giá không hợp lệ".

### Lưu ý
- \`money.ts\` và \`App.tsx\` chỉ đọc. Bạn thêm tệp mới được, ví dụ \`src/lib/coupons.ts\`.
- Khung **Xem trước** vẽ lại trang mỗi khi bạn sửa; test chạy trên máy chấm khi bấm **Chạy thử**.

> Mẹo: tính tiền bằng số nguyên đồng (VND không có lẻ) rồi mới format, đừng cộng chuỗi đã format.`;

export const REACT_HINTS = [
  "Giữ số lượng của từng dòng trong `useState` (một object theo `id`), và tính tổng từ đó mỗi lần render thay vì lưu tổng.",
  "Mã giảm giá cũng là state: lưu mã đã áp dụng (hoặc `null`), tính `giảm = Math.round(tổng * 0.1)` khi mã là `GIAM10`.",
  "Test tìm thông báo lỗi bằng `getByRole(\"alert\")`, nên phần tử lỗi cần đúng `role=\"alert\"` và chỉ xuất hiện khi mã sai.",
];

const REACT_PACKAGE = `{
  "name": "gio-hang",
  "private": true,
  "type": "module",
  "scripts": { "dev": "vite", "test": "vitest run" },
  "dependencies": { "react": "19.1.0", "react-dom": "19.1.0" },
  "devDependencies": {
    "@testing-library/react": "16.3.0",
    "@vitejs/plugin-react": "4.6.0",
    "jsdom": "26.1.0",
    "typescript": "5.8.3",
    "vite": "7.0.4",
    "vitest": "3.2.4"
  }
}
`;

const REACT_VITE = `import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: { environment: "jsdom", include: ["src/**/*.test.tsx"] },
});
`;

const REACT_APP = `import { Cart } from "./components/Cart";

const ITEMS = [
  { id: "react-19", name: "Khoá React 19 thực chiến", price: 590_000, qty: 1 },
  { id: "ts-pro", name: "TypeScript cho dự án lớn", price: 390_000, qty: 2 },
  { id: "git-flow", name: "Git và quy trình nhóm", price: 190_000, qty: 1 },
];

export default function App() {
  return (
    <main>
      <h1>Giỏ hàng</h1>
      <Cart items={ITEMS} />
    </main>
  );
}
`;

const REACT_MONEY = `/** Số nguyên đồng thành chuỗi có dấu chấm: 1560000 → "1.560.000 ₫". */
export const formatVnd = (amount: number) => \`\${Math.round(amount).toLocaleString("vi-VN")} ₫\`;

export const percentOf = (amount: number, percent: number) => Math.round((amount * percent) / 100);
`;

export const REACT_STARTER_CART = `import { useState } from "react";
import { formatVnd } from "../lib/money";
type Row = { id: string; name: string; price: number; qty: number };
export function Cart({ items }: { items: Row[] }) {
  const [rows, setRows] = useState(items);
  // TODO 1: tổng = Σ đơn giá × số lượng
  const total = 0;
  // TODO 3: lưu mã đã áp dụng và tính số tiền được giảm
  const add = (id: string) =>
    setRows(rows.map((r) => (r.id === id ? { ...r, qty: r.qty + 1 } : r)));
  return (
    <>
      {rows.map((r) => (
        <p key={r.id}>
          {r.name} <b>{r.qty}</b>
          <button aria-label={\`Tăng \${r.name}\`} onClick={() => add(r.id)}>+</button>
        </p>
      ))}
      <p>Tổng: <strong>{formatVnd(total)}</strong></p>
      {/* TODO 2: ô mã giảm giá và nút "Áp dụng" */}
    </>
  );
}
`;

export const REACT_WORK_CART = REACT_STARTER_CART
  .replace("// TODO 1: tổng = Σ đơn giá × số lượng\n  const total = 0;", "const total = rows.reduce((sum, r) => sum + r.price * r.qty, 0);")
  .replace("{/* TODO 2: ô mã giảm giá và nút \"Áp dụng\" */}", "<input aria-label=\"Mã giảm giá\" /> <button>Áp dụng</button>");

export const REACT_SOLUTION_CART = REACT_WORK_CART
  .replace("  // TODO 3: lưu mã đã áp dụng và tính số tiền được giảm\n", "  const [code, setCode] = useState(\"\");\n  const [applied, setApplied] = useState<string | null>(null);\n  const discount = applied === \"GIAM10\" ? percentOf(total, 10) : 0;\n  const invalid = code !== \"\" && applied === null && code.toUpperCase() !== \"GIAM10\";\n")
  .replace("import { formatVnd }", "import { formatVnd, percentOf }");

export const REACT_TEST_FILE = "src/components/Cart.visible.test.tsx";

export const REACT_TEST_NAMES = [
  "hiện tổng tiền của các sản phẩm",
  "tăng số lượng làm tổng tiền tăng",
  "mã GIAM10 giảm 10% tổng tiền",
  "mã sai hiện thông báo lỗi",
];

const REACT_TEST = `import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "../App";

describe("Cart", () => {
  it("hiện tổng tiền của các sản phẩm", () => {
    render(<App />);
    expect(screen.getByText("1.560.000 ₫", { selector: "strong" })).toBeTruthy();
  });

  it("tăng số lượng làm tổng tiền tăng", () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText("Tăng Git và quy trình nhóm"));
    expect(screen.getByText("1.750.000 ₫", { selector: "strong" })).toBeTruthy();
  });

  it("mã GIAM10 giảm 10% tổng tiền", () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText("Mã giảm giá"), { target: { value: "GIAM10" } });
    fireEvent.click(screen.getByText("Áp dụng"));
    expect(screen.getByText(/Đã giảm 156.000 ₫/)).toBeTruthy();
  });

  it("mã sai hiện thông báo lỗi", () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText("Mã giảm giá"), { target: { value: "SAIMA" } });
    fireEvent.click(screen.getByText("Áp dụng"));
    expect(screen.getByRole("alert").textContent).toBe("Mã giảm giá không hợp lệ");
  });
});
`;

export const REACT_FILES: LabProjectFile[] = [
  { path: "package.json", role: "STACK", content: REACT_PACKAGE },
  { path: "vite.config.ts", role: "STACK", content: REACT_VITE },
  { path: "src/App.tsx", role: "READ_ONLY", content: REACT_APP },
  { path: "src/components/Cart.tsx", role: "EDITABLE", content: REACT_STARTER_CART },
  { path: "src/lib/money.ts", role: "READ_ONLY", content: REACT_MONEY },
  { path: REACT_TEST_FILE, role: "VISIBLE_TEST", content: REACT_TEST },
];
