import {
  BookOpen,
  Award,
  Captions,
  Clock,
  CreditCard,
  MessageSquare,
  Bell,
  CalendarClock,
  UserPlus,
  UserCheck,
} from "lucide-react";
import type { ComponentType } from "react";
import { tidyText } from "@/shared/lib/tidy-text";

export function parseMetadata(metadata: any): any {
  if (!metadata) return {};
  if (typeof metadata === "string") {
    try {
      return JSON.parse(metadata);
    } catch {
      return {};
    }
  }
  return metadata;
}

export function mapNotificationUrl(n: any): string {
  const type = n.type || "";
  const metadata = parseMetadata(n.metadata);
  const referenceId = n.referenceId || "";

  switch (type) {
    case "COURSE_PUBLISHED":
    case "COURSE_CONTENT_PUBLISHED":
    case "COURSE_COMPLETED":
      return `/courses/${referenceId || metadata.courseId || ""}`;

    case "COURSE_APPROVAL_REQUESTED":
      return "/instructor/courses";

    case "CERTIFICATE_REQUESTED":
      // the certificates page filters by course; it has no per-request deep link
      return metadata.courseId ? `/instructor/certificates?course=${metadata.courseId}` : "/instructor/certificates";

    case "COURSE_COLLABORATOR_INVITED":
      return "/instructor/courses?tab=invitations";

    case "CERTIFICATE_APPROVED":
      return n.actionUrl || metadata.certificateUrl || "/my-learning";

    case "DAILY_LEARNING_REMINDER":
      // Neither /learning nor /learning/items/:id is a route; the learner dashboard is.
      return "/my-learning";

    case "STUDY_REMINDER":
      // learning sends a web route: the lesson to study (/learning/{courseId}?lessonId=) or /week
      return n.actionUrl?.startsWith("/") ? n.actionUrl : "/week";

    case "SUBTITLE_REVIEW":
    case "SUBTITLE_FAILED":
      // learning sends the editor route of the lesson: /instructor/courses/{courseId}/edit?lesson=
      return n.actionUrl?.startsWith("/") ? n.actionUrl : "/instructor/courses";

    case "PAYMENT_SUCCEEDED":
    case "ORDER_CREATED":
    case "ORDER_CANCELLED":
      return referenceId ? `/orders/${referenceId}` : "/user-profile?tab=purchase-history";

    // an instructor answers questions and replies to reviews in Hộp việc
    case "COURSE_REVIEW_CREATED":
    case "COURSE_QUESTION_CREATED":
      return "/instructor/inbox";

    case "CAMPUS_EVENT_SCHEDULED":
    case "CAMPUS_EVENT_REMINDER":
    case "CAMPUS_EVENT_CANCELLED":
      // campus sends the zone to open: /campus?zone=<id>
      return n.actionUrl?.startsWith("/campus") ? n.actionUrl : "/campus";

    case "FRIEND_REQUEST":
    case "FRIEND_ACCEPTED":
      // user sends the profile's friends tab
      return n.actionUrl?.startsWith("/user-profile") ? n.actionUrl : "/user-profile?tab=friends";

    case "COURSE_ANSWER_CREATED":
      if (metadata.courseId) {
        return `/courses/${metadata.courseId}/watch`;
      }
      return "/instructor/dashboard";

    default:
      return n.actionUrl || "#";
  }
}

interface NotificationDetails {
  icon: ComponentType<{ className?: string }>;
  color: string;
  displayTitle: string;
  displayMessage: string;
}

