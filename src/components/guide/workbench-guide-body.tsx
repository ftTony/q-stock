"use client";

import dynamic from "next/dynamic";
import type { GuideBlock, GuideSection } from "@/components/guide/workbench-guide-types";

const WorkbenchGuideFigure = dynamic(
  () =>
    import("@/components/guide/workbench-guide-figures").then((m) => ({
      default: m.WorkbenchGuideFigure,
    })),
  {
    loading: () => (
      <div
        className="h-28 animate-pulse border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))]/50"
        aria-hidden
      />
    ),
  },
);

function BlockView({ block }: { block: GuideBlock }) {
  if (block.type === "h3") {
    return (
      <h3 className="pt-2 text-[13px] font-semibold tracking-tight text-[var(--foreground)]">
        {block.text}
      </h3>
    );
  }
  if (block.type === "ul") {
    return (
      <ul className="list-disc space-y-1.5 pl-4 text-[13px] leading-relaxed text-[var(--foreground)]/90">
        {block.items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    );
  }
  if (block.type === "ol") {
    return (
      <ol className="list-decimal space-y-1.5 pl-4 text-[13px] leading-relaxed text-[var(--foreground)]/90">
        {block.items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ol>
    );
  }
  if (block.type === "note") {
    return (
      <p className="border-l-2 border-[var(--brand)]/50 bg-[var(--aw-parchment,var(--surface-2))]/70 px-3 py-2 text-[12px] leading-relaxed text-[var(--muted)]">
        {block.text}
      </p>
    );
  }
  if (block.type === "figure") {
    return (
      <WorkbenchGuideFigure id={block.figure} caption={block.caption} />
    );
  }
  return (
    <p className="text-[13px] leading-relaxed text-[var(--foreground)]/90">
      {block.text}
    </p>
  );
}

/** One handbook section body. */
export function WorkbenchGuideSectionBody({ section }: { section: GuideSection }) {
  return (
    <article className="space-y-3.5" data-guide-section={section.id}>
      <h2 className="text-[15px] font-semibold tracking-tight text-[var(--foreground)]">
        {section.title}
      </h2>
      <div className="space-y-3.5">
        {section.blocks.map((block, i) => (
          <BlockView key={`${section.id}-${i}`} block={block} />
        ))}
      </div>
    </article>
  );
}
