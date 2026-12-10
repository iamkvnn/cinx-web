import type { LabEnvironmentStep } from "@/shared/types/lab-environment";

/** The content of the nginx ENVIRONMENT lab (flow 2026-11-15-lab-d-environment): intro, four tasks, messages, solve scripts. */

export const ENV_TITLE = "Dựng nginx làm reverse proxy cho API Node";

export const ENV_IMAGE = {
  id: "ubuntu-node" as const,
  label: "Ubuntu 24.04 · Node 22",
  tools: ["git", "curl", "vim", "nano", "build-essential", "Node 22", "pnpm"],
  egress: ["archive.ubuntu.com", "security.ubuntu.com", "registry.npmjs.org", "pypi.org", "files.pythonhosted.org", "repo.maven.apache.org", "github.com"],
  cpus: 1,
  memoryMb: 1024,
  diskMb: 2048,
};

export const ENV_STATEMENT = `Nhóm bạn có một **API Node** đã chạy sẵn ở \`localhost:3000\` (mã ở \`/home/learner/lab/app/server.js\`, giảng viên đã cài và bật sẵn). Hiện chỉ máy này gọi được nó. Việc của bạn là đặt **nginx** phía trước để mọi người vào API qua cổng **80**.

### Bạn có gì trong máy
- Một máy Ubuntu 24.04 riêng, tài khoản \`learner\` có \`sudo\` không cần mật khẩu.
- Terminal, trình soạn tệp và trang xem trước cổng 80 ngay trong trình duyệt.
- Mạng ra ngoài chỉ đi qua proxy cho phép: kho gói Ubuntu, npm, PyPI, Maven và GitHub.

> Bốn việc dưới đây làm theo thứ tự nào cũng được. Chỉ khi bấm **Nộp bài**, hệ thống mới chạy từng phép kiểm tra trong máy của bạn. Hết phiên là máy bị xoá, nên nhớ nộp trước khi hết giờ.`;

export const ENV_STEPS: LabEnvironmentStep[] = [
  {
    id: "st-1",
    title: "Cài nginx và bật dịch vụ",
    body: `Máy chưa có nginx. Cài gói \`nginx\` bằng \`apt\` rồi khởi động dịch vụ để nó lắng nghe ở cổng 80.

\`\`\`bash
sudo apt-get update
sudo apt-get install -y nginx
sudo service nginx start
\`\`\`

Kiểm tra nhanh: \`curl -I localhost\` phải trả về \`HTTP/1.1 200 OK\`.`,
    hints: ["Máy đi ra ngoài qua proxy đã cấu hình sẵn cho apt, nên `apt-get` chạy bình thường.", "Nếu `service nginx start` báo lỗi, chạy `sudo nginx -t` để xem cấu hình sai ở đâu."],
  },
  {
    id: "st-2",
    title: "Chuyển mọi yêu cầu ở cổng 80 về API ở cổng 3000",
    body: `Sửa tệp cấu hình mặc định để nginx làm **reverse proxy**: mọi đường dẫn gửi tới cổng 80 được chuyển tiếp cho API đang chạy ở cổng 3000.

\`\`\`nginx
location / {
    proxy_pass http://127.0.0.1:3000;
}
\`\`\`

Sửa \`/etc/nginx/sites-available/default\` (cần \`sudo\`), kiểm tra bằng \`sudo nginx -t\`, rồi \`sudo service nginx reload\`.`,
    hints: ["Trong khối `server { … }`, thay dòng `try_files $uri $uri/ =404;` bằng `proxy_pass`.", "Thêm `proxy_set_header Host $host;` để API biết tên miền gốc của yêu cầu."],
  },
  {
    id: "st-3",
    title: "Bật nén gzip cho phản hồi JSON",
    body: `Mặc định nginx không nén JSON. Bật \`gzip\` để phản hồi của API nhỏ đi khi trình duyệt gửi \`Accept-Encoding: gzip\`.

\`\`\`nginx
gzip on;
gzip_types application/json;
\`\`\`

Đặt hai dòng này trong khối \`server\`, nạp lại cấu hình rồi thử: \`curl -sI -H 'Accept-Encoding: gzip' localhost/api/books\`.`,
    hints: ["`gzip_types` mặc định chỉ có `text/html`, nên JSON phải được liệt kê thêm.", "Header cần thấy trong phản hồi: `Content-Encoding: gzip`."],
  },
  {
    id: "st-4",
    title: "Thêm header X-Served-By: cinx-lab vào mọi phản hồi",
    body: `Mỗi phản hồi đi qua nginx phải mang header \`X-Served-By: cinx-lab\`, để nhóm vận hành biết nó đã đi qua máy chủ này.

\`\`\`nginx
add_header X-Served-By cinx-lab always;
\`\`\`

Thêm vào khối \`server\`, nạp lại, rồi kiểm tra bằng \`curl -sI localhost\`.`,
    hints: ["Dùng `add_header` kèm `always` để header có cả khi phản hồi là lỗi 404 hay 500."],
  },
];

/** What each check prints when it fails (the instructor writes it as the hint). */
export const FAIL_MESSAGES: Record<string, string> = {
  "st-1": "nginx chưa chạy. Cài bằng apt rồi khởi động: sudo service nginx start",
  "st-2": "curl localhost/api/books chưa trả danh sách sách. Kiểm tra proxy_pass trong /etc/nginx/sites-available/default",
  "st-3": "Phản hồi chưa có Content-Encoding: gzip. Kiểm tra gzip_types đã có application/json chưa.",
  "st-4": "Chưa thấy header X-Served-By trong phản hồi của localhost.",
};

/** What each check prints when it passes. */
export const PASS_MESSAGES: Record<string, string> = {
  "st-1": "nginx đang chạy (pid 412), cổng 80 đã mở.",
  "st-2": "curl localhost/api/books trả về 6 cuốn sách.",
  "st-3": "Phản hồi có Content-Encoding: gzip (812 B xuống 391 B).",
  "st-4": "Có header X-Served-By: cinx-lab.",
};
