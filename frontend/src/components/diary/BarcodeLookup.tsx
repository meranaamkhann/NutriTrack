import { useEffect, useRef, useState } from "react";
import { ApiError } from "../../lib/api";
import { lookUpBarcode } from "../../lib/queries";
import type { Food } from "../../lib/types";
import { Icon } from "../icons";
import { Button, ErrorText, Input } from "../ui";

// The browser's built-in barcode reader. It exists in Chrome and Edge on
// Android and desktop and in recent Safari; elsewhere the typed field still works.
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
type BarcodeDetectorCtor = new (opts: { formats: string[] }) => BarcodeDetectorLike;

function scannerSupported() {
  return typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;
}

function Scanner({ onCode, onCancel }: { onCode: (code: string) => void; onCancel: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    const Detector = (window as unknown as { BarcodeDetector: BarcodeDetectorCtor }).BarcodeDetector;
    const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (!video.current) return;
        video.current.srcObject = s;
        await video.current.play();
        const look = async () => {
          if (stopped || !video.current) return;
          try {
            const found = await detector.detect(video.current);
            if (found[0]?.rawValue) return onCode(found[0].rawValue);
          } catch {
            /* a frame that can't be read is fine; try the next one */
          }
          frame = requestAnimationFrame(look);
        };
        look();
      })
      .catch(() => setProblem("We couldn't use the camera. Allow camera access, or type the number instead."));

    // Always release the camera, even if the sheet is closed mid-scan.
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);

  return (
    <div className="overflow-hidden rounded-2xl bg-black">
      {problem ? (
        <p className="p-5 text-sm text-white">{problem}</p>
      ) : (
        <video ref={video} className="aspect-[4/3] w-full object-cover" muted playsInline aria-label="Camera view for scanning a barcode" />
      )}
      <div className="flex justify-between gap-3 bg-surface px-4 py-3">
        <p className="text-sm text-ink-soft">Point the camera at the barcode.</p>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-pine underline underline-offset-4">
          Cancel
        </button>
      </div>
    </div>
  );
}

export function BarcodeLookup({ onFound }: { onFound: (food: Food) => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const canScan = scannerSupported();

  async function find(value: string) {
    const digits = value.replace(/\s/g, "");
    if (!/^\d{8,14}$/.test(digits)) {
      setError("A barcode is 8 to 14 digits, printed under the bars.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      onFound(await lookUpBarcode(digits));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't look that up. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (scanning) {
    return (
      <Scanner
        onCancel={() => setScanning(false)}
        onCode={(c) => {
          setScanning(false);
          setCode(c);
          void find(c);
        }}
      />
    );
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void find(code);
      }}
    >
      <div className="flex gap-2">
        <Input
          inputMode="numeric"
          autoComplete="off"
          placeholder="Barcode number"
          aria-label="Barcode number"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="secondary" disabled={busy || !code.trim()}>
          {busy ? "Looking…" : "Look up"}
        </Button>
        {canScan && (
          <Button type="button" variant="secondary" onClick={() => setScanning(true)} aria-label="Scan a barcode with the camera">
            <Icon name="camera" size={18} />
          </Button>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
