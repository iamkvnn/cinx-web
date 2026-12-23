import { previewProposal } from "@/shared/config/preview";
import type { AssistantEvent, AssistantModel, AssistantModels } from "@/shared/types/assistant";
import type { AssistantModelKey, AssistantModelKeys } from "@/features/profile/api/model-keys";
import { problem } from "./envelope";
import type { FixtureContext, FixtureReply, FixtureRoute } from "./types";

// picker flags: "mod-nokey" (only Tự động, keys possible), "mod-platform" (Cinx's models), "mod-own" (own-key models, one selected),
// "mod-fell" (a turn typed in the frame reports a fallback), "mod-invalid" / "mod-limit" (a turn typed in the frame ends on a key error).
// With none of them the server offers Tự động only and cannot store keys, so the picker is hidden.
// profile flags: "mk-none" (no key stored), "mk-off" (the server cannot store keys); a key typed "bad…" is refused, "off…" cannot reach the provider.
const flag = previewProposal;

const AUTO: AssistantModel = { ref: "auto", label: null, provider: null, source: "credits" };
const PLATFORM: AssistantModel[] = [
  { ref: "platform:m1", label: "Gemini 4 Hydrogen", provider: "google", source: "credits", weights: { input: 1, output: 4 } },
  { ref: "platform:m2", label: "Claude Sonnet 5.5", provider: "anthropic", source: "credits", weights: { input: 3, output: 12 } },
];
const OWN: AssistantModel[] = [
  { ref: "own:o1", label: "Claude Sonnet 5.5", provider: "anthropic", source: "own_key" },
  { ref: "own:o2", label: "GPT-6 Luna", provider: "openai", source: "own_key" },
];

function models(): AssistantModels {
  if (flag("mod-own") || flag("mod-fell") || flag("mod-invalid") || flag("mod-limit")) return { items: [AUTO, ...PLATFORM, ...OWN], selected: flag("mod-fell") ? "platform:m1" : "own:o1", keysAvailable: true };
  if (flag("mod-platform")) return { items: [AUTO, ...PLATFORM], selected: "auto", keysAvailable: true };
  if (flag("mod-nokey")) return { items: [AUTO], selected: "auto", keysAvailable: true };
  return { items: [AUTO], selected: "auto", keysAvailable: false };
}

const sse = (events: AssistantEvent[]): FixtureReply => ({
  contentType: "text/event-stream",
  body: events.map((e, i) => `id: ${i}\nevent: ${e.event}\ndata: ${JSON.stringify({ v: 2, turnId: "t-preview", seq: i, data: e.data })}\n\n`).join(""),
});

let sent = 0;
/** The scripted turn a message typed in a "mod-" frame gets: it ends the way the flag says. */
function chat(body: { message?: string; model?: string }): FixtureReply {
  sent += 1;
  const turnId = `t-mod-${sent}`;
  const session = { sessionId: "s-mod", turnId, persona: "learner" };
  if (flag("mod-fell")) {
    return sse([
      { event: "session", data: { ...session, model: { ref: "auto", label: null, source: "credits", fellBack: true } } },
      { event: "done", data: { answer: "Hôm nay bạn học tiếp bài kế tiếp, khoảng 9 phút.", capabilityId: "learner.progress_coach", credits: 1, billing: "credits" } },
    ]);
  }
  if (flag("mod-invalid") || flag("mod-limit")) {
    const invalid = flag("mod-invalid");
    return sse([
      { event: "session", data: { ...session, model: { ref: "own:o1", label: "Claude Sonnet 5.5", source: "own_key" } } },
      { event: "error", data: invalid
        ? { code: "MODEL_KEY_INVALID", detail: "Anthropic từ chối key của bạn (invalid x-api-key).", status: 409 }
        : { code: "MODEL_KEY_LIMIT", detail: "Tài khoản Anthropic của bạn đã hết hạn mức (rate limit exceeded).", status: 429 } },
    ]);
  }
  const own = body.model ? body.model.startsWith("own:") : flag("mod-own");
  const ref = body.model ?? (flag("mod-own") ? "own:o1" : "auto");
  const picked = [AUTO, ...PLATFORM, ...OWN].find((m) => m.ref === ref) ?? AUTO;
  return sse([
    { event: "session", data: { ...session, model: { ref: picked.ref, label: picked.label, source: picked.source } } },
    { event: "done", data: { answer: "Hôm nay bạn học tiếp bài kế tiếp, khoảng 9 phút.", capabilityId: "learner.progress_coach", credits: own ? 0 : 1, billing: own ? "own_key" : "credits" } },
  ]);
}

