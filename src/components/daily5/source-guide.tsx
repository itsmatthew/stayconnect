import { useState, type ChangeEvent, type CSSProperties } from "react";
import { CREAM, NAVY, s } from "../home/units";
import { pill, Sheet } from "../shared/sheet";
import { EXPORT_GUIDES, FAMILY_CHECKED, FAMILY_WAYS, type Step } from "./guides";
import type { SourceId, SourceView } from "./types";

const FOLDER = { webkitdirectory: "" } as Record<string, string>;
const hidden: CSSProperties = { position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" };
const small: CSSProperties = { margin: 0, fontSize: s(13), lineHeight: 1.45, fontWeight: 500, color: "#3F4664" };
const main: CSSProperties = { ...pill, background: "#C8432B", color: "#FFF6DA" };

function Steps({ steps }: { steps: readonly Step[] }) {
  return (
    <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: s(14) }}>
      {steps.map((step, i) => (
        <li key={i} style={{ display: "flex", gap: s(12) }}>
          <span aria-hidden="true" style={{ flex: "none", width: s(28), height: s(28), borderRadius: "50%", border: `${s(2)} solid ${NAVY}`, background: "#F7CB4D", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: s(14), boxSizing: "border-box" }}>
            {i + 1}
          </span>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: s(5), paddingTop: s(3) }}>
            <span style={{ fontSize: s(15), lineHeight: 1.4, fontWeight: 700 }}>{step.text}</span>
            {step.more && <span style={small}>{step.more}</span>}
            {step.link && (
              <a href={step.link.href} target="_blank" rel="noreferrer" style={{ alignSelf: "flex-start", fontSize: s(14), fontWeight: 800, color: "#B43A2A", minHeight: 32, display: "inline-flex", alignItems: "center" }}>
                {step.link.label}
              </a>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

const Checked = ({ on, help }: { on: string; help: string }) => (
  <p style={{ ...small, fontSize: s(12) }}>
    Steps checked {on}.{" "}
    <a href={help} target="_blank" rel="noreferrer" style={{ color: "inherit" }}>
      Their help page
    </a>
  </p>
);

const files = (onFiles: (files: File[]) => void) => (e: ChangeEvent<HTMLInputElement>) => {
  const picked = Array.from(e.target.files ?? []);
  if (picked.length) onFiles(picked);
  e.target.value = "";
};

/** One service's guide, ending in the button that adds its files (docs/specs/photo-sources.md, SRC-3). */
export function ExportGuideSheet({ id, view, onAdd, onClose, loading = false }: { id: SourceId; view: SourceView; onAdd: (files: File[]) => void; onClose: () => void; loading?: boolean }) {
  const g = EXPORT_GUIDES[id];
  const busy = view.opening || !!view.progress;
  return (
    <Sheet title={g.name} onCancel={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: s(6) }}>
        <p style={{ margin: 0, fontSize: s(15), lineHeight: 1.4, fontWeight: 700 }}>{g.lead}</p>
        <p style={small}>{g.wait}</p>
        <p style={small}>Do this on the device you use Now &amp; Then on. The photos stay there; we never see them.</p>
      </div>
      <Steps steps={g.steps} />
      <div aria-live="polite" style={{ fontSize: s(14), lineHeight: 1.45, fontWeight: 700 }}>
        {view.opening && "Opening your files…"}
        {view.progress && `Bringing in ${view.progress.done.toLocaleString("en-US")} of ${view.progress.total.toLocaleString("en-US")}. Keep Now & Then open.`}
        {!busy && view.note}
      </div>
      <label style={{ ...main, opacity: busy || loading ? 0.5 : 1 }}>
        Add my files
        <input type="file" multiple accept=".zip,application/zip" disabled={busy || loading} onChange={files(onAdd)} style={hidden} />
      </label>
      <label style={{ alignSelf: "center", fontSize: s(13), fontWeight: 700, color: "#3F4664", textDecoration: "underline", cursor: "pointer", minHeight: 32 }}>
        They’re already unzipped into a folder
        <input type="file" {...FOLDER} disabled={busy || loading} onChange={files(onAdd)} style={hidden} />
      </label>
      {g.tips.map((t) => (
        <p key={t} style={small}>
          {t}
        </p>
      ))}
      <Checked on={g.checked.on} help={g.checked.help} />
    </Sheet>
  );
}

/** Getting the family's photos to this phone: pick what fits, then its steps (SRC-8). */
export function FamilyGuideSheet({ onAdd, onClose, loading = false }: { onAdd: (files: File[]) => void; onClose: () => void; loading?: boolean }) {
  const [open, setOpen] = useState<string>();
  const way = FAMILY_WAYS.find((w) => w.id === open);
  if (!way)
    return (
      <Sheet title="Family photos" onCancel={onClose}>
        <p style={{ margin: 0, fontSize: s(15), lineHeight: 1.4, fontWeight: 700 }}>The best old ones are usually on someone’s computer. Where are yours?</p>
        {FAMILY_WAYS.map((w) => (
          <button key={w.id} type="button" onClick={() => setOpen(w.id)} style={{ font: "inherit", color: NAVY, textAlign: "left", padding: `${s(12)} ${s(16)}`, borderRadius: s(16), border: `${s(2)} solid ${NAVY}`, background: CREAM, cursor: "pointer", display: "flex", flexDirection: "column", gap: s(3) }}>
            <span style={{ fontSize: s(16), fontWeight: 800 }}>{w.name}</span>
            <span style={small}>{w.hint}</span>
          </button>
        ))}
        <p style={small}>Using Now &amp; Then on the family computer itself? Close this and tap “Choose folder”. Those photos stay on that computer, so they won’t show up on your phone.</p>
      </Sheet>
    );
  return (
    <Sheet title={way.name} onCancel={onClose}>
      <Steps steps={way.steps} />
      <label style={{ ...main, opacity: loading ? 0.5 : 1 }}>
        Choose photos
        <input
          type="file"
          multiple
          accept="image/*"
          disabled={loading}
          onChange={files((f) => {
            onAdd(f);
            onClose();
          })}
          style={hidden}
        />
      </label>
      {way.tip && <p style={small}>{way.tip}</p>}
      <Checked on={FAMILY_CHECKED} help={way.help} />
      <button type="button" onClick={() => setOpen(undefined)} style={{ ...pill, background: CREAM, color: NAVY }}>
        Another way
      </button>
    </Sheet>
  );
}
