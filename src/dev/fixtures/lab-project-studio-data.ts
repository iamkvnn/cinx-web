import type { LabDraftFile, LabFileRole, LabStack, LabStackId } from "@/shared/types/lab-project";

/** The project lab "Lab: API tra cứu sách theo mã" (stack node-api) and the eight stacks of the catalog, as fixture data. */

export const LAB_PROJECT_TITLE = "Lab: API tra cứu sách theo mã";

export const STATEMENT = `Thư viện số cần một **API tra cứu sách theo mã** cho ứng dụng quầy mượn trả. Bạn nhận một dự án Express 5 đã dựng sẵn khung; việc của bạn là viết đường dẫn \`GET /api/books/:code\` và phần xử lý lỗi dùng chung.

### Việc cần làm
- Hoàn thành \`src/routes/books.js\`: tìm sách theo mã trong \`src/data/books.json\` và trả JSON của cuốn sách đó.
- Hoàn thành phần xử lý lỗi trong \`src/app.js\`: đường dẫn lạ trả 404, lỗi \`HttpError\` trả đúng mã trạng thái.

### Quy tắc
- Mã sách gồm **2 chữ cái và 4 chữ số**, ví dụ \`VH0101\`. Chấp nhận chữ thường và khoảng trắng hai đầu, nhưng tra cứu luôn theo chữ in hoa.
- Mã sai định dạng: trả **400** với \`{ "error": "INVALID_CODE", "message": "…" }\`.
- Mã đúng định dạng nhưng không có trong kho: trả **404** với \`{ "error": "BOOK_NOT_FOUND", "message": "…" }\`.
- Mã có trong kho: trả **200** với đủ \`code\`, \`title\`, \`author\`, \`year\`, \`available\`.
- Không sửa \`src/lib/http-error.js\` và \`src/data/books.json\`; hai tệp này chỉ để đọc.

### Chạy thử
Bấm "Chạy thử" để chạy 4 test mẫu trong \`tests/books.visible.test.js\`. Khi nộp bài, máy chấm chạy thêm 6 test ẩn; mỗi test đúng được 1 điểm trên tổng 10.

> Mỗi lượt chạy mất khoảng 10 giây vì máy chấm cài thư viện và khởi động Vitest cho cả dự án.`;

export const HINTS = [
  "Bắt đầu từ ca dễ nhất: tìm đúng mã, trả `res.json(book)`. Test mẫu đầu tiên sẽ qua ngay.",
  "Chuẩn hoá mã trước khi kiểm tra: `req.params.code.trim().toUpperCase()`. Quên bước này thì mã viết thường sẽ bị trả 404.",
  "Ném `new HttpError(status, code, message)` trong route rồi để middleware lỗi trong `app.js` trả JSON; đừng tự `res.status(…)` ở hai chỗ.",
];

// ---------- the files of the lab (node-api) ----------

const PACKAGE_JSON = `{
  "name": "tra-cuu-sach",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run"
  },
  "dependencies": {
    "express": "5.1.0"
  },
  "devDependencies": {
    "supertest": "7.1.1",
    "vitest": "3.2.4"
  }
}
`;

const VITEST_CONFIG = `import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    testTimeout: 5000,
  },
});
`;

const APP_JS = `import express from "express";
import { booksRouter } from "./routes/books.js";
import { HttpError } from "./lib/http-error.js";

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/books", booksRouter);

  // BEGIN SOLUTION
  app.use((req, res, next) => next(new HttpError(404, "NOT_FOUND", "Không có đường dẫn " + req.path)));
  app.use((error, req, res, _next) => {
    const status = error instanceof HttpError ? error.status : 500;
    const code = error instanceof HttpError ? error.code : "INTERNAL_ERROR";
    res.status(status).json({ error: code, message: error.message });
  });
  // END SOLUTION

  return app;
}
`;