const KEYS: AssistantModelKey[] = [
  { provider: "anthropic", label: "Claude (Anthropic)", connected: true, last4: "a1b2", status: "VALID", validatedAt: "2026-11-26T09:00:00Z" },
  { provider: "openai", label: "ChatGPT (OpenAI)", connected: true, last4: "c3d4", status: "INVALID", validatedAt: "2026-11-20T09:00:00Z" },
  { provider: "google", label: "Gemini (Google)", connected: false },
];

// what the walk did to the keys in this frame
let stored: AssistantModelKey[] | null = null;

/** The keys the profile tab lists, in the three states a page has besides default. */
function keyRoutes(state: FixtureContext["state"]): FixtureRoute[] {
  stored ??= flag("mk-none") || state === "empty" ? KEYS.map(({ provider, label }) => ({ provider, label, connected: false })) : KEYS;
  const list = (): AssistantModelKeys => ({ available: !flag("mk-off"), items: stored! });
  const fail = (): FixtureReply => (state === "error" ? problem(500, "Preview error") : state === "loading" ? "never" : { body: list() });
  return [
    { method: "GET", path: "/assistant/model-keys", reply: fail },
    {
      method: "PUT",
      path: /^\/assistant\/model-keys\/(anthropic|openai|google)$/,
      reply: (req, m) => {
        const apiKey = String((req.body as { apiKey?: string })?.apiKey ?? "");
        if (apiKey.startsWith("bad")) return { status: 422, contentType: "application/problem+json", body: { status: 422, code: "MODEL_KEY_REFUSED", detail: "Key không dùng được: nhà cung cấp báo key không hợp lệ (invalid x-api-key)." } };
        if (apiKey.startsWith("off")) return problem(503, "Provider unreachable", "MODEL_PROVIDER_UNREACHABLE");
        const saved: AssistantModelKey = { provider: m![1] as AssistantModelKey["provider"], label: stored!.find((k) => k.provider === m![1])!.label, connected: true, last4: apiKey.slice(-4), status: "VALID", validatedAt: new Date().toISOString() };
        stored = stored!.map((k) => (k.provider === saved.provider ? saved : k));
        return { body: saved };
      },
    },
    {
      method: "DELETE",
      path: /^\/assistant\/model-keys\/(anthropic|openai|google)$/,
      reply: (_req, m) => {
        stored = stored!.map((k) => (k.provider === m![1] ? { provider: k.provider, label: k.label, connected: false } : k));
        return { status: 204 };
      },
    },
  ];
}

/** What the composer's model picker and the profile's key list ask the assistant for. Registered ahead of the chat routes so a "mod-" frame's turns answer here. */
export function assistantModelsRoutes({ state }: FixtureContext): FixtureRoute[] {
  const typed = flag("mod-own") || flag("mod-fell") || flag("mod-invalid") || flag("mod-limit") || flag("mod-platform");
  return [
    { method: "GET", path: "/assistant/models", reply: () => ({ body: models() }) },
    ...(typed ? [{ method: "POST", path: "/assistant/chat", reply: (req: { body: unknown }) => chat((req.body ?? {}) as { message?: string; model?: string }) }] : []),
    ...keyRoutes(state),
  ];
}
