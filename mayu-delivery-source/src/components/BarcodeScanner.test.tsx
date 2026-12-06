import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BarcodeScanner } from "./BarcodeScanner";

const { decode } = vi.hoisted(() => ({ decode: vi.fn() }));
vi.mock("@zxing/browser", () => ({
  BrowserMultiFormatReader: class { decodeFromConstraints = decode; },
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("câmera do leitor", () => {
  it("entrega um código lido imediatamente e encerra a câmera", async () => {
    const stop = vi.fn();
    const onResult = vi.fn();
    decode.mockImplementation(async (_constraints, _video, callback) => {
      callback({ getText: () => "7891234567895" }, undefined, { stop });
      return { stop };
    });
    render(<BarcodeScanner onClose={vi.fn()} onResult={onResult} />);
    await waitFor(() => expect(onResult).toHaveBeenCalledWith("7891234567895"));
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalled();
  });

  it("encerra a câmera mesmo quando a abertura termina depois de fechar", async () => {
    const stop = vi.fn();
    let resolve: ((value: { stop: () => void }) => void) | undefined;
    decode.mockImplementation(() => new Promise<{ stop: () => void }>((r) => { resolve = r; }));
    const view = render(<BarcodeScanner onClose={vi.fn()} onResult={vi.fn()} />);
    await waitFor(() => expect(decode).toHaveBeenCalledTimes(1));
    view.unmount();
    await act(async () => { resolve?.({ stop }); });
    expect(stop).toHaveBeenCalledTimes(1);
  });
});