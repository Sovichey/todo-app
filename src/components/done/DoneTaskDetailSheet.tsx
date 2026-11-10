"use client";

import {
  CalendarDays,
  Check,
  CheckCheck,
  Clock3,
  Trash2,
  Undo2,
} from "lucide-react";
import { useEffect, useRef } from "react";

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
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const dismissOnSwipe = (endX: number, endY: number) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (
      start &&
      endY - start.y > 80 &&
      endY - start.y > Math.abs(endX - start.x) * 1.2
    ) {
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-[80] flex items-end justify-center bg-[#2d3135]/45 px-0"
      onClick={onClose}
      role="presentation"
    >
      <section
        aria-labelledby="done-task-detail-title"
        aria-modal="true"
        className={[
          "done-task-detail-sheet max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-t-2xl p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-[0_16px_40px_rgba(25,28,30,0.2)]",
          isDarkMode
            ? "bg-[#1e2238] text-[#f4f7ff]"
            : "bg-[#fafafc] text-[#2d3135]",
        ].join(" ")}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => {
          if (event.pointerType === "touch") return;
          swipeStartRef.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          if (event.pointerType === "touch") return;
          dismissOnSwipe(event.clientX, event.clientY);
        }}
        onPointerCancel={() => {
          swipeStartRef.current = null;
        }}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          if (!touch) return;
          swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const touch = event.changedTouches[0];
          if (!touch) return;
          dismissOnSwipe(touch.clientX, touch.clientY);
        }}
        onTouchCancel={() => {
          swipeStartRef.current = null;
        }}
        role="dialog"
      >
        <div className="mb-5 flex justify-center">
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
