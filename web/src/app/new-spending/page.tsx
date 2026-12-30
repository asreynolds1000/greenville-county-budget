import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import Link from "@/components/AppLink";
import { ReportErrorLink } from "@/components/ReportErrorLink";

import { StoryMotion } from "./StoryMotion";
import "./story.css";

export const metadata: Metadata = {
  title: "Where did all the new spending go?",
  description:
    "Greenville County spends about $201 million more a year on everyday services than in FY2006. See how much went to higher prices, more people and public safety, and why roads waited.",
  alternates: { canonical: "/new-spending/" },
};

/** The story's text, charts and sources. Static and written by us, so it is safe to set as HTML. */
const story = readFileSync(join(process.cwd(), "src/app/new-spending/story.html"), "utf8");

export default function NewSpendingPage() {
  return (
    <main className="story">
      <p className="src">
        <Link href="/">Budget Explorer</Link>
      </p>
      <div id="new-spending-story" dangerouslySetInnerHTML={{ __html: story }} />
      <p className="src story-end">
        Published December 2026. This page includes our own calculations and estimates.{" "}
        <ReportErrorLink pagePath="/new-spending/">Report an error</ReportErrorLink>
      </p>
      <StoryMotion />
    </main>
  );
}
