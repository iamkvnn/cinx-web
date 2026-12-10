import type { InboxGroup } from "@/shared/types";

/** What every inbox tool receives from InboxPage. */
export interface ToolProps {
  group: InboxGroup;
  now: number;
  /** the group has no work left: the page opens the next one (or shows "Hết việc") */
  onFinished: () => void;
}
