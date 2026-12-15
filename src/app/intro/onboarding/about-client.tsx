"use client";

import { useState } from "react";
import { AboutQuestions } from "@/components/onboarding/about-questions";
import { aboutReducer, daysInMonth, NAME_MAX, PLACE_MAX, type About } from "./about";

type Step = 1 | 2 | 3 | 4;

/**
 * The questions (docs/specs/onboarding.md, ONB-23 to ONB-27): a draft held here, one step at a time. `onDone` gets your
 * answers, marked done, and whether you turned nudges on.
 */
export function AboutClient({ start, onDone }: { start: About; onDone: (about: About, nudges: boolean) => void }) {
  const [step, setStep] = useState<Step>(1);
  const [name, setName] = useState(start.name);
  const [month, setMonth] = useState<number | undefined>(start.birthday ? Number(start.birthday.slice(0, 2)) : undefined);
  const [day, setDay] = useState<number | undefined>(start.birthday ? Number(start.birthday.slice(3)) : undefined);
  const [places, setPlaces] = useState(start.places);
  const [draft, setDraft] = useState("");

  const days = month ? daysInMonth(month) : 31;
  const ready = step === 1 ? !!name.trim() : step === 2 ? !!month && !!day : step === 3 ? places.length > 0 : true;
  const forward = () => setStep((n) => Math.min(4, n + 1) as Step);
  const addPlace = () => {
    const next = aboutReducer({ ...start, places }, { type: "addPlace", text: draft }).places;
    if (next !== places) setPlaces(next);
    setDraft("");
  };
  const finish = (nudges: boolean) => {
    const answers = [
      { type: "name", text: name },
      { type: "birthday", month, day },
      { type: "done" },
    ] as const;
    const about = answers.reduce(aboutReducer, { ...start, places });
    onDone(about, nudges);
  };

  return (
    <AboutQuestions
      step={step}
      name={name}
      onName={setName}
      nameMax={NAME_MAX}
      month={month}
      day={day}
      days={days}
      onMonth={(m) => {
        setMonth(m);
        if (m && day && day > daysInMonth(m)) setDay(undefined);
      }}
      onDay={setDay}
      places={places}
      placeDraft={draft}
      onPlaceDraft={setDraft}
      placeMax={PLACE_MAX}
      onAddPlace={addPlace}
      onRemovePlace={(place) => setPlaces((ps) => ps.filter((p) => p !== place))}
      ready={ready}
      onNext={() => {
        if (!ready) return;
        if (step === 1) setName(aboutReducer(start, { type: "name", text: name }).name);
        forward();
      }}
      onSkip={() => {
        // Skipping clears what this step had.
        if (step === 2) {
          setMonth(undefined);
          setDay(undefined);
        }
        if (step === 3) {
          setPlaces([]);
          setDraft("");
        }
        forward();
      }}
      onBack={() => setStep((n) => Math.max(1, n - 1) as Step)}
      onNudges={finish}
    />
  );
}
