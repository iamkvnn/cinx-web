import type { PolicyDetailResponse, PolicySectionResponse, PolicySummaryResponse } from "@/shared/types";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

const DATES = { versionNumber: 3, effectiveAt: "2026-09-15T00:00:00+07:00", publishedAt: "2026-10-01T09:30:00+07:00" };

const POLICIES: PolicySummaryResponse[] = [
  { id: "pol-terms", policyType: "TERMS", slug: "dieu-khoan", title: "Điều khoản sử dụng", summary: "Quy tắc chung khi bạn học, dạy và mua khoá học trên cinx, cùng trách nhiệm của mỗi bên.", status: "PUBLISHED", displayOrder: 1, ...DATES },
  { id: "pol-privacy", policyType: "PRIVACY", slug: "quyen-rieng-tu", title: "Chính sách quyền riêng tư", summary: "Dữ liệu nào được thu thập, dùng để làm gì, lưu bao lâu và cách bạn yêu cầu xem hoặc xoá.", status: "PUBLISHED", displayOrder: 2, versionNumber: 2, effectiveAt: "2026-08-01T00:00:00+07:00", publishedAt: "2026-07-20T10:00:00+07:00" },
  { id: "pol-refund", policyType: "REFUND", slug: "hoan-tien", title: "Chính sách hoàn tiền", summary: "Khi nào khoá học và gói đăng ký được hoàn tiền, trong bao lâu và tiền về đâu.", status: "PUBLISHED", displayOrder: 3, versionNumber: 1, effectiveAt: "2026-06-01T00:00:00+07:00", publishedAt: "2026-05-25T08:00:00+07:00" },
  { id: "pol-cookie", policyType: "COOKIE", slug: "cookie", title: "Chính sách cookie và công nghệ theo dõi tương tự", summary: "Cookie nào cần để trang hoạt động, cookie nào đo lường và cách tắt chúng.", status: "PUBLISHED", displayOrder: 4, versionNumber: 1, effectiveAt: "2026-06-01T00:00:00+07:00", publishedAt: "2026-05-25T08:00:00+07:00" },
  { id: "pol-community", policyType: "GENERAL", slug: "chuan-muc-cong-dong", title: "Chuẩn mực cộng đồng", summary: "Cách cư xử trong bình luận, hỏi đáp và chấm bài, và điều gì xảy ra khi vi phạm.", status: "PUBLISHED", displayOrder: 5, versionNumber: 2, effectiveAt: "2026-09-15T00:00:00+07:00", publishedAt: "2026-09-01T09:30:00+07:00" },
];

const section = (orderIndex: number, heading: string, anchor: string, bodyMarkdown: string): PolicySectionResponse => ({ id: `s-${anchor}`, heading, anchor, bodyMarkdown, orderIndex });

const TERMS_SECTIONS: PolicySectionResponse[] = [
  section(1, "Giới thiệu", "gioi-thieu", "Điều khoản này áp dụng khi bạn dùng cinx trên web và ứng dụng. Khi tạo tài khoản hoặc mua khoá học, bạn đồng ý với các điều dưới đây.\n\n- Áp dụng cho học viên, giảng viên và khách chưa đăng nhập.\n- Một số tính năng có điều khoản riêng, ví dụ gói đăng ký và chương trình đối tác giảng viên."),
  section(2, "Tài khoản của bạn", "tai-khoan", "Bạn chịu trách nhiệm về **mọi hoạt động** trên tài khoản của mình. Hãy giữ mật khẩu an toàn và báo ngay cho chúng tôi khi thấy đăng nhập lạ.\n\nMỗi người chỉ dùng một tài khoản. Tài khoản không được chia sẻ, bán hoặc chuyển nhượng."),
  section(3, "Mua khoá học và quyền truy cập", "mua-khoa-hoc", "Khi mua một khoá học, bạn có quyền học khoá đó **trọn đời** trên tài khoản đã mua, trừ khi khoá bị gỡ vì vi phạm bản quyền.\n\n- Giá hiển thị đã gồm thuế theo quy định.\n- Mã giảm giá áp dụng theo điều kiện ghi trên mã, mỗi đơn một mã."),
  section(4, "Gói đăng ký", "goi-dang-ky", "Gói đăng ký tự gia hạn theo kỳ tháng hoặc năm cho đến khi bạn huỷ. Huỷ gói có hiệu lực khi kỳ đã trả kết thúc; bạn vẫn dùng đầy đủ đến ngày đó.\n\nNâng cấp có hiệu lực ngay sau khi thanh toán thành công. Hạ gói có hiệu lực từ kỳ tiếp theo."),
  section(5, "Nội dung của giảng viên", "noi-dung-giang-vien", "Giảng viên giữ bản quyền nội dung mình đăng và cấp cho cinx quyền phân phối nội dung đó tới học viên. Nội dung phải được duyệt trước khi công khai."),
  section(6, "Trợ lý AI CozX", "tro-ly-ai", "Câu trả lời của CozX có thể chưa chính xác. Hãy kiểm tra lại trước khi dùng cho công việc quan trọng.\n\n- Mỗi gói có hạn mức credit CozX riêng, làm mới đầu mỗi tháng.\n- Câu hỏi học viên đặt trong khoá, và bài tập nộp khi giảng viên bật gợi ý chấm, được gửi tới CozX để soạn nháp cho giảng viên, không kèm tên học viên. Giảng viên luôn là người trả lời và chấm điểm.\n- Không dùng CozX để tạo nội dung vi phạm pháp luật hoặc chuẩn mực cộng đồng."),
  section(7, "Hành vi bị cấm", "hanh-vi-bi-cam", "Bạn không được sao chép, tải lại hoặc phát tán khoá học ra ngoài cinx, can thiệp vào hệ thống, hay dùng công cụ tự động để thu thập dữ liệu."),
  section(8, "Tạm khoá và chấm dứt", "tam-khoa", "Chúng tôi có thể tạm khoá tài khoản vi phạm điều khoản sau khi thông báo cho bạn, trừ trường hợp cần ngăn thiệt hại ngay lập tức."),
  section(9, "Thay đổi điều khoản", "thay-doi", "Khi điều khoản thay đổi, chúng tôi đăng phiên bản mới ở trang này kèm ngày có hiệu lực và gửi email cho bạn ít nhất **15 ngày** trước ngày đó."),
  section(10, "Liên hệ", "lien-he", "Mọi câu hỏi về điều khoản, gửi về hỗ trợ của cinx. Chúng tôi trả lời trong vòng hai ngày làm việc."),
];

function detail(slug: string, blank: boolean): PolicyDetailResponse | null {
  const summary = POLICIES.find((p) => p.slug === slug);
  if (!summary) return null;
  const sections = blank ? [] : slug === "dieu-khoan" ? TERMS_SECTIONS : TERMS_SECTIONS.slice(0, 4);
  return { ...summary, sections };
}

/** Chính sách: the published list (footer, /policies, "Chính sách khác") and one policy to read. */
export function policiesRoutes({ state }: FixtureContext): FixtureRoute[] {
  const blank = state === "empty";
  return [
    {
      method: "GET",
      path: "/policies",
      reply: () => (state === "error" ? problem(500, "Preview error") : state === "loading" ? "never" : ok(blank ? [] : POLICIES)),
    },
    {
      method: "GET",
      path: /^\/policies\/([^/]+)$/,
      reply: (_req, m) => {
        if (state === "error") return problem(500, "Preview error");
        if (state === "loading") return "never";
        const policy = detail(m![1], blank);
        return policy ? ok(policy) : problem(404, "Policy not found");
      },
    },
  ];
}
