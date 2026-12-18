/**
 * Homepage marketing copy for the v4 public site (LIC-257).
 * Where the approved design and today's homepage differ, today's lines win.
 * Prices are never written here. The caller passes the formatted Pro price.
 */

import { PMQ_PRICING_HREF } from "@/lib/pmq/pro-intent";

export const HOME_HERO = {
  eyebrow: "Project Management Exam Revision",
  lineOne: "Stop re-reading.",
  lineTwo: "start recalling.",
  sub: "Start revising with 1,000+ practice questions and full mock exams for the APM PFQ and PMQ. PFQ or PMQ, wherever you are on the curve.",
  mock: "Try the free PMQ mock",
  startFree: "Start free",
  signedIn: "You're signed in",
  openCourse: "Open your course",
  explore: "Explore courses",
  trust: "Trusted by 200+ learners",
  noCard: "Free to start. No card needed.",
  sticker: "Wrong? It comes back in 1, 3 and 7 days",
} as const;

export const HOME_METHOD = {
  eyebrow: "The Method",
  titleBefore: "You learn it when you",
  titleAccent: "recall",
  titleAfter: "it.",
  testingLead: "Psychologists call it",
  testingName: "\u201CThe Testing Effect\u201D",
  paragraph:
    "Every time you retrieve an answer from memory, you strengthen it. That is why answering questions beats re-reading notes or re-watching videos: it reveals the difference between what you actually know and what simply feels familiar.",
} as const;

export const HOME_PILLARS = [
  {
    step: "01",
    title: "Practice Questions",
    lead: "Every learning objective, covered.",
    body: "Over 1,000 questions mapped to the syllabus. Practise by topic, test your recall, reveal answers when you need them, and keep going until what you\u2019ve learned sticks.",
    src: "/brand/features/practice.webp",
    alt: "Illustrated practice scene - answering syllabus-mapped questions.",
    fit: "cover" as const,
    plate: "bg-[color:var(--v4-peach)]",
  },
  {
    step: "02",
    title: "Mock Exams",
    lead: "Put your knowledge to the test.",
    body: "Full-length mock exams built around the real question types, marking approach and time pressure. Practise under exam conditions and find out where you stand before exam day.",
    src: "/brand/features/misconceptions.webp",
    alt: "Illustrated mock-exam scene - practising under exam conditions.",
    fit: "cover" as const,
    plate: "bg-[color:var(--v4-green)]",
  },
  {
    step: "03",
    title: "Recall Activities",
    lead: "Pair Up. Line Up. Group Up.",
    body: "Recall activities sit throughout the course material, so the moment you learn something you turn around and retrieve it. Get one wrong and you try again, and again, until it is right.",
    src: "/brand/features/memory.webp",
    alt: "Illustrated recall activities - Pair Up, Line Up, Group Up practice.",
    fit: "contain" as const,
    plate: "bg-[color:var(--v4-sage)]",
  },
] as const;

export const HOME_PLACES = {
  titleBefore: "Two places.",
  titleAccent: "That's it.",
  sub: "So every topic ends in a test, and everything you miss comes back until it sticks.",
  courseKicker: "01 · The course",
  courseTitle: "Learn it, then test it",
  courseBody:
    "Each learning outcome is one short path. Read the key ideas, do a quick recall activity, then a quiz. You only move on when it sticks.",
  courseSteps: ["Learn", "Recall", "Quiz"] as const,
  practiceKicker: "02 · Practice",
  practiceTitle: "Fix misses, sit mocks",
  practiceBody:
    "Every question you get wrong lands in your Mistakes deck and comes back after 1, 3 and 7 days. When you are ready, sit a full timed mock.",
  practiceSteps: ["Mistakes deck", "Full mock exams"] as const,
} as const;

