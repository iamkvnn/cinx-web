import type { LabDraftStep, LabEnvironmentImage, LabRecipe, LabRecipeCatalog } from "@/shared/types/lab-environment";

/** The environment lab "Dựng nginx làm reverse proxy cho API Node" (image ubuntu-node) and the five base images, as fixture data. */

export const LAB_ENV_TITLE = "Lab: Dựng nginx làm reverse proxy cho API Node";

const SIZE = { cpus: 1, memoryMb: 1024, diskMb: 2048 };
const UBUNTU = ["Ubuntu 24.04", "bash", "git", "curl", "vim", "nano", "build-essential"];

export const ENV_IMAGES: LabEnvironmentImage[] = [
  { id: "ubuntu-base", label: "Ubuntu 24.04", tools: UBUNTU, egress: ["archive.ubuntu.com", "security.ubuntu.com", "github.com"], ...SIZE },
  { id: "ubuntu-node", label: "Ubuntu 24.04 · Node 22", tools: [...UBUNTU, "Node 22", "pnpm"], egress: ["archive.ubuntu.com", "security.ubuntu.com", "registry.npmjs.org", "github.com"], ...SIZE },
  { id: "ubuntu-python", label: "Ubuntu 24.04 · Python 3.12", tools: [...UBUNTU, "Python 3.12", "pip", "venv"], egress: ["archive.ubuntu.com", "security.ubuntu.com", "pypi.org", "files.pythonhosted.org", "github.com"], ...SIZE },
  { id: "ubuntu-java", label: "Ubuntu 24.04 · JDK 21", tools: [...UBUNTU, "JDK 21", "Maven"], egress: ["archive.ubuntu.com", "security.ubuntu.com", "repo.maven.apache.org", "github.com"], ...SIZE },
  { id: "ubuntu-postgres", label: "Ubuntu 24.04 · PostgreSQL 16", tools: [...UBUNTU, "PostgreSQL 16", "psql"], egress: ["archive.ubuntu.com", "security.ubuntu.com", "github.com"], ...SIZE },
];

export const STATEMENT = `Nhóm của bạn có một **API Node** nghe ở cổng 3000. Nhiệm vụ của bạn là đặt **nginx** phía trước làm reverse proxy để mọi người truy cập qua cổng 80, có nén gzip và đóng dấu máy phục vụ.

### Máy của bạn
Máy Ubuntu 24.04 đã có Node 22. Ứng dụng nằm ở \`/home/learner/lab/app\` và **đã chạy sẵn** ở cổng 3000: thử \`curl -s localhost:3000/api/books\`.

### Cách làm bài
- Bốn nhiệm vụ làm theo **thứ tự tuỳ ý**; mỗi nhiệm vụ có một script kiểm riêng.
- Bạn có terminal, trình soạn tệp và khung xem trước trang web ở cổng 80.
- Bấm **Nộp** khi muốn chấm: máy chạy lần lượt các script kiểm và cho điểm theo số nhiệm vụ đạt.

> Phiên làm bài kéo dài 60 phút. Hết phiên, máy bị xoá và lần sau bạn bắt đầu từ máy mới; điểm đã nộp vẫn được giữ.`;

export const SETUP_SCRIPT = `#!/bin/bash
set -e
LAB=/home/learner/lab
mkdir -p $LAB/app
cat > $LAB/app/server.js <<'EOF'
const http = require('http');
const books = [{ code: 'VH0101', title: 'Dế Mèn phiêu lưu ký' }, { code: 'KH0202', title: 'Vũ trụ trong vỏ hạt dẻ' }];
http.createServer((req, res) => {
  if (req.url !== '/api/books') return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': 'application/json', Vary: 'Accept-Encoding' });
  res.end(JSON.stringify(books));
}).listen(3000);
EOF
chown -R learner:learner $LAB
su learner -c "cd $LAB/app && nohup node server.js > ../server.log 2>&1 &"
sleep 1
`;

