import { describe, expect, it, vi } from "vitest";
import Page from "@/app/page";
import { siteMetadata } from "@/app/site-metadata";

const redirect = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ redirect }));

describe("the front door (INTRO-9)", () => {
  it("the bare address goes to /intro", () => {
    Page();
    expect(redirect).toHaveBeenCalledWith("/intro");
  });

  it("is titled Now & Then, in the tab and in a link preview", () => {
    expect(siteMetadata.title).toBe("Now & Then");
    expect(siteMetadata.openGraph?.title).toBe("Now & Then");
    expect(siteMetadata.openGraph?.description).toBe("Built for your inner circle. No followers, no likes, nothing to perform.");
  });
});
