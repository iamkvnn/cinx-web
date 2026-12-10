// The glossy things that float around the owl (demo v6, approved): SVG markup, picked by the topics the learner chose.

let uid = 0;
const T = (x: number, y: number, size: number, fill: string, text: string) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="800" fill="${fill}" font-family="Plus Jakarta Sans, sans-serif">${text}</text>`;
const GLOSS = (cx: number, cy: number, rx: number, ry: number) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".35"/>`;
const GRAD = (id: string, a: string, b: string) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;

export type ItemKind = "book" | "pencil" | "cap" | "video" | "aa" | "chat" | "palette" | "bulb" | "medal" | "pie" | "code";

const ART: Record<ItemKind, () => string> = {
  book: () => { const u = `wsb${++uid}`; return `<svg viewBox="0 0 80 80">${GRAD(u, "#60a5fa", "#6366f1")}<path d="M6 22 Q23 13 40 22 L40 70 Q23 61 6 70 Z" fill="url(#${u})"/><path d="M74 22 Q57 13 40 22 L40 70 Q57 61 74 70 Z" fill="url(#${u})"/><path d="M10 19 Q24 11 38 19 L38 63 Q24 55 10 63 Z" fill="#fff"/><path d="M70 19 Q56 11 42 19 L42 63 Q56 55 70 63 Z" fill="#eef2ff"/><path d="M16 28 h16 M16 35 h16 M16 42 h11 M48 28 h16 M48 35 h16 M48 42 h11" stroke="#c7d2fe" stroke-width="2.6" stroke-linecap="round"/></svg>`; },
  pencil: () => { const u = `wsp${++uid}`; return `<svg viewBox="0 0 80 80">${GRAD(u, "#fde047", "#f59e0b")}<g transform="rotate(38 40 40)"><rect x="33" y="4" width="14" height="10" rx="4" fill="#f9a8d4"/><rect x="33" y="12" width="14" height="5" fill="#cbd5e1"/><rect x="33" y="16" width="14" height="44" fill="url(#${u})"/><rect x="35.5" y="18" width="3" height="40" fill="#fff" opacity=".5"/><path d="M33 60 L40 76 L47 60 Z" fill="#fde7c7"/><path d="M37.6 70.5 L40 76 L42.4 70.5 Z" fill="#1e1b4b"/></g></svg>`; },
  cap: () => { const u = `wsc${++uid}`; return `<svg viewBox="0 0 80 80">${GRAD(u, "#6366f1", "#312e81")}<path d="M20 40 L20 55 Q40 66 60 55 L60 40 L40 48 Z" fill="#1e1b4b"/><path d="M4 34 L40 19 L76 34 L40 49 Z" fill="url(#${u})"/>${GLOSS(30, 30, 12, 3.5)}<path d="M40 34 L66 40 L66 56" stroke="#fbbf24" stroke-width="2.6" fill="none"/><circle cx="66" cy="59" r="4" fill="#fbbf24"/><circle cx="40" cy="34" r="3" fill="#fbbf24"/></svg>`; },
  video: () => { const u = `wsv${++uid}`; return `<svg viewBox="0 0 96 64">${GRAD(u, "#f472b6", "#fb923c")}<rect x="2" y="2" width="92" height="60" rx="12" fill="url(#${u})"/><path d="M2 48 L28 30 L44 42 L62 26 L94 50 Q94 62 82 62 L14 62 Q2 62 2 50 Z" fill="#fff" opacity=".2"/><circle cx="48" cy="29" r="14" fill="#fff"/><path d="M44 22 L56 29 L44 36 Z" fill="#ec4899"/><rect x="10" y="53" width="76" height="4" rx="2" fill="#fff" opacity=".35"/><rect x="10" y="53" width="32" height="4" rx="2" fill="#fff"/></svg>`; },
  aa: () => { const u = `wsa${++uid}`; return `<svg viewBox="0 0 80 80">${GRAD(u, "#f0abfc", "#c026d3")}<path d="M22 58 L16 74 L34 60 Z" fill="#c026d3"/><rect x="6" y="10" width="68" height="52" rx="20" fill="url(#${u})"/>${GLOSS(28, 20, 13, 4)}${T(40, 46, 26, "#fff", "Aa")}</svg>`; },
  chat: () => `<svg viewBox="0 0 80 80"><path d="M54 52 L64 68 L42 56 Z" fill="#fff"/><rect x="6" y="12" width="66" height="46" rx="18" fill="#fff"/>${T(39, 42, 19, "#4338ca", "Hi!")}</svg>`,
  palette: () => `<svg viewBox="0 0 80 80"><path d="M40 8 C61 8 76 23 76 40 C76 53 65 55 56 53 C48 51 46 59 50 65 C53 71 47 74 40 74 C21 74 4 59 4 40 C4 21 20 8 40 8 Z" fill="#fde7c7"/>${GLOSS(26, 18, 12, 4)}<circle cx="24" cy="32" r="6.5" fill="#ef4444"/><circle cx="40" cy="21" r="6.5" fill="#3b82f6"/><circle cx="57" cy="27" r="6.5" fill="#22c55e"/><circle cx="22" cy="51" r="6.5" fill="#a855f7"/></svg>`,
  bulb: () => { const u = `wsl${++uid}`; return `<svg viewBox="0 0 80 80"><defs><radialGradient id="${u}" cx=".4" cy=".35"><stop offset="0" stop-color="#fef9c3"/><stop offset="1" stop-color="#facc15"/></radialGradient></defs><circle cx="40" cy="33" r="31" fill="#fde047" opacity=".25"/><circle cx="40" cy="33" r="22" fill="url(#${u})"/><path d="M33 37 q3.5 -9 7 0 q3.5 -9 7 0" stroke="#f59e0b" stroke-width="2.4" fill="none" stroke-linecap="round"/><rect x="31" y="53" width="18" height="14" rx="4" fill="#94a3b8"/><path d="M31 59 h18" stroke="#64748b" stroke-width="2"/></svg>`; },
  medal: () => { const u = `wsm${++uid}`; return `<svg viewBox="0 0 80 80">${GRAD(u, "#fde68a", "#f59e0b")}<path d="M26 54 L20 76 L31 70 L37 60 Z M54 54 L60 76 L49 70 L43 60 Z" fill="#6366f1"/><circle cx="40" cy="38" r="26" fill="url(#${u})"/>${GLOSS(31, 24, 10, 4)}<path d="M40 24 L44 34 L55 34 L46 41 L49 52 L40 45 L31 52 L34 41 L25 34 L36 34 Z" fill="#fff"/></svg>`; },
  pie: () => `<svg viewBox="0 0 80 80"><circle cx="38" cy="44" r="28" fill="#a78bfa"/><path d="M38 44 L66 44 A28 28 0 0 1 24 68.2 Z" fill="#f472b6"/><path d="M42 39 L42 11 A28 28 0 0 1 70 39 Z" fill="#22d3ee"/>${GLOSS(26, 30, 9, 4)}</svg>`,
  code: () => `<svg viewBox="0 0 80 80"><rect x="4" y="20" width="72" height="40" rx="20" fill="#ede9fe"/>${T(40, 47, 20, "#6d28d9", "&lt;/&gt;")}</svg>`,
};

