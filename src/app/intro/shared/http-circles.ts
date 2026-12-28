import { SharedError, type CirclesApi, type SharedCircle, type SharedImage, type SharedNews, type SharedProblem } from "./shared-circles";

const PROBLEMS: Record<number, SharedProblem> = { 400: "refused", 403: "refused", 404: "gone", 409: "full", 413: "refused", 415: "refused", 429: "slow-down" };
const IMAGES: Record<SharedImage["kind"], string> = { photo: "memories", reaction: "reactions", classic: "classics" };
/** Friends trickle in over days, and a circle holds 30. */
const INVITE = { expiresInDays: 14, maxUses: 30 };

/** The app's own API (docs/specs/memories-api.md). The session cookie says who's asking. */
export function httpCircles(fetcher: typeof fetch = (...a) => fetch(...a)): CirclesApi {
  async function request(method: string, path: string, body?: unknown): Promise<Response> {
    let res: Response;
    try {
      res = await fetcher(`/api${path}`, {
        method,
        cache: "no-store",
        // A form sets its own content type.
        ...(body === undefined ? {} : body instanceof FormData ? { body } : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
      });
    } catch {
      throw new SharedError("offline");
    }
    if (res.ok) return res;
    const code = res.status === 409 ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error : undefined;
    throw new SharedError(code === "no_recipients" ? "alone" : (PROBLEMS[res.status] ?? "offline"));
  }
  /** An answer cut off on the way is a lost connection too. */
  const whole = <T>(reading: Promise<T>): Promise<T> =>
    reading.catch(() => {
      throw new SharedError("offline");
    });
  const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => whole((await request(method, path, body)).json() as Promise<T>);
  const circle = (id: string) => `/groups/${encodeURIComponent(id)}`;
  return {
    circles: async () => (await call<{ groups: SharedCircle[] }>("GET", "/groups")).groups,
    messages: () => call<SharedNews>("GET", "/messages"),
    setName: async (displayName) => void (await call("PATCH", "/me", { displayName })),
    create: (look) => call<{ id: string }>("POST", "/groups", look),
    update: async (id, change) => void (await call("PATCH", circle(id), change)),
    invite: async (id) => (await call<{ token: string }>("POST", `${circle(id)}/invites`, INVITE)).token,
    join: async (token) => {
      const r = await call<{ groupId: string; groupName: string; joined: boolean }>("POST", `/invites/${encodeURIComponent(token)}/join`);
      return { circleId: r.groupId, name: r.groupName, joined: r.joined };
    },
    send: async (id, message) => void (await call("POST", `${circle(id)}/messages`, message)),
    sendPhoto: async (id, p) => {
      const form = new FormData();
      form.set("id", p.id);
      form.set("caption", p.caption);
      form.set("takenAt", new Date(p.takenAt).toISOString());
      form.set("fileDated", p.fileDated ? "yes" : "no");
      form.set("sealed", p.sealed ? "yes" : "no");
      form.set("photo", p.image, "photo.jpg");
      await call("POST", `${circle(id)}/photos`, form);
    },
    image: async ({ kind, id }) => whole((await request("GET", `/${IMAGES[kind]}/${encodeURIComponent(id)}/photo`)).blob()),
    react: async (id, on, using) => {
      const form = new FormData();
      form.set("on", on.kind);
      form.set("targetId", on.id);
      if ("classicId" in using) form.set("classicId", using.classicId);
      else {
        form.set("caught", using.caught ? "yes" : "no");
        form.set("photo", using.image, "photo.jpg");
      }
      await call("POST", `${circle(id)}/reactions`, form);
    },
    // These answer with nothing at all.
    takeBack: async (id) => void (await request("DELETE", `/reactions/${encodeURIComponent(id)}`)),
    addClassic: async (id, image) => {
      const form = new FormData();
      form.set("photo", image, "photo.jpg");
      await call("POST", `${circle(id)}/classics`, form);
    },
    removeClassic: async (id) => void (await request("DELETE", `/classics/${encodeURIComponent(id)}`)),
  };
}
