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
import i18n, { formatVnd } from "@/shared/i18n";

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
        const question = metadata.questionId ? `&question=${metadata.questionId}` : "";
        return `/learning/${metadata.courseId}?tab=qna${question}`;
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

/** A fallback line for a notification the server sent without a title or message. */
function fb(key: string, options?: Record<string, unknown>): string {
  return i18n.t(`common:notifications.fallback.${key}`, options);
}

export function getNotificationHelper(n: any): NotificationDetails {
  const type = n.type || "";
  const metadata = parseMetadata(n.metadata);

  let icon: ComponentType<{ className?: string }> = Bell;
  let color = "bg-brand-subtle border-transparent text-brand";
  let displayTitle: string = n.title || "";
  let displayMessage = n.message || "";

  switch (type) {
    case "COURSE_PUBLISHED":
      icon = BookOpen;
      color = "bg-ok-subtle border-transparent text-ok-strong";
      displayTitle = displayTitle || fb("coursePublished");
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = fb("coursePublishedText", { title: metadata.courseTitle });
      }
      break;
    case "COURSE_CONTENT_PUBLISHED":
      icon = BookOpen;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || fb("contentPublished");
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = fb("contentPublishedText", { title: metadata.courseTitle });
      }
      break;
    case "COURSE_COMPLETED":
      icon = BookOpen;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || fb("courseCompleted");
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = fb("courseCompletedText", { title: metadata.courseTitle });
      }
      break;
    case "COURSE_APPROVAL_REQUESTED":
      icon = BookOpen;
      color = "bg-warn-subtle border-transparent text-warn-strong";
      displayTitle = displayTitle || fb("approvalRequested");
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = fb("approvalRequestedText", { title: metadata.courseTitle });
      }
      break;
    case "CERTIFICATE_REQUESTED":
      icon = Award;
      color = "bg-warn-subtle border-transparent text-warn-strong";
      displayTitle = displayTitle || fb("certRequested");
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = fb("certRequestedText", { title: metadata.courseTitle });
      }
      break;
    case "CERTIFICATE_APPROVED":
      icon = Award;
      color = "bg-ok-subtle border-transparent text-ok-strong";
      displayTitle = displayTitle || fb("certApproved");
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = fb("certApprovedText", { title: metadata.courseTitle });
      }
      break;
    case "SUBTITLE_REVIEW":
      icon = Captions;
      color = "bg-warn-subtle border-transparent text-warn-strong";
      displayTitle = displayTitle || fb("subtitleReview");
      break;
    case "SUBTITLE_FAILED":
      icon = Captions;
      color = "bg-bad-subtle border-transparent text-bad-strong";
      displayTitle = displayTitle || fb("subtitleFailed");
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
      displayTitle = displayTitle || fb("studyReminder");
      if (!displayMessage) displayMessage = fb("studyReminderText");
      break;
    case "PAYMENT_SUCCEEDED":
      icon = CreditCard;
      color = "bg-ok-subtle border-transparent text-ok-strong";
      displayTitle = displayTitle || fb("paymentSucceeded");
      if (!displayMessage && metadata.orderId) {
        const total = Number(metadata.totalPrice);
        displayMessage = Number.isFinite(total) && total > 0
          ? fb("paymentSucceededPrice", { orderId: metadata.orderId, price: formatVnd(total) })
          : fb("paymentSucceededText", { orderId: metadata.orderId });
      }
      break;
    case "ORDER_CREATED":
      icon = CreditCard;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || fb("orderCreated");
      if (!displayMessage && metadata.orderId) {
        displayMessage = fb("orderCreatedText", { orderId: metadata.orderId });
      }
      break;
    case "ORDER_CANCELLED":
      icon = CreditCard;
      color = "bg-bad-subtle border-transparent text-bad-strong";
      displayTitle = displayTitle || fb("orderCancelled");
      if (!displayMessage && metadata.orderId) {
        displayMessage = fb("orderCancelledText", { orderId: metadata.orderId });
      }
      break;
    case "COURSE_REVIEW_CREATED":
      icon = MessageSquare;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || fb("reviewCreated");
      if (!displayMessage && metadata.courseTitle) {
        displayMessage = metadata.rating
          ? fb("reviewCreatedRating", { title: metadata.courseTitle, rating: metadata.rating })
          : fb("reviewCreatedText", { title: metadata.courseTitle });
      }
      break;
    case "COURSE_QUESTION_CREATED":
      icon = MessageSquare;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || fb("questionCreated");
      break;
    case "COURSE_ANSWER_CREATED":
      icon = MessageSquare;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || fb("answerCreated");
      break;
    case "COURSE_COLLABORATOR_INVITED":
      icon = UserPlus;
      color = "bg-brand-subtle border-transparent text-brand";
      displayTitle = displayTitle || fb("collabInvited");
      break;
    case "FRIEND_REQUEST":
      icon = UserPlus;
      color = "bg-pop-subtle border-transparent text-on-pop";
      displayTitle = displayTitle || fb("friendRequest");
      break;
    case "FRIEND_ACCEPTED":
      icon = UserCheck;
      color = "bg-pop-subtle border-transparent text-on-pop";
      displayTitle = displayTitle || fb("friendAccepted");
      break;
  }

  return { icon, color, displayTitle: displayTitle || fb("default"), displayMessage: tidyText(displayMessage) };
}
