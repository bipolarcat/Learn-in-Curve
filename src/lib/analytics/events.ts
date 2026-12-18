import {
  capture,
  setPersonProperties,
} from "@/components/PostHogProvider";
import { getAttribution } from "@/lib/analytics/attribution";
import { readConsent } from "@/lib/analytics/consent";
import { isLiveAnalyticsBrowser } from "@/lib/analytics/live-host";
import { slyEventsAllowed } from "@/lib/sly/analytics-consent";

/**
 * Every custom PostHog event the app fires. Centralised on purpose: a typo in a
 * raw capture("quiz_atempt_submitted") string is invisible until you go looking
 * for a funnel that has no data in it. Named functions make that a compile
 * error instead.
 *
 * Naming: snake_case, object_pastTenseVerb. No PII in any property - Supabase
 * UUIDs only; never email, name, or learner-typed text.
 *
 * `purchase_completed` is server-only (Stripe webhook) - see
 * `src/lib/analytics/purchase.ts`. Do not add a client substitute.
 * `checkout_started` for a real Stripe session is also server-only
 * (`checkout-track.ts`). The client function is the guest click, which
 * never creates a session. `checkout_completed` is the success URL.
 * `checkout_cancelled` is the cancel URL (or a bare return from Stripe).
 * `purchase_grant_failed` is the webhook when the entitlement was not written.
 */

/** Product key stamped on tutor / LO events. Not the course UUID. */
export const ANALYTICS_COURSE_PMQ = "pmq";

export type AnalyticsSurface = "guest" | "course" | "dashboard";

function bucketMessageLength(length: number): "short" | "medium" | "long" {
  if (length < 40) return "short";
  if (length < 160) return "medium";
  return "long";
}

function attributionProps() {
  const a = getAttribution();
  return {
    source: a.source,
    utm_source: a.utm_source,
    utm_medium: a.utm_medium,
    utm_campaign: a.utm_campaign,
    utm_content: a.utm_content,
    utm_term: a.utm_term,
    referrer_category: a.referrer_category,
  };
}

// - -  Group A: Auth - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - 

export type AuthAnalyticsMethod = "email" | "email_otp" | "google";

export function trackSignedUp(props: {
  signup_method: AuthAnalyticsMethod;
}): void {
  capture("signup_completed", {
    ...attributionProps(),
    signup_method: props.signup_method,
  });
}

export function trackSignedIn(props: { method: AuthAnalyticsMethod }): void {
  capture("signed_in", props);
}

export function trackSignUpFailed(props: {
  method: AuthAnalyticsMethod;
  reason: string;
}): void {
  capture("sign_up_failed", props);
}

export function trackSignInFailed(props: {
  method: AuthAnalyticsMethod;
  reason: string;
}): void {
  capture("sign_in_failed", props);
}

export function trackPasswordResetRequested(): void {
  capture("password_reset_requested");
}

export function trackPasswordResetCompleted(): void {
  capture("password_reset_completed");
}

export function trackPasswordResetFailed(props: { reason: string }): void {
  capture("password_reset_failed", props);
}

// - -  Group B: Course progression - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - 

export function trackCourseStarted(props: { course_id: string }): void {
  capture("course_started", props);
}

export function trackLoOpened(props: {
  lo_number: number;
  course?: string;
  surface?: AnalyticsSurface;
}): void {
  capture("lo_opened", {
    lo_number: props.lo_number,
    course: props.course ?? ANALYTICS_COURSE_PMQ,
    surface: props.surface ?? "course",
  });
}

export function trackLoStageReached(props: {
  lo_number: number;
  stage_id: string;
}): void {
  capture("lo_stage_reached", props);
}

export function trackSectionCompleted(props: {
  lo_number: number;
  section_id: string;
}): void {
  capture("section_completed", props);
}

export function trackLoCompleted(props: { lo_number: number }): void {
  capture("lo_completed", props);
}

/** localStorage key - once per browser profile per course. */
export function courseCompletedStorageKey(courseId: string): string {
  return `lic_course_completed_fired:${courseId}`;
}

/**
 * Fire course_completed at most once per user/browser per course.
 * Completed learners revisiting LOs used to re-fire on every mount.
 */
export function trackCourseCompleted(props: { course_id: string }): void {
  if (typeof window !== "undefined") {
    try {
      const key = courseCompletedStorageKey(props.course_id);
      if (window.localStorage.getItem(key) === "1") return;
      window.localStorage.setItem(key, "1");
    } catch {
      // Private mode / blocked storage - still send once this session via capture.
    }
  }
  capture("course_completed", props);
}