export const HOME_ACTIVITIES = {
  badge: "Try it now · No sign-up",
  titleBefore: "Real activities,",
  titleAccent: "straight from the course.",
  sub: "Real PMQ practice. Try questions and activities from the actual course",
  start: "Start PMQ in 5 Days",
  noCard: "Free to start. No card needed.",
  done: "That's one of 60+ in the free course.",
  tabs: [
    { id: "quiz", label: "Quiz", desc: "Pick the right answer" },
    { id: "pairup", label: "Pair Up", desc: "Match terms to meanings" },
    { id: "lineup", label: "Line Up", desc: "Put steps in order" },
    { id: "groupup", label: "Group Up", desc: "Sort into groups" },
  ] as const,
} as const;

export const HOME_TODAY = {
  titleBefore: "Know what to do",
  titleAccent: "today",
  body: "Set your exam date and daily goal. Your Dashboard turns it into a plan: what to learn, what to retry, and how many days are left.",
  ticks: [
    "A plan sized to 10, 20 or 40 minutes",
    "Pocket practice: 5 retries in 2 minutes",
    "Exam week mode for the final 7 days",
  ] as const,
  examLabel: "Exam in",
  examValue: "88 days",
  pocketLabel: "Pocket practice",
  pocketValue: "5 in 2 min",
  today: "Today",
  minutes: "About 20 minutes",
  tasks: ["Learn: LO 4 key ideas", "Recall: Pair Up", "Quiz: 8 questions"] as const,
  days: ["M", "T", "W", "T", "F", "S", "S"] as const,
} as const;

export const HOME_EXAMS = {
  titleBefore: "PFQ or PMQ.",
  titleAccent: "Wherever you are on the curve.",
  sub: "Pick your course. Both are free to start. Upgrade only if you want more questions, more mocks and Sly.",
  start: "Start free course",
  plans: "View plans",
  cards: [
    {
      code: "PMQ",
      title: "PMQ in 5 Days",
      body: "Covers all 24 learning objectives and 71 learning outcomes in the APM PMQ syllabus.",
      tone: "orange" as const,
    },
    {
      code: "PFQ",
      title: "PFQ in 2 Days",
      body: "Covers all 10 learning objectives and 59 learning outcomes in the APM PFQ syllabus.",
      tone: "green" as const,
    },
  ] as const,
} as const;

export const HOME_SLY = {
  badge: "AI tutor · Beta",
  titleBefore: "Stuck on a syllabus topic?",
  titleAccent: "Ask Sly.",
  body: "Ask, learn and get unstuck with your personal AI tutor. Sly is trained on the APM PMQ syllabus. Ask three questions free, no sign-up required.",
  link: "Ask Sly a question",
  user: "What's the difference between a programme and a portfolio?",
  reply:
    "Good one. Before I answer, try this: which of the two is about doing the right projects, and which is about delivering related ones together?",
} as const;

export const HOME_FAQ = {
  title: "Questions, answered",
  sub: "Price, pass mark, and what this is (and is not).",
  more: "More detail on pricing.",
} as const;

export const HOME_MOCK_BAND = {
  title: "See where you stand in 15 questions.",
  cta: "Take the free PMQ mock",
} as const;

export const HOME_RIBBON_TOPICS = [
  "Life cycles",
  "Business case",
  "Stakeholders",
  "Risk and issues",
  "Benefits",
] as const;

export type HomeFaqItem = {
  question: string;
  answer: string;
  /** Substring of `answer` that links to pricing. */
  linkLabel?: string;
  href?: string;
};

export function homeFaqItems(proPrice: string): HomeFaqItem[] {
  const proLabel = `Pro is ${proPrice} one-off`;
  return [
    {
      question: "Is it free to start?",
      answer: `Yes. The PMQ course content and progress tracking are free. ${proLabel} if you want more practice, mocks and Insights. AI Pro adds Sly.`,
      linkLabel: proLabel,
      href: PMQ_PRICING_HREF,
    },
    {
      question: "What is the APM PMQ pass mark?",
      answer:
        "The real APM PMQ is scored out of 160 with a pass mark of 55% (88 marks). Our free mock shows your percentage against a 60% guide so you can see where you stand.",
    },
    {
      question: "Is this official APM material?",
      answer:
        "No. Learn in Curve is not affiliated with or endorsed by APM. Our revision material is original and aimed at their published syllabus - not official examining-body content.",
    },
  ];
}
