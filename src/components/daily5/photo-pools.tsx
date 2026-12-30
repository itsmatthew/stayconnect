import { useState, type ChangeEvent, type CSSProperties } from "react";
import { FRAUNCES, NAVY, PAPER, s } from "../home/units";
import { EXPORT_GUIDES, OTHER_IDS } from "./guides";
import { ExportGuideSheet, FamilyGuideSheet } from "./source-guide";
import type { FolderActions, PoolId, PoolView, SourceId, Sources, SourceView } from "./types";

// `webkitdirectory` (pick a whole folder) isn't in React's types, but every desktop browser supports it.
const FOLDER = { webkitdirectory: "" } as Record<string, string>;

const pickerLabel: CSSProperties = {
  boxSizing: "border-box",
  display: "inline-flex",
  alignItems: "center",
  height: s(40),
  padding: `0 ${s(16)}`,
  borderRadius: s(20),
  border: `${s(2)} solid ${NAVY}`,
  background: "#FFFBF0",
  fontWeight: 800,
  fontSize: s(13.5),
  cursor: "pointer",
};
const hiddenInput: CSSProperties = { position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" };

const linkButton: CSSProperties = { padding: 0, border: 0, background: "none", color: "#3F4664", font: "inherit", fontSize: s(12), fontWeight: 700, textDecoration: "underline", cursor: "pointer", minHeight: s(32) };

const card: CSSProperties = { padding: `${s(14)} ${s(16)}`, borderRadius: s(16), border: `${s(2)} solid ${NAVY}`, background: PAPER };
const hintText: CSSProperties = { marginTop: s(2), fontSize: s(12), fontWeight: 500, color: "#3F4664" };
const button: CSSProperties = { ...pickerLabel, fontFamily: "inherit", color: NAVY };
const photosText = (n: number) => (n === 1 ? "1 photo" : `${n.toLocaleString("en-US")} photos`);

function Head({ label, count }: { label: string; count: number }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
      <span style={{ fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(17) }}>{label}</span>
      <span style={{ fontSize: s(13.5), fontWeight: 700, color: "#3F4664" }}>{photosText(count)}</span>
    </div>
  );
}
const importing = (v: SourceView) => (v.opening ? "Opening your files…" : v.progress && `Bringing in ${v.progress.done.toLocaleString("en-US")} of ${v.progress.total.toLocaleString("en-US")}`);
const Importing = ({ view }: { view: SourceView }) => <div aria-live="polite" style={{ fontSize: s(12), fontWeight: 700, color: "#B43A2A" }}>{importing(view)}</div>;

