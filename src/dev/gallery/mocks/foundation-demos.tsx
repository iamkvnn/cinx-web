import { useState, type ReactNode } from "react";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogClose, DialogContent, DialogTrigger, Sheet, SheetContent, SheetTrigger } from "@/shared/ui/Dialog";
import { Checkbox, Radio } from "@/shared/ui/Field";
import { Switch } from "@/shared/ui/Switch";
import { Chip } from "@/shared/ui/Chip";
import { LoadMore, Pagination } from "@/shared/ui/Pagination";
import { useToastStore } from "@/shared/stores/toast-store";
import { Award, CalendarDays, Compass, Inbox, LayoutDashboard, Library, Route, Sparkles } from "lucide-react";
import { BottomNav, type BottomNavItem } from "@/shared/ui/BottomNav";

/** The same specimen in the learner look and inside the studio scope (data-area="studio"). */
export function Both({ children }: { children: () => ReactNode }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {(["learner", "studio"] as const).map((area) => (
        <div key={area} data-area={area === "studio" ? "studio" : undefined} className="grid content-start gap-2 rounded-lg bg-canvas p-4 font-learn text-fg">
          <span className="font-code text-xs font-semibold text-fg-subtle">{area === "studio" ? "studio · Be Vietnam Pro, gọn" : "learner · Plus Jakarta"}</span>
          {children()}
        </div>
      ))}
    </div>
  );
}

export function DialogDemo() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary">Mở dialog</Button>
      </DialogTrigger>
      <DialogContent
        title="Bỏ khoá này khỏi kế hoạch?"
        description="Tiến độ vẫn được giữ, bạn thêm lại lúc nào cũng được."
        footer={
          <>
            <DialogClose asChild><Button variant="secondary">Huỷ</Button></DialogClose>
            <DialogClose asChild><Button variant="danger">Bỏ khỏi kế hoạch</Button></DialogClose>
          </>
        }
      />
    </Dialog>
  );
}

export function SheetDemo({ side }: { side: "bottom" | "right" }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="secondary">{side === "bottom" ? "Mở sheet dưới" : "Mở drawer phải"}</Button>
      </SheetTrigger>
      <SheetContent title="Bộ lọc" description="34 khoá học khớp" side={side} footer={<Button>Xem 34 khoá</Button>}>
        <div className="grid gap-3">
          <Checkbox label="Có chứng chỉ" defaultChecked />
          <Checkbox label="Đang giảm giá" />
          <Radio name={`sort-${side}`} label="Đánh giá cao nhất" defaultChecked />
          <Radio name={`sort-${side}`} label="Mới nhất" />
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function SwitchDemo() {
  const [on, setOn] = useState(true);
  return (
    <div className="grid max-w-md gap-3">
      <Switch label="Nhắc mình học mỗi ngày" description="Lúc 19:00, không nhắc nếu đã học." checked={on} onCheckedChange={setOn} />
      <Switch label="Thống kê sử dụng" disabled />
    </div>
  );
}


export function ChipDemo() {
  const [kinds, setKinds] = useState<string[]>(["grading"]);
  const [filters, setFilters] = useState(["Có chứng chỉ", "Dưới 500.000đ"]);
  const toggle = (k: string) => setKinds((v) => (v.includes(k) ? v.filter((x) => x !== k) : [...v, k]));
  return (
    <div className="grid gap-3">
      <div role="group" aria-label="Loại việc" className="flex flex-wrap gap-2">
        {[["grading", "Chấm bài", 15], ["questions", "Câu hỏi", 3], ["reviews", "Đánh giá", 45], ["certs", "Chứng chỉ", 0]].map(([k, label, n]) => (
          <Chip key={k as string} pressed={kinds.includes(k as string)} count={n as number} onClick={() => toggle(k as string)}>{label}</Chip>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => <Chip key={f} size="sm" onRemove={() => setFilters((v) => v.filter((x) => x !== f))}>{f}</Chip>)}
        <Chip size="sm" disabled>Không khả dụng</Chip>
      </div>
    </div>
  );
}

export function PaginationDemo() {
  const [page, setPage] = useState(5);
  const [loaded, setLoaded] = useState(1);
  return (
    <div className="grid gap-3">
      <Pagination page={page} pageCount={12} onPageChange={setPage} />
      <LoadMore onClick={() => setLoaded((n) => n + 1)} done={loaded >= 3} />
    </div>
  );
}

export function ToastActionDemo() {
  const addToast = useToastStore((s) => s.addToast);
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => addToast("Đã xoá bài “Cài đặt Vite”.", "info", undefined, undefined, { label: "Hoàn tác", onClick: () => addToast("Đã khôi phục bài.", "success") })}>Toast có Hoàn tác</Button>
      <Button variant="secondary" onClick={() => addToast("Không tải được video. Kiểm tra mạng rồi thử lại.", "error", undefined, undefined, { label: "Thử lại", onClick: () => undefined })}>Toast lỗi có Thử lại</Button>
      <Button variant="secondary" onClick={() => addToast("Đã lưu hồ sơ.", "success")}>Toast thường</Button>
    </div>
  );
}

export function BottomNavDemo({ studio = false }: { studio?: boolean }) {
  const learner: BottomNavItem[] = [
    { key: "week", label: "Tuần", icon: CalendarDays, to: "/dev/components", end: true },
    { key: "explore", label: "Khám phá", icon: Compass, to: "/courses" },
    { key: "learning", label: "Học tập", icon: Library, to: "/my-learning" },
    { key: "paths", label: "Lộ trình", icon: Route, to: "/learning-paths" },
    { key: "assistant", label: "Trợ lý", icon: Sparkles, onClick: () => undefined, tone: "ai" },
  ];
  const instructor: BottomNavItem[] = [
    { key: "overview", label: "Tổng quan", icon: LayoutDashboard, to: "/dev/components", end: true },
    { key: "courses", label: "Khoá học", icon: Library, to: "/instructor/courses" },
    { key: "inbox", label: "Hộp việc", icon: Inbox, to: "/instructor/inbox", badge: 23 },
    { key: "certs", label: "Chứng chỉ", icon: Award, to: "/instructor/certificates" },
    { key: "assistant", label: "Trợ lý", icon: Sparkles, onClick: () => undefined, tone: "ai" },
  ];
  return (
    <div className="w-full max-w-sm overflow-hidden rounded-lg bg-canvas shadow-xs">
      <div className="h-24" />
      <BottomNav inline items={studio ? instructor : learner} label={studio ? "Điều hướng studio" : "Điều hướng chính"} pathname="/dev/components" />
    </div>
  );
}
