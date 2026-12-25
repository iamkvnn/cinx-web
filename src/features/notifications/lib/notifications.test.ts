import { describe, expect, it } from "vitest";
import { mapNotificationUrl } from "./notifications";

describe("mapNotificationUrl (TC-NOTI-02-03)", () => {
  it("TC-NOTI-02-03 a notification type and reference map to the target route", () => {
    expect(mapNotificationUrl({ type: "COURSE_PUBLISHED", referenceId: "c1" })).toBe("/courses/c1");
    expect(mapNotificationUrl({ type: "ORDER_CREATED", referenceId: "o9" })).toBe("/orders/o9");
    expect(mapNotificationUrl({ type: "COURSE_QUESTION_CREATED" })).toBe("/instructor/inbox");
  });
  it("TC-QNA-07-01 an answer notification opens the question's thread", () => {
    expect(mapNotificationUrl({ type: "COURSE_ANSWER_CREATED", metadata: { courseId: "c1", questionId: "q1" } })).toBe("/learning/c1?tab=qna&question=q1");
  });
  it("TC-NOTI-02-03.1 a missing reference falls back to a list page, not a broken path", () => {
    expect(mapNotificationUrl({ type: "ORDER_CANCELLED" })).toBe("/user-profile?tab=purchase-history");
    expect(mapNotificationUrl({ type: "STUDY_REMINDER" })).toBe("/week");
  });
  it("TC-NOTI-02-03.2 an action URL is used only when it is an in-app path", () => {
    expect(mapNotificationUrl({ type: "STUDY_REMINDER", actionUrl: "/learning/c1?lessonId=l2" })).toBe("/learning/c1?lessonId=l2");
    expect(mapNotificationUrl({ type: "STUDY_REMINDER", actionUrl: "https://evil.example/x" })).toBe("/week");
    expect(mapNotificationUrl({ type: "CAMPUS_EVENT_REMINDER", actionUrl: "https://evil.example/x" })).toBe("/campus");
  });
});
