// The device's camera behind an interface (docs/specs/reactions.md, RX-10), so the mobile app can bring its own.
// The browser's needs real hardware, so it's checked by hand and faked in tests.

export type Facing = "front" | "back";
/** `blocked`: the person, or their browser, said no. `none`: there isn't one, or it's busy. */
export type CameraProblem = "blocked" | "none";
export class CameraError extends Error {
  constructor(readonly problem: CameraProblem) {
    super(problem);
    this.name = "CameraError";
  }
}

export interface CameraFeed {
  /** Settles once the person can see themselves. */
  show(video: HTMLVideoElement): Promise<void>;
  /** What's showing now, as a JPEG at most `max` px on its long edge; `square` keeps the middle. */
  snap(max: number, square: boolean): Promise<Blob>;
  close(): void;
}
export interface Camera {
  /** Rejects with a CameraError. */
  open(facing: Facing): Promise<CameraFeed>;
}

export const browserCamera: Camera = {
  async open(facing) {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) throw new CameraError("none");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing === "front" ? "user" : "environment", width: { ideal: 1600 }, height: { ideal: 1200 } } });
    } catch (e) {
      throw new CameraError(e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError") ? "blocked" : "none");
    }
    let video: HTMLVideoElement | null = null;
    return {
      async show(el) {
        video = el;
        el.srcObject = stream;
        await el.play();
        while (el.videoWidth === 0 && stream.active) await new Promise((r) => setTimeout(r, 50));
      },
      async snap(max, square) {
        if (!video || video.videoWidth === 0) throw new CameraError("none");
        const { videoWidth: w, videoHeight: h } = video;
        const sw = square ? Math.min(w, h) : w;
        const sh = square ? sw : h;
        const k = Math.min(1, max / Math.max(sw, sh));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(sw * k);
        canvas.height = Math.round(sh * k);
        canvas.getContext("2d")!.drawImage(video, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
        return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new CameraError("none"))), "image/jpeg", 0.85));
      },
      close() {
        stream.getTracks().forEach((t) => t.stop());
        if (video) video.srcObject = null;
      },
    };
  },
};
