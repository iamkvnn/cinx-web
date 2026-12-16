import { env } from "@/shared/config/env";
import { preview } from "./preview";

/** The slice of Google Identity Services (accounts.google.com/gsi/client) this app uses. */
type GoogleId = {
  initialize: (config: { client_id: string; callback: (response: { credential?: string }) => void; ux_mode?: "popup"; use_fedcm_for_button?: boolean }) => void;
  renderButton: (parent: HTMLElement, options: { type: "standard"; theme: "outline" | "filled_blue"; size: "large"; text: "continue_with"; shape: "rectangular" | "pill"; width: number; locale: string; logo_alignment: "left" | "center" }) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

/** Whether the Google button is drawn at all, so a screen can drop the "or" divider that leads to it. */
export const googleOffered = () => !!env.googleClientId || preview("au-google");

const SRC = "https://accounts.google.com/gsi/client";
let loading: Promise<GoogleId> | undefined;

/** Loads Google Identity Services once, on demand; rejects when the script is blocked or offline. */
export function loadGoogle(): Promise<GoogleId> {
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const ready = () => (window.google?.accounts.id ? resolve(window.google.accounts.id) : reject(new Error("google script loaded without accounts.id")));
    if (window.google?.accounts.id) return ready();
    const script = document.createElement("script");
    script.src = SRC;
    script.async = true;
    script.onload = ready;
    script.onerror = () => {
      script.remove();
      loading = undefined;
      reject(new Error("google script blocked"));
    };
    document.head.append(script);
  });
  return loading;
}
