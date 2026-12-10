import type { LabTemplate } from "@/shared/types/lab";

/** `GET /courses/lab-templates` as learning serves it from `lab-templates/*.lab.yaml`. */
export const LAB_TEMPLATES: LabTemplate[] = [
  { id: "code-js-word-count", kind: "CODE", title: "Đếm từ bằng JavaScript", summary: "Đọc một dòng, in số từ; xử lý nhiều dấu cách và dòng trống.", stack: "JavaScript · Node 22", count: 6, minutes: 15 },
  { id: "code-python-sum-max", kind: "CODE", title: "Tổng và số lớn nhất bằng Python", summary: "Đọc n số từ đầu vào, in tổng và số lớn nhất; 3 test mẫu và 4 test ẩn.", stack: "Python 3.12", count: 7, minutes: 20 },
  { id: "env-nginx-proxy", kind: "ENVIRONMENT", title: "Dựng nginx làm reverse proxy", summary: "Chuyển cổng 80 về một API Node chạy sẵn, bật gzip, thêm header.", stack: "Ubuntu 24.04 · Node 22 · nginx", count: 3, minutes: 45 },
  { id: "env-node-broken-app", kind: "ENVIRONMENT", title: "Sửa ứng dụng Node bị hỏng", summary: "Ứng dụng tự chạy khi máy bật nhưng sập ở /books; đọc log, sửa, khởi động lại bằng labctl.", stack: "Ubuntu 24.04 · Node 22 · ứng dụng của bài", count: 2, minutes: 40 },
  { id: "env-postgres-backup", kind: "ENVIRONMENT", title: "Sao lưu và khôi phục PostgreSQL", summary: "pg_dump một cơ sở dữ liệu rồi khôi phục vào cơ sở dữ liệu mới, đúng dữ liệu.", stack: "Ubuntu 24.04 · PostgreSQL 16", count: 2, minutes: 35 },
  { id: "project-react-counter", kind: "PROJECT", title: "Bộ đếm React có kiểm thử", summary: "Hoàn thiện component Counter: tăng, giảm, đặt lại; 3 test Vitest mẫu và 2 test ẩn.", stack: "React 19 · Vite · Vitest", count: 5, minutes: 45 },
  { id: "project-spring-books", kind: "PROJECT", title: "API REST phân trang với Spring Boot", summary: "Viết GET /api/books có page và size; 2 test JUnit mẫu và 3 test ẩn.", stack: "Java 21 · Spring Boot 3.5 · JUnit", count: 5, minutes: 60 },
];