// - -  Group C: Practice quizzes - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - 

export function trackQuizAttemptSubmitted(props: {
  lo_number: number;
  question_type: string;
  is_correct: boolean | null;
  xp_awarded: number;
  context: string;
}): void {
  capture("quiz_attempt_submitted", props);
}

export function trackQuizSetOpened(props: {
  lo_number: number;
  quiz_set: number | string;
  tier_required: string;
}): void {
  capture("quiz_set_opened", props);
}

export function trackQuizSetLockedHit(props: {
  lo_number: number;
  quiz_set: number | string;
  lock_reason: string;
  current_tier: string;
}): void {
  capture("quiz_set_locked_hit", props);
}

export function trackHintViewed(props: {
  lo_number: number;
  question_type: string;
}): void {
  capture("hint_viewed", props);
}

// - -  Homepage / CTA (v1) - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - 

export function trackCtaClicked(props: {
  variant: string;
  location: string;
}): void {
  capture("cta_clicked", props);
}

export function trackPmqOverviewPathwayViewed(props: {
  progress_units: number;
  stage_count: number;
}): void {
  capture("pmq_overview_pathway_viewed", props);
}

export function trackQuizDemoQuestionAnswered(props: {
  question_index: number;
  correct: boolean;
}): void {
  capture("quiz_demo_question_answered", props);
}

export function trackQuizDemoCompleted(props: {
  correct_count: number;
  total: number;
}): void {
  capture("quiz_demo_completed", props);
}

// - -  Group D: Mock exams - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - 

export function trackMockExamStarted(props: {
  exam_set: number;
  tier: string;
}): void {
  capture("mock_exam_started", props);
}

export function trackMockPartSubmitted(props: {
  exam_set: number;
  part: number;
  answered_count: number;
  question_count: number;
}): void {
  capture("mock_part_submitted", props);
}

export function trackMockBreakStarted(props: { exam_set: number }): void {
  capture("mock_break_started", props);
}

export function trackMockPartTwoStarted(props: { exam_set: number }): void {
  capture("mock_part_two_started", props);
}

export function trackMockExamFinalized(props: {
  exam_set: number;
  total_score: number;
  max_score: number;
  passed: boolean;
}): void {
  capture("mock_exam_finalized", props);
}

export function trackMockExamExpired(props: {
  exam_set: number;
  total_score: number;
  part_1_submitted: boolean;
  part_2_submitted: boolean;
}): void {
  capture("mock_exam_expired", props);
}

export function trackMockExamAbandoned(props: {
  exam_set: number;
  answered_count: number;
}): void {
  capture("mock_exam_abandoned", props);
}

export function trackMockReviewOpened(props: {
  exam_set: number;
  status: string;
}): void {
  capture("mock_review_opened", props);
}

// - -  Group E: Sly / monetisation - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - 

export function trackTutorOpened(props: {
  surface: AnalyticsSurface;
  lo_number?: number;
  course?: string;
}): void {
  capture("tutor_opened", {
    surface: props.surface,
    course: props.course ?? ANALYTICS_COURSE_PMQ,
    ...(props.lo_number != null ? { lo_number: props.lo_number } : {}),
  });
}

export function trackTutorMessageSent(props: {
  surface: AnalyticsSurface;
  message_length: number;
  course?: string;
}): void {
  capture("tutor_message_sent", {
    surface: props.surface,
    course: props.course ?? ANALYTICS_COURSE_PMQ,
    message_length_bucket: bucketMessageLength(props.message_length),
  });
}

/** Guest/tutor empty-state chip tap (activation sprint item 5). */
export function trackTutorStarterPromptClicked(props: {
  surface: AnalyticsSurface;
  prompt: string;
  course?: string;
}): void {
  capture("tutor_starter_prompt_clicked", {
    surface: props.surface,
    course: props.course ?? ANALYTICS_COURSE_PMQ,
    prompt: props.prompt,
  });
}

export function trackTutorLimitHit(props: {
  surface: AnalyticsSurface;
  limit_type: string;
}): void {
  capture("tutor_limit_hit", props);
}

/**
 * Sly coach events (LIC-250). No message text. Nothing is sent unless
 * analytics consent is granted. The purchase event is unchanged.
 */
