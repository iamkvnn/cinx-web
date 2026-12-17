import type { CSSProperties, ReactNode } from "react";
import { ArrowLeft, Compass, GraduationCap, Sprout } from "lucide-react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { LearnMark } from "@/features/catalog/components/LearnNav";
import { usePageTitle } from "@/shared/components/PageTitle";
import "../auth.css";
import { useAuthLight } from "../lib/sky";

const SIDE = [
  { key: "path", Icon: Compass },
  { key: "owl", Icon: Sprout },
  { key: "cert", Icon: GraduationCap },
] as const;

/**
 * The frame of every sign-in screen: the landing's hill in the light of the hour, one card with the cinx mark, a
 * title and the form. From `lg` the hill fills the page and what cinx gives sits on it as small chips.
 */
export function AuthLayout({ title, subtitle, pageTitle, children, footer }: { title: ReactNode; subtitle?: ReactNode; pageTitle: string; children: ReactNode; footer?: ReactNode }) {
  const { t } = useTranslation("auth");
  const light = useAuthLight();
  usePageTitle(pageTitle);
  const stills = { "--still": `url(/landing/hill/still-${light}.webp)`, "--still-phone": `url(/landing/hill/still-${light}-phone.webp)` } as CSSProperties;
  return (
    <main className="au-page font-learn" data-light={light} style={stills}>
      <div aria-hidden className="au-sky" />
      <div aria-hidden className="au-wash" />
      <Link to="/" className="au-chip absolute left-4 top-4 inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold no-underline sm:left-6 sm:top-6 lg:left-16 xl:left-28">
        <ArrowLeft aria-hidden className="size-4" />{t("common.backHome")}
      </Link>
      <div className="flex flex-1 items-start justify-center px-4 pb-10 pt-24 sm:pt-28 lg:items-center lg:justify-start lg:px-16 lg:py-10 xl:px-28">
        <div className="au-rise w-full max-w-md rounded-xl bg-surface p-6 shadow-lg sm:p-8">
          <LearnMark className="mb-5 w-fit text-xl" />
          <h1 className="m-0 text-balance text-3xl font-extrabold leading-tight tracking-tight text-fg max-sm:text-2xl">{title}</h1>
          {subtitle ? <p className="m-0 mt-2 text-base text-fg-muted">{subtitle}</p> : <span />}
          <div className="mt-6 grid gap-4">{children}</div>
          {footer ? <p className="m-0 mt-6 text-center text-sm text-fg-muted">{footer}</p> : null}
        </div>
      </div>
      <ul aria-label={t("side.label")} className="absolute bottom-8 right-10 m-0 hidden list-none flex-col items-end gap-2 p-0 lg:flex">
        {SIDE.map(({ key, Icon }) => (
          <li key={key} className="au-chip inline-flex h-8 items-center gap-2 rounded-full px-3.5 text-sm font-bold">
            <Icon aria-hidden className="size-4" />{t(`side.${key}`)}
          </li>
        ))}
      </ul>
    </main>
  );
}
