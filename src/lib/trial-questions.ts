/**
 * Three real questions from the live bank, verified 2026-07-31. Copied here on
 * purpose: `QuizRunner` requires auth and writes an attempt row through the
 * `submitQuizAttempt` server action, so it cannot run for a guest.
 *
 * `correct` is a letter to match the real bank's `correct_answer` shape.
 * Kept out of `TrialQuiz.tsx` so a guest card can use the stems without
 * loading that quiz's UI.
 */
export const TRIAL_QUESTIONS = [
  {
    id: "Q20",
    lo: "LO1",
    prompt:
      "You are PM on a long, complex vehicle manufacturing project where the full set of requirements is still being developed. Which life cycle is NOT suitable?",
    options: ["Extended", "Linear", "Iterative", "Hybrid"],
    correct: "B",
    explanation:
      "Linear assumes scope is fixed upfront. With requirements still evolving, iterative or hybrid is preferable.",
  },
  {
    id: "Q22",
    lo: "LO4",
    prompt:
      "A sponsor asks you to review the business case daily. As project manager, what is the most appropriate response?",
    options: [
      "Agree and produce a daily report.",
      "Refuse on the basis that the business case is fixed.",
      "Propose review at decision gates and a periodic interval (e.g. monthly), explaining that daily review will slow delivery without proportionate benefit.",
      "Delegate the daily review to the PMO.",
    ],
    correct: "C",
    explanation:
      "Reviews should be tied to decision gates and a proportionate periodic rhythm. Daily review is disproportionate; refusing or delegating misses the sponsor's underlying concern.",
  },
  {
    id: "Q13",
    lo: "LO21",
    prompt:
      "Your project has a strict completion date that cannot change. Which resource optimisation technique is most appropriate?",
    options: [
      "Resource smoothing",
      "Resource levelling",
      "Project scheduling",
      "Resource allocation",
    ],
    correct: "A",
    explanation:
      "Smoothing protects the end date by adjusting resource demand within float. Levelling would extend the end date; the other options are general activities, not named techniques.",
  },
] as const;
