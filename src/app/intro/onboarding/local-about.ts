import { emptyAbout, readAbout, type AboutStore } from "./about";

export const aboutKey = (suffix: string) => `nowandthen.about.v1${suffix}`;

/** TODO(server): a fake, kept in this browser until your profile is saved with `PUT /api/me/profile`. */
export function localAbout(suffix: string): AboutStore {
  const key = aboutKey(suffix);
  return {
    load: async () => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? readAbout(JSON.parse(raw)) : emptyAbout;
      } catch {
        return emptyAbout;
      }
    },
    save: async (a) => {
      try {
        localStorage.setItem(key, JSON.stringify(a));
      } catch {
        // Blocked: the answers still hold until the app closes.
      }
    },
  };
}
