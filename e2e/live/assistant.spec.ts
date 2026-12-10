import { test } from "@playwright/test";

/** The assistant dock: no assistant service and no LLM endpoint on this stack (every /assistant/* call answers 500). */
test.skip("L-10 assistant dock: one real chat turn (assistant service down: GET /assistant/memory-consent answers 500)", () => {});