export function getNotificationHelper(n: any): NotificationDetails {
  const type = n.type || "";
  const metadata = parseMetadata(n.metadata);

  let icon: ComponentType<{ className?: string }> = Bell;
  let color = "bg-brand-subtle border-transparent text-brand";
  let displayTitle = n.title || "Thông báo mới";
  let displayMessage = n.message || "";

  switch (type) {
    case "COURSE_PUBLISHED":
      icon = BookOpen;
      color = "bg-ok-subtle border-transparent text-ok-strong";
      displayTitle = displayTitle || "Khoá học đã xuất bản";
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = `Khoá học "${metadata.courseTitle}" đã được duyệt và xuất bản thành công.`;
      }
      break;
    case "COURSE_CONTENT_PUBLISHED":
      icon = BookOpen;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || "Nội dung khoá học mới";
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = `Khoá học "${metadata.courseTitle}" có nội dung cập nhật mới.`;
      }
      break;
    case "COURSE_COMPLETED":
      icon = BookOpen;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || "Hoàn thành khoá học";
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = `Chúc mừng bạn đã hoàn thành tất cả nội dung khoá học "${metadata.courseTitle}".`;
      }
      break;
    case "COURSE_APPROVAL_REQUESTED":
      icon = BookOpen;
      color = "bg-warn-subtle border-transparent text-warn-strong";
      displayTitle = displayTitle || "Yêu cầu duyệt khoá học";
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = `Khoá học "${metadata.courseTitle}" đang chờ bạn duyệt nội dung giáo trình.`;
      }
      break;
    case "CERTIFICATE_REQUESTED":
      icon = Award;
      color = "bg-warn-subtle border-transparent text-warn-strong";
      displayTitle = displayTitle || "Yêu cầu cấp chứng chỉ";
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = `Học viên đã hoàn thành khoá học "${metadata.courseTitle}" và gửi yêu cầu cấp chứng chỉ.`;
      }
      break;
    case "CERTIFICATE_APPROVED":
      icon = Award;
      color = "bg-ok-subtle border-transparent text-ok-strong";
      displayTitle = displayTitle || "Chứng chỉ đã được duyệt";
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = `Yêu cầu cấp chứng chỉ cho khoá học "${metadata.courseTitle}" đã được giảng viên phê duyệt thành công.`;
      }
      break;
    case "SUBTITLE_REVIEW":
      icon = Captions;
      color = "bg-warn-subtle border-transparent text-warn-strong";
      displayTitle = displayTitle || "Phụ đề cần duyệt";
      break;
    case "SUBTITLE_FAILED":
      icon = Captions;
      color = "bg-bad-subtle border-transparent text-bad-strong";
      displayTitle = displayTitle || "Tạo phụ đề không thành công";
      break;
    case "CAMPUS_EVENT_SCHEDULED":
    case "CAMPUS_EVENT_REMINDER":
      icon = CalendarClock;
      color = "bg-brand-subtle border-transparent text-brand";
      break;
    case "CAMPUS_EVENT_CANCELLED":
      icon = CalendarClock;
      color = "bg-bad-subtle border-transparent text-bad-strong";
      break;
    case "STUDY_REMINDER":
    case "DAILY_LEARNING_REMINDER":
      icon = Clock;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || "Nhắc nhở học tập";
      if (!displayMessage && metadata.goalType) {
        displayMessage = `Nhắc nhở hoàn thành mục tiêu học tập hàng ngày: mục tiêu ${metadata.goalType}.`;
      }
      break;
    case "PAYMENT_SUCCEEDED":
      icon = CreditCard;
      color = "bg-ok-subtle border-transparent text-ok-strong";
      displayTitle = displayTitle || "Thanh toán thành công";
      if (!displayMessage && metadata.orderId) {
        const priceStr = metadata.totalPrice ? metadata.totalPrice : "";
        displayMessage = `Thanh toán thành công đơn hàng ${metadata.orderId} ${priceStr ? 'với số tiền ' + priceStr : ''}.`;
      }
      break;
    case "ORDER_CREATED":
      icon = CreditCard;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || "Đơn hàng đã tạo";
      if (!displayMessage && metadata.orderId) {
        displayMessage = `Đơn hàng ${metadata.orderId} đã được khởi tạo thành công.`;
      }
      break;
    case "ORDER_CANCELLED":
      icon = CreditCard;
      color = "bg-bad-subtle border-transparent text-bad-strong";
      displayTitle = displayTitle || "Đơn hàng đã hủy";
      if (!displayMessage && metadata.orderId) {
        displayMessage = `Đơn hàng ${metadata.orderId} đã bị hủy bỏ.`;
      }
      break;
    case "COURSE_REVIEW_CREATED":
      icon = MessageSquare;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || "Đánh giá khoá học mới";
      if (!displayMessage && metadata.courseTitle) {
        const ratingStr = metadata.rating ? `(${metadata.rating} sao)` : "";
        displayMessage = `Bạn nhận được đánh giá mới ${ratingStr} từ học viên cho khoá học "${metadata.courseTitle}".`;
      }
      break;
    case "COURSE_QUESTION_CREATED":
      icon = MessageSquare;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || "Câu hỏi thảo luận mới";
      break;
    case "COURSE_ANSWER_CREATED":
      icon = MessageSquare;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || "Phản hồi thảo luận mới";
      break;
    case "COURSE_COLLABORATOR_INVITED":
      icon = UserPlus;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || "Lời mời cộng tác";
      break;
    case "FRIEND_REQUEST":
      icon = UserPlus;
      color = "bg-pop-subtle border-transparent text-on-pop";
      displayTitle = displayTitle || "Lời mời kết bạn";
      break;
    case "FRIEND_ACCEPTED":
      icon = UserCheck;
      color = "bg-pop-subtle border-transparent text-on-pop";
      displayTitle = displayTitle || "Hai bạn đã là bạn bè";
      break;
  }

  return { icon, color, displayTitle, displayMessage: tidyText(displayMessage) };
}
