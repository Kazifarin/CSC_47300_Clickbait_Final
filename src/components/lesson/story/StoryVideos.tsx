"use client";

import { IBP_STORY } from "@/lib/lesson/stories/ibp-story";
import { IbpStage } from "./IbpStage";
import { StoryPlayer } from "./StoryPlayer";
import { StorySummary } from "./StorySummary";

/** The Watch tab's story videos, each with its written summary underneath. */
export function IbpStoryVideo({ practiceHref, checked }: { practiceHref: string; checked: boolean }) {
  return (
    <>
      <StoryPlayer story={IBP_STORY} Stage={IbpStage} practiceHref={practiceHref} checked={checked} />
      {checked && <StorySummary summary={IBP_STORY.summary} />}
    </>
  );
}