function captureSly(
  event: string,
  properties: Record<string, string | number | boolean>,
): void {
  if (!slyEventsAllowed(readConsent())) return;
  capture(event, properties);
}

export function trackSlySessionStarted(props: {
  type: string;
  course: string;
  lo_id: number;
  entry_point: string;
  band_before: string;
}): void {
  captureSly("sly_session_started", props);
}

export function trackSlyCardAnswered(props: {
  question_id: string;
  correct: boolean;
  attempt: 1 | 2;
  hint_shown: boolean;
}): void {
  captureSly("sly_card_answered", props);
}

export function trackSlySessionCompleted(props: {
  duration_s: number;
  check_correct: number;
  check_total: number;
  score_before: number;
  score_after: number;
  credits_used: number;
}): void {
  captureSly("sly_session_completed", props);
}

export function trackSlySessionAbandoned(props: {
  step_reached: string;
  duration_s: number;
}): void {
  captureSly("sly_session_abandoned", props);
}

export function trackSlyAnswerRated(props: {
  helpful: "up" | "down";
  lo_id: number;
}): void {
  captureSly("sly_answer_rated", props);
}

export function trackSlyOutOfScope(props: { lo_id: number }): void {
  captureSly("sly_out_of_scope", props);
}

export function trackSlyAllowanceLow(props: { share_left: number }): void {
  captureSly("sly_allowance_low", props);
}

export function trackAiTutorUnlockClicked(props: {
  location: string;
  price_cents: number;
}): void {
  capture("ai_tutor_unlock_clicked", props);
}

function captureCheckout(
  event: string,
  properties: Record<string, unknown>,
): void {
  if (!isLiveAnalyticsBrowser()) return;
  capture(event, properties);
}

/** Guest click that cannot open Stripe yet (no account to grant to). */
export function trackCheckoutStarted(props: {
  product: string;
  price_cents: number;
  course?: string;
  source_path?: string;
  signed_in?: boolean;
}): void {
  captureCheckout("checkout_started", {
    ...props,
    signed_in: props.signed_in ?? false,
    source_path:
      props.source_path ??
      (typeof window !== "undefined" ? window.location.pathname : undefined),
  });
}

/** Browser landed on the success URL. Not proof the payment cleared. */
export function trackCheckoutCompleted(props: {
  product?: string;
  price_cents?: number;
  course?: string;
  source_path?: string;
  checkout_ref?: string;
  stripe_session_id?: string;
}): void {
  captureCheckout("checkout_completed", {
    ...props,
    source_path:
      props.source_path ??
      (typeof window !== "undefined" ? window.location.pathname : undefined),
  });
}

/** Browser landed on the cancel URL, or came back from Stripe with no success flag. */
export function trackCheckoutCancelled(props: {
  product?: string;
  course?: string;
  source_path?: string;
  checkout_ref?: string;
  stripe_session_id?: string;
  signal: "cancel_url" | "stripe_referrer";
}): void {
  captureCheckout("checkout_cancelled", {
    ...props,
    source_path:
      props.source_path ??
      (typeof window !== "undefined" ? window.location.pathname : undefined),
  });
}

export function trackTopupClicked(props: { amount_cents: number }): void {
  capture("topup_clicked", props);
}

// - -  Group F: Gamification - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - 

export function trackStreakIncremented(props: { new_streak: number }): void {
  capture("streak_incremented", props);
}

export function trackStreakBroken(props: { previous_streak: number }): void {
  capture("streak_broken", props);
}

export function trackV4DashboardViewed(props: {
  course: string;
  tier: string;
  plan_state: string;
}): void {
  capture("v4_dashboard_viewed", props);
}

export function trackV4PlanItemStarted(props: {
  rule: string;
  lo_number: number | null;
  tier: string;
}): void {
  capture("v4_plan_item_started", {
    rule: props.rule,
    lo_number: props.lo_number,
    tier: props.tier,
  });
}

export function trackXpAwarded(props: {
  amount: number;
  total_xp: number;
  source: string;
}): void {
  capture("xp_awarded", props);
}

export function trackExamDateSet(props: { days_until_exam: number }): void {
  capture("exam_date_set", props);
}

// - -  Recall activities (Pair up / Lineup / Group up) - - - - - - - - - - - - - - - - 

type ActivityAnalyticsBase = {
  activity_id: string;
  activity_type: "pairup" | "lineup" | "groupup";
  lo_number: number;
  attempt_number: number;
  wrong_turns: number;
};

