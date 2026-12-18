"use client";

import { useEffect } from "react";

function examHeading(text: string): boolean {
  return /exam|tests you on/i.test(text);
}

export function V4LibraryMarks() {
  useEffect(() => {
    const prose = document.querySelector(".v4-library-prose");
    if (!prose) return;

    const headings = [...prose.querySelectorAll("h2")];
    for (const heading of headings) {
      if (!examHeading(heading.textContent ?? "")) continue;
      const box = document.createElement("div");
      box.className = "v4-library-exam";
      heading.parentElement?.insertBefore(box, heading);
      let node: ChildNode | null = heading;
      while (node) {
        const next: ChildNode | null = node.nextSibling;
        box.appendChild(node);
        if (next instanceof HTMLElement && next.tagName === "H2") break;
        node = next;
      }
    }

    const paragraphs = [...prose.querySelectorAll("p")];
    for (const paragraph of paragraphs) {
      const text = paragraph.textContent?.trim() ?? "";
      const weak = text.startsWith("Weak answer");
      const strong = text.startsWith("Strong answer");
      if (!weak && !strong) continue;
      if (paragraph.closest(".v4-library-answer")) continue;
      const box = document.createElement("div");
      box.className = weak
        ? "v4-library-answer v4-library-answer-weak"
        : "v4-library-answer v4-library-answer-strong";
      const label = document.createElement("p");
      label.className = "v4-library-answer-label";
      label.textContent = weak ? "Weak answer" : "Strong answer";
      paragraph.parentElement?.insertBefore(box, paragraph);
      box.appendChild(label);
      box.appendChild(paragraph);
      if (strong) {
        let next = box.nextElementSibling;
        if (next?.tagName === "UL" || next?.tagName === "OL") {
          box.appendChild(next);
          next = box.nextElementSibling;
        }
        if (next?.tagName === "P") box.appendChild(next);
      } else {
        const next = box.nextElementSibling;
        if (next?.tagName === "P") box.appendChild(next);
      }
    }
  }, []);

  return null;
}