/** The wrong check of task 3 in the failed state: it asks port 3000 and greps a header the app sets itself. */
export const BUGGY_GZIP_CHECK = `#!/bin/bash
curl -sI -H "Accept-Encoding: gzip" localhost:3000/api/books | grep -qi "accept-encoding" && exit 0
echo "Phản hồi chưa có Content-Encoding: gzip. Kiểm tra gzip_types đã có application/json chưa."
exit 1
`;

const CONF = "/etc/nginx/sites-available/default";

export const TASKS: LabDraftStep[] = [
  {
    id: "t-install",
    title: "Cài nginx và bật dịch vụ",
    body: `Máy chưa có nginx. Cài gói \`nginx\` bằng \`apt\` rồi khởi động dịch vụ.

Container không có systemd, nên dùng \`sudo service nginx start\` thay cho \`systemctl\`.`,
    checkScript: `#!/bin/bash
if pgrep -x nginx > /dev/null; then exit 0; fi
echo "nginx chưa chạy. Cài bằng apt rồi khởi động: sudo service nginx start"
exit 1
`,
    solveScript: `#!/bin/bash
apt-get install -y nginx
service nginx start
`,
    hints: ["`sudo apt install -y nginx` (apt đi qua proxy của lab, không cần cấu hình thêm).", "Cài xong nginx chưa tự chạy trong container: dùng `sudo service nginx start`."],
  },
  {
    id: "t-proxy",
    title: "Chuyển mọi yêu cầu ở cổng 80 về API ở cổng 3000",
    body: `Sửa \`${CONF}\` để mọi yêu cầu tới cổng 80 được chuyển tiếp tới API ở \`127.0.0.1:3000\`.

Xong khi \`curl -s localhost/api/books\` trả danh sách sách. Nhớ \`nginx -t\` trước khi nạp lại cấu hình.`,
    checkScript: `#!/bin/bash
if curl -s localhost/api/books | grep -q "VH0101"; then exit 0; fi
echo "curl localhost/api/books chưa trả danh sách sách. Kiểm tra proxy_pass trong ${CONF}"
exit 1
`,
    solveScript: `#!/bin/bash
cat > ${CONF} <<'EOF'
server {
  listen 80 default_server;
  location / {
    proxy_pass http://127.0.0.1:3000;
  }
}
EOF
nginx -t && service nginx reload
`,
    hints: ["Khối `location / { … }` với chỉ thị `proxy_pass http://127.0.0.1:3000;`.", "Sau khi sửa: `sudo nginx -t && sudo service nginx reload`."],
  },
  {
    id: "t-gzip",
    title: "Bật nén gzip cho phản hồi JSON",
    body: `Bật \`gzip\` trong khối \`location /\` và cho phép nén \`application/json\` (mặc định nginx chỉ nén \`text/html\`).

Xong khi phản hồi cho yêu cầu có \`Accept-Encoding: gzip\` mang \`Content-Encoding: gzip\`.`,
    checkScript: `#!/bin/bash
if curl -s -D - -o /dev/null -H "Accept-Encoding: gzip" localhost/api/books | grep -qi "^content-encoding: gzip"; then exit 0; fi
echo "Phản hồi chưa có Content-Encoding: gzip. Kiểm tra gzip_types đã có application/json chưa."
exit 1
`,
    solveScript: `#!/bin/bash
sed -i 's#location / {#location / {\\n    gzip on;\\n    gzip_types application/json;#' ${CONF}
nginx -t && service nginx reload
`,
    hints: ["Hai chỉ thị cần có: `gzip on;` và `gzip_types application/json;`.", "Thử bằng `curl -sI -H 'Accept-Encoding: gzip' localhost/api/books`."],
  },
  {
    id: "t-header",
    title: "Thêm header X-Served-By: cinx-lab vào mọi phản hồi",
    body: `Thêm header \`X-Served-By: cinx-lab\` vào phản hồi của nginx bằng \`add_header\`.

Thêm \`always\` để header có mặt cả khi API trả lỗi.`,
    checkScript: `#!/bin/bash
if curl -sI localhost/api/books | grep -qi "^x-served-by: cinx-lab"; then exit 0; fi
echo "Chưa thấy header X-Served-By trong phản hồi của localhost."
exit 1
`,
    solveScript: `#!/bin/bash
sed -i 's#location / {#location / {\\n    add_header X-Served-By cinx-lab always;#' ${CONF}
nginx -t && service nginx reload
`,
    hints: ["`add_header X-Served-By cinx-lab always;` đặt trong khối `location /`."],
  },
];