const BOOKS_JS_SOLUTION = `import { Router } from "express";
import books from "../data/books.json" with { type: "json" };
import { HttpError } from "../lib/http-error.js";

const CODE_PATTERN = /^[A-Z]{2}\\d{4}$/;

export const booksRouter = Router();

booksRouter.get("/:code", (req, res, next) => {
  try {
    // BEGIN SOLUTION
    const code = req.params.code.trim().toUpperCase();
    if (!CODE_PATTERN.test(code)) {
      throw new HttpError(400, "INVALID_CODE", "Mã sách gồm 2 chữ cái và 4 chữ số, ví dụ VH0101");
    }
    const book = books.find((item) => item.code === code);
    if (!book) throw new HttpError(404, "BOOK_NOT_FOUND", "Không có sách mang mã " + code);
    res.json({ ...book });
    // END SOLUTION
  } catch (error) {
    next(error);
  }
});
`;

/** Written by hand: it already finds an exact code, so a few tests pass before the learner writes anything. */
const BOOKS_JS_STARTER = `import { Router } from "express";
import books from "../data/books.json" with { type: "json" };
import { HttpError } from "../lib/http-error.js";

// Mã sách: 2 chữ cái + 4 chữ số, ví dụ VH0101
const CODE_PATTERN = /^[A-Z]{2}\\d{4}$/;

export const booksRouter = Router();

booksRouter.get("/:code", (req, res, next) => {
  try {
    // TODO: chuẩn hoá mã, báo 400 khi sai định dạng và 404 khi không có sách.
    // HttpError(status, code, message) đã có sẵn ở src/lib/http-error.js
    const book = books.find((item) => item.code === req.params.code);
    res.json(book ?? null);
  } catch (error) {
    next(error);
  }
});
`;

const BOOKS_JSON = `[
  { "code": "VH0101", "title": "Dế Mèn phiêu lưu ký", "author": "Tô Hoài", "year": 1941, "available": 4 },
  { "code": "VH0102", "title": "Tắt đèn", "author": "Ngô Tất Tố", "year": 1939, "available": 2 },
  { "code": "VH0103", "title": "Số đỏ", "author": "Vũ Trọng Phụng", "year": 1936, "available": 0 },
  { "code": "VH0104", "title": "Lão Hạc", "author": "Nam Cao", "year": 1943, "available": 3 },
  { "code": "VH0105", "title": "Chí Phèo", "author": "Nam Cao", "year": 1941, "available": 1 },
  { "code": "TN0201", "title": "Cho tôi xin một vé đi tuổi thơ", "author": "Nguyễn Nhật Ánh", "year": 2008, "available": 6 },
  { "code": "TN0202", "title": "Mắt biếc", "author": "Nguyễn Nhật Ánh", "year": 1990, "available": 5 },
  { "code": "TH0301", "title": "Truyện Kiều", "author": "Nguyễn Du", "year": 1820, "available": 2 }
]
`;

const HTTP_ERROR_JS = `/** Lỗi có mã trạng thái HTTP và mã lỗi máy đọc được, để middleware trả đúng JSON. */
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
`;

const VISIBLE_TEST = `import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp();

describe("GET /api/books/:code", () => {
  it("trả 200 và thông tin sách khi mã tồn tại", async () => {
    const res = await request(app).get("/api/books/VH0101");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ code: "VH0101", title: "Dế Mèn phiêu lưu ký", author: "Tô Hoài" });
  });

  it("trả 404 BOOK_NOT_FOUND khi mã không có trong kho", async () => {
    const res = await request(app).get("/api/books/VH9999");
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("BOOK_NOT_FOUND");
  });

  it("trả 400 INVALID_CODE khi mã sai định dạng", async () => {
    const res = await request(app).get("/api/books/abc");
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("INVALID_CODE");
  });

  it("chấp nhận mã viết thường", async () => {
    const res = await request(app).get("/api/books/vh0102");
    expect(res.status).toBe(200);
    expect(res.body.code).toBe("VH0102");
  });
});
`;