/** Snap Memories, then Other, which opens to the rest (docs/specs/photo-sources.md, SRC-1, SRC-2). */
function SourceCards({ sources, onOpen }: { sources: Sources; onOpen: (id: SourceId) => void }) {
  const [more, setMore] = useState(false);
  const snap = sources.byId.snapchat;
  return (
    <>
      <section role="group" aria-label="Snap Memories" style={card}>
        <Head label="Snap Memories" count={snap.count} />
        <div style={hintText}>{EXPORT_GUIDES.snapchat.hint}</div>
        <Importing view={snap} />
        <button type="button" onClick={() => onOpen("snapchat")} style={{ ...button, marginTop: s(10) }}>
          {snap.count ? "Add more" : "Show me how"}
        </button>
      </section>
      <section role="group" aria-label="Other" style={card}>
        <Head label="Other" count={OTHER_IDS.reduce((n, id) => n + sources.byId[id].count, 0)} />
        <div style={hintText}>Google Photos, Facebook and Instagram.</div>
        {more ? (
          <div style={{ display: "flex", flexDirection: "column", marginTop: s(8) }}>
            {OTHER_IDS.map((id) => (
              <button key={id} type="button" onClick={() => onOpen(id)} style={{ font: "inherit", color: NAVY, textAlign: "left", background: "none", border: 0, borderTop: `${s(1.5)} solid #E2D3A8`, padding: `${s(10)} 0`, minHeight: 44, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", gap: s(10) }}>
                <span>
                  <span style={{ display: "block", fontSize: s(15), fontWeight: 800 }}>{EXPORT_GUIDES[id].name}</span>
                  <span style={{ display: "block", ...hintText }}>{EXPORT_GUIDES[id].hint}</span>
                  <Importing view={sources.byId[id]} />
                </span>
                <span style={{ flex: "none", fontSize: s(13), fontWeight: 700, color: "#3F4664" }}>{sources.byId[id].count ? photosText(sources.byId[id].count) : "Show me how"}</span>
              </button>
            ))}
          </div>
        ) : (
          <button type="button" aria-expanded={false} onClick={() => setMore(true)} style={{ ...button, marginTop: s(10) }}>
            See all
          </button>
        )}
      </section>
    </>
  );
}

/**
 * "My photos" and "Family folder": where Daily 5 draws from (D5-2). With `folders` (desktop Chrome and Edge), a chosen
 * folder is remembered and can be checked again for new photos (D5-14); without it, the plain folder picker.
 */
export function PhotoPools({ pools, onAddFiles, folders, sources, loading = false }: { pools: readonly PoolView[]; onAddFiles: (pool: PoolId, files: File[]) => void; folders?: FolderActions; /** Snap Memories and Other, whose exports join My photos (docs/specs/photo-sources.md). */ sources?: Sources; /** Nothing can be added until the photos have loaded. */ loading?: boolean }) {
  const [guide, setGuide] = useState<SourceId | "family">();
  const add = (pool: PoolId) => (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) onAddFiles(pool, files);
    e.target.value = "";
  };
  return (
    <div data-tour="d5-pools" style={{ display: "flex", flexDirection: "column", gap: s(12) }}>
      {pools.map((p) => (
        <section
          key={p.id}
          role="group"
          aria-label={p.label}
          style={card}
        >
          <Head label={p.label} count={p.count} />
          {p.hint && <div style={hintText}>{p.hint}</div>}
          {p.folder && <div style={{ marginTop: s(6), fontSize: s(12), fontWeight: 800 }}>From {p.folder}</div>}
          {p.folderError && (
            <div role="alert" style={{ marginTop: s(4), fontSize: s(12), fontWeight: 700, color: "#B43A2A" }}>
              {p.folderError}
            </div>
          )}
          {(p.progress || p.skipped > 0) && (
            <div aria-live="polite" style={{ marginTop: s(4), fontSize: s(12), fontWeight: 700, color: "#B43A2A" }}>
              {p.progress && `Importing ${p.progress.done} of ${p.progress.total}`}
              {p.progress && p.skipped > 0 && " · "}
              {p.skipped > 0 && `${p.skipped} skipped`}
            </div>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: s(8), marginTop: s(10) }}>
            {folders && p.folder ? (
              <button type="button" disabled={loading} aria-label={`Check ${p.folder} for new photos`} onClick={() => folders.onCheck(p.id)} style={button}>
                Check for new photos
              </button>
            ) : folders ? (
              <button type="button" disabled={loading} onClick={() => folders.onChoose(p.id)} style={button}>
                Choose folder
              </button>
            ) : (
              <label style={pickerLabel}>
                Choose folder
                <input type="file" {...FOLDER} disabled={loading} onChange={add(p.id)} style={hiddenInput} />
              </label>
            )}
            <label style={pickerLabel}>
              Choose photos
              <input type="file" multiple accept="image/*" disabled={loading} onChange={add(p.id)} style={hiddenInput} />
            </label>
            {folders && p.folder && (
              <button type="button" aria-label={`Forget ${p.folder}`} onClick={() => folders.onForget(p.id)} style={linkButton}>
                Forget folder
              </button>
            )}
            {sources && p.id === "family" && (
              <button type="button" onClick={() => setGuide("family")} style={linkButton}>
                Show me how
              </button>
            )}
          </div>
        </section>
      ))}
      {sources && <SourceCards sources={sources} onOpen={setGuide} />}
      {sources && guide === "family" && <FamilyGuideSheet loading={loading} onAdd={(files) => onAddFiles("family", files)} onClose={() => setGuide(undefined)} />}
      {sources && guide && guide !== "family" && <ExportGuideSheet id={guide} view={sources.byId[guide]} loading={loading} onAdd={(files) => sources.onAdd(guide, files)} onClose={() => setGuide(undefined)} />}
    </div>
  );
}
