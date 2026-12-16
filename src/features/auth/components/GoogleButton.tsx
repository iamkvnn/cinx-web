import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { env } from "@/shared/config/env";
import { googleOffered, loadGoogle } from "../lib/google";
import { preview } from "../lib/preview";

/** Google's own mark, as its brand rules ask: four colours, drawn inline. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5">
      <path fill="#4285F4" d="M23 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.17a5.28 5.28 0 0 1-2.29 3.46v2.87h3.7C21.74 18.8 23 15.8 23 12.27Z" />
      <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1.03 7.58-2.78l-3.7-2.87c-1.03.69-2.34 1.1-3.88 1.1-2.98 0-5.5-2.01-6.4-4.72H1.78v2.96A11.5 11.5 0 0 0 12 23.5Z" />
      <path fill="#FBBC05" d="M5.6 14.23a6.9 6.9 0 0 1 0-4.46V6.81H1.78a11.5 11.5 0 0 0 0 10.38l3.82-2.96Z" />
      <path fill="#EA4335" d="M12 5.05c1.69 0 3.2.58 4.39 1.72l3.29-3.29A11.04 11.04 0 0 0 12 .5 11.5 11.5 0 0 0 1.78 6.81L5.6 9.77C6.5 7.06 9.02 5.05 12 5.05Z" />
    </svg>
  );
}

/**
 * "Tiếp tục với Google" by Google Identity Services: Google draws the button and, on a click, its own account chooser
 * (no redirect). The ID token goes to `onCredential`. Without `VITE_GOOGLE_CLIENT_ID` nothing is drawn; a preview frame
 * with the `au-google` flag draws a look-alike, so the screen can be reviewed without a client id or a network.
 */
export function GoogleButton({ onCredential, disabled }: { onCredential: (idToken: string) => void; disabled?: boolean }) {
  const { t, i18n } = useTranslation("auth");
  const host = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  const [failed, setFailed] = useState(false);
  const mocked = preview("au-google");
  useEffect(() => {
    callback.current = onCredential;
  });

  useEffect(() => {
    if (mocked || !env.googleClientId || !host.current) return;
    const parent = host.current;
    let gone = false;
    loadGoogle()
      .then((google) => {
        if (gone) return;
        google.initialize({ client_id: env.googleClientId!, callback: (response) => response.credential && callback.current(response.credential) });
        google.renderButton(parent, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular", logo_alignment: "left", width: Math.min(400, Math.max(200, parent.clientWidth)), locale: i18n.language });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      parent.replaceChildren();
    };
  }, [mocked, i18n.language]);

  if (mocked) {
    return (
      <button type="button" disabled={disabled} className="inline-flex h-11 w-full items-center justify-center gap-3 rounded-md bg-surface text-base font-semibold text-fg shadow-xs inset-ring inset-ring-line-strong transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-50">
        <GoogleMark />{t("google.preview")}
      </button>
    );
  }
  if (!googleOffered()) return null;
  return (
    <div className={disabled ? "pointer-events-none opacity-50" : undefined}>
      {/* the iframe Google draws is 44px tall; the reserved height keeps the card from jumping */}
      <div ref={host} className="flex min-h-11 w-full justify-center" />
      {failed ? <p role="status" className="m-0 mt-2 text-center text-xs text-fg-muted">{t("google.failed")}</p> : null}
    </div>
  );
}
