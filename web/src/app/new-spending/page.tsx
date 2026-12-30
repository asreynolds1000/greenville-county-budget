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
    "A comparison of Greenville County's audited spending on everyday services in FY2006 and FY2026, with estimates of how much of the increase reflects higher prices and a larger population.",
  alternates: { canonical: "/new-spending/" },
  // A draft behind a password (server/storyGate.mjs). Nothing on the site links to it.
  robots: { index: false, follow: false },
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
        Draft for review, December 2026. This page includes our own calculations and estimates.{" "}
        <ReportErrorLink pagePath="/new-spending/">Report an error</ReportErrorLink>
      </p>
      <StoryMotion />
    </main>
  );
}
