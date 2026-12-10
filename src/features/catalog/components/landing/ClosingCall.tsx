import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";

/** The last call before the footer, with the owl in its graduation cap. */
export function ClosingCall() {
  const { t } = useTranslation("home");
  return (
    <section className="ld-closing">
      <div className="ld-wrap">
        <div className="ld-closing-card">
          <div>
            <h3>{t("closing.title")}</h3>
            <p>{t("closing.text")}</p>
            <Link to="/register" className="ld-btn is-pop is-lg tactile">{t("closing.cta")}</Link>
          </div>
          <OwlAvatar size={140} outfit={{ palette: null, head: "grad-cap", face: null, effect: null, hold: null }} className="ld-closing-owl" />
        </div>
      </div>
    </section>
  );
}
