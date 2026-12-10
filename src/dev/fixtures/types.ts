/** Who the preview frame is signed in as; a guest has no session at all. */
export type Persona = "guest" | "learner" | "instructor";

/** The page state a fixture set renders; `default` is the populated, happy one. */
export type PreviewState = "default" | "empty" | "error" | "loading";

export type FixtureRequest = {
  method: string;
  /** Path below `/api/v1`, e.g. `/courses/42`. */
  path: string;
  query: URLSearchParams;
  body: unknown;
};

/** `"never"` keeps the request pending, which is how a loading state is drawn. */
export type FixtureReply = { status?: number; body?: unknown; contentType?: string } | "never";

export type FixtureRoute = {
  method?: string;
  /** A string matches the whole path; a RegExp's groups reach `reply` as `match`. */
  path: string | RegExp;
  reply: (req: FixtureRequest, match: RegExpMatchArray | null) => FixtureReply;
};

/** Everything a fixture builder may depend on, so a run is reproducible. */
export type FixtureContext = { persona: Persona; state: PreviewState; now: Date };