const HIDDEN_TEST = `import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp();

describe("GET /api/books/:code (ẩn)", () => {
  it("bỏ khoảng trắng hai đầu mã", async () => {
    const res = await request(app).get("/api/books/%20VH0104%20");
    expect(res.status).toBe(200);
    expect(res.body.title).toBe("Lão Hạc");
  });

  it("trả Content-Type application/json", async () => {
    const res = await request(app).get("/api/books/TN0201");
    expect(res.headers["content-type"]).toMatch(/application\\/json/);
  });

  it("trả 404 cho đường dẫn ngoài /api/books", async () => {
    const res = await request(app).get("/api/magazines/VH0101");
    expect(res.status).toBe(404);
  });

  it("lỗi 400 có đủ error và message", async () => {
    const res = await request(app).get("/api/books/12");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "INVALID_CODE", message: expect.any(String) });
  });

  it("mã có 5 chữ số bị từ chối", async () => {
    const res = await request(app).get("/api/books/VH01011");
    expect(res.status).toBe(400);
  });

  it("trả bản sao, không làm đổi dữ liệu gốc", async () => {
    const first = await request(app).get("/api/books/TH0301");
    first.body.title = "đã bị sửa";
    const second = await request(app).get("/api/books/TH0301");
    expect(second.body.title).toBe("Truyện Kiều");
  });
});
`;

const file = (path: string, role: LabFileRole, solution: string, starter: string | null = null, starterEdited = false): LabDraftFile => ({ path, role, solution, starter, starterEdited });

export const PROJECT_FILES: LabDraftFile[] = [
  file("package.json", "STACK", PACKAGE_JSON),
  file("vitest.config.js", "STACK", VITEST_CONFIG),
  file("src/app.js", "EDITABLE", APP_JS),
  file("src/routes/books.js", "EDITABLE", BOOKS_JS_SOLUTION, BOOKS_JS_STARTER, true),
  file("src/data/books.json", "READ_ONLY", BOOKS_JSON),
  file("src/lib/http-error.js", "READ_ONLY", HTTP_ERROR_JS),
  file("tests/books.visible.test.js", "VISIBLE_TEST", VISIBLE_TEST),
  file("tests/books.hidden.test.js", "HIDDEN_TEST", HIDDEN_TEST),
];

/** The ten tests the check reports, in file order; `starter` marks the three a half-written starter still passes. */
export const TESTS: { file: string; name: string; hidden: boolean; starter: boolean }[] = [
  { file: "tests/books.visible.test.js", name: "trả 200 và thông tin sách khi mã tồn tại", hidden: false, starter: true },
  { file: "tests/books.visible.test.js", name: "trả 404 BOOK_NOT_FOUND khi mã không có trong kho", hidden: false, starter: false },
  { file: "tests/books.visible.test.js", name: "trả 400 INVALID_CODE khi mã sai định dạng", hidden: false, starter: false },
  { file: "tests/books.visible.test.js", name: "chấp nhận mã viết thường", hidden: false, starter: false },
  { file: "tests/books.hidden.test.js", name: "bỏ khoảng trắng hai đầu mã", hidden: true, starter: false },
  { file: "tests/books.hidden.test.js", name: "trả Content-Type application/json", hidden: true, starter: true },
  { file: "tests/books.hidden.test.js", name: "trả 404 cho đường dẫn ngoài /api/books", hidden: true, starter: true },
  { file: "tests/books.hidden.test.js", name: "lỗi 400 có đủ error và message", hidden: true, starter: false },
  { file: "tests/books.hidden.test.js", name: "mã có 5 chữ số bị từ chối", hidden: true, starter: false },
  { file: "tests/books.hidden.test.js", name: "trả bản sao, không làm đổi dữ liệu gốc", hidden: true, starter: false },
];

export const FAILED_TEST = "mã có 5 chữ số bị từ chối";
export const FAILED_MESSAGE = "AssertionError: expected 200 to be 400 // Object.is equality\n\n- Expected: 400\n+ Received: 200\n\n at tests/books.hidden.test.js:30:29";
export const STARTER_MESSAGE = "AssertionError: expected null to match object { code: 'VH9999' }\n\n at tests/books.visible.test.js:15:22";

// ---------- the stack catalog ----------

