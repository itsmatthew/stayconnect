import type { CSSProperties, ReactNode } from "react";
import { FRAUNCES, s } from "../home/units";
import { PickArea } from "../shared/header-photo";
import { Sheet } from "../shared/sheet";

const option: CSSProperties = { alignSelf: "stretch", minHeight: s(66), boxSizing: "border-box", padding: `${s(12)} ${s(14)}`, borderRadius: s(20), border: `${s(1.5)} solid #DCCB9A`, background: "#FFFBF0", display: "flex", alignItems: "center", gap: s(14), font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer" };

/** The chat's camera button: take one this moment, or pick one you have (docs/specs/shared-circles.md, SHARE-12). */
export function SendPhotoSheet({ to, onNow, onPick, onCancel }: { to: string; onNow: () => void; onPick: (file: File) => void; onCancel: () => void }) {
  return (
    <Sheet title={`Send ${to} a photo`} onCancel={onCancel}>
      <button type="button" onClick={onNow} style={option}>
        <Badge color="#C8432B">
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <circle cx="12" cy="13" r="3.5" />
        </Badge>
        <Words title="Right now" line="The camera opens. Two seconds, then it sends." />
      </button>
      <PickArea label="Camera roll" onPick={onPick} style={option}>
        <Badge color="#2F6FA8">
          <rect x="3.5" y="5" width="17" height="14" rx="2" />
          <path d="M4 16l5-5 4 4 2.5-2.5L20 17" />
        </Badge>
        <Words title="Camera roll" line="Pick one you already have." />
      </PickArea>
    </Sheet>
  );
}

const Badge = ({ color, children }: { color: string; children: ReactNode }) => (
  <span aria-hidden="true" style={{ flex: "none", width: s(44), height: s(44), borderRadius: "50%", background: color, color: "#FFF6DA", display: "flex", alignItems: "center", justifyContent: "center" }}>
    <svg width={s(22)} height={s(22)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  </span>
);
const Words = ({ title, line }: { title: string; line: string }) => (
  <span>
    <span style={{ display: "block", fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(18) }}>{title}</span>
    <span style={{ display: "block", fontSize: s(13.5), lineHeight: 1.35, color: "#6A604C", marginTop: s(2) }}>{line}</span>
  </span>
);
