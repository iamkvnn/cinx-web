import type { CertificateRequestResponse } from "@/shared/types";
import type { CertState } from "./certificate-data";

export function selectedVisibleIds(shown: CertificateRequestResponse[], selected: Set<string>) {
  return shown.flatMap((row) => row.id && selected.has(row.id) ? [row.id] : []);
}

/** Eligibility is computed per learner. Filter the pending queue before paging it. */
export function pendingPage(rows: CertificateRequestResponse[], state: CertState) {
  const eligible = rows.filter((row) => row.checks?.eligible);
  const filtered = state.view === "eligible" ? eligible : state.view === "review" ? rows.filter((row) => !row.checks?.eligible) : rows;
  const offset = (state.page - 1) * state.size;
  return {
    rows: filtered.slice(offset, offset + state.size),
    total: filtered.length,
    pages: Math.ceil(filtered.length / state.size),
    allCount: rows.length,
    eligibleCount: eligible.length,
  };
}