const PMQ_COURSE = { course: "pmq" as const };

export function trackActivityOpened(
  props: ActivityAnalyticsBase & { input_mode: "drag" | "tap"; device: "mobile" | "desktop" },
): void {
  capture("activity_opened", { ...PMQ_COURSE, ...props });
}

export function trackActivityWrongTurn(props: ActivityAnalyticsBase): void {
  capture("activity_wrong_turn", { ...PMQ_COURSE, ...props });
}

export function trackActivityCompleted(props: ActivityAnalyticsBase & { moves: number }): void {
  capture("activity_completed", { ...PMQ_COURSE, ...props });
}

export function trackActivityAbandoned(props: ActivityAnalyticsBase & { moves: number }): void {
  capture("activity_abandoned", { ...PMQ_COURSE, ...props });
}

// - -  Growth: free mock / leads - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - 

export function trackFreeMockStarted(props: {
  exam_id: "apm-pmq" | "apm-pfq" | "pmp";
}): void {
  capture("free_mock_started", {
    ...attributionProps(),
    exam_id: props.exam_id,
    course: ANALYTICS_COURSE_PMQ,
  });
}

export function trackFreeMockCompleted(props: {
  exam_id: "apm-pmq" | "apm-pfq" | "pmp";
  score: number;
  max_score: number;
  marketing_consent: boolean;
}): void {
  capture("free_mock_completed", {
    ...attributionProps(),
    exam_id: props.exam_id,
    score: props.score,
    max_score: props.max_score,
    marketing_consent: props.marketing_consent,
  });
}

export function trackFreeMockCtaClicked(props: {
  location:
    | "library_top"
    | "library_mid"
    | "library_end"
    | "library_sticky"
    | "home_hero";
  slug?: string;
}): void {
  capture("free_mock_cta_clicked", props);
}

export function trackLibraryQuizAnswered(props: {
  slug: string;
  question_index: number;
  correct: boolean;
}): void {
  capture("library_quiz_answered", {
    slug: props.slug,
    question_index: props.question_index,
    correct: props.correct,
  });
}

export function trackMockResultsCtaClicked(props: {
  cta: "see_pricing";
  signed_in: boolean;
  exam: "apm-pmq" | "apm-pfq" | "pmp";
}): void {
  capture("mock_results_cta_clicked", props);
}

export function trackFreeMockLeadCaptured(props: {
  exam_id: "apm-pmq" | "apm-pfq" | "pmp";
  score: number;
  max_score: number;
  marketing_consent: boolean;
}): void {
  capture("free_mock_lead_captured", {
    ...attributionProps(),
    exam_id: props.exam_id,
    score: props.score,
    max_score: props.max_score,
    marketing_consent: props.marketing_consent,
    lead_source: "free_mock_exam",
  });
}

export function trackLeadCaptured(props: {
  score: number;
  max_score: number;
  marketing_consent: boolean;
  lead_source: "free_mock_exam";
  exam_id?: "apm-pmq" | "apm-pfq" | "pmp";
}): void {
  capture("lead_captured", {
    ...attributionProps(),
    score: props.score,
    max_score: props.max_score,
    marketing_consent: props.marketing_consent,
    lead_source: props.lead_source,
    ...(props.exam_id ? { exam_id: props.exam_id } : {}),
  });
}

// - -  Group G: Person properties - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - 

export function setAnalyticsPersonProperties(props: {
  tier?: string;
  has_exam_date?: boolean;
  days_until_exam?: number | null;
  current_streak?: number;
  total_xp?: number;
  los_completed?: number;
  v4_app?: boolean;
  v4_mock?: boolean;
}): void {
  const cleaned: Record<string, string | number | boolean | null> = {};
  if (props.tier != null) cleaned.tier = props.tier;
  if (props.has_exam_date != null) cleaned.has_exam_date = props.has_exam_date;
  if (props.days_until_exam !== undefined) {
    cleaned.days_until_exam = props.days_until_exam;
  }
  if (props.current_streak != null) cleaned.current_streak = props.current_streak;
  if (props.total_xp != null) cleaned.total_xp = props.total_xp;
  if (props.los_completed != null) cleaned.los_completed = props.los_completed;
  if (props.v4_app != null) cleaned.v4_app = props.v4_app;
  if (props.v4_mock != null) cleaned.v4_mock = props.v4_mock;
  if (Object.keys(cleaned).length === 0) return;
  setPersonProperties(cleaned);
}
