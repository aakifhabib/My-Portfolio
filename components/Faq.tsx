"use client";

import { useId, useState } from "react";
import { faqs } from "@/lib/content";
import { Plus } from "@/components/icons";

/**
 * Accordion of common pre-project questions. One panel open at a time; the
 * height animates with a grid-template-rows transition and every control is
 * a real button with aria-expanded / aria-controls.
 */
export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();

  return (
    <div className="faq" id="faq">
      <div className="faq-head">
        <div data-reveal="left">
          <span className="eyebrow">Before you ask</span>
          <h3 className="display">
            Questions,
            <br />
            <em>answered.</em>
          </h3>
        </div>
        <p data-reveal style={{ ["--d" as string]: "100ms" }}>
          Scope, timing, cost and what happens after launch — the things people usually want to know before we
          start.
        </p>
      </div>

      <div className="faq-list">
        {faqs.map((item, i) => {
          const isOpen = open === i;
          const panelId = `${baseId}-panel-${i}`;
          const buttonId = `${baseId}-question-${i}`;

          return (
            <div
              key={item.q}
              className="faq-item"
              data-open={isOpen ? "" : undefined}
              data-reveal
              style={{ ["--d" as string]: `${(i % 2) * 80}ms` }}
            >
              <h4>
                <button
                  type="button"
                  id={buttonId}
                  className="faq-q"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpen(isOpen ? null : i)}
                >
                  <span className="faq-n" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="faq-t">{item.q}</span>
                  <span className="faq-ic" aria-hidden="true">
                    <Plus size={13} />
                  </span>
                </button>
              </h4>
              <div
                className="faq-a"
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                inert={!isOpen}
              >
                <div>
                  <p>{item.a}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