/** What each check prints on a fresh machine: the message a learner would see. */
export const FAIL_MESSAGES = TASKS.map((t) => /echo "([^"]+)"/.exec(t.checkScript)?.[1] ?? "");

export const SETUP_LOG = `[chuẩn bị] tạo /home/learner/lab/app/server.js
[chuẩn bị] chown -R learner:learner /home/learner/lab
[chuẩn bị] khởi động node server.js (cổng 3000)
[chuẩn bị] curl localhost:3000/api/books → 200`;

export const SOLVE_LOGS: Record<string, string> = {
  "t-install": `Reading package lists... Done
Setting up nginx (1.24.0-2ubuntu7) ...
 * Starting nginx nginx  [ OK ]`,
  "t-proxy": `nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful
 * Reloading nginx configuration nginx  [ OK ]`,
  "t-gzip": `nginx: configuration file /etc/nginx/nginx.conf test is successful
 * Reloading nginx configuration nginx  [ OK ]`,
  "t-header": `nginx: configuration file /etc/nginx/nginx.conf test is successful
 * Reloading nginx configuration nginx  [ OK ]`,
};

/** The fake machine's `server.js`, for `cat app/server.js` in the test terminal. */
export const SERVER_JS = SETUP_SCRIPT.split("<<'EOF'\n")[1]?.split("\nEOF")[0] ?? "";


// ---------- D.2: the recipe catalog and the recipes of the fixtures ----------

