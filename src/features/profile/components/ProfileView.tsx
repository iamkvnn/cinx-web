import { useRef, type Ref } from "react";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { acceptFileTypes, PROFILE_AVATAR_TYPES } from "@/shared/lib/upload-policy";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import type { ProfileTab } from "../lib/profile-data";
import type { ProfileFrameData } from "../lib/frame-data";
import { useMenuGroups } from "../lib/use-menu-groups";
import { useProfileEditor } from "../lib/use-profile-editor";
import { ProfileMenu } from "./ProfileMenu";
import { AssistantMemorySection } from "./AssistantMemorySection";
import { AssistantModelsSection } from "./AssistantModelsSection";
import { DisplaySection } from "./DisplaySection";
import { FriendsSection } from "./FriendsSection";
import { LearningProfileSection } from "./LearningProfileSection";
import { NotificationsSection } from "./NotificationsSection";
import { OrdersSection } from "./OrdersSection";
import { OwlWardrobeSection } from "./OwlWardrobeSection";
import { ProfileForm } from "./ProfileForm";
import { SecuritySection } from "./SecuritySection";
import { StudentCard } from "./StudentCard";
import { WishlistSection } from "./WishlistSection";

interface ProfileViewProps {
  data: ProfileFrameData;
  tab: ProfileTab;
  /** a section was asked for in the URL; without one a phone shows the card and the menu */
  hasTab: boolean;
  onTab: (tab: ProfileTab) => void;
  onHome: () => void;
  headingRef: Ref<HTMLHeadingElement>;
}

/**
 * The profile (ui-spec-profile v2, "Thẻ học viên"): the learner's card above the grouped menu in one left column, the
 * section as settings rows beside it. On a phone the card and the menu are the home list and each section opens alone.
 */
export function ProfileView({ data, tab, hasTab, onTab, onHome, headingRef }: ProfileViewProps) {
  const { t } = useTranslation("profile");
  const editor = useProfileEditor(data.me);
  const picker = useRef<HTMLInputElement>(null);
  const groups = useMenuGroups(data.unread);

  function pickPhoto() {
    onTab("profile");
    picker.current?.click();
  }

  const section =
    tab === "profile" ? <ProfileForm editor={editor} me={data.me} onPickPhoto={() => picker.current?.click()} headingRef={headingRef} />
    : tab === "friends" ? <FriendsSection headingRef={headingRef} />
    : tab === "security" ? <SecuritySection headingRef={headingRef} />
    : tab === "notifications" ? <NotificationsSection headingRef={headingRef} />
    : tab === "display" ? <DisplaySection user={data.me} headingRef={headingRef} />
    : tab === "learning" ? <LearningProfileSection headingRef={headingRef} />
    : tab === "wishlist" ? <WishlistSection headingRef={headingRef} />
    : tab === "purchase-history" ? <OrdersSection headingRef={headingRef} />
    : tab === "assistant-memory" ? <AssistantMemorySection headingRef={headingRef} />
    : tab === "assistant-models" ? <AssistantModelsSection headingRef={headingRef} />
    : <OwlWardrobeSection headingRef={headingRef} />;

  return (
    <div className="grid gap-8 pb-16 pt-8 max-sm:gap-6 max-sm:pt-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
      <input ref={picker} type="file" accept={acceptFileTypes(PROFILE_AVATAR_TYPES)} hidden onChange={(e) => { void editor.pick(e.target.files?.[0]); e.target.value = ""; }} />
      <aside className={cn("flex flex-col gap-5", hasTab && "max-lg:hidden")}>
        <StudentCard
          data={data}
          draft={{ name: editor.draft.name, bio: editor.draft.bio, photo: editor.photo.preview, dirty: editor.dirty }}
          onPickPhoto={pickPhoto}
          onOwl={() => onTab("owl")}
        />
        <ProfileMenu groups={groups} current={tab} onTab={onTab} className="sticky top-24 max-lg:hidden" />
        <ProfileMenu groups={groups} current={null} onTab={onTab} list className="lg:hidden" />
      </aside>
      <div className={cn("flex min-w-0 flex-col gap-6", !hasTab && "max-lg:hidden")}>
        <Button variant="ghost" size="sm" onClick={onHome} className="relative z-sticky -mb-2 -ml-2 self-start lg:hidden"><ArrowLeft aria-hidden />{t("v2.back")}</Button>
        {section}
      </div>
    </div>
  );
}
