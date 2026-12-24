"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { useMemo, useState } from "react";
import { AppClient } from "../app-client";
import { httpCircles } from "./http-circles";
import type { SharedService } from "./shared-circles";

/** The app with real accounts (docs/specs/shared-circles.md, SHARE-1). The only file under `intro` that knows about Clerk. */
export function ClerkAppClient() {
  const { isLoaded, userId } = useAuth();
  const clerk = useClerk();
  const [api] = useState(() => httpCircles());
  const service = useMemo<SharedService>(
    () => ({
      account: !isLoaded ? { status: "loading" } : userId ? { status: "in", userId } : { status: "out" },
      // One sheet for new people and returning ones. Back to this same address, so an invite in it is still there afterwards.
      signIn: () => clerk.openSignIn({ withSignUp: true, forceRedirectUrl: location.href, signUpForceRedirectUrl: location.href }),
      api,
      origin: typeof location === "undefined" ? "" : location.origin,
    }),
    [isLoaded, userId, clerk, api],
  );
  return <AppClient shared={service} />;
}
