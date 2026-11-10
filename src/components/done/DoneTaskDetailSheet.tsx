"use client";

import {
  CalendarDays,
  Check,
  CheckCheck,
  Clock3,
  Trash2,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type CompletedTaskDetail = {
  id: number;
  title: string;
  category: string;
  priority: string;
  group: string;
  added: string;
  addedAt?: string;
  completedAt: string;
  completedAtExact?: string;
  elapsed: string;
};

type DoneTaskAction = "restore" | "delete";

type DoneTaskDetailSheetProps = {
  task: CompletedTaskDetail;
  createdAtLabel: string;
  completedAtLabel: string;
  isDarkMode: boolean;
  onClose: () => void;
  onAction: (action: DoneTaskAction, taskId: number) => void;
};

export default function DoneTaskDetailSheet({
  task,
  createdAtLabel,
  completedAtLabel,
  isDarkMode,
  onClose,
  onAction,
}: DoneTaskDetailSheetProps) {
  const sheetRef = useRef<HTMLElement>(null);
  const swipeStartRef = useRef<{ pointerId: number; y: number } | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const isTouchDraggingRef = useRef(false);
  const isClosingRef = useRef(false);
  const [isClosing, setIsClosing] = useState(false);

  const closeSheet = useCallback(
    (dragOffset = 0) => {
      if (isClosingRef.current) return;
      isClosingRef.current = true;
      sheetRef.current?.style.setProperty(
        "--sheet-exit-offset",
        `${dragOffset}px`,
      );
      setIsClosing(true);
    },
    [],
  );

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeSheet();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeSheet]);

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;

    const handleTouchStart = (event: TouchEvent) => {
      if (isClosingRef.current || sheet.scrollTop > 0) return;
      const touch = event.touches[0];
      if (touch) touchStartYRef.current = touch.clientY;
    };

    const handleTouchMove = (event: TouchEvent) => {
      const startY = touchStartYRef.current;
      const touch = event.touches[0];
      if (startY === null || !touch) return;

      const dragOffset = touch.clientY - startY;
      if (!isTouchDraggingRef.current && dragOffset <= 0) return;
      if (!isTouchDraggingRef.current && sheet.scrollTop > 0) {
        touchStartYRef.current = null;
        return;
      }

      event.preventDefault();
      isTouchDraggingRef.current = true;
      sheet.getAnimations().forEach((animation) => animation.cancel());
      sheet.style.transition = "none";
      sheet.style.transform = `translateY(${Math.max(0, dragOffset)}px)`;
    };

    const finishTouchDrag = (event: TouchEvent) => {
      const startY = touchStartYRef.current;
      const touch = event.changedTouches[0];
      touchStartYRef.current = null;

      if (!isTouchDraggingRef.current || startY === null || !touch) {
        isTouchDraggingRef.current = false;
        return;
      }

      isTouchDraggingRef.current = false;
      const dragOffset = touch.clientY - startY;
      if (dragOffset > 120) {
        closeSheet(dragOffset);
        return;
      }

      sheet.style.transition = "transform 400ms cubic-bezier(0.22, 1, 0.36, 1)";
      sheet.style.transform = "translateY(0)";
    };

    sheet.addEventListener("touchstart", handleTouchStart, { passive: true });
    sheet.addEventListener("touchmove", handleTouchMove, { passive: false });
    sheet.addEventListener("touchend", finishTouchDrag, { passive: true });
    sheet.addEventListener("touchcancel", finishTouchDrag, { passive: true });

    return () => {
      sheet.removeEventListener("touchstart", handleTouchStart);
      sheet.removeEventListener("touchmove", handleTouchMove);
      sheet.removeEventListener("touchend", finishTouchDrag);
      sheet.removeEventListener("touchcancel", finishTouchDrag);
    };
  }, [closeSheet]);

  const startSheetClose = () => {
    if (isClosingRef.current) return;
    closeSheet();
  };

  const startSheetSwipe = (event: React.PointerEvent<HTMLElement>) => {
    if (
      isClosingRef.current ||
      !event.isPrimary ||
      event.pointerType !== "mouse" ||
      event.button !== 0 ||
      (event.target instanceof Element &&
        event.target.closest("button, a, input, select, textarea"))
    ) {
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    swipeStartRef.current = { pointerId: event.pointerId, y: event.clientY };
    const sheet = sheetRef.current;
    if (!sheet) return;
    sheet.getAnimations().forEach((animation) => animation.cancel());
    sheet.style.transition = "none";
    sheet.style.transform = "translateY(0)";
  };

  const moveSheetSwipe = (event: React.PointerEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    const sheet = sheetRef.current;
    if (!start || start.pointerId !== event.pointerId || !sheet) return;
    sheet.style.transform = `translateY(${Math.max(0, event.clientY - start.y)}px)`;
  };

  const finishSheetSwipe = (event: React.PointerEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    const sheet = sheetRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    swipeStartRef.current = null;

    const dragOffset = event.clientY - start.y;
    if (dragOffset > 120) {
      closeSheet(dragOffset);
      return;
    }

    if (sheet) {
      sheet.style.transition = "transform 400ms cubic-bezier(0.22, 1, 0.36, 1)";
      sheet.style.transform = "translateY(0)";
    }
  };

  const cancelSheetSwipe = (event: React.PointerEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    const sheet = sheetRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    swipeStartRef.current = null;
    if (sheet) {
      sheet.style.transition = "transform 400ms cubic-bezier(0.22, 1, 0.36, 1)";
      sheet.style.transform = "translateY(0)";
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-[80] flex items-end justify-center bg-[#2d3135]/45 px-0"
      onClick={startSheetClose}
      role="presentation"
    >
      <section
        ref={sheetRef}
        aria-labelledby="done-task-detail-title"
        aria-modal="true"
        className={[
          "done-task-detail-sheet max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-t-2xl p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-[0_16px_40px_rgba(25,28,30,0.2)]",
          isClosing && "done-task-detail-sheet--closing",
          isDarkMode
            ? "bg-[#1e2238] text-[#f4f7ff]"
            : "bg-[#fafafc] text-[#2d3135]",
        ].join(" ")}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={startSheetSwipe}
        onPointerMove={moveSheetSwipe}
        onPointerUp={finishSheetSwipe}
        onPointerCancel={cancelSheetSwipe}
        onAnimationEnd={(event) => {
          if (
            isClosingRef.current &&
            event.target === event.currentTarget &&
            event.animationName === "done-task-detail-exit"
          ) {
            onClose();
          }
        }}
        role="dialog"
      >
        <div
          className="mb-5 flex min-h-8 cursor-grab justify-center active:cursor-grabbing"
        >
          <div
            aria-hidden="true"
            className="h-1.5 w-10 rounded-full bg-[#c7cbd0]"
          />
        </div>
        <div className="w-full min-w-0">
          <div className="mb-4 grid grid-cols-3 gap-2">
            <span className="done-detail-badge done-detail-priority flex min-w-0 flex-col justify-center rounded-xl border border-[#d8d5fa] bg-[#eeedff] px-2.5 py-2.5 text-[#29236f]">
              <span className="text-[9px] font-bold uppercase tracking-[0.08em] opacity-75">
                Priority
              </span>
              <span className="mt-1 truncate text-[13px] font-bold">
                {task.priority}
              </span>
            </span>
            <span className="done-detail-badge done-detail-category flex min-w-0 flex-col justify-center rounded-xl border border-[#dce1e9] bg-[#f0f2f6] px-2.5 py-2.5 text-[#374151]">
              <span className="text-[9px] font-bold uppercase tracking-[0.08em] opacity-75">
                Category
              </span>
              <span className="mt-1 truncate text-[13px] font-bold">
                {task.category}
              </span>
            </span>
            <span className="done-detail-badge done-task-detail-status flex min-w-0 flex-col justify-center rounded-xl border border-[#c6e8d6] bg-[#e4f6ec] px-2.5 py-2.5 text-[#006c49]">
              <span className="text-[9px] font-bold uppercase tracking-[0.08em] opacity-75">
                Status
              </span>
              <span className="mt-1 flex items-center gap-1 text-[13px] font-bold">
                <Check className="h-3.5 w-3.5 shrink-0" />
                Completed
              </span>
            </span>
          </div>
          <div className="done-task-title-panel rounded-2xl border border-[#e2e6ed] bg-[#f5f7fa] p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#77767e]">
              Task title
            </p>
            <h2
              className="mt-1.5 break-words text-[22px] font-bold leading-snug tracking-[-0.02em] text-[#202536]"
              id="done-task-detail-title"
            >
              {task.title}
            </h2>
          </div>
        </div>

        <dl className="done-task-detail-info mt-5 grid grid-cols-1 gap-3 rounded-xl bg-[#f2f4f6] p-4 text-[12px] sm:grid-cols-2">
          <div>
            <dt className="flex items-center gap-1.5 font-semibold text-[#596273]">
              <CalendarDays className="h-4 w-4 shrink-0" />
              Created
            </dt>
            <dd className="mt-1.5 pl-[22px] font-medium leading-relaxed text-[#2d3135]">
              {createdAtLabel}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 font-semibold text-[#006c49]">
              <CheckCheck className="h-4 w-4 shrink-0" />
              Completed
            </dt>
            <dd className="mt-1.5 pl-[22px] font-medium leading-relaxed text-[#2d3135]">
              {completedAtLabel}
            </dd>
          </div>
          <div className="done-task-duration col-span-full border-t border-[#d8dce0] pt-3">
            <dt className="flex items-center gap-1.5 font-semibold text-[#596273]">
              <Clock3 className="h-4 w-4 shrink-0" />
              Time to complete
            </dt>
            <dd className="mt-1.5 pl-[22px] text-[14px] font-bold leading-relaxed text-[#2d3135]">
              {task.elapsed}
            </dd>
          </div>
        </dl>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onAction("restore", task.id)}
            className="done-detail-restore-button flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#006c49] px-3 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#005236]"
          >
            <Undo2 className="h-4 w-4" />
            Restore
          </button>
          <button
            type="button"
            onClick={() => onAction("delete", task.id)}
            className="done-detail-delete-button flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#ffdad6] px-3 py-2.5 text-[13px] font-semibold text-[#ba1a1a] transition-colors hover:bg-[#ffc9c3]"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </section>
    </div>
  );
}
