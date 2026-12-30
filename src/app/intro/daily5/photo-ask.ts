// Whether to ask for old photos on Daily 5 (docs/specs/photo-sources.md, SRC-9).

/** With fewer photos than this, the same few keep coming round. */
export const FEW_PHOTOS = 50;

/** Whether the card was closed. Closing it is for good: offer, never nag (docs/principles.md). */
export type PhotoAskStore = { closed(): boolean; close(): void };

/** TODO(server): kept in this browser. */
export function localPhotoAsk(suffix: string): PhotoAskStore {
  const key = `nowandthen.photoask.v1${suffix}`;
  return {
    closed: () => {
      try {
        return localStorage.getItem(key) !== null;
      } catch {
        return false;
      }
    },
    close: () => {
      try {
        localStorage.setItem(key, "closed");
      } catch {
        // Blocked: it stays closed until the app does.
      }
    },
  };
}