/** `GET /courses/lab-environments`, `recipe`: the allow-list, the services per image and the limits. */
/** Generated from `cinx/contracts/labs/cinx-lab-environments.yaml` (schemaVersion 1.2), so the board shows the real catalog. */
export const RECIPE_CATALOG: LabRecipeCatalog = {
  "packages": [
    "curl",
    "wget",
    "httpie",
    "netcat-openbsd",
    "dnsutils",
    "iproute2",
    "iputils-ping",
    "traceroute",
    "socat",
    "openssl",
    "sqlite3",
    "postgresql-client",
    "mariadb-client",
    "redis-tools",
    "make",
    "gcc",
    "g++",
    "cmake",
    "python3-venv",
    "python3-pip",
    "golang-go",
    "ruby",
    "php-cli",
    "shellcheck",
    "jq",
    "yq",
    "tree",
    "ripgrep",
    "fd-find",
    "bat",
    "tmux",
    "rsync",
    "unzip",
    "zip",
    "git-lfs",
    "vim",
    "nano",
    "apache2-utils",
    "nodejs",
    "htop",
    "lsof",
    "sysstat",
    "procps",
    "logrotate"
  ],
  "packageInfo": [
    {
      "name": "curl",
      "category": "network",
      "description": "Gửi yêu cầu HTTP từ dòng lệnh, kiểm tra API",
      "preinstalled": [
        "ubuntu-base",
        "ubuntu-node",
        "ubuntu-python",
        "ubuntu-java",
        "ubuntu-postgres"
      ]
    },
    {
      "name": "wget",
      "category": "network",
      "description": "Tải tệp qua HTTP/HTTPS",
      "preinstalled": [
        "ubuntu-base",
        "ubuntu-node",
        "ubuntu-python",
        "ubuntu-java",
        "ubuntu-postgres"
      ]
    },
    {
      "name": "httpie",
      "category": "network",
      "description": "Gọi API với cú pháp dễ đọc, có màu",
      "preinstalled": []
    },
    {
      "name": "netcat-openbsd",
      "category": "network",
      "description": "Mở kết nối TCP/UDP, thử cổng có đang nghe",
      "preinstalled": []
    },
    {
      "name": "dnsutils",
      "category": "network",
      "description": "dig, nslookup để tra DNS",
      "preinstalled": []
    },
    {
      "name": "iproute2",
      "category": "network",
      "description": "ip, ss: xem địa chỉ, tuyến và socket",
      "preinstalled": []
    },
    {
      "name": "iputils-ping",
      "category": "network",
      "description": "ping một máy để kiểm tra kết nối",
      "preinstalled": []
    },
    {
      "name": "traceroute",
      "category": "network",
      "description": "Lần đường gói tin đi qua các chặng",
      "preinstalled": []
    },
    {
      "name": "socat",
      "category": "network",
      "description": "Nối hai luồng dữ liệu, chuyển tiếp cổng",
      "preinstalled": []
    },
    {
      "name": "openssl",
      "category": "network",
      "description": "Tạo khoá, chứng chỉ TLS, kiểm tra HTTPS",
      "preinstalled": []
    },
    {
      "name": "sqlite3",
      "category": "database",
      "description": "Cơ sở dữ liệu trong một tệp, có trình dòng lệnh",
      "preinstalled": []
    },
    {
      "name": "postgresql-client",
      "category": "database",
      "description": "psql, pg_dump, pg_restore để làm việc với PostgreSQL",
      "preinstalled": []
    },
    {
      "name": "mariadb-client",
      "category": "database",
      "description": "mysql, mysqldump cho MariaDB và MySQL",
      "preinstalled": []
    },
    {
      "name": "redis-tools",
      "category": "database",
      "description": "redis-cli để đọc ghi Redis",
      "preinstalled": []
    },
    {
      "name": "make",
      "category": "build",
      "description": "Chạy các bước build trong Makefile",
      "preinstalled": []
    },
    {
      "name": "gcc",
      "category": "build",
      "description": "Trình biên dịch C",
      "preinstalled": []
    },
    {
      "name": "g++",
      "category": "build",
      "description": "Trình biên dịch C++",
      "preinstalled": []
    },
    {
      "name": "cmake",
      "category": "build",
      "description": "Sinh tệp build cho dự án C/C++",
      "preinstalled": []
    },
    {
      "name": "python3-venv",
      "category": "build",
      "description": "Tạo môi trường ảo Python riêng cho dự án",
      "preinstalled": []
    },
    {
      "name": "python3-pip",
      "category": "build",
      "description": "Cài thư viện Python từ PyPI",
      "preinstalled": []
    },
    {
      "name": "golang-go",
      "category": "build",
      "description": "Ngôn ngữ Go 1.22 và công cụ go",
      "preinstalled": []
    },
    {
      "name": "ruby",
      "category": "build",
      "description": "Ngôn ngữ Ruby và irb",
      "preinstalled": []
    },
    {
      "name": "php-cli",
      "category": "build",
      "description": "Chạy PHP từ dòng lệnh",
      "preinstalled": []
    },
    {
      "name": "shellcheck",
      "category": "build",
      "description": "Tìm lỗi trong script bash",
      "preinstalled": []
    },
    {
      "name": "jq",
      "category": "cli",
      "description": "Lọc và biến đổi JSON",
      "preinstalled": []
    },
    {
      "name": "yq",
      "category": "cli",
      "description": "Lọc và biến đổi YAML",
      "preinstalled": []
    },
    {
      "name": "tree",
      "category": "cli",
      "description": "Xem thư mục dạng cây",
      "preinstalled": []
    },
    {
      "name": "ripgrep",
      "category": "cli",
      "description": "Tìm chữ trong tệp rất nhanh (rg)",
      "preinstalled": []
    },
    {
      "name": "fd-find",
      "category": "cli",
      "description": "Tìm tệp theo tên (fdfind)",
      "preinstalled": []
    },
    {
      "name": "bat",
      "category": "cli",
      "description": "cat có tô màu cú pháp và số dòng",
      "preinstalled": []
    },
    {
      "name": "tmux",
      "category": "cli",
      "description": "Nhiều cửa sổ terminal trong một phiên",
      "preinstalled": []
    },
    {
      "name": "rsync",
      "category": "cli",
      "description": "Chép và đồng bộ thư mục",
      "preinstalled": []
    },
    {
      "name": "unzip",
      "category": "cli",
      "description": "Giải nén tệp .zip",
      "preinstalled": []
    },
    {
      "name": "zip",
      "category": "cli",
      "description": "Nén thành tệp .zip",
      "preinstalled": []
    },
    {
      "name": "git-lfs",
      "category": "cli",
      "description": "Git cho tệp lớn",
      "preinstalled": []
    },
    {
      "name": "vim",
      "category": "cli",
      "description": "Trình soạn vim",
      "preinstalled": [
        "ubuntu-base",
        "ubuntu-node",
        "ubuntu-python",
        "ubuntu-java",
        "ubuntu-postgres"
      ]
    },
    {
      "name": "nano",
      "category": "cli",
      "description": "Trình soạn nano, dễ cho người mới",
      "preinstalled": [
        "ubuntu-base",
        "ubuntu-node",
        "ubuntu-python",
        "ubuntu-java",
        "ubuntu-postgres"
      ]
    },
    {
      "name": "apache2-utils",
      "category": "web",
      "description": "ab để đo tải, htpasswd để tạo mật khẩu",
      "preinstalled": []
    },
    {
      "name": "nodejs",
      "category": "web",
      "description": "Node.js 22 và npm",
      "preinstalled": [
        "ubuntu-node"
      ]
    },
    {
      "name": "htop",
      "category": "monitor",
      "description": "Xem tiến trình, CPU và RAM theo thời gian thực",
      "preinstalled": []
    },
    {
      "name": "lsof",
      "category": "monitor",
      "description": "Xem tiến trình nào đang mở tệp hay cổng",
      "preinstalled": []
    },
    {
      "name": "sysstat",
      "category": "monitor",
      "description": "iostat, mpstat, pidstat để đo hiệu năng",
      "preinstalled": []
    },
    {
      "name": "procps",
      "category": "monitor",
      "description": "ps, top, free, watch",
      "preinstalled": [
        "ubuntu-base",
        "ubuntu-node",
        "ubuntu-python",
        "ubuntu-java",
        "ubuntu-postgres"
      ]
    },
    {
      "name": "logrotate",
      "category": "monitor",
      "description": "Xoay vòng và nén tệp log",
      "preinstalled": []
    }
  ],
  "services": [
    {
      "id": "nginx",
      "label": "nginx",
      "description": "Máy chủ web và reverse proxy",
      "images": null,
      "editable": [
        "/etc/nginx/sites-available",
        "/etc/nginx/sites-enabled",
        "/etc/nginx/conf.d",
        "/var/www/html"
      ],
      "ports": [
        80,
        443
      ]
    },
    {
      "id": "apache2",
      "label": "Apache HTTP Server",
      "description": "Máy chủ web với .htaccess và module",
      "images": null,
      "editable": [
        "/etc/apache2/sites-available",
        "/etc/apache2/sites-enabled",
        "/etc/apache2/conf-available",
        "/var/www/html"
      ],
      "ports": [
        80
      ]
    },
    {
      "id": "redis",
      "label": "Redis",
      "description": "Bộ nhớ đệm khoá-giá trị",
      "images": null,
      "editable": [
        "/etc/redis/redis.conf"
      ],
      "ports": [
        6379
      ]
    },
    {
      "id": "postgresql",
      "label": "PostgreSQL 16",
      "description": "Cơ sở dữ liệu quan hệ",
      "images": [
        "ubuntu-postgres"
      ],
      "editable": [
        "/etc/postgresql/16/main/postgresql.conf",
        "/etc/postgresql/16/main/pg_hba.conf"
      ],
      "ports": [
        5432
      ]
    },
    {
      "id": "mariadb",
      "label": "MariaDB",
      "description": "Cơ sở dữ liệu tương thích MySQL; learner là quản trị qua socket",
      "images": null,
      "editable": [
        "/etc/mysql/mariadb.conf.d"
      ],
      "ports": [
        3306
      ]
    },
    {
      "id": "memcached",
      "label": "Memcached",
      "description": "Bộ nhớ đệm phân tán đơn giản",
      "images": null,
      "editable": [
        "/etc/memcached.conf"
      ],
      "ports": [
        11211
      ]
    },
    {
      "id": "rabbitmq",
      "label": "RabbitMQ",
      "description": "Hàng đợi tin nhắn AMQP, có trang quản lý ở cổng 15672",
      "images": null,
      "editable": [
        "/etc/rabbitmq"
      ],
      "ports": [
        5672,
        15672
      ]
    },
    {
      "id": "mosquitto",
      "label": "Mosquitto (MQTT)",
      "description": "Broker MQTT cho bài IoT",
      "images": null,
      "editable": [
        "/etc/mosquitto/conf.d"
      ],
      "ports": [
        1883
      ]
    }
  ],
  "limits": {
    "maxPackages": 30,
    "maxFiles": 50,
    "maxFileBytes": 262144,
    "maxLearnerScriptBytes": 32768,
    "maxAppCommandChars": 500
  }
} as LabRecipeCatalog;

