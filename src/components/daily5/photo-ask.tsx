import { CREAM, FRAUNCES, NAVY, s } from "../home/units";
import { pill } from "../shared/sheet";

/** Above the polaroids while there are only a few photos: why the old ones matter, and where to add them (docs/specs/photo-sources.md, SRC-9). */
export function PhotoAsk({ onAdd, onClose }: { onAdd: () => void; onClose: () => void }) {
  return (
    <section aria-label="Add your old photos" style={{ position: "relative", padding: `${s(16)} ${s(16)} ${s(16)}`, borderRadius: s(18), border: `${s(2)} solid ${NAVY}`, background: "#F7CB4D", display: "flex", flexDirection: "column", gap: s(8) }}>
      <h2 style={{ margin: 0, paddingRight: s(36), fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(20), lineHeight: 1.2 }}>Some of your best memories aren’t in your camera roll.</h2>
      <p style={{ margin: 0, fontSize: s(14), lineHeight: 1.4, fontWeight: 600 }}>They’re in Snapchat, or on the family computer. Bring them in once, and Daily 5 finds them for you.</p>
      <button type="button" onClick={onAdd} style={{ ...pill, alignSelf: "flex-start", background: NAVY, color: CREAM }}>
        Add your photos
      </button>
      <button type="button" aria-label="Close" onClick={onClose} style={{ position: "absolute", top: s(6), right: s(6), width: s(44), height: s(44), border: 0, background: "none", color: NAVY, font: "inherit", fontSize: s(20), fontWeight: 800, cursor: "pointer" }}>
        <span aria-hidden="true">×</span>
      </button>
    </section>
  );
}