const tf = (path: string, role: LabFileRole, content: string): LabDraftFile => ({ path, role, solution: content, starter: role === "EDITABLE" ? content : null, starterEdited: false });

const STACKS: LabStack[] = [
  {
    id: "web-static", label: "Web · HTML, CSS, JavaScript", testFramework: "Vitest + jsdom", libraries: ["vitest 3.2", "jsdom 26", "@testing-library/dom 10"], preview: "static", timeLimitSec: 120, memoryLimitMb: 1024,
    template: [tf("package.json", "STACK", "{ \"type\": \"module\" }\n"), tf("index.html", "EDITABLE", "<main id=\"app\"></main>\n<script type=\"module\" src=\"app.js\"></script>\n"), tf("app.js", "EDITABLE", "// TODO: viết phần này\n"), tf("tests/app.visible.test.js", "VISIBLE_TEST", "import { it } from \"vitest\";\n\nit(\"ví dụ\", () => {});\n")],
  },
  {
    id: "react-vite", label: "React 19 · TypeScript", testFramework: "Vitest + Testing Library", libraries: ["react 19.1", "typescript 5.8", "vitest 3.2", "@testing-library/react 16"], preview: "sandpack", timeLimitSec: 120, memoryLimitMb: 1024,
    template: [tf("package.json", "STACK", "{ \"type\": \"module\" }\n"), tf("src/App.tsx", "EDITABLE", "export function App() {\n  return <main />;\n}\n"), tf("src/App.test.tsx", "VISIBLE_TEST", "import { it } from \"vitest\";\n\nit(\"ví dụ\", () => {});\n")],
  },
  {
    id: "node-api", label: "Node 22 · Express API", testFramework: "Vitest + supertest", libraries: ["express 5.1", "fastify 5.3", "supertest 7.1", "vitest 3.2"], preview: "none", timeLimitSec: 120, memoryLimitMb: 1024,
    template: [
      tf("package.json", "STACK", PACKAGE_JSON), tf("vitest.config.js", "STACK", VITEST_CONFIG),
      tf("src/app.js", "EDITABLE", "import express from \"express\";\n\nexport function createApp() {\n  const app = express();\n  // TODO: viết phần này\n  return app;\n}\n"),
      tf("tests/app.hidden.test.js", "HIDDEN_TEST", "import { it } from \"vitest\";\n\nit(\"ví dụ ẩn\", () => {});\n"),
      tf("tests/app.visible.test.js", "VISIBLE_TEST", "import request from \"supertest\";\nimport { expect, it } from \"vitest\";\nimport { createApp } from \"../src/app.js\";\n\nit(\"ví dụ\", async () => {\n  expect((await request(createApp()).get(\"/\")).status).toBeDefined();\n});\n"),
    ],
  },
  {
    id: "python-pytest", label: "Python 3.12", testFramework: "pytest", libraries: ["pytest 8.4", "pytest-timeout 2.4", "requests 2.32"], preview: "none", timeLimitSec: 120, memoryLimitMb: 1024,
    template: [tf("pytest.ini", "STACK", "[pytest]\ntestpaths = tests\n"), tf("app/solution.py", "EDITABLE", "def solve():\n    # TODO: viết phần này\n    pass\n"), tf("tests/test_visible.py", "VISIBLE_TEST", "def test_vi_du():\n    assert True\n")],
  },
  {
    id: "python-fastapi", label: "Python 3.12 · FastAPI", testFramework: "pytest + httpx", libraries: ["fastapi 0.115", "httpx 0.28", "pydantic 2.11", "pytest 8.4"], preview: "none", timeLimitSec: 120, memoryLimitMb: 1024,
    template: [tf("pytest.ini", "STACK", "[pytest]\ntestpaths = tests\n"), tf("app/main.py", "EDITABLE", "from fastapi import FastAPI\n\napp = FastAPI()\n# TODO: viết phần này\n"), tf("tests/test_visible.py", "VISIBLE_TEST", "def test_vi_du():\n    assert True\n")],
  },
  {
    id: "java-maven", label: "Java 21 · Maven", testFramework: "JUnit 5", libraries: ["junit-jupiter 5.12", "assertj 3.27", "mockito 5.17"], preview: "none", timeLimitSec: 120, memoryLimitMb: 1024,
    template: [tf("pom.xml", "STACK", "<project />\n"), tf("src/main/java/app/Solution.java", "EDITABLE", "package app;\n\npublic class Solution {\n    // TODO: viết phần này\n}\n"), tf("src/test/java/app/SolutionTest.java", "VISIBLE_TEST", "package app;\n\nclass SolutionTest {\n}\n")],
  },
  {
    id: "java-spring-boot", label: "Java 21 · Spring Boot 3.5", testFramework: "JUnit 5 + MockMvc", libraries: ["spring-boot-starter-web 3.5", "validation", "data-jpa", "h2 2.3", "spring-boot-starter-test"], preview: "none", timeLimitSec: 180, memoryLimitMb: 1024,
    template: [tf("pom.xml", "STACK", "<project />\n"), tf("src/main/java/app/BookController.java", "EDITABLE", "package app;\n\nclass BookController {\n    // TODO: viết phần này\n}\n"), tf("src/test/java/app/BookControllerTest.java", "VISIBLE_TEST", "package app;\n\nclass BookControllerTest {\n}\n")],
  },
  {
    id: "sql-postgres", label: "SQL · PostgreSQL 16", testFramework: "pytest + fixture db", libraries: ["postgresql 16", "psycopg 3.2", "pytest 8.4"], preview: "none", timeLimitSec: 120, memoryLimitMb: 1024,
    template: [tf("conftest.py", "STACK", "# fixture db do stack cung cấp\n"), tf("schema.sql", "READ_ONLY", "CREATE TABLE books (code text PRIMARY KEY, title text NOT NULL);\n"), tf("query.sql", "EDITABLE", "-- TODO: viết phần này\nSELECT 1;\n"), tf("tests/test_visible.py", "VISIBLE_TEST", "def test_vi_du(db):\n    assert db is not None\n")],
  },
];

