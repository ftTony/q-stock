"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getTutorialGroups,
  getTutorialUi,
  TUTORIAL_LESSON_COUNT,
  type TutorialAction,
  type TutorialLesson,
  type TutorialResume,
} from "@/components/symbol/tutorial/symbol-tutorial-model";
import { SymbolTutorialFigure } from "@/components/symbol/tutorial/symbol-tutorial-figures";
import {
  clearTutorialProgress,
  markTutorialLessonDone,
  readTutorialProgress,
} from "@/components/symbol/tutorial/symbol-tutorial-progress";

type Props = {
  locale: string;
  /** Restore point when the drawer reopens after a 「动手试试」 guide. */
  resume?: TutorialResume | null;
  /** Close the drawer and jump into the real symbol-page feature. */
  onTry: (action: TutorialAction, resume: TutorialResume) => void;
};

type View = "list" | "lesson" | "done";

const chip =
  "shrink-0 rounded-[var(--radius-control)] border border-[var(--aw-hairline,var(--border))] px-2 py-1 text-[11px] leading-none text-[var(--muted)] transition-colors hover:bg-[var(--aw-parchment,var(--surface-2))] hover:text-[var(--foreground)]";
/** Back to list — text link; stronger than muted so it reads tappable, not brand CTA. */
const backLink =
  "inline-flex shrink-0 items-center gap-0.5 py-0.5 text-[12px] text-[var(--foreground)]/72 transition-colors hover:text-[var(--brand-text)]";
const primaryBtn =
  "inline-flex h-8 items-center justify-center rounded-[var(--radius-control)] bg-[var(--brand)] px-3 text-[12px] font-medium !leading-none !text-white hover:opacity-90";
const ghostBtn =
  "inline-flex h-8 items-center justify-center rounded-[var(--radius-control)] border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] px-3 text-[12px] text-[var(--muted)] hover:text-[var(--foreground)]";

