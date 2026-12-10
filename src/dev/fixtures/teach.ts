import { env } from "@/shared/config/env";
import { previewProposal } from "@/shared/config/preview";
import type { UserDto } from "@/shared/types";
import { ok } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// flags: "teach-pending", "teach-rejected", "teach-terminated"
const ME: UserDto = { userId: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", instructorApplicationStatus: "NONE" };

function patch(): Partial<UserDto> | null {
  if (previewProposal("teach-pending")) {
    return {
      instructorApplicationStatus: "PENDING",
      instructorApplicationSubmittedAt: "2026-10-12T10:00:00",
      hasCv: true,
      bio: "5 năm làm lập trình viên web, từng hướng dẫn thực tập sinh. Muốn dạy React cho người mới bắt đầu.",
    };
  }
  if (previewProposal("teach-rejected")) {
    return {
      instructorApplicationStatus: "REJECTED",
      hasCv: true,
      bio: "5 năm làm lập trình viên web. Muốn dạy React cho người mới bắt đầu.",
      instructorApplicationRejectionReason: "CV chưa nêu kinh nghiệm giảng dạy hoặc dự án liên quan tới lĩnh vực bạn muốn dạy. Bổ sung rồi gửi lại nhé.",
    };
  }
  if (previewProposal("teach-terminated")) return { isPartnershipTerminated: true, partnershipTerminationReasonDetail: "Không có hoạt động giảng dạy trong 12 tháng." };
  return null;
}

export function teachRoutes({ persona }: FixtureContext): FixtureRoute[] {
  const changed = persona === "learner" ? patch() : null;
  if (persona !== "learner") return [];
  const sent: UserDto = { ...ME, hasCv: true, instructorApplicationStatus: "PENDING", instructorApplicationSubmittedAt: new Date().toISOString() };
  return [
    ...(changed ? [{ method: "GET", path: "/profiles/me", reply: () => ok({ ...ME, ...changed }) }] : []),
    // the presign points back at the API, so the PUT is answered here too
    { method: "GET", path: "/profiles/upload/cv-presigned-url", reply: () => ok({ fileKey: "cvs/u-learner/preview.pdf", presignedUrl: `${env.apiUrl}/api/v1/__preview-upload/cv` }) },
    { method: "PUT", path: "/__preview-upload/cv", reply: () => ({ status: 200, body: "" }) },
    { method: "POST", path: "/instructor-applications", reply: (req) => ok({ ...sent, bio: (req.body as { bio?: string } | undefined)?.bio }) },
    { method: "GET", path: "/profiles/me/cv-url", reply: () => ok({ url: "/favicon.svg", expiresAt: new Date(Date.now() + 600_000).toISOString() }) },
  ];
}
