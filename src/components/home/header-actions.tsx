import Image from "next/image";
import { MeIcon } from "./icons";
import type { NavProps } from "./main-nav";
import { CREAM, FRAUNCES, INK, s } from "./units";

/** The first letter of your name, or the person icon until there is one (docs/specs/home.md, HOME-6). `size` is the icon's. */
export function Initial({ name, size }: { name?: string; size: string }) {
  const [first] = name?.trim() ?? "";
  return first ? first.toUpperCase() : <MeIcon size={size} />;
}

/** Your account, which opens Me. TODO(re-evaluate when search and notifications exist): the design's search and bell go before it. */
export function HeaderActions({ nav, avatarSize = 40 }: { nav: NavProps; avatarSize?: number }) {
  return (
    <button
      type="button"
      aria-label="Your account"
      onClick={() => nav.onNavigate?.("Me")}
      style={{
        width: s(avatarSize),
        height: s(avatarSize),
        borderRadius: "50%",
        border: `${s(2)} solid ${INK}`,
        background: "#F0BE50",
        color: INK,
        fontFamily: FRAUNCES,
        fontWeight: 800,
        fontSize: s(avatarSize * 0.4),
        padding: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
      }}
    >
      <Initial name={nav.name} size={s(avatarSize * 0.55)} />
    </button>
  );
}

/** The 365 logo, then "Now & Then", the logo as tall as the wordmark's line. Cream with a shadow on the sky; `ink` on paper. */
export function Wordmark({ size, ink }: { size: number; ink?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: s(size * 0.3) }}>
      <Image src="/logo-365.png" alt="" width={887} height={995} sizes="96px" style={{ height: s(size), width: "auto" }} loading="eager" />
      <div
        style={{
          fontFamily: FRAUNCES,
          fontWeight: 800,
          fontSize: s(size),
          lineHeight: 1,
          letterSpacing: s(-0.5),
          color: ink ?? CREAM,
          textShadow: ink ? undefined : "0 2px 6px rgba(39,48,90,.45)",
          whiteSpace: "nowrap",
        }}
      >
        Now &amp; Then
      </div>
    </div>
  );
}
