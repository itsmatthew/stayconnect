"use client";

import { useEffect, useRef, useState } from "react";
import { JoinScreen } from "@/components/onboarding/join-screen";
import { problemOf, type SharedProblem, type SharedService } from "./shared-circles";

type Props = {
  token: string;
  service: SharedService;
  onJoined: (circle: { circleId: string; name: string; joined: boolean }) => void;
  onClose: () => void;
};

const WHY: Record<SharedProblem, string> = {
  gone: "This invite has run out. Ask your friend for a new one.",
  full: "This circle is full right now.",
  "slow-down": "That’s a lot of tries. Wait a few minutes, then try again.",
  // Only sending a photo can answer this.
  alone: "That didn’t work. Try again in a moment.",
  refused: "That didn’t work. Try again in a moment.",
  offline: "That didn’t go through. Check your connection and try again.",
};

/** Taking your spot from an invite (docs/specs/shared-circles.md, SHARE-5): sign in if you haven't, then join. */
export function JoinClient({ token, service, onJoined, onClose }: Props) {
  /** Tapped: joining starts as soon as you're signed in. */
  const [wanted, setWanted] = useState(false);
  const [problem, setProblem] = useState<SharedProblem>();
  const { account, api, signIn } = service;
  const signedIn = account.status === "in";
  const busy = wanted && signedIn;
  const running = useRef(false);
  const joined = useRef(onJoined);
  useEffect(() => {
    joined.current = onJoined;
  });

  useEffect(() => {
    if (!wanted || !signedIn || running.current) return;
    running.current = true;
    api
      .join(token)
      .then(
        (r) => joined.current(r),
        (e) => {
          setProblem(problemOf(e));
          setWanted(false);
        },
      )
      .finally(() => {
        running.current = false;
      });
  }, [wanted, signedIn, api, token]);

  return (
    <JoinScreen
      signedIn={signedIn}
      busy={busy}
      problem={problem && WHY[problem]}
      over={problem === "gone"}
      onJoin={() => {
        setProblem(undefined);
        setWanted(true);
        if (account.status === "out") signIn();
      }}
      onClose={onClose}
    />
  );
}
