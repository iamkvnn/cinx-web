import { useEffect } from "react";
import { useRive } from "@rive-app/react-canvas-lite";
import { CERTIFICATE_RIV, RIVE_SPLASH_MS } from "@/shared/ui/learn/rive-runtime";

/** The certificate's Rive canvas: hidden at rest; a new `play` unrolls the scroll and stamps the seal. */
export default function CertificateRive({ play, active, onReady }: { play: number; active: boolean; onReady: () => void }) {
  const { rive, RiveComponent } = useRive({ src: CERTIFICATE_RIV, artboard: "Certificate", stateMachines: "Certificate", autoplay: true, autoBind: true });

  useEffect(() => {
    if (!rive) return;
    const ready = window.setTimeout(onReady, RIVE_SPLASH_MS);
    return () => window.clearTimeout(ready);
  }, [rive, onReady]);

  useEffect(() => {
    if (!rive) return;
    if (active) rive.play();
    else {
      const rest = window.setTimeout(() => rive.pause(), RIVE_SPLASH_MS);
      return () => window.clearTimeout(rest);
    }
  }, [rive, active]);

  useEffect(() => {
    if (play) rive?.viewModelInstance?.trigger("play")?.trigger();
  }, [rive, play]);

  // style only: RiveComponent drops `style` when a className is given
  return <RiveComponent style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}