export function SymbolTutorialPanel({ locale, resume, onTry }: Props) {
  const ui = useMemo(() => getTutorialUi(locale), [locale]);
  const groups = useMemo(() => getTutorialGroups(locale), [locale]);
  const lessons = useMemo(() => groups.flatMap((g) => g.lessons), [groups]);
  /** Guard against a stale resume pointing at a removed lesson / step. */
  const restored = useMemo(() => {
    if (!resume) return null;
    const lesson = lessons.find((l) => l.id === resume.lessonId);
    if (!lesson) return null;
    return {
      lessonId: lesson.id,
      stepIndex: Math.max(
        0,
        Math.min(resume.stepIndex, lesson.steps.length - 1),
      ),
    };
  }, [resume, lessons]);

  const [doneIds, setDoneIds] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string | null>(
    restored?.lessonId ?? null,
  );
  const [stepIndex, setStepIndex] = useState(restored?.stepIndex ?? 0);
  const [view, setView] = useState<View>(restored ? "lesson" : "list");

  useEffect(() => {
    setDoneIds(readTutorialProgress());
  }, []);

  const activeLesson =
    activeId != null
      ? (lessons.find((l) => l.id === activeId) ?? null)
      : null;
  const activeIndex = activeLesson
    ? lessons.findIndex((l) => l.id === activeLesson.id)
    : -1;
  const nextLesson: TutorialLesson | null =
    activeIndex >= 0 && activeIndex + 1 < lessons.length
      ? lessons[activeIndex + 1]!
      : null;

  function openLesson(id: string) {
    setActiveId(id);
    setStepIndex(0);
    setView("lesson");
  }

  function complete() {
    if (!activeLesson) return;
    setDoneIds((prev) => markTutorialLessonDone(activeLesson.id, prev));
    setView("done");
  }

  function goNext() {
    if (nextLesson) {
      openLesson(nextLesson.id);
      return;
    }
    setActiveId(null);
    setView("list");
  }

  function reset() {
    clearTutorialProgress();
    setDoneIds([]);
    setActiveId(null);
    setView("list");
  }

  const doneCount = doneIds.filter((id) =>
    lessons.some((l) => l.id === id),
  ).length;
  const progressPct = Math.round(
    (doneCount / TUTORIAL_LESSON_COUNT) * 100,
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The drawer header already owns 「教学中心」 — keep only progress here.
          No divider: whitespace separates this block from the lesson list.
          Hint shares the progress row (title attr keeps long EN copy readable). */}
      <div className="shrink-0 px-4 pb-3 pt-2">
        <div className="flex items-baseline justify-between gap-3">
          <p className="shrink-0 text-[13px] font-medium tabular-nums text-[var(--foreground)]">
            {ui.progress(doneCount, TUTORIAL_LESSON_COUNT)}
          </p>
          <p
            className="min-w-0 truncate text-right text-[11px] text-[var(--muted)]"
            title={
              doneCount >= TUTORIAL_LESSON_COUNT
                ? ui.allDone
                : ui.progressHint
            }
          >
            {doneCount >= TUTORIAL_LESSON_COUNT
              ? ui.allDone
              : ui.progressHint}
          </p>
        </div>
        <div className="mt-2 h-0.5 w-full overflow-hidden rounded-none bg-[var(--aw-parchment,var(--surface-2))]">
          <div
            className="h-full rounded-none bg-[var(--brand)] transition-[width] duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto qt-scroll">
        {view === "list" ? (
          <div className="space-y-3 px-4 pb-4 pt-0">
            <p className="text-[12px] leading-snug text-[var(--muted)]">
              {ui.listHint}
            </p>
            {groups.map((group) => (
              <section key={group.id}>
                <h3 className="mb-1.5 text-[12px] font-medium text-[var(--foreground)]/70">
                  {group.title}
                </h3>
                <ul className="space-y-0.5">
                  {group.lessons.map((lesson) => {
                    const done = doneIds.includes(lesson.id);
                    const order = lessons.findIndex((l) => l.id === lesson.id) + 1;
                    return (
                      <li key={lesson.id}>
                        {/* Transparent 1px border keeps hover from shifting text. */}
                        <button
                          type="button"
                          onClick={() => openLesson(lesson.id)}
                          className="flex w-full items-center gap-2.5 rounded-none border border-transparent px-2 py-1.5 text-left transition-colors hover:bg-[var(--aw-parchment,var(--surface-2))]/60"
                        >
                          <span
                            aria-hidden
                            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-none text-[11px] tabular-nums ${
                              done
                                ? "font-medium text-[var(--brand)]"
                                : "text-[var(--muted)]"
                            }`}
                          >
                            {done ? "✓" : order}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-[var(--foreground)]">
                              {lesson.title}
                            </span>
                            <span className="block truncate text-[12px] text-[var(--muted)]">
                              {lesson.summary}
                            </span>
                          </span>
                          <span className="shrink-0 text-[11px] tabular-nums text-[var(--muted)]">
                            {ui.minutes(lesson.minutes)}
                          </span>
                          <span
                            aria-hidden
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-none text-[13px] text-[var(--muted)]"
                          >
                            ›
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            {doneIds.length ? (
              <button type="button" onClick={reset} className={chip}>
                {ui.reset}
              </button>
            ) : null}
          </div>
        ) : activeLesson ? (
          <div className="px-4 py-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveId(null);
                  setView("list");
                }}
                className={backLink}
              >
                ← {ui.back}
              </button>
              <span className="text-[11px] tabular-nums text-[var(--muted)]">
                {activeIndex + 1}/{TUTORIAL_LESSON_COUNT} ·{" "}
                {ui.minutes(activeLesson.minutes)}
              </span>
            </div>

            <h3 className="text-[15px] font-medium text-[var(--foreground)]">
              {activeLesson.title}
            </h3>
            <p className="mt-0.5 text-[12px] leading-snug text-[var(--muted)]">
              {activeLesson.summary}
            </p>

            {view === "done" ? (
              <div className="mt-3 border border-[var(--brand)]/40 bg-[var(--brand-soft)]/40 px-4 py-6 text-center">
                <span
                  aria-hidden
                  className="mx-auto mb-2 inline-flex h-8 w-8 items-center justify-center rounded-none bg-[var(--brand)] text-[15px] !text-white"
                >
                  ✓
                </span>
                <p className="text-[15px] font-medium text-[var(--foreground)]">
                  {ui.doneTitle}
                </p>
                <p className="mt-1 text-[12px] leading-snug text-[var(--muted)]">
                  {ui.doneBody}
                </p>
              </div>
            ) : activeLesson.videoUrl ? (
              <div className="mt-3 overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)]">
                <video
                  src={activeLesson.videoUrl}
                  controls
                  className="block h-auto w-full"
                />
              </div>
            ) : (
              <div className="mt-3">
                <SymbolTutorialFigure
                  id={activeLesson.figure}
                  caption={activeLesson.figureCaption}
                />
                <p className="mt-1.5 text-[11px] text-[var(--muted)]">
                  {ui.videoSoon}
                </p>
              </div>
            )}

            {view === "lesson" && !activeLesson.videoUrl ? (
              <div className="mt-3 border-t border-[var(--aw-hairline,var(--border))] pt-3">
                <p className="text-[11px] tabular-nums text-[var(--muted)]">
                  {ui.lessonStep(
                    stepIndex + 1,
                    activeLesson.steps.length,
                  )}
                </p>
                <p className="mt-1 text-[13px] font-medium text-[var(--foreground)]">
                  {activeLesson.steps[stepIndex]!.title}
                </p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--muted)]">
                  {activeLesson.steps[stepIndex]!.body}
                </p>
                {activeLesson.steps[stepIndex]!.tip ? (
                  <p className="mt-2 border-l-2 border-[var(--brand)] pl-2 text-[12px] leading-snug text-[var(--muted)]">
                    {activeLesson.steps[stepIndex]!.tip}
                  </p>
                ) : null}
              </div>
            ) : null}

            {activeLesson.hiddenHint ? (
              <div className="mt-2 bg-[var(--aw-parchment,var(--surface-2))]/50 px-3 py-2.5">
                <p className="text-[12px] font-medium text-[var(--foreground)]">
                  {ui.hiddenTitle}
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
                  {activeLesson.hiddenHint}
                </p>
              </div>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {view === "lesson" ? (
                <>
                  {stepIndex > 0 ? (
                    <button
                      type="button"
                      onClick={() => setStepIndex((i) => i - 1)}
                      className={ghostBtn}
                    >
                      {ui.prevStep}
                    </button>
                  ) : null}
                  {stepIndex + 1 < activeLesson.steps.length ? (
                    <button
                      type="button"
                      onClick={() => setStepIndex((i) => i + 1)}
                      className={primaryBtn}
                    >
                      {ui.nextStep}
                    </button>
                  ) : (
                    <button type="button" onClick={complete} className={primaryBtn}>
                      {ui.markDone}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onTry(activeLesson.action, {
                        lessonId: activeLesson.id,
                        stepIndex,
                      })
                    }
                    className={ghostBtn}
                  >
                    {ui.tryIt}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setStepIndex(0);
                      setView("lesson");
                    }}
                    className={ghostBtn}
                  >
                    {ui.replay}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onTry(activeLesson.action, {
                        lessonId: activeLesson.id,
                        stepIndex,
                      })
                    }
                    className={primaryBtn}
                  >
                    {ui.tryIt}
                  </button>
                  <button type="button" onClick={goNext} className={ghostBtn}>
                    {nextLesson ? ui.nextLesson : ui.back}
                  </button>
                </>
              )}
            </div>
            <p className="mt-2 text-[11px] leading-snug text-[var(--muted)]">
              {ui.tryItNote}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