export const LAB_STACKS: LabStack[] = STACKS;
export const STACK_IDS: LabStackId[] = STACKS.map((s) => s.id);

/** Four more files for the `sp-many-tabs` state: enough open tabs to overflow the strip. */
export const EXTRA_FILES: LabDraftFile[] = [
  file("src/routes/health.js", "EDITABLE", "import { Router } from \"express\";\n\nexport const healthRouter = Router();\n\n// BEGIN SOLUTION\nhealthRouter.get(\"/\", (req, res) => res.json({ status: \"ok\" }));\n// END SOLUTION\n"),
  file("src/lib/format.js", "READ_ONLY", "/** Chuẩn hoá mã sách: bỏ khoảng trắng, viết hoa. */\nexport const normalizeCode = (raw) => raw.trim().toUpperCase();\n"),
  file("src/middleware/logger.js", "READ_ONLY", "export function logger(req, res, next) {\n  console.log(req.method + \" \" + req.originalUrl);\n  next();\n}\n"),
  file("README.md", "READ_ONLY", "# Tra cứu sách\n\nChạy `npm test` để chạy toàn bộ test.\n"),
];

/** What the solution run printed: install, then Vitest, as the runner keeps it (last 16 KB). */
export const BUILD_LOG = [
  "$ npm ci --offline",
  "added 148 packages in 5.8s",
  "",
  "$ npx vitest run --reporter=junit",
  " RUN  v3.2.4 /work",
  "",
  " ✓ tests/books.visible.test.js (4 tests) 61ms",
  " ✓ tests/books.hidden.test.js (6 tests) 74ms",
  "",
  " Test Files  2 passed (2)",
  "      Tests  10 passed (10)",
  "   Duration  1.12s",
  "",
  "$ npx vitest run  # mã khởi đầu",
  " ❯ tests/books.visible.test.js (4 tests | 3 failed) 58ms",
  " ❯ tests/books.hidden.test.js (6 tests | 4 failed) 66ms",
  "      Tests  7 failed | 3 passed (10)",
].join("\n");
