import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { InvoiceCamera } from "./InvoiceCamera";

const getUserMedia = vi.fn();
beforeEach(() => {
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); getUserMedia.mockReset(); });

it("abre a câmera traseira e encerra ao fechar", async () => {
  const stop = vi.fn();
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop }] });
  const view = render(<InvoiceCamera onCapture={vi.fn()} onClose={vi.fn()} onChooseFile={vi.fn()} />);
  await waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalled());
  expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ audio: false, video: expect.objectContaining({ facingMode: { ideal: "environment" } }) }));
  view.unmount();
  expect(stop).toHaveBeenCalled();
});

it("encerra a câmera se a permissão chega depois de fechar", async () => {
  const stop = vi.fn();
  let resolve: ((stream: unknown) => void) | undefined;
  getUserMedia.mockImplementation(() => new Promise((r) => { resolve = r; }));
  const view = render(<InvoiceCamera onCapture={vi.fn()} onClose={vi.fn()} onChooseFile={vi.fn()} />);
  view.unmount();
  await act(async () => { resolve?.({ getTracks: () => [{ stop }] }); });
  expect(stop).toHaveBeenCalledTimes(1);
});

it("mostra bloqueio de permissão e permite escolher foto", async () => {
  getUserMedia.mockRejectedValue(new DOMException("Denied", "NotAllowedError"));
  const choose = vi.fn();
  render(<InvoiceCamera onCapture={vi.fn()} onClose={vi.fn()} onChooseFile={choose} />);
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("A câmera está bloqueada"));
  fireEvent.click(screen.getByRole("button", { name: "Escolher foto" }));
  expect(choose).toHaveBeenCalledTimes(1);
});

it("entrega a foto como JPEG para leitura da nota", async () => {
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] });
  const capture = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => callback(new Blob(["photo"], { type: "image/jpeg" })));
  const view = render(<InvoiceCamera onCapture={capture} onClose={vi.fn()} onChooseFile={vi.fn()} />);
  await waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalled());
  const video = view.container.ownerDocument.querySelector("video");
  if (!video) throw new Error("Câmera ausente");
  Object.defineProperties(video, { videoWidth: { value: 1920 }, videoHeight: { value: 1080 } });
  fireEvent.loadedData(video);
  fireEvent.click(screen.getByRole("button", { name: "Tirar foto" }));
  expect(capture).toHaveBeenCalledTimes(1);
  expect(capture.mock.calls[0]?.[0]).toBeInstanceOf(File);
  expect(capture.mock.calls[0]?.[0]?.type).toBe("image/jpeg");
});