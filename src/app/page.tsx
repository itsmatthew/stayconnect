import { redirect } from "next/navigation";

/** The front door (docs/specs/intro.md, INTRO-9): the app is at /intro. */
export default function Page() {
  redirect("/intro");
}
