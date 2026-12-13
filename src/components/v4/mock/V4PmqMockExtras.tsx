"use client";

import { useEffect, useMemo, useState } from "react";
import { V4MockResultsExtras } from "@/components/v4/mock/V4MockResultsExtras";
import { syncMyMistakesDeck } from "@/lib/v4/mistakes-deck-actions";
import { loadPmqQuestionMeta } from "@/lib/v4/mock-results-actions";
import {
  loFromMeta,
  marksLostByLo,
  whyItsRight,
  type QuestionLoMeta,
} from "@/lib/v4/mock-results";
import { v4LoHref } from "@/lib/v4/lo-href";

type ReviewLite = {
  questionId: string;
  score: number;
  marks: number;
  questionType: string;
  explanation?: string | null;
};

export function V4PmqMockExtras({ reviews }: { reviews: ReviewLite[] }) {
  const [meta, setMeta] = useState<QuestionLoMeta[]>([]);

  useEffect(() => {
    void syncMyMistakesDeck("pmq");
    const ids = reviews.map((r) => r.questionId);
    void loadPmqQuestionMeta(ids).then(setMeta);
  }, [reviews]);

  const byId = useMemo(
    () => new Map(meta.map((m) => [m.id, m])),
    [meta],
  );

  const items = reviews.map((r) => {
    const m = byId.get(r.questionId);
    return {
      questionId: r.questionId,
      score: r.score,
      marks: r.marks,
      loNumber: loFromMeta(m),
      explanation: m?.explanation ?? r.explanation,
      missed: r.score < r.marks,
      questionType: r.questionType,
    };
  });

  const { rows, totalLost } = marksLostByLo({
    items,
    loHref: (n) => v4LoHref("pmq", n, 3),
    unit: "LO",
  });
  const why = whyItsRight(items);
  const estimatedMarks = items
    .filter(
      (item) =>
        item.questionType === "short_answer" ||
        item.questionType === "long_answer",
    )
    .map((item, index) => ({
      label: `Question ${index + 1}`,
      score: item.score,
      marks: item.marks,
    }));

  return (
    <V4MockResultsExtras
      marksLost={rows}
      totalLost={totalLost}
      why={why}
      estimatedMarks={estimatedMarks}
    />
  );
}
