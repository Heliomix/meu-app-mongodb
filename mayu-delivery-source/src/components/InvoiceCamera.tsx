import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function InvoiceCamera({ onCapture, onClose, onChooseFile }: { onCapture: (file: File) => void; onClose: () => void; onChooseFile: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const active = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | undefined;
    active.current = true;
    setReady(false);
    setError("");
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        const element = video.current;
        if (!element) { stream.getTracks().forEach((t) => t.stop()); return; }
        element.srcObject = stream;
        await element.play();
      } catch (err) {
        stream?.getTracks().forEach((t) => t.stop());
        if (cancelled) return;
        const name = typeof err === "object" && err !== null && "name" in err ? String(err.name) : "";
        setError(name === "NotAllowedError" || name === "SecurityError"
          ? "A câmera está bloqueada. Permita o acesso à câmera nas configurações do navegador e tente novamente."
          : name === "NotFoundError"
            ? "Nenhuma câmera foi encontrada. Você pode escolher uma foto da nota."
            : "Não foi possível abrir a câmera. Tente novamente ou escolha uma foto da nota.");
      }
    })();
    return () => {
      cancelled = true;
      active.current = false;
      stream?.getTracks().forEach((t) => t.stop());
      if (video.current) video.current.srcObject = null;
    };
  }, [attempt]);

  function capture() {
    const element = video.current;
    if (!element || !element.videoWidth || !element.videoHeight || capturing) return;
    const canvas = document.createElement("canvas");
    canvas.width = element.videoWidth;
    canvas.height = element.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) { setError("Não foi possível preparar a foto. Tente novamente."); return; }
    setCapturing(true);
    context.drawImage(element, 0, 0);
    canvas.toBlob((blob) => {
      if (!active.current) return;
      setCapturing(false);
      if (!blob) { setError("Não foi possível tirar a foto. Tente novamente."); return; }
      onCapture(new File([blob], "nota-fiscal.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.95);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Fotografar nota fiscal</DialogTitle><DialogDescription>Nota fiscal</DialogDescription></DialogHeader>
        <video ref={video} muted playsInline autoPlay onLoadedData={() => setReady(true)} aria-label="Câmera da nota fiscal" className={`max-h-[50dvh] w-full rounded-md bg-muted object-contain ${error ? "hidden" : ""}`} />
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : !ready && <p role="status" className="text-sm text-muted-foreground">Abrindo câmera…</p>}
        <Button onClick={capture} disabled={!ready || !!error || capturing}><Camera className="h-4 w-4" />{capturing ? "Preparando foto…" : "Tirar foto"}</Button>
        {error && <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}><RotateCcw className="h-4 w-4" /> Tentar novamente</Button>}
        <Button variant="outline" onClick={onChooseFile}><ImagePlus className="h-4 w-4" /> Escolher foto</Button>
      </DialogContent>
    </Dialog>
  );
}