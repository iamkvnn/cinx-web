import { ArrowRight, BookOpen, Download, Plus, Search, Settings, Trash2 } from "lucide-react";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Checkbox, Field, Input, Radio, Select, SelectItem, Textarea } from "@/shared/ui/Field";
import { PageHeader } from "@/shared/ui/PageHeader";
import { StickyActionBar } from "@/shared/ui/StickyActionBar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { Tooltip } from "@/shared/ui/Tooltip";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import type { GallerySection } from "../types";

const GROUP = "Dùng chung" as const;
const SRC = "src/shared/ui";

import { BottomNavDemo, Both, ChipDemo, DialogDemo, PaginationDemo, SheetDemo, SwitchDemo, ToastActionDemo } from "../mocks/foundation-demos";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger, Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/ui/Accordion";
import { Avatar } from "@/shared/ui/Avatar";
import { Kbd } from "@/shared/ui/Kbd";
import { Progress } from "@/shared/ui/Progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/Table";

const row = "flex flex-wrap items-center gap-2";
const VARIANTS = ["primary", "tactile", "secondary", "soft", "ghost", "ok", "danger", "dangerSoft", "link"] as const;

export const foundationSection: GallerySection = {
  id: "foundation",
  title: "Primitives · UI v2",
  group: GROUP,
  specimens: [
    {
      name: "Button · variant",
      source: `${SRC}/Button.tsx`,
      wide: true,
      render: () => <Both>{() => <div className={row}>{VARIANTS.map((v) => <Button key={v} variant={v}>{v}</Button>)}</div>}</Both>,
    },
    {
      name: "Button · cỡ, icon, disabled, loading",
      source: `${SRC}/Button.tsx`,
      wide: true,
      render: () => (
        <Both>
          {() => (
            <div className="grid gap-3">
              <div className={row}>
                <Button size="sm"><Plus aria-hidden />Nhỏ</Button>
                <Button><Download aria-hidden />Vừa</Button>
                <Button size="lg" variant="tactile">Học tiếp<ArrowRight aria-hidden /></Button>
                <Button size="icon" variant="secondary" aria-label="Tìm kiếm"><Search aria-hidden /></Button>
                <Button size="iconSm" variant="ghost" aria-label="Cài đặt"><Settings aria-hidden /></Button>
              </div>
              <div className={row}>
                <Button disabled>Disabled</Button>
                <Button variant="secondary" disabled>Disabled</Button>
                <Button loading>Đang lưu…</Button>
                <Button variant="dangerSoft" loading><Trash2 aria-hidden />Đang xoá</Button>
              </div>
            </div>
          )}
        </Both>
      ),
    },
    {
      name: "Field · Input, Textarea, Select",
      source: `${SRC}/Field.tsx`,
      wide: true,
      render: () => (
        <Both>
          {() => (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Họ và tên" hint="Hiện trên chứng chỉ và câu hỏi bạn đăng." required>
                <Input defaultValue="Bùi Hải An" />
              </Field>
              <Field label="Email" error="Email này đã được dùng cho tài khoản khác.">
                <Input type="email" defaultValue="an.bui@seed" />
              </Field>
              <Field label="Mô tả ngắn" counter="48/160">
                <Textarea defaultValue="Đang chuyển nghề từ kế toán sang lập trình frontend." />
              </Field>
              <div className="grid content-start gap-4">
                <Field label="Sắp xếp">
                  <Select defaultValue="rating">
                    <SelectItem value="rating">Đánh giá cao nhất</SelectItem>
                    <SelectItem value="new">Mới nhất</SelectItem>
                    <SelectItem value="popular">Nhiều học viên nhất</SelectItem>
                    <SelectItem value="price" disabled>Giá thấp nhất (sắp có)</SelectItem>
                  </Select>
                </Field>
                <Field label="Đã khoá" hint="Liên hệ hỗ trợ để đổi.">
                  <Input disabled defaultValue="an.bui@seed.example.com" />
                </Field>
                <Input size="sm" placeholder="Cỡ nhỏ (bảng, bộ lọc)…" aria-label="Tìm nhanh" />
              </div>
            </div>
          )}
        </Both>
      ),
    },
    {
      name: "Checkbox, Radio, Switch",
      source: `${SRC}/Field.tsx · ${SRC}/Switch.tsx`,
      wide: true,
      render: () => (
        <Both>
          {() => (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid content-start gap-2">
                <Checkbox label="Có chứng chỉ" description="Chỉ khoá cấp chứng chỉ khi hoàn thành." defaultChecked />
                <Checkbox label="Đang giảm giá" />
                <Checkbox label="Không khả dụng" disabled />
                <Radio name="lvl-demo" label="Mới bắt đầu" defaultChecked />
                <Radio name="lvl-demo" label="Đã có nền tảng" />
              </div>
              <SwitchDemo />
            </div>
          )}
        </Both>
      ),
    },
    {
      name: "Tabs · line, pill",
      source: `${SRC}/Tabs.tsx`,
      wide: true,
      render: () => (
        <Both>
          {() => (
            <div className="grid gap-5">
              <Tabs defaultValue="notes">
                <TabsList>
                  <TabsTrigger value="notes">Ghi chú</TabsTrigger>
                  <TabsTrigger value="qna">Hỏi đáp · 12</TabsTrigger>
                  <TabsTrigger value="files" disabled>Tài liệu</TabsTrigger>
                </TabsList>
                <TabsContent value="notes"><p className="m-0 text-base text-fg-muted">Ghi chú của bài đang học.</p></TabsContent>
                <TabsContent value="qna"><p className="m-0 text-base text-fg-muted">12 câu hỏi về bài này.</p></TabsContent>
              </Tabs>
              <Tabs defaultValue="month">
                <TabsList look="pill" className="w-fit">
                  <TabsTrigger value="month">Theo tháng</TabsTrigger>
                  <TabsTrigger value="year">Theo năm</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          )}
        </Both>
      ),
    },
    {
      name: "Badge · tone",
      source: `${SRC}/Badge.tsx`,
      wide: true,
      render: () => (
        <Both>
          {() => (
            <div className={row}>
              <Badge>Nháp</Badge>
              <Badge tone="brand">Mới</Badge>
              <Badge tone="ok">Đang bán</Badge>
              <Badge tone="warn">Chờ duyệt</Badge>
              <Badge tone="bad">Quá 48h</Badge>
              <Badge tone="ai">AI soạn</Badge>
              <Badge tone="pop">−33%</Badge>
              <Badge tone="solid">23</Badge>
              <Badge size="sm" tone="brand">sm</Badge>
            </div>
          )}
        </Both>
      ),
    },
    {
      name: "Card, PageHeader, StickyActionBar (inline)",
      source: `${SRC}/Card.tsx · PageHeader.tsx · StickyActionBar.tsx`,
      wide: true,
      render: () => (
        <Both>
          {() => (
            <div className="grid gap-4">
              <PageHeader eyebrow="Học tập của tôi" title="Khoá học của tôi" description="3 khoá đang học · 1 chứng chỉ" actions={<><Button variant="secondary">Lọc</Button><Button><Plus aria-hidden />Thêm khoá</Button></>} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Card>
                  <p className="m-0 text-xs font-semibold text-brand">Lập trình web</p>
                  <p className="m-0 mt-1 text-lg font-bold">React 19 thực chiến</p>
                  <p className="m-0 mt-1 text-sm text-fg-muted">16/28 bài · 3 giờ</p>
                </Card>
                <Card interactive tabIndex={0} className="flex items-center gap-3">
                  <BookOpen aria-hidden className="size-5 text-brand" />
                  <span className="grid gap-0.5"><b className="text-base">Card interactive</b><span className="text-sm text-fg-muted">Hover hoặc focus để nổi</span></span>
                </Card>
              </div>
              <StickyActionBar position="inline">
                <span className="text-base font-bold">1.190.000đ</span>
                <Button className="ml-auto" variant="tactile">Thanh toán</Button>
              </StickyActionBar>
            </div>
          )}
        </Both>
      ),
    },
    {
      name: "Dialog, Sheet, Tooltip",
      source: `${SRC}/Dialog.tsx · Tooltip.tsx`,
      note: "Bấm để mở; Esc đóng, Tab không ra khỏi dialog. Dialog mở ra nằm ngoài khung nên luôn theo scope của trang.",
      wide: true,
      render: () => (
        <Both>
          {() => (
            <div className={row}>
              <DialogDemo />
              <SheetDemo side="bottom" />
              <SheetDemo side="right" />
              <Tooltip content="Tải chứng chỉ (PDF)">
                <Button size="icon" variant="secondary" aria-label="Tải chứng chỉ"><Download aria-hidden /></Button>
              </Tooltip>
            </div>
          )}
        </Both>
      ),
    },
    {
      name: "StateCard, Skeleton",
      source: "src/shared/ui/learn/StateCard.tsx · Skeleton.tsx",
      wide: true,
      render: () => (
        <Both>
          {() => (
            <div className="grid gap-4 sm:grid-cols-2">
              <StateCard framed icon={<BookOpen aria-hidden />} title="Chưa có khoá nào" text="Khám phá catalog để bắt đầu khoá đầu tiên." actions={<Button>Khám phá</Button>} />
              <div className="grid content-start gap-3 rounded-lg bg-surface p-4 shadow-xs">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          )}
        </Both>
      ),
    },
    {
      name: "Chip · lọc, bật-tắt, bỏ lọc",
      source: `${SRC}/Chip.tsx`,
      wide: true,
      render: () => <Both>{() => <ChipDemo />}</Both>,
    },
    {
      name: "Accordion, Collapsible",
      source: `${SRC}/Accordion.tsx`,
      wide: true,
      render: () => (
        <Both>
          {() => (
            <div className="grid gap-4">
              <Accordion type="single" collapsible defaultValue="c1" className="rounded-lg bg-surface px-4 shadow-xs">
                <AccordionItem value="c1">
                  <AccordionTrigger>Chương 1 · Làm quen với React</AccordionTrigger>
                  <AccordionContent>4 bài · 38 phút · 1 bài kiểm tra</AccordionContent>
                </AccordionItem>
                <AccordionItem value="c2">
                  <AccordionTrigger>Chương 2 · Định tuyến</AccordionTrigger>
                  <AccordionContent>5 bài · 52 phút</AccordionContent>
                </AccordionItem>
              </Accordion>
              <Collapsible>
                <CollapsibleTrigger asChild><Button variant="ghost" size="sm">Hiện mô tả đầy đủ</Button></CollapsibleTrigger>
                <CollapsibleContent><p className="m-0 pt-2 text-base text-fg-muted">Xây một ứng dụng hoàn chỉnh với React 19, React Router 7 và TanStack Query.</p></CollapsibleContent>
              </Collapsible>
            </div>
          )}
        </Both>
      ),
    },
    {
      name: "Progress, Avatar, Kbd",
      source: `${SRC}/Progress.tsx · Avatar.tsx · Kbd.tsx`,
      wide: true,
      render: () => (
        <Both>
          {() => (
            <div className="grid gap-4">
              <Progress label="Tiến độ khoá React 19" value={16} max={28} valueText="16/28 bài" />
              <Progress label="Mục tiêu tuần" value={41} max={75} tone="pop" size="sm" valueText="41/75 phút" />
              <Progress label="Hoàn thành" value={100} tone="ok" valueText="100%" />
              <div className="flex flex-wrap items-center gap-3">
                <Avatar name="Bùi Hải An" size="xs" />
                <Avatar name="Trần Khánh Ngân" size="sm" />
                <Avatar name="Nguyễn Thị Hồng Nhung" src="/course-detail/person-2.png" />
                <Avatar name="Ảnh hỏng" src="/khong-co-anh.png" />
                <Avatar name="Lê Thanh Quỳnh" size="lg" />
                <span className="flex items-center gap-1 text-sm text-fg-muted">Tìm nhanh <Kbd>⌘</Kbd><Kbd>K</Kbd> · đóng <Kbd>Esc</Kbd></span>
              </div>
            </div>
          )}
        </Both>
      ),
    },
    {
      name: "Pagination, LoadMore",
      source: `${SRC}/Pagination.tsx`,
      wide: true,
      render: () => <Both>{() => <PaginationDemo />}</Both>,
    },
    {
      name: "Table",
      source: `${SRC}/Table.tsx`,
      wide: true,
      render: () => (
        <Both>
          {() => (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Học viên</TableHead>
                  <TableHead>Vào khoá</TableHead>
                  <TableHead numeric>Tiến độ</TableHead>
                  <TableHead numeric>Điểm TB</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[["Lê Thanh Quỳnh", "14/10", "0%", "—"], ["Võ Gia Việt", "14/10", "58%", "9,8"], ["Hoàng Công Phúc", "12/10", "100%", "9,4"]].map(([n, d, p, s]) => (
                  <TableRow key={n} interactive>
                    <TableCell><span className="flex items-center gap-2"><Avatar name={n} size="xs" />{n}</span></TableCell>
                    <TableCell>{d}</TableCell>
                    <TableCell numeric>{p}</TableCell>
                    <TableCell numeric>{s}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Both>
      ),
    },
    {
      name: "BottomNav · thanh tab điện thoại",
      source: `${SRC}/BottomNav.tsx`,
      note: "Trong app chỉ hiện dưới 768 và cố định ở đáy; ở đây vẽ trong khung (prop inline).",
      wide: true,
      render: () => <Both>{() => <div className="grid gap-3"><BottomNavDemo /><BottomNavDemo studio /></div>}</Both>,
    },
    {
      name: "Toast · có nút hành động",
      source: "src/shared/ui/shared/ToastContainer.tsx",
      note: "Bấm để hiện; toast nằm trên nút Trợ lý, có thanh đếm ngược khi có nút hành động.",
      wide: true,
      render: () => <ToastActionDemo />,
    },
  ],
};