export const EMPTY_RECIPE: LabRecipe = { packages: [], services: [], files: [], learnerScript: "" };

/** The STANDARD lab of the board: nginx installed and editable, the API as a file, dependencies from the learner script. */
export const NGINX_RECIPE: LabRecipe = {
  packages: ["nginx", "jq", "apache2-utils"],
  services: [{ id: "nginx", learnerEditable: true }],
  files: [
    { path: "app/server.js", content: SERVER_JS, executable: false },
    { path: "app/package.json", content: '{\n  "name": "books-api",\n  "private": true,\n  "scripts": { "start": "node server.js" }\n}\n', executable: false },
    { path: "bin/start-api.sh", content: "#!/bin/bash\n# the API on port 3000, in the background\ncd \"$(dirname \"$0\")/../app\" && nohup node server.js > ../server.log 2>&1 &\n", executable: true },
  ],
  learnerScript: "#!/bin/bash\nset -e\ncd /home/learner/lab/app\nnpm install --no-audit --no-fund\n",
};

/** A ROOT lab keeps a small recipe under its setup script. */
export const ROOT_RECIPE: LabRecipe = { packages: ["jq", "tree"], services: [], files: [], learnerScript: "" };

/** The tasks of a STANDARD machine: nginx is already installed, so the first task starts it with `labctl` and the others reload with it. */
export function standardTasks(): LabDraftStep[] {
  return TASKS.map((t) => {
    if (t.id === "t-install") {
      return {
        ...t,
        title: "Bật nginx bằng labctl",
        body: "nginx đã được cài sẵn trong máy nhưng chưa chạy. Xem trạng thái bằng `labctl status nginx`, rồi khởi động nó.\n\nMáy này không có sudo: `labctl` là cách điều khiển dịch vụ.",
        solveScript: "#!/bin/bash\nlabctl restart nginx\n",
        hints: ["`labctl status nginx` cho biết nginx đang chạy hay không.", "`labctl restart nginx` khởi động dịch vụ."],
      };
    }
    return {
      ...t,
      body: t.body.replace("Nhớ `nginx -t` trước khi nạp lại cấu hình.", "Áp cấu hình bằng `labctl reload nginx`: nó chạy `nginx -t` trước khi nạp."),
      solveScript: t.solveScript.replaceAll("nginx -t && service nginx reload", "labctl reload nginx"),
      hints: t.hints.map((h) => h.replace("`sudo nginx -t && sudo service nginx reload`", "`labctl reload nginx`")),
    };
  });
}
