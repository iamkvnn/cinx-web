import { useState } from "react";
import { LogOut, Pencil, Settings, Trash2, User } from "lucide-react";
import { useConfirmStore, type ConfirmOptions } from "@/shared/stores/confirm-store";
import { useToastStore, type ToastType } from "@/shared/stores/toast-store";
import { Button } from "@/shared/ui/Button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/shared/ui/DropdownMenu";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { LONG_TITLE, LONG_WORD } from "./primitives";

const TOASTS: { type: ToastType; title?: string; message: string }[] = [
  { type: "success", title: "Đã lưu", message: "Khoá học \"React căn bản\" đã được cập nhật." },
  { type: "error", title: "Không lưu được", message: "Mất kết nối máy chủ, vui lòng thử lại." },
  { type: "warning", message: "Bài học này chưa có video, học viên sẽ chỉ thấy phần mô tả." },
  { type: "info", title: LONG_TITLE, message: LONG_WORD },
];

/** Pushes toasts of every type into the app-wide ToastContainer mounted by AppProviders. */
export function ToastDemo() {
  const addToast = useToastStore((s) => s.addToast);
  return (
    <div className="flex flex-wrap gap-2">
      {TOASTS.map((t) => (
        <Button key={t.type} variant="secondary" size="sm" onClick={() => addToast(t.message, t.type, t.title, 6000)}>
          Toast {t.type}
        </Button>
      ))}
      <Button size="sm" onClick={() => TOASTS.forEach((t) => addToast(t.message, t.type, t.title, 0))}>
        Cả 4 (không tự tắt)
      </Button>
    </div>
  );
}

const CONFIRMS: { label: string; options: ConfirmOptions }[] = [
  { label: "Info", options: { title: "Gửi khoá học để duyệt?", message: "Khoá học sẽ được đội ngũ Cinx xem xét trong 1–2 ngày làm việc.", type: "info" } },
  { label: "Warning", options: { title: "Rời trang khi chưa lưu?", message: "Các thay đổi trong bài học sẽ bị mất.", type: "warning", confirmText: "Rời trang", cancelText: "Ở lại" } },
  { label: "Danger", options: { title: "Xoá khoá học?", message: "Hành động này không thể hoàn tác.\nToàn bộ bài học và tiến độ của học viên sẽ bị xoá.", type: "danger", confirmText: "Xoá vĩnh viễn" } },
  { label: "Nội dung dài", options: { title: LONG_TITLE, message: LONG_WORD, type: "danger" } },
];

/** Opens the app-wide ConfirmModal through its store and shows the answer. */
export function ConfirmDemo() {
  const confirm = useConfirmStore((s) => s.confirm);
  const [answer, setAnswer] = useState<string>("chưa hỏi");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {CONFIRMS.map((c) => (
          <Button key={c.label} variant="secondary" size="sm" onClick={() => void confirm(c.options).then((ok) => setAnswer(ok ? "đồng ý" : "huỷ"))}>
            Mở ConfirmModal · {c.label}
          </Button>
        ))}
      </div>
      <p className="text-xs text-fg-muted">Kết quả: {answer}</p>
    </div>
  );
}

function MenuItems() {
  const [unread, setUnread] = useState(true);
  return (
    <>
      <DropdownMenuItem><User />Hồ sơ của tôi</DropdownMenuItem>
      <DropdownMenuItem><Settings />Cài đặt tài khoản</DropdownMenuItem>
      <DropdownMenuCheckboxItem checked={unread} onCheckedChange={setUnread}>Chỉ hiện chưa đọc</DropdownMenuCheckboxItem>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger><Pencil />Sửa nhanh</DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuItem>Đổi tên khoá học</DropdownMenuItem>
          <DropdownMenuItem>Đổi ảnh bìa</DropdownMenuItem>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem disabled>Xuất CSV (đang khoá)</DropdownMenuItem>
      <DropdownMenuItem>{LONG_WORD}</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem className="text-bad-strong focus:bg-bad-subtle focus:text-bad-strong"><Trash2 />Xoá khoá học</DropdownMenuItem>
      <DropdownMenuItem><LogOut />Đăng xuất</DropdownMenuItem>
    </>
  );
}

/** `defaultOpen` with modal off, so the open menu neither locks the page nor traps pointer events. */
export function DropdownDemo({ open }: { open?: boolean }) {
  return (
    <DropdownMenu defaultOpen={open} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary">Tuỳ chọn khoá học</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <MenuItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The open variant skips auto-focus so the gallery does not jump to it on load. */
export function PopoverDemo({ open }: { open?: boolean }) {
  return (
    <Popover defaultOpen={open}>
      <PopoverTrigger asChild>
        <Button variant="secondary">Lọc theo khoá học</Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3" onOpenAutoFocus={(e) => e.preventDefault()}>
        <p className="text-sm font-semibold text-fg">Chọn khoá học để lọc câu hỏi</p>
        <p className="text-xs text-fg-muted">{LONG_WORD}</p>
        <Button size="sm" className="w-full">Áp dụng</Button>
      </PopoverContent>
    </Popover>
  );
}
