import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/profile";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { getSlyEntitlement } from "@/lib/pmq/queries";
import { canAccessSlyFromFeature } from "@/lib/pmq/tiers";
import { slyCoachSystemPrompt } from "@/lib/sly/coach-turn";
import { loadPageHelpBankFields } from "@/lib/sly/page-help-bank";
import {
  guardWhyWrongModelText,
  pageHelpInstruction,
  parsePageHelp,
} from "@/lib/sly/page-help";
import {
  coachReplyDelivery,
  createCoachReplyBuffer,
  loadBankQuestionForCard,
  QUESTION_CARD_FALLBACK,
  visibleCoachChunk,
} from "@/lib/sly/question-card";
import { isV4Sly, v4SlyPossiblyOn } from "@/lib/v4/flags";
import { streamTutorModel } from "@/lib/tutor/callTutorModel";
import { buildSystemPrompt } from "@/lib/tutor/buildSystemPrompt";
import {
  COURSE_COMPLETION_LO,
  DEFAULT_TUTOR_MODEL,
  FREE_TIER_MESSAGE_CAP,
  TUTOR_CONTEXT_MESSAGE_LIMIT,
} from "@/lib/tutor/constants";
import {
  countRecentUserMessages,
  slyTurnGuard,
} from "@/lib/sly/call-guards";
import { SLY_MAX_OUTPUT_TOKENS } from "@/lib/sly/cost-config";
import {
  createOutOfScopeStripper,
  splitOutOfScope,
} from "@/lib/sly/out-of-scope";
import { recordSlyCallCost } from "@/lib/sly/record-call-cost";
import { loadLoContent } from "@/lib/tutor/loadLoContent";
import { summarizeFairUsage } from "@/lib/tutor/fair-usage";
import {
  countUserMessages,
  fetchTokenUsageRows,
  fetchTutorMessages,
  getEligibleSpacedReview,
  getExamPaceSignal,
  getRecentMistakesForLo,
  getWeakAreasForLo,
  sumTutorCreditGbpCents,
} from "@/lib/tutor/tutor-db";
import {
  isTutorGeneralScope,
  questionStemsInHistory,
} from "@/lib/tutor/general-chat";

export const runtime = "nodejs";

function capState(
  hasEntitlement: boolean,
  userMessageCount: number,
  fairUsageExceeded: boolean,
) {
  if (!hasEntitlement && userMessageCount >= FREE_TIER_MESSAGE_CAP) {
    return {
      capReason: "free" as const,
      messagesRemaining: 0,
      locked: true,
    };
  }

  if (hasEntitlement && fairUsageExceeded) {
    return {
      capReason: "fair_usage" as const,
      messagesRemaining: 0,
      locked: true,
    };
  }

  const remaining = hasEntitlement
    ? null
    : Math.max(0, FREE_TIER_MESSAGE_CAP - userMessageCount);

  return {
    capReason: null,
    messagesRemaining: remaining,
    locked: false,
  };
}

