/** Dev preview frames only: a fixed rendering of the cart lab's page and its console, so a fixture frame needs no bundler host. */
export const CART_PAGE = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}body{margin:0;padding:28px 24px;font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#16143a;background:#f6f5ff}
main{max-width:520px;margin:0 auto}h1{margin:0 0 16px;font-size:22px;letter-spacing:-.01em}
ul{list-style:none;margin:0;padding:0;background:#fff;border-radius:14px;box-shadow:0 1px 3px rgba(22,20,58,.08)}
li{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid #ecebf7}li:last-child{border:0}
li span:first-child{flex:1;font-weight:600}.qty{display:inline-flex;align-items:center;gap:8px}
button{font:inherit;cursor:pointer}.qty button{width:28px;height:28px;border-radius:8px;border:1px solid #d9d7ee;background:#fff;color:#16143a}
.price{min-width:92px;text-align:right;font-variant-numeric:tabular-nums;color:#5b5a7c}
.total{display:flex;justify-content:space-between;align-items:baseline;margin:16px 4px 12px;font-size:15px}.total strong{font-size:20px}
form{display:flex;gap:8px}input{flex:1;height:38px;border-radius:10px;border:1px solid #d9d7ee;padding:0 12px;font:inherit}
form button{height:38px;padding:0 16px;border-radius:10px;border:0;background:#4f46e5;color:#fff;font-weight:700}
</style></head><body><main><h1>Giỏ hàng</h1><ul>
<li><span>Khoá React 19 thực chiến</span><span class="qty"><button>−</button><output>1</output><button>+</button></span><span class="price">590.000 ₫</span></li>
<li><span>TypeScript cho dự án lớn</span><span class="qty"><button>−</button><output>2</output><button>+</button></span><span class="price">780.000 ₫</span></li>
<li><span>Git và quy trình nhóm</span><span class="qty"><button>−</button><output>1</output><button>+</button></span><span class="price">190.000 ₫</span></li>
</ul><p class="total"><span>Tổng</span><strong>1.560.000 ₫</strong></p>
<form onsubmit="return false"><input aria-label="Mã giảm giá" placeholder="GIAM10"><button>Áp dụng</button></form></main></body></html>`;

/** What the page logged; static here, the live preview forwards the iframe's console. */
export const CART_CONSOLE: { level: "log" | "warn" | "error"; text: string }[] = [
  { level: "log", text: "[vite] connected." },
  { level: "log", text: "Cart: 3 sản phẩm, tổng 1560000" },
  { level: "warn", text: "Warning: Each child in a list should have a unique \"key\" prop. Check the render method of `Cart`." },
];
