import type { Metadata } from "next";

const title = "Now & Then";
const description = "Built for your inner circle. No followers, no likes, nothing to perform.";

/** Every page's title, and what a shared link previews as (docs/specs/intro.md, INTRO-9). */
export const siteMetadata: Metadata = { title, description, openGraph: { title, description, siteName: title, type: "website" } };