/** The wide items (video) are drawn larger than the square ones. */
export const WIDE: ReadonlySet<ItemKind> = new Set(["video"]);

export function itemArt(kind: ItemKind) {
  return ART[kind]();
}

// a topic's name decides two of the things; the rest are about learning in general
const BY_TOPIC: [RegExp, ItemKind[]][] = [
  [/anh|ngoại ngữ|ngôn ngữ|english|nhật|hàn|trung|language/i, ["aa", "chat"]],
  [/thiết kế|đồ hoạ|đồ họa|design|ui|ux|vẽ/i, ["palette", "pencil"]],
  [/lập trình|code|web|phần mềm|software|developer|ai\b|trí tuệ/i, ["code", "bulb"]],
  [/dữ liệu|data|phân tích|kinh doanh|marketing|tài chính|business/i, ["pie", "bulb"]],
];
const GENERAL: ItemKind[] = ["book", "cap", "video", "medal", "pencil", "bulb", "aa", "pie"];

/** Up to `n` things for the chosen topics, topic-specific ones first, without repeats. */
export function itemsFor(topics: string[], n: number): ItemKind[] {
  const picked: ItemKind[] = [];
  for (const name of topics) for (const [re, kinds] of BY_TOPIC) if (re.test(name)) picked.push(...kinds);
  return [...new Set([...picked, ...GENERAL])].slice(0, n);
}
