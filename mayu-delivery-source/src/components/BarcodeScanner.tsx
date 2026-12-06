import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function BarcodeScanner({ onResult, onClose }: { onResult: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let stop: (() => void) | undefined;
    let done = false;
    let cancelled = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        if (cancelled || !video.current) return;
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: "environment" } }, video.current,
          (res, _error, scannerControls) => {
            if (res && !done && !cancelled) {
              done = true;
              scannerControls.stop();
              onResult(res.getText());
            }
          },
        );
        stop = () => controls.stop();
        if (cancelled || done) controls.stop();
      } catch {
        if (!cancelled) setErr("Não foi possível abrir a câmera. Permita o acesso à câmera e tente de novo.");
      }
    })();
    return () => { cancelled = true; stop?.(); };
  }, [onResult]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Ler código de barras</DialogTitle></DialogHeader>
        {err ? <p className="text-destructive">{err}</p> : (
          <div className="relative overflow-hidden rounded-lg border-2 border-primary glow">
            <video ref={video} className="aspect-video w-full bg-background object-cover" muted playsInline />
            <div className="pointer-events-none absolute inset-x-6 top-1/2 h-0.5 bg-primary" />
          </div>
        )}
        <p className="text-sm text-muted-foreground">Aponte a câmera para o código de barras do produto.</p>
      </DialogContent>
    </Dialog>
  );
}