function sseData(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const courseId = searchParams.get("courseId");
  if (!courseId) {
    return NextResponse.json({ error: "courseId required" }, { status: 400 });
  }

  try {
    const [messages, userMessageCount, entitlement, usageRows, creditGbpCents] =
      await Promise.all([
        fetchTutorMessages(supabase, user.id, courseId),
        countUserMessages(supabase, user.id, courseId),
        getSlyEntitlement(supabase, user.id, courseId),
        fetchTokenUsageRows(supabase, user.id, courseId),
        sumTutorCreditGbpCents(supabase, user.id, courseId),
      ]);

    // Sly access is ai_pro bundle OR sly_solo. Pro must NOT unlock the tutor.
    const hasEntitlement = canAccessSlyFromFeature(entitlement?.feature);
    const fairUsage = summarizeFairUsage(usageRows, creditGbpCents, {
      hasEntitlement,
    });
    const fairUsageExceeded = hasEntitlement && fairUsage.exceeded;
    const cap = capState(hasEntitlement, userMessageCount, fairUsageExceeded);

    return NextResponse.json({
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        rating: m.rating,
        createdAt: m.created_at,
      })),
      hasEntitlement,
      fairUsage: hasEntitlement ? fairUsage : null,
      ...cap,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load messages";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  let body: {
    courseId?: string;
    loNumber?: number;
    message?: string;
    pageHelp?: unknown;
    scope?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { courseId, message } = body;
  const pageHelp = parsePageHelp(body.pageHelp);
  const generalChat =
    isTutorGeneralScope(body.scope) && pageHelp == null;
  if (
    !courseId ||
    !message?.trim() ||
    (!generalChat && typeof body.loNumber !== "number")
  ) {
    return NextResponse.json(
      {
        error: generalChat
          ? "courseId and message are required"
          : "courseId, loNumber, and message are required",
      },
      { status: 400 },
    );
  }
  const loNumber: number = generalChat ? 1 : body.loNumber!;

  const trimmed = message.trim();
  if (trimmed.length > 4000) {
    return NextResponse.json({ error: "Message too long" }, { status: 400 });
  }

  try {
    const [
      userMessageCount,
      entitlement,
      usageRows,
      creditGbpCents,
      weakAreas,
      recentMistakes,
      history,
    ] = await Promise.all([
      countUserMessages(supabase, user.id, courseId),
      getSlyEntitlement(supabase, user.id, courseId),
      fetchTokenUsageRows(supabase, user.id, courseId),
      sumTutorCreditGbpCents(supabase, user.id, courseId),
      getWeakAreasForLo(supabase, user.id, courseId, loNumber),
      getRecentMistakesForLo(supabase, user.id, courseId, loNumber),
      fetchTutorMessages(supabase, user.id, courseId),
    ]);

    // LIC-62-adjacent fix (2026-07-28): spacedReview/examPace are topic
    // switches ("by the way, revisit this old mistake" / "here's your exam
    // pace") - injecting them mid-conversation landed one squarely in the
    // middle of a live Socratic quiz exchange in testing, which read as
    // abrupt and confusing. The prompt already said "don't force it if
    // they're clearly mid-thought on something else," but that's a soft
    // instruction and the model doesn't reliably judge conversational
    // timing (same lesson as LIC-61's bold-emphasis fix) - so gate it in
    // code instead. Only consider these signals when the user hasn't sent a
    // message in the last 15 minutes, i.e. this reads as the start of a
    // fresh sitting, not a continuation of something already in progress.
    const lastMessageAt = history.length
      ? new Date(history[history.length - 1].created_at).getTime()
      : null;
    const minutesSinceLastMessage = lastMessageAt
      ? (Date.now() - lastMessageAt) / 60000
      : Infinity;
    const freshSession = minutesSinceLastMessage >= 15;

    const [spacedReview, examPace] = freshSession
      ? await Promise.all([
          getEligibleSpacedReview(supabase, user.id, courseId),
          getExamPaceSignal(supabase, user.id, courseId),
        ])
      : [null, null];

    // Sly access is ai_pro bundle OR sly_solo. Pro must NOT unlock the tutor.
    const hasEntitlement = canAccessSlyFromFeature(entitlement?.feature);
    const fairUsage = summarizeFairUsage(usageRows, creditGbpCents, {
      hasEntitlement,
    });
    const fairUsageExceeded = hasEntitlement && fairUsage.exceeded;
    const cap = capState(hasEntitlement, userMessageCount, fairUsageExceeded);

    if (cap.locked) {
      return NextResponse.json(
        {
          error:
            cap.capReason === "free" ? "free_tier_exceeded" : "fair_usage_exceeded",
          capReason: cap.capReason,
          messagesRemaining: 0,
          fairUsage: hasEntitlement ? fairUsage : null,
          locked: true,
        },
        { status: 403 },
      );
    }

    const loObjective = generalChat
      ? "GENERAL"
      : (loadLoContent(loNumber)?.lo_code ?? `LO${loNumber}`);
    let systemPrompt = generalChat
      ? buildSystemPrompt({
          loNumber: 1,
          weakAreas: [],
          mode: "general",
        })
      : buildSystemPrompt({
          loNumber,
          weakAreas,
          recentMistakes,
          spacedReview,
          examPace,
        });
    let coachActive = false;
    let coachLoNumber = loNumber;
    let whyWrongFollowUp: string | null = null;

    // LIC-245: coach prompt and mastery job only when v4_sly can be on.
    // Default off does no profile read and leaves this prompt unchanged.
    // LIC-276: the Sly tab uses the coach too. The learner's words pick the LO.
    if (v4SlyPossiblyOn(user.id)) {
      const cookieStore = await cookies();
      const profile = await getUserProfile(supabase, user);
      if (isV4Sly(user, profile, cookieStore)) {
        const pinPageLo = pageHelp?.courseKey === "pmq";
        const whyWrong =
          pageHelp?.task === "why_wrong"
            ? {
                courseKey: pageHelp.courseKey,
                loNumber: pageHelp.loNumber,
                missedId: pageHelp.questionId ?? "",
                answeredIds: pageHelp.answeredIds ?? [],
              }
            : null;
        const chatHistory = history.filter(
          (m) => m.learning_objective !== COURSE_COMPLETION_LO,
        );
        // A short follow-up ("why?", "another one") keeps the last topic.
        const earlier =
          generalChat && trimmed.split(/\s+/).length <= 4
            ? chatHistory
                .filter((m) => m.role === "user")
                .slice(-2)
                .reverse()
                .map((m) => m.content)
            : [];
        const coachTurn = await slyCoachSystemPrompt({
          supabase,
          userId: user.id,
          courseId,
          loNumber: pinPageLo ? pageHelp.loNumber : loNumber,
          feature: entitlement?.feature ?? null,
          pinRequestedLo: pinPageLo,
          whyWrong,
          general: generalChat,
          learnerMessages: pageHelp ? [] : [trimmed, ...earlier],
          askedStems: questionStemsInHistory(chatHistory),
        });
        if (coachTurn) {
          systemPrompt = coachTurn.prompt;
          coachLoNumber = coachTurn.loNumber;
          coachActive = true;
          if (pageHelp) {
            if (pageHelp.task === "why_wrong") {
              whyWrongFollowUp = coachTurn.followUpQuestionId ?? null;
            }
            const bank = await loadPageHelpBankFields(supabase, pageHelp);
            systemPrompt = `${systemPrompt}\n\n${pageHelpInstruction({
              page: pageHelp,
              questionPrompt: bank?.prompt,
              explanation: bank?.explanation,
              followUpQuestionId:
                pageHelp.task === "why_wrong" ? whyWrongFollowUp : undefined,
            })}`;
          }
        }
      }
    }

    const prior = history
      .filter((m) => m.learning_objective !== COURSE_COMPLETION_LO)
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

    const conversationHistory = [
      ...prior,
      { role: "user" as const, content: trimmed },
    ].slice(-TUTOR_CONTEXT_MESSAGE_LIMIT);

    const now = new Date().toISOString();
    const { data: userRow, error: userInsertError } = await supabase
      .from("tutor_messages")
      .insert({
        user_id: user.id,
        course_id: courseId,
        role: "user",
        content: trimmed,
        learning_objective: loObjective,
        created_at: now,
      })
      .select("id, role, content, rating, created_at")
      .single();

    if (userInsertError || !userRow) {
      return NextResponse.json(
        { error: userInsertError?.message ?? "Failed to save message" },
        { status: 500 },
      );
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (payload: unknown) => {
          controller.enqueue(encoder.encode(sseData(payload)));
        };

        try {
          send({
            type: "user",
            message: {
              id: userRow.id,
              role: userRow.role,
              content: userRow.content,
              rating: userRow.rating,
              createdAt: userRow.created_at,
            },
          });

          let inputTokens = 0;
          let outputTokens = 0;
          let fullContent = "";
          let streamedProse = "";
          let rawModel = "";
          let outOfScope = false;
          let skippedModel = false;
          const coachBuffer = coachActive ? createCoachReplyBuffer() : null;
          const guard = coachActive
            ? slyTurnGuard({
                recentUserMessages: countRecentUserMessages(history, Date.now()),
                systemPrompt,
                messages: conversationHistory,
              })
            : { ok: true as const, messages: conversationHistory };

          if (!guard.ok) {
            skippedModel = true;
            fullContent = guard.reply;
            streamedProse = guard.reply;
            send({ type: "chunk", text: guard.reply });
          } else {
            const mark = coachActive ? createOutOfScopeStripper() : null;
            for await (const event of streamTutorModel(
              systemPrompt,
              guard.messages,
              coachActive
                ? { maxOutputTokens: SLY_MAX_OUTPUT_TOKENS }
                : undefined,
            )) {
              if (event.type === "chunk") {
                rawModel += event.text;
                const unmarked = mark ? mark.push(event.text) : event.text;
                const text = visibleCoachChunk(
                  coachActive,
                  coachBuffer,
                  unmarked,
                );
                if (text) {
                  streamedProse += text;
                  send({ type: "chunk", text });
                }
              } else {
                fullContent = event.result.content;
                inputTokens = event.result.inputTokens;
                outputTokens = event.result.outputTokens;
              }
            }
            if (mark?.outOfScope) outOfScope = true;
          }

          // Cut a question card out wherever it sits, then stream and save
          // the prose plus the rendered question. Never the raw JSON.
          // Why-wrong guard runs on the raw reply, then the off-scope mark
          // is stripped before the card is delivered.
          if (coachActive && !skippedModel) {
            const rawReply = fullContent.trim() ? fullContent : rawModel;
            const modelText = guardWhyWrongModelText(
              rawReply,
              pageHelp?.task === "why_wrong"
                ? {
                    missedId: pageHelp.questionId ?? "",
                    followUpId: whyWrongFollowUp,
                    blockedIds: pageHelp.answeredIds,
                  }
                : null,
            );
            const unmarked = splitOutOfScope(modelText);
            if (unmarked.outOfScope) outOfScope = true;
            const cardLo =
              pageHelp?.task === "why_wrong"
                ? pageHelp.loNumber
                : coachLoNumber;
            const cardCourseId =
              pageHelp?.task === "why_wrong" && pageHelp.courseKey === "pfq"
                ? PFQ_COURSE_ID
                : courseId;
            try {
              const delivery = await coachReplyDelivery({
                modelText: unmarked.text,
                streamedProse,
                courseId,
                loNumber: cardLo,
                loadQuestion: (questionId) =>
                  loadBankQuestionForCard(
                    supabase,
                    questionId,
                    cardCourseId,
                    cardLo,
                  ),
              });
              for (const piece of delivery.events) {
                if (piece.text) send({ type: piece.type, text: piece.text });
              }
              fullContent = delivery.saved;
            } catch (err) {
              console.error("sly question card:", err);
              fullContent = QUESTION_CARD_FALLBACK;
              send({ type: "chunk", text: fullContent });
            }
            if (inputTokens > 0 || outputTokens > 0) {
              await recordSlyCallCost({
                userId: user.id,
                model: process.env.GEMINI_MODEL ?? DEFAULT_TUTOR_MODEL,
                inputTokens,
                outputTokens,
              });
            }
          }

          const { data: assistantRow, error: assistantInsertError } =
            await supabase
              .from("tutor_messages")
              .insert({
                user_id: user.id,
                course_id: courseId,
                role: "assistant",
                content: fullContent,
                learning_objective: loObjective,
                input_tokens: inputTokens,
                output_tokens: outputTokens,
                created_at: new Date().toISOString(),
              })
              .select("id, role, content, rating, created_at")
              .single();

          if (assistantInsertError || !assistantRow) {
            send({
              type: "error",
              error:
                assistantInsertError?.message ?? "Failed to save assistant reply",
            });
            controller.close();
            return;
          }

          const newUserCount = userMessageCount + 1;
          const updatedFairUsage = summarizeFairUsage(
            [
              ...usageRows,
              { input_tokens: inputTokens, output_tokens: outputTokens },
            ],
            creditGbpCents,
            { hasEntitlement },
          );
          const newCap = capState(
            hasEntitlement,
            newUserCount,
            hasEntitlement && updatedFairUsage.exceeded,
          );

          send({
            type: "done",
            reply: {
              id: assistantRow.id,
              role: assistantRow.role,
              content: assistantRow.content,
              rating: assistantRow.rating,
              createdAt: assistantRow.created_at,
            },
            messagesRemaining: newCap.messagesRemaining,
            capReason: newCap.capReason,
            fairUsage: hasEntitlement ? updatedFairUsage : null,
            locked: newCap.locked,
            outOfScope: coachActive && outOfScope,
            loNumber: coachActive ? coachLoNumber : loNumber,
          });
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Tutor request failed";
          console.error("tutor chat stream error:", message);
          send({ type: "error", error: message });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tutor request failed";
    console.error("tutor chat error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
