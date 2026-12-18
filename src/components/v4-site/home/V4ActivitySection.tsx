"use client";

import { useState } from "react";
import { HOME_RECALL_DEMOS } from "@/components/lab/LabActivityDemo";
import { Groupup } from "@/components/pmq/activities/Groupup";
import { Lineup } from "@/components/pmq/activities/Lineup";
import { Pairup } from "@/components/pmq/activities/Pairup";
import { PmqStartLink } from "@/components/PmqStartLink";
import { V4BankQuestion } from "@/components/v4-site/home/V4BankQuestion";
import { HOME_ACTIVITIES } from "@/lib/v4-site/home-copy";
import "@/components/v4-site/home/v4-recall-look.css";

const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-peach)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-forest)]";

type TabId = (typeof HOME_ACTIVITIES.tabs)[number]["id"];

export function V4ActivitySection({ isSignedIn }: { isSignedIn: boolean }) {
  const [tab, setTab] = useState<TabId>("quiz");
  const [done, setDone] = useState(false);
  const recall =
    tab === "quiz" ? null : HOME_RECALL_DEMOS[tab];

  return (
    <section className="px-3 sm:px-6">
      <div className="relative overflow-hidden rounded-[56px] bg-[color:var(--v4-forest)] text-[color:var(--v4-ground)]">
        <div
          aria-hidden
          className="v4-site-bob absolute -left-[90px] top-[120px] h-[260px] w-[260px] rounded-full bg-[color:var(--v4-green)]"
        />
        <div aria-hidden className="pointer-events-none absolute -bottom-[60px] -right-[60px] hidden h-[220px] w-[220px] rotate-[14deg] md:block">
          <div className="v4-site-bob h-full w-full rounded-[44px] bg-[color:var(--v4-orange)]" />
        </div>
        <div className="relative mx-auto box-border w-full max-w-[1280px] px-[clamp(20px,5vw,80px)] py-[110px]">
          <div className="mb-9 flex flex-wrap items-end justify-between gap-6">
            <div className="flex max-w-[640px] flex-col gap-3.5">
              <span className="self-start rounded-full bg-[color:var(--v4-peach)] px-3.5 py-1.5 text-[14px] font-bold text-[color:var(--v4-ink)]">
                {HOME_ACTIVITIES.badge}
              </span>
              <h2 className="m-0 font-v4-display text-[clamp(36px,4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.035em]">
                {HOME_ACTIVITIES.titleBefore}{" "}
                <span className="font-v4-wordmark font-semibold italic tracking-[-0.02em] text-[color:var(--v4-peach)]">
                  {HOME_ACTIVITIES.titleAccent}
                </span>
              </h2>
            </div>
            <p className="m-0 max-w-[420px] text-[18px] leading-[1.6] text-[color:var(--v4-site-link)]">
              {HOME_ACTIVITIES.sub}
            </p>
          </div>

          <div className="flex flex-wrap items-start gap-9">
            <div
              role="tablist"
              aria-label="Activity"
              aria-orientation="vertical"
              className="flex w-full max-w-[230px] flex-col gap-1"
            >
              {HOME_ACTIVITIES.tabs.map((item) => {
                const on = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    className={`v4-site-tap min-h-11 rounded-[14px] border-0 px-3.5 py-3 text-left font-v4-display text-[22px] font-extrabold ${focus} ${
                      on
                        ? "bg-[color:var(--v4-peach)] text-[color:var(--v4-ink)]"
                        : "bg-transparent text-[color:var(--v4-site-quiet)]"
                    }`}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                    <span
                      className="mt-1 block font-v4-body text-[14px] font-medium"
                      style={{
                        color: on ? "var(--v4-ink)" : "var(--v4-site-quiet)",
                      }}
                    >
                      {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="v4-recall-look flex min-h-[420px] min-w-0 flex-1 basis-[560px] flex-col gap-5 rounded-[32px] bg-[color:var(--v4-ground)] p-[clamp(24px,4vw,44px)] text-[color:var(--v4-ink)] shadow-[0_30px_60px_rgb(0_0_0_/_0.25)]">
              {tab === "quiz" ? (
                <V4BankQuestion
                  questionId="Q13"
                  kicker="Quiz · Pick one"
                  promptClassName="font-v4-display text-[clamp(22px,2.2vw,28px)] font-extrabold leading-[1.3]"
                  onChecked={() => setDone(true)}
                />
              ) : null}
              {recall ? (
                <p className="m-0 text-[15px] font-medium leading-[1.55]">
                  <span className="block">{recall.heading}.</span>
                  <span className="mt-0.5 block text-[14px] text-[color:var(--v4-site-copy)]">
                    {recall.title}
                  </span>
                </p>
              ) : null}
              {tab === "pairup" ? (
                <Pairup
                  activity={HOME_RECALL_DEMOS.pairup}
                  compact
                  onComplete={() => setDone(true)}
                />
              ) : null}
              {tab === "lineup" ? (
                <Lineup
                  activity={HOME_RECALL_DEMOS.lineup}
                  compact
                  onComplete={() => setDone(true)}
                />
              ) : null}
              {tab === "groupup" ? (
                <Groupup
                  activity={HOME_RECALL_DEMOS.groupup}
                  onComplete={() => setDone(true)}
                />
              ) : null}
              {done ? (
                <p className="m-0 text-[15px] font-semibold text-[color:var(--v4-green)]">
                  {HOME_ACTIVITIES.done}
                </p>
              ) : null}
            </div>
          </div>

          <div className="relative z-10 mt-7 flex flex-wrap items-center gap-4 pb-2 md:pr-[180px]">
            <PmqStartLink
              isSignedIn={isSignedIn}
              from="home"
              showArrow={false}
              analyticsLocation="home_v4_activities"
              analyticsVariant={HOME_ACTIVITIES.start}
              className={`v4-site-tap inline-flex min-h-11 items-center rounded-[14px] bg-[color:var(--v4-peach)] px-[26px] py-4 text-[17px] font-semibold text-[color:var(--v4-ink)] no-underline ${focus}`}
            >
              {HOME_ACTIVITIES.start}
            </PmqStartLink>
            <span className="inline-flex min-h-11 max-w-full items-center text-[15px] text-[color:var(--v4-site-link)]">
              {HOME_ACTIVITIES.noCard}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
