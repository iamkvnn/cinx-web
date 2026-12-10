---
paths:
  - "src/shared/api/**"
  - "src/shared/types/**"
  - "src/features/*/api/**"
---

# cinx-web API calls

- Endpoints are written by hand in `src/shared/api/endpoints/`; nothing is generated here. A backend contract change is mirrored by hand.
- Before stating what an API returns, or what `null`, a default or a limit does, read the server's DTO, mapper and the type that consumes it in `../cinx/`, and cite it. Guessing this has reached people wrong twice.
- How the repositories connect: the workspace's `docs/README.md`.
- The axios client times out at 30 s (`src/shared/api/http.ts`). A call that waits on a model (assistant compaction) passes `timeout` in `RequestOptions`, longer than the server's own bound; otherwise the client fails while the server commits.
