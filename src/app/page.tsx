"use client";

import {
  BarChart3,
  Bell,
  Bolt,
  BriefcaseBusiness,
  CalendarDays,
  CalendarCheck2,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock3,
  CirclePlus,
  CircleCheck,
  CircleUserRound,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FolderSearch,
  Heart,
  History,
  LogOut,
  Layers,
  LayoutList,
  ListTodo,
  MoreVertical,
  Moon,
  Pencil,
  School,
  Search,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Undo2,
  Users,
  X,
} from "lucide-react";
import Image from "next/image";
import { jsPDF } from "jspdf";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";

type Priority = "High" | "Medium" | "Low";
type Category =
  | "Work"
  | "Personal"
  | "School"
  | "People"
  | "Strategy"
  | "Audit"
  | "Maintenance";

type Task = {
  id: number;
  title: string;
  category?: Category;
  priority?: Priority;
  date: string;
  createdMonth?: string;
  createdAt?: string;
  deadlineTime?: string;
  urgent: boolean;
};

type CompletedTask = {
  id: number;
  title: string;
  category: Category;
  priority: Priority;
  added: string;
  addedAt?: string;
  createdMonth?: string;
  createdAt?: string;
  completedAt: string;
  completedAtExact?: string;
  completedMonth?: string;
  elapsed: string;
  group: "Today" | "Yesterday" | "Earlier this week";
};

type DeletedTask = {
  id: number;
  title: string;
  category?: Category;
  priority?: Priority;
  date?: string;
  deadlineTime?: string;
  urgent?: boolean;
  completedAt?: string;
  deletedAt: string;
};

const filters = [
  "All",
  "Work",
  "Personal",
  "School",
  "People",
  "Strategy",
  "Audit",
  "Maintenance",
] as const;
const doneFilters = [
  "All",
  "Work",
  "Personal",
  "School",
  "People",
  "Strategy",
  "Audit",
  "Maintenance",
] as const;
const lightCategoryChartColors: Record<Category, string> = {
  Work: "#6f2da8",
  Personal: "#b4235a",
  People: "#b64d00",
  Strategy: "#007f73",
  Audit: "#587f00",
  Maintenance: "#6b5b95",
  School: "#005a9c",
};
const darkCategoryChartColors: Record<Category, string> = {
  Work: "#c084fc",
  Personal: "#ff6b9d",
  People: "#ff9b54",
  Strategy: "#2dd4bf",
  Audit: "#c1f266",
  Maintenance: "#b8a4ff",
  School: "#62b6ff",
};
const STORAGE_KEY = "focuspulse-activity";
const supabase = getSupabaseBrowserClient();

function formatDeadline(value: string) {
  if (!value) return "No deadline";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;

  const deadline = new Date(`${value}T00:00:00`);
  const today = new Date();
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const differenceInDays = Math.round(
    (deadline.getTime() - todayStart.getTime()) / 86400000,
  );

  if (differenceInDays === -1) return "Yesterday";
  if (differenceInDays === 0) return "Today";
  if (differenceInDays === 1) return "Tomorrow";

  return deadline.toLocaleDateString("en-GB");
}

function formatDeadlineTime(value?: string) {
  if (!value) return "";

  const [hours, minutes] = value.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;

  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`;
}

function getDeadlineDate(dateValue: string, timeValue?: string) {
  let normalizedDate = dateValue;
  if (
    dateValue === "Today" ||
    dateValue === "Tomorrow" ||
    dateValue === "Yesterday"
  ) {
    const relativeDate = new Date();
    const dayOffset =
      dateValue === "Tomorrow" ? 1 : dateValue === "Yesterday" ? -1 : 0;
    relativeDate.setDate(relativeDate.getDate() + dayOffset);
    normalizedDate = getLocalDateKey(relativeDate);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate)) return null;

  const deadline = new Date(`${normalizedDate}T${timeValue || "23:59"}:00`);
  if (Number.isNaN(deadline.getTime())) return null;

  // A midnight deadline marks the end of the selected date.
  if (timeValue === "00:00") deadline.setDate(deadline.getDate() + 1);

  return deadline;
}

function getTaskSectionLabel(
  task: Pick<Task, "date" | "deadlineTime">,
  currentTime: Date,
) {
  if (!task.date) return "Tomorrow";

  const taskDay = getDeadlineDate(task.date, "12:00");
  if (!taskDay) return "Tomorrow";

  const todayKey = getLocalDateKey(currentTime);
  const taskDayKey = getLocalDateKey(taskDay);

  if (taskDayKey < todayKey) return "Overdue";

  const deadline = getDeadlineDate(task.date, task.deadlineTime);
  if (deadline && deadline.getTime() < currentTime.getTime()) {
    return "Overdue";
  }
  if (taskDayKey === todayKey) return "Today";

  const tomorrow = new Date(currentTime);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (taskDayKey === getLocalDateKey(tomorrow)) return "Tomorrow";

  return "Upcoming";
}

function getTaskPrioritySortOrder(task: Pick<Task, "priority" | "urgent">) {
  if (task.priority === "High" || task.urgent) return 0;
  if (task.priority === "Medium") return 1;
  if (task.priority === "Low") return 2;
  return 3;
}

function normalizePriority(value: unknown): Priority | undefined {
  if (value === "High" || value === "P2") return "High";
  if (value === "Medium") return "Medium";
  if (value === "Low" || value === "P3") return "Low";
  return undefined;
}

function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function isFutureMonth(monthKey: string) {
  return monthKey > currentMonthKey();
}

function normalizeCompletedMonth(value: unknown) {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
    ? value
    : currentMonthKey();
}

function getCompletedMonthKey(task: CompletedTask) {
  if (task.completedAtExact) {
    const completedAt = new Date(task.completedAtExact);
    if (!Number.isNaN(completedAt.getTime())) {
      return `${completedAt.getFullYear()}-${String(completedAt.getMonth() + 1).padStart(2, "0")}`;
    }
  }

  return normalizeCompletedMonth(task.completedMonth);
}

function normalizeCreatedMonth(value: unknown) {
  return typeof value === "string" && /^\d{4}-\d{2}$/.test(value)
    ? value
    : currentMonthKey();
}

function formatCreatedAt(value?: string) {
  const createdAt = value ? new Date(value) : new Date();
  if (Number.isNaN(createdAt.getTime())) return formatCreatedAt();

  return `Added ${createdAt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })} at ${createdAt.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

function formatExactDateTime(value: string | undefined, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;

  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getCompletionGroup(value?: string): CompletedTask["group"] {
  if (!value) return "Earlier this week";

  const completedAt = new Date(value);
  if (Number.isNaN(completedAt.getTime())) return "Earlier this week";

  const now = new Date();
  const completedDate = new Date(
    completedAt.getFullYear(),
    completedAt.getMonth(),
    completedAt.getDate(),
  );
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysAgo = Math.round(
    (today.getTime() - completedDate.getTime()) / 86400000,
  );

  if (daysAgo === 0) return "Today";
  if (daysAgo === 1) return "Yesterday";

  return "Earlier this week";
}

function normalizeCreatedAt(value: unknown) {
  if (typeof value === "string" && !Number.isNaN(new Date(value).getTime())) {
    return value;
  }

  return new Date().toISOString();
}

function getYearMonthKeys(year: number, startMonth = 0) {
  return Array.from({ length: 12 }, (_, index) => {
    const monthIndex = (startMonth + index) % 12;
    const month = new Date(year, monthIndex, 1);
    return {
      key: `${year}-${String(monthIndex + 1).padStart(2, "0")}`,
      label: month.toLocaleDateString("en-US", { month: "short" }),
    };
  });
}

function getLocalDateKey(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function getTomorrowDateKey() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return getLocalDateKey(tomorrow);
}

type PersistedActivity = {
  activeTab?: "new-task" | "done" | "analytics";
  showDeletedTasks?: boolean;
  taskList?: Task[];
  completedList?: CompletedTask[];
  deletedList?: DeletedTask[];
  isDarkMode?: boolean;
  updatedAt?: string;
};

type CloudActivity = {
  taskList: Task[];
  completedList: CompletedTask[];
  deletedList: DeletedTask[];
};

type ActivityBackup = {
  id: number;
  state: CloudActivity;
  state_updated_at: string;
  backed_up_at: string;
};

const ACTIVITY_BACKUPS_PAGE_SIZE = 20;

function getSavedTheme(userId?: string): boolean | undefined {
  if (!userId) return undefined;

  try {
    const savedActivity =
      window.localStorage.getItem(`${STORAGE_KEY}:${userId}`) ??
      window.localStorage.getItem(STORAGE_KEY);
    if (!savedActivity) return undefined;

    const parsedActivity: unknown = JSON.parse(savedActivity);
    if (
      parsedActivity &&
      typeof parsedActivity === "object" &&
      "isDarkMode" in parsedActivity &&
      typeof parsedActivity.isDarkMode === "boolean"
    ) {
      return parsedActivity.isDarkMode;
    }
  } catch (error) {
    console.error("Unable to restore saved TverTask theme.", error);
  }

  return undefined;
}

function isCloudActivity(value: unknown): value is CloudActivity {
  if (!value || typeof value !== "object") return false;
  const activity = value as Record<string, unknown>;
  return (
    Array.isArray(activity.taskList) &&
    Array.isArray(activity.completedList) &&
    Array.isArray(activity.deletedList)
  );
}

export default function Page() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [authSessionVersion, setAuthSessionVersion] = useState(0);
  const [authMode, setAuthMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [activeTab, setActiveTab] = useState<"new-task" | "done" | "analytics">(
    "new-task",
  );
  const [isOverdueExpanded, setIsOverdueExpanded] = useState(false);
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [openTaskMenuId, setOpenTaskMenuId] = useState<number | null>(null);
  const [swipingTask, setSwipingTask] = useState<{
    taskId: number;
    isReady: boolean;
  } | null>(null);
  const [celebrationIds, setCelebrationIds] = useState<number[]>([]);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [quickInput, setQuickInput] = useState("");
  const [newTaskDeadline, setNewTaskDeadline] = useState("");
  const [newTaskDeadlineTime, setNewTaskDeadlineTime] = useState("");
  const [newTaskType, setNewTaskType] = useState<Category | "" | "none">("");
  const [newTaskPriority, setNewTaskPriority] = useState<
    Priority | "" | "none"
  >("");
  const [activeFilter, setActiveFilter] =
    useState<(typeof filters)[number]>("All");
  const [doneFilter, setDoneFilter] =
    useState<(typeof doneFilters)[number]>("All");
  const [doneMonthExpansion, setDoneMonthExpansion] = useState<
    Record<string, boolean>
  >({});
  const [newTaskSearch, setNewTaskSearch] = useState("");
  const [doneSearch, setDoneSearch] = useState("");
  const [taskList, setTaskList] = useState<Task[]>([]);
  const [completedList, setCompletedList] = useState<CompletedTask[]>([]);
  const [deletedList, setDeletedList] = useState<DeletedTask[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isCloudLoaded, setIsCloudLoaded] = useState(!supabase);
  const [loadedActivitySession, setLoadedActivitySession] = useState<number | null>(null);
  const [activityLoadError, setActivityLoadError] = useState("");
  const [activitySaveError, setActivitySaveError] = useState("");
  const [activityLoadAttempt, setActivityLoadAttempt] = useState(0);
  const skipCloudSaveRef = useRef(false);
  const cloudSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [showDeletedTasks, setShowDeletedTasks] = useState(false);
  const [isDeleteAllConfirmOpen, setIsDeleteAllConfirmOpen] = useState(false);
  const [isSignOutConfirmOpen, setIsSignOutConfirmOpen] = useState(false);
  const [selectedDeletedIds, setSelectedDeletedIds] = useState<number[]>([]);
  const [doneActionConfirm, setDoneActionConfirm] = useState<{
    action: "restore" | "delete";
    taskId: number;
  } | null>(null);
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<string | null>(
    null,
  );
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [taskCalendarMonth, setTaskCalendarMonth] = useState(() => new Date());
  const [isTaskCalendarOpen, setIsTaskCalendarOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isActivityBackupsOpen, setIsActivityBackupsOpen] = useState(false);
  const [activityBackups, setActivityBackups] = useState<ActivityBackup[]>([]);
  const [activityBackupsCount, setActivityBackupsCount] = useState(0);
  const [activityBackupsPage, setActivityBackupsPage] = useState(0);
  const [activityBackupsRefresh, setActivityBackupsRefresh] = useState(0);
  const [isActivityBackupsLoading, setIsActivityBackupsLoading] =
    useState(false);
  const [activityBackupsError, setActivityBackupsError] = useState("");
  const [backupToRestore, setBackupToRestore] =
    useState<ActivityBackup | null>(null);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const categoryChartColors = isDarkMode
    ? darkCategoryChartColors
    : lightCategoryChartColors;
  const taskMenuRef = useRef<HTMLDivElement | null>(null);
  const taskSwipeRef = useRef<{
    taskId: number;
    pointerId: number;
    startX: number;
    startY: number;
    width: number;
    offset: number;
    isDragging: boolean;
  } | null>(null);
  const celebrationSequenceRef = useRef(0);
  const completionTimersRef = useRef<Map<number, number>>(new Map());
  const filterScrollRef = useRef<HTMLDivElement | null>(null);
  const notificationRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const monthlyCompletionScrollRef = useRef<HTMLDivElement | null>(null);
  const taskNameInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [analyticsYear, setAnalyticsYear] = useState(new Date().getFullYear());
  const [analyticsMonth, setAnalyticsMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const storageKey = user ? `${STORAGE_KEY}:${user.id}` : STORAGE_KEY;

  useEffect(() => {
    const taskNameInput = taskNameInputRef.current;
    if (!taskNameInput) return;

    taskNameInput.style.height = "auto";
    taskNameInput.style.height = `${taskNameInput.scrollHeight}px`;
  }, [isAddFormOpen, quickInput]);

  useEffect(() => {
    if (activeTab !== "analytics" || analyticsYear !== new Date().getFullYear()) {
      return;
    }

    const scrollContainer = monthlyCompletionScrollRef.current;
    const currentMonth = scrollContainer?.querySelector<HTMLElement>(
      "[data-current-month='true']",
    );
    if (!scrollContainer || !currentMonth) return;

    const containerLeft = scrollContainer.getBoundingClientRect().left;
    const monthLeft =
      currentMonth.getBoundingClientRect().left -
      containerLeft +
      scrollContainer.scrollLeft;
    scrollContainer.scrollLeft =
      monthLeft - scrollContainer.clientWidth + currentMonth.clientWidth;
  }, [activeTab, analyticsYear]);

  useEffect(() => {
    if (!supabase) return;

    let isCancelled = false;
    const loadSession = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (isCancelled) return;
      if (error) {
        console.error("Unable to restore Supabase session.", error);
        setAuthError("Unable to restore your session. Please sign in again.");
      }
      const sessionUser = data.session?.user ?? null;
      setIsDarkMode(getSavedTheme(sessionUser?.id) ?? false);
      setUser(sessionUser);
      setIsCloudLoaded(false);
      setActivityLoadError("");
      setAuthSessionVersion((version) => version + 1);
      setAuthReady(true);
    };

    void loadSession();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsPasswordRecovery(true);
        setAuthError("");
        setAuthMessage("");
      }
      const sessionUser = session?.user ?? null;
      setIsDarkMode(getSavedTheme(sessionUser?.id) ?? false);
      setUser(sessionUser);
      setIsCloudLoaded(false);
      setActivityLoadError("");
      setAuthSessionVersion((version) => version + 1);
      setAuthReady(true);
    });

    return () => {
      isCancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (
      !authReady ||
      (user &&
        !isPasswordRecovery &&
        (!isCloudLoaded || loadedActivitySession !== authSessionVersion))
    ) {
      return;
    }

    document.documentElement.dataset.theme = isDarkMode ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", isDarkMode ? "#101426" : "#f8fafc");
    document
      .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
      ?.setAttribute("content", isDarkMode ? "black-translucent" : "default");
  }, [
    authReady,
    authSessionVersion,
    isCloudLoaded,
    isDarkMode,
    isPasswordRecovery,
    loadedActivitySession,
    user,
  ]);

  const submitAuth = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;

    setIsAuthSubmitting(true);
    setAuthError("");
    setAuthMessage("");

    const result =
      authMode === "sign-in"
        ? await supabase.auth.signInWithPassword({
            email: authEmail.trim(),
            password: authPassword,
          })
        : await supabase.auth.signUp({
            email: authEmail.trim(),
            password: authPassword,
          });

    if (result.error) {
      setAuthError(result.error.message);
    } else if (authMode === "sign-up" && !result.data.session) {
      setAuthMessage(
        "Account created. Check your email to confirm your account, then sign in.",
      );
    }
    setIsAuthSubmitting(false);
  };

  const requestPasswordReset = async () => {
    if (!supabase) return;

    setIsAuthSubmitting(true);
    setAuthError("");
    setAuthMessage("");

    const { error } = await supabase.auth.resetPasswordForEmail(
      authEmail.trim(),
      {
        redirectTo: window.location.origin,
      },
    );

    if (error) {
      setAuthError(error.message);
    } else {
      setAuthMessage(
        "If an account exists for this email, we sent a password reset link.",
      );
    }
    setIsAuthSubmitting(false);
  };

  const updatePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;

    if (newPassword !== confirmNewPassword) {
      setAuthError("Passwords do not match.");
      return;
    }

    setIsAuthSubmitting(true);
    setAuthError("");
    setAuthMessage("");

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      setAuthError(error.message);
    } else {
      setIsPasswordRecovery(false);
      setNewPassword("");
      setConfirmNewPassword("");
      setAuthMessage("Your password has been updated. You are now signed in.");
    }
    setIsAuthSubmitting(false);
  };

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Unable to sign out of Supabase.", error);
      setAuthError("Unable to sign out. Please try again.");
    }
  };

  const applyActivity = useCallback(
    (parsedActivity: PersistedActivity, includePreferences = true) => {
      if (includePreferences) {
        if (parsedActivity.activeTab) setActiveTab(parsedActivity.activeTab);
        if (typeof parsedActivity.showDeletedTasks === "boolean") {
          setShowDeletedTasks(parsedActivity.showDeletedTasks);
        }
        if (typeof parsedActivity.isDarkMode === "boolean") {
          setIsDarkMode(parsedActivity.isDarkMode);
        }
      }
      if (Array.isArray(parsedActivity.taskList)) {
        setTaskList(
          parsedActivity.taskList.map((task) => {
            const priority = normalizePriority(task.priority);
            return {
              ...task,
              createdMonth: normalizeCreatedMonth(task.createdMonth),
              createdAt: normalizeCreatedAt(task.createdAt),
              priority,
              urgent: task.urgent || priority === "High",
            };
          }),
        );
      }
      if (Array.isArray(parsedActivity.completedList)) {
        setCompletedList(
          parsedActivity.completedList.map((task) => ({
            ...task,
            priority: normalizePriority(task.priority) ?? "Low",
            createdMonth: normalizeCreatedMonth(task.createdMonth),
            addedAt: normalizeCreatedAt(task.addedAt),
            completedAtExact: normalizeCreatedAt(task.completedAtExact),
            completedMonth: normalizeCompletedMonth(task.completedMonth),
            group: task.completedAtExact
              ? getCompletionGroup(task.completedAtExact)
              : task.group,
          })),
        );
      }
      if (Array.isArray(parsedActivity.deletedList)) {
        setDeletedList(
          parsedActivity.deletedList.filter((task) => {
            const deletedAt = new Date(task.deletedAt).getTime();
            return (
              !Number.isNaN(deletedAt) && Date.now() - deletedAt < 30 * 86400000
            );
          }),
        );
      }
    },
    [],
  );

  useEffect(() => {
    let isCancelled = false;
    if (!user) {
      return;
    }

    let savedActivity: string | null = null;
    try {
      savedActivity =
        window.localStorage.getItem(storageKey) ??
        window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      console.error("Unable to read local TverTask activity.", error);
    }
    let localActivity: PersistedActivity | null = null;

    if (savedActivity) {
      try {
        localActivity = JSON.parse(savedActivity) as PersistedActivity;
        // Restore persisted client state after hydration.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        applyActivity(localActivity);
      } catch (error) {
        console.error("Unable to restore saved TverTask activity.", error);
      }
    }

    const loadCloudActivity = async () => {
      let loadError = "";
      if (!supabase) {
        if (!isCancelled) setIsHydrated(true);
        return;
      }

      const { data, error } = await supabase
        .from("app_state")
        .select("state, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();

      if (isCancelled) return;

      if (error) {
        console.error("Unable to load TverTask activity from Supabase.", error);
        loadError =
          "Your saved tasks could not be loaded. They have not been overwritten. Check your connection and retry.";
        setActivityLoadError(
          loadError,
        );
      } else if (data?.state) {
        if (!isCloudActivity(data.state)) {
          loadError =
            "Your saved task data could not be verified, so it was not loaded or overwritten. Please retry or contact support.";
          setActivityLoadError(
            loadError,
          );
        } else {
          const localUpdatedAt = localActivity?.updatedAt
            ? new Date(localActivity.updatedAt)
            : null;
          const cloudUpdatedAt = new Date(data.updated_at);
          if (Number.isNaN(cloudUpdatedAt.getTime())) {
            loadError =
              "Your saved task data has an invalid sync time, so it was not loaded or overwritten. Please retry or contact support.";
            setActivityLoadError(loadError);
            return;
          }
          const localIsNewer =
            localActivity !== null &&
            localUpdatedAt !== null &&
            !Number.isNaN(localUpdatedAt.getTime()) &&
            localUpdatedAt.getTime() > cloudUpdatedAt.getTime();
          if (localIsNewer && !isCloudActivity(localActivity)) {
            loadError =
              "A newer local task copy could not be verified, so it was not uploaded or replaced. Please contact support.";
            setActivityLoadError(loadError);
            return;
          }
          const preferLocal =
            localIsNewer && isCloudActivity(localActivity);

          if (preferLocal && localActivity) {
            const { error: syncError } = await supabase
              .from("app_state")
              .upsert({
                id: user.id,
                user_id: user.id,
                state: {
                  taskList: localActivity.taskList ?? [],
                  completedList: localActivity.completedList ?? [],
                  deletedList: localActivity.deletedList ?? [],
                } satisfies CloudActivity,
                updated_at: localActivity.updatedAt,
              });
            if (syncError) {
              console.error(
                "Unable to restore the newer local TverTask activity to Supabase.",
                syncError,
              );
              loadError =
                "A newer local copy of your tasks could not be synced. It is still saved on this device. Check your connection and retry.";
              setActivityLoadError(
                loadError,
              );
            }
          } else {
            skipCloudSaveRef.current = true;
            applyActivity(data.state, false);
          }
        }
      } else if (localActivity && isCloudActivity(localActivity)) {
        const { error: migrationError } = await supabase
          .from("app_state")
          .upsert({
            id: user.id,
            user_id: user.id,
            state: {
              taskList: localActivity.taskList ?? [],
              completedList: localActivity.completedList ?? [],
              deletedList: localActivity.deletedList ?? [],
            } satisfies CloudActivity,
            updated_at: new Date().toISOString(),
          });
        if (migrationError) {
          console.error(
            "Unable to migrate local TverTask activity to Supabase.",
            migrationError,
          );
          loadError =
            "Your saved tasks could not be synced. They are still saved on this device. Check your connection and retry.";
          setActivityLoadError(
            loadError,
          );
        }
      } else if (localActivity) {
        loadError =
          "Your local task data could not be verified, so it was not uploaded or overwritten. Please contact support.";
        setActivityLoadError(loadError);
      }

      if (loadError) return;
      setIsCloudLoaded(true);
      setIsHydrated(true);
      setLoadedActivitySession(authSessionVersion);
    };

    void loadCloudActivity();

    const channel = supabase
      ?.channel(`tvertask-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "app_state",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const state =
            payload.new &&
            typeof payload.new === "object" &&
            "state" in payload.new
              ? (payload.new as { state?: unknown }).state
              : null;
          if (!state || isCancelled) return;
          if (!isCloudActivity(state)) {
            setActivityLoadError(
              "A task sync update could not be verified. Your current data was not replaced. Please reload your tasks.",
            );
            setIsCloudLoaded(false);
            return;
          }
          skipCloudSaveRef.current = true;
          applyActivity(state, false);
        },
      )
      .subscribe();

    return () => {
      isCancelled = true;
      if (channel) void supabase?.removeChannel(channel);
    };
  }, [
    activityLoadAttempt,
    applyActivity,
    authSessionVersion,
    storageKey,
    user,
  ]);

  useEffect(() => {
    if (!isActivityBackupsOpen || !user || !supabase) return;

    let isCancelled = false;
    void supabase
      .from("app_state_history")
      .select("id, state, state_updated_at, backed_up_at", { count: "exact" })
      .eq("user_id", user.id)
      .order("backed_up_at", { ascending: false })
      .order("id", { ascending: false })
      .range(
        activityBackupsPage * ACTIVITY_BACKUPS_PAGE_SIZE,
        (activityBackupsPage + 1) * ACTIVITY_BACKUPS_PAGE_SIZE - 1,
      )
      .then(({ data, error, count }) => {
        if (isCancelled) return;
        if (error) {
          console.error("Unable to load TverTask task backups.", error);
          setActivityBackups([]);
          setActivityBackupsError(
            "Unable to load cloud backups. Make sure the backup SQL setup has been applied in Supabase, then retry.",
          );
          setIsActivityBackupsLoading(false);
          return;
        }

        const backups = (data ?? []).filter(
          (backup): backup is ActivityBackup =>
            isCloudActivity(backup.state) &&
            typeof backup.state_updated_at === "string" &&
            typeof backup.backed_up_at === "string",
        );
        if (backups.length !== (data ?? []).length) {
          setActivityBackups([]);
          setActivityBackupsError(
            "Some backup records could not be verified and were not shown. Contact support before restoring.",
          );
          setIsActivityBackupsLoading(false);
          return;
        }

        setActivityBackups(backups);
        setActivityBackupsCount(count ?? 0);
        setActivityBackupsError("");
        setIsActivityBackupsLoading(false);
      }, (error: unknown) => {
        if (isCancelled) return;
        console.error("Unable to load TverTask task backups.", error);
        setActivityBackups([]);
        setActivityBackupsError(
          "Unable to load cloud backups. Check your connection and retry.",
        );
        setIsActivityBackupsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [
    activityBackupsPage,
    activityBackupsRefresh,
    isActivityBackupsOpen,
    user,
  ]);

  const restoreActivityBackup = async () => {
    if (!backupToRestore || !user || !supabase || isRestoringBackup) return;

    setIsRestoringBackup(true);
    setActivityBackupsError("");
    try {
      const { error } = await supabase
        .from("app_state")
        .upsert({
          id: user.id,
          user_id: user.id,
          state: backupToRestore.state,
          updated_at: new Date().toISOString(),
        });

      if (error) {
        console.error(
          "Unable to restore the selected TverTask backup.",
          error,
        );
        setActivityBackupsError(
          "The restore could not be confirmed. Check your current tasks and backup history before trying again.",
        );
        setIsRestoringBackup(false);
        return;
      }

      skipCloudSaveRef.current = true;
      applyActivity(backupToRestore.state, false);
      setBackupToRestore(null);
      setIsActivityBackupsOpen(false);
      setActivityBackupsError(
        "",
      );
    } catch (error) {
      console.error("Unable to restore the selected TverTask backup.", error);
      setActivityBackupsError(
        "The restore could not be confirmed. Check your current tasks and backup history before trying again.",
      );
    } finally {
      setIsRestoringBackup(false);
    }
  };

  useEffect(() => {
    if (
      !isHydrated ||
      !isCloudLoaded ||
      !user ||
      loadedActivitySession !== authSessionVersion
    ) {
      return;
    }

    const activity = {
      activeTab,
      showDeletedTasks,
      taskList,
      completedList,
      deletedList,
      isDarkMode,
      updatedAt: new Date().toISOString(),
    };
    const cloudActivity: CloudActivity = {
      taskList,
      completedList,
      deletedList,
    };

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(activity));
    } catch (error) {
      console.error("Unable to save TverTask activity.", error);
    }

    if (!supabase) return;
    if (skipCloudSaveRef.current) {
      skipCloudSaveRef.current = false;
      return;
    }

    cloudSaveQueueRef.current = cloudSaveQueueRef.current.then(
      async () => {
        try {
          const { error } = await supabase
            .from("app_state")
            .upsert({
              id: user.id,
              user_id: user.id,
              state: cloudActivity,
              updated_at: activity.updatedAt,
            });
          if (error) {
            console.error(
              "Unable to save TverTask activity to Supabase.",
              error,
            );
            setActivitySaveError(
              "Changes are saved on this device but could not sync to your account. Check your connection.",
            );
          } else {
            setActivitySaveError("");
          }
        } catch (error) {
          console.error("Unable to save TverTask activity to Supabase.", error);
          setActivitySaveError(
            "Changes are saved on this device but could not sync to your account. Check your connection.",
          );
        }
      },
    );
  }, [
    activeTab,
    completedList,
    deletedList,
    isCloudLoaded,
    isDarkMode,
    isHydrated,
    authSessionVersion,
    loadedActivitySession,
    showDeletedTasks,
    taskList,
    storageKey,
    user,
  ]);

  useEffect(() => {
    const refreshCurrentTime = () => setCurrentTime(new Date());
    const timer = window.setInterval(refreshCurrentTime, 60000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refreshCurrentTime();
    };

    window.addEventListener("focus", refreshCurrentTime);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshCurrentTime);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    const completionTimers = completionTimersRef.current;
    return () => {
      completionTimers.forEach((timer) => window.clearTimeout(timer));
      completionTimers.clear();
    };
  }, []);

  useEffect(() => {
    if (openTaskMenuId === null) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        taskMenuRef.current &&
        !taskMenuRef.current.contains(event.target as Node)
      ) {
        setOpenTaskMenuId(null);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [openTaskMenuId]);

  useEffect(() => {
    if (!isNotificationsOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target as Node)
      ) {
        setIsNotificationsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isNotificationsOpen]);

  useEffect(() => {
    if (!isProfileOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setIsProfileOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isProfileOpen]);

  const filteredTasks = useMemo(() => {
    const lowerQuery = newTaskSearch.trim().toLowerCase();

    return taskList
      .filter((task) => {
        const matchesFilter =
          activeFilter === "All" || task.category === activeFilter;
        const searchableTask = [
          task.title,
          task.category,
          task.priority,
          task.date,
          formatDeadline(task.date),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const matchesSearch =
          !lowerQuery || searchableTask.includes(lowerQuery);
        return matchesFilter && matchesSearch;
      })
      .sort((firstTask, secondTask) => {
        const sectionOrder: Record<string, number> = {
          Overdue: 0,
          Today: 1,
          Tomorrow: 2,
          Upcoming: 3,
        };
        const sectionDifference =
          sectionOrder[getTaskSectionLabel(firstTask, currentTime)] -
          sectionOrder[getTaskSectionLabel(secondTask, currentTime)];
        if (sectionDifference !== 0) return sectionDifference;

        const firstDeadline = firstTask.date
          ? getDeadlineDate(
              firstTask.date,
              firstTask.deadlineTime,
            )
          : null;
        const secondDeadline = secondTask.date
          ? getDeadlineDate(
              secondTask.date,
              secondTask.deadlineTime,
            )
          : null;

        if (firstDeadline === null && secondDeadline === null) return 0;
        if (firstDeadline === null) return 1;
        if (secondDeadline === null) return -1;

        const firstDay = getDeadlineDate(firstTask.date, "12:00");
        const secondDay = getDeadlineDate(secondTask.date, "12:00");
        if (firstDay && secondDay) {
          const dayDifference = getLocalDateKey(firstDay).localeCompare(
            getLocalDateKey(secondDay),
          );
          if (dayDifference !== 0) return dayDifference;
        }

        const priorityDifference =
          getTaskPrioritySortOrder(firstTask) -
          getTaskPrioritySortOrder(secondTask);
        if (priorityDifference !== 0) return priorityDifference;

        return firstDeadline.getTime() - secondDeadline.getTime();
      });
  }, [activeFilter, currentTime, newTaskSearch, taskList]);

  const taskSectionCounts = useMemo(() => {
    return filteredTasks.reduce<Record<string, number>>((counts, task) => {
      const sectionLabel = getTaskSectionLabel(task, currentTime);
      counts[sectionLabel] = (counts[sectionLabel] ?? 0) + 1;
      return counts;
    }, {});
  }, [currentTime, filteredTasks]);

  const groupedCompleted = useMemo(() => {
    const groups = new Map<string, CompletedTask[]>();

    const lowerQuery = doneSearch.trim().toLowerCase();

    completedList.forEach((item) => {
      const matchesFilter =
        doneFilter === "All" || item.category === doneFilter;
      const searchableTask = [
        item.title,
        item.category,
        item.priority,
        item.added,
        item.completedAt,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchesSearch = !lowerQuery || searchableTask.includes(lowerQuery);

      if (matchesFilter && matchesSearch) {
        const monthKey = getCompletedMonthKey(item);
        groups.set(monthKey, [...(groups.get(monthKey) ?? []), item]);
      }
    });

    return [...groups.entries()]
      .sort(([firstMonth], [secondMonth]) =>
        secondMonth.localeCompare(firstMonth),
      )
      .map(([monthKey, items]) => {
        const [year, month] = monthKey.split("-").map(Number);
        return {
          monthKey,
          label: new Date(year, month - 1, 1).toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          }),
          items,
        };
      });
  }, [completedList, doneFilter, doneSearch]);

  const handleComplete = (id: number) => {
    const task = taskList.find((item) => item.id === id);
    if (!task) return;

    setTaskList((previous) => previous.filter((item) => item.id !== id));
    const completedAtExact = new Date().toISOString();
    setCompletedList((previous) => [
      {
        id: Date.now(),
        title: task.title,
        category: task.category ?? "Work",
        priority: task.priority ?? "Low",
        added: "Added just now",
        addedAt: normalizeCreatedAt(task.createdAt),
        createdMonth: normalizeCreatedMonth(task.createdMonth),
        createdAt: normalizeCreatedAt(task.createdAt),
        completedAt: "Today, just now",
        completedAtExact,
        completedMonth: currentMonthKey(),
        elapsed: "Completed just now",
        group: getCompletionGroup(completedAtExact),
      },
      ...previous,
    ]);
  };

  const completeTaskWithCelebration = (id: number) => {
    handleComplete(id);
    setSwipingTask(null);
    const celebrationId = ++celebrationSequenceRef.current;
    setCelebrationIds((previous) => [...previous, celebrationId]);
    const timer = window.setTimeout(() => {
      setCelebrationIds((previous) =>
        previous.filter((currentId) => currentId !== celebrationId),
      );
      completionTimersRef.current.delete(celebrationId);
    }, 1700);
    completionTimersRef.current.set(celebrationId, timer);
  };

  const handleRestore = (id: number) => {
    const task = completedList.find((item) => item.id === id);
    if (!task) return;

    setCompletedList((previous) => previous.filter((item) => item.id !== id));
    setTaskList((previous) => [
      {
        id: Date.now(),
        title: task.title,
        category: task.category,
        priority: task.priority,
        createdMonth: normalizeCreatedMonth(task.createdMonth),
        createdAt: normalizeCreatedAt(task.createdAt),
        date: "Today",
        deadlineTime: undefined,
        urgent: task.priority === "High",
      },
      ...previous,
    ]);
  };

  const handleDelete = (id: number) => {
    const task = completedList.find((item) => item.id === id);
    if (!task) return;

    setCompletedList((previous) => previous.filter((item) => item.id !== id));
    setDeletedList((previous) => [
      {
        id: Date.now(),
        title: task.title,
        category: task.category,
        priority: task.priority,
        completedAt: task.completedAt ?? "Restored",
        deletedAt: new Date().toISOString(),
      },
      ...previous,
    ]);
  };

  const requestDoneActionConfirmation = (
    action: "restore" | "delete",
    taskId: number,
  ) => {
    setDoneActionConfirm({ action, taskId });
  };

  const confirmDoneAction = () => {
    if (!doneActionConfirm) return;

    if (doneActionConfirm.action === "restore") {
      handleRestore(doneActionConfirm.taskId);
    } else {
      handleDelete(doneActionConfirm.taskId);
    }
    setDoneActionConfirm(null);
  };

  const handleDeleteActive = (id: number) => {
    const task = taskList.find((item) => item.id === id);
    if (!task) return;

    setTaskList((previous) => previous.filter((item) => item.id !== id));
    setDeletedList((previous) => [
      {
        id: Date.now(),
        title: task.title,
        category: task.category,
        priority: task.priority,
        date: task.date,
        deadlineTime: task.deadlineTime,
        urgent: task.urgent,
        deletedAt: new Date().toISOString(),
      },
      ...previous,
    ]);
    setOpenTaskMenuId(null);
  };

  const handleRestoreDeleted = (id: number) => {
    const task = deletedList.find((item) => item.id === id);
    if (!task) return;

    setDeletedList((previous) => previous.filter((item) => item.id !== id));
    setSelectedDeletedIds((previous) =>
      previous.filter((selectedId) => selectedId !== id),
    );
    if (task.completedAt) {
      const completedAt = task.completedAt;
      setCompletedList((previous) => [
        {
          id: Date.now(),
          title: task.title,
          category: task.category ?? "Work",
          priority: task.priority ?? "Low",
          added: "Restored",
          addedAt: new Date().toISOString(),
          completedAt,
          completedAtExact: task.completedAt,
          elapsed: "Restored",
          group: "Earlier this week",
        },
        ...previous,
      ]);
    } else {
      setTaskList((previous) => [
        {
          id: Date.now(),
          title: task.title,
          category: task.category,
          priority: task.priority,
          date: task.date ?? "",
          deadlineTime: task.deadlineTime,
          urgent: task.urgent ?? false,
          createdMonth: currentMonthKey(),
          createdAt: new Date().toISOString(),
        },
        ...previous,
      ]);
    }
  };

  const resetTaskForm = () => {
    setQuickInput("");
    setNewTaskDeadline("");
    setNewTaskDeadlineTime("");
    setNewTaskType("");
    setNewTaskPriority("");
    setEditingTaskId(null);
    setIsAddFormOpen(false);
  };

  const handleEditTask = (task: Task) => {
    setEditingTaskId(task.id);
    setQuickInput(task.title);
    setNewTaskDeadline(task.date);
    setNewTaskDeadlineTime(task.deadlineTime ?? "");
    setNewTaskType(task.category ?? "none");
    setNewTaskPriority(task.priority ?? "none");
    setOpenTaskMenuId(null);
    setIsAddFormOpen(true);
  };

  const handleAddTask = () => {
    if (!quickInput.trim()) return;

    const deadline =
      newTaskDeadline ||
      (editingTaskId === null ? getTomorrowDateKey() : "");
    const newTask: Task = {
      id: editingTaskId ?? Date.now(),
      title: quickInput.trim(),
      category:
        newTaskType !== "" && newTaskType !== "none"
          ? newTaskType
          : undefined,
      priority:
        newTaskPriority !== "" && newTaskPriority !== "none"
          ? newTaskPriority
          : undefined,
      date: deadline,
      createdMonth:
        editingTaskId === null
          ? currentMonthKey()
          : normalizeCreatedMonth(
              taskList.find((task) => task.id === editingTaskId)?.createdMonth,
            ),
      createdAt:
        editingTaskId === null
          ? new Date().toISOString()
          : normalizeCreatedAt(
              taskList.find((task) => task.id === editingTaskId)?.createdAt,
            ),
      deadlineTime: newTaskDeadlineTime || undefined,
      urgent: newTaskPriority === "High",
    };

    setTaskList((previous) =>
      editingTaskId === null
        ? [newTask, ...previous]
        : previous.map((task) => (task.id === editingTaskId ? newTask : task)),
    );
    resetTaskForm();
  };

  const remaining = taskList.length;
  const retainedDeletedList = useMemo(
    () =>
      deletedList.filter(
        (task) =>
          currentTime.getTime() - new Date(task.deletedAt).getTime() <
          30 * 86400000,
      ),
    [currentTime, deletedList],
  );
  const selectedDeletedCount = selectedDeletedIds.filter((id) =>
    retainedDeletedList.some((task) => task.id === id),
  ).length;
  const allDeletedSelected =
    retainedDeletedList.length > 0 &&
    selectedDeletedCount === retainedDeletedList.length;
  const toggleAllDeletedTasks = () => {
    setSelectedDeletedIds(
      allDeletedSelected ? [] : retainedDeletedList.map((task) => task.id),
    );
    setIsDeleteAllConfirmOpen(false);
  };

  const closeDeletedTasks = () => {
    setShowDeletedTasks(false);
    setSelectedDeletedIds([]);
    setIsDeleteAllConfirmOpen(false);
  };

  const handleTabChange = (tab: "new-task" | "done" | "analytics") => {
    if (tab !== "analytics") {
      setSelectedCalendarDay(null);
    }
    setActiveTab(tab);
  };

  const toggleDeletedTask = (id: number) => {
    setSelectedDeletedIds((previous) =>
      previous.includes(id)
        ? previous.filter((selectedId) => selectedId !== id)
        : [...previous, id],
    );
    setIsDeleteAllConfirmOpen(false);
  };
  const overdueTasks = useMemo(() => {
    return taskList.filter((task) => {
      if (!task.date) return false;

      const deadline = getDeadlineDate(task.date, task.deadlineTime);
      return deadline !== null && deadline.getTime() < currentTime.getTime();
    });
  }, [currentTime, taskList]);
  const analytics = useMemo(() => {
    const selectedMonthKey = `${analyticsMonth.getFullYear()}-${String(analyticsMonth.getMonth() + 1).padStart(2, "0")}`;
    const completedInMonth = isFutureMonth(selectedMonthKey)
      ? []
      : completedList.filter(
          (task) => getCompletedMonthKey(task) === selectedMonthKey,
        );
    const getMonthCounts = (monthKey: string) => {
      if (isFutureMonth(monthKey)) {
        return { completed: 0, active: 0, tracked: 0, rate: 0 };
      }

      const completed = completedList.filter(
        (task) => getCompletedMonthKey(task) === monthKey,
      ).length;
      const active = taskList.filter(
        (task) => normalizeCreatedMonth(task.createdMonth) <= monthKey,
      ).length;
      const completedAfterMonth = completedList.filter(
        (task) =>
          normalizeCreatedMonth(task.createdMonth) <= monthKey &&
          getCompletedMonthKey(task) > monthKey,
      ).length;
      const tracked = Math.max(
        completed,
        completed + active + completedAfterMonth,
      );

      return {
        completed,
        active: tracked - completed,
        tracked,
        rate: tracked === 0 ? 0 : Math.round((completed / tracked) * 100),
      };
    };
    const selectedMonthCounts = getMonthCounts(selectedMonthKey);
    const currentMonthCounts = getMonthCounts(currentMonthKey());
    const categoryCounts = completedInMonth.reduce<Record<string, number>>(
      (counts, task) => {
        counts[task.category] = (counts[task.category] ?? 0) + 1;
        return counts;
      },
      {},
    );
    const monthlyCompletionCounts = getYearMonthKeys(analyticsYear).map((month) => {
      return { ...month, ...getMonthCounts(month.key) };
    });

    return {
      totalTrackedTasks: selectedMonthCounts.tracked,
      completionRate: selectedMonthCounts.rate,
      currentMonthCompletionRate: currentMonthCounts.rate,
      completedThisMonth: completedInMonth.length,
      activeThisMonth: selectedMonthCounts.active,
      completedToday: completedList.filter((task) => task.group === "Today")
        .length,
      categoryCounts,
      maxCategoryCount: Math.max(1, ...Object.values(categoryCounts)),
      monthlyCompletionCounts,
    };
  }, [analyticsMonth, analyticsYear, completedList, taskList]);

  const exportMonthlyReport = () => {
    const monthLabel = analyticsMonth.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    const monthKey = `${analyticsMonth.getFullYear()}-${String(analyticsMonth.getMonth() + 1).padStart(2, "0")}`;
    const completedTasks = completedList.filter(
      (task) => getCompletedMonthKey(task) === monthKey,
    );
    const document = new jsPDF();
    const pageWidth = document.internal.pageSize.getWidth();

    document.setFillColor(30, 34, 56);
    document.rect(0, 0, pageWidth, 42, "F");
    document.setTextColor(108, 248, 187);
    document.setFontSize(10);
    document.text("TVERTASK", 18, 15);
    document.setTextColor(255, 255, 255);
    document.setFontSize(22);
    document.text("Monthly cadence cleared", 18, 29);
    document.setTextColor(90, 99, 125);
    document.setFontSize(10);
    document.text(monthLabel, 18, 51);

    const metricCards = [
      ["Completion rate", `${analytics.completionRate}%`],
      ["Completed", String(analytics.completedThisMonth)],
      ["Active tasks", String(analytics.activeThisMonth)],
      ["Tracked tasks", String(analytics.totalTrackedTasks)],
    ];
    metricCards.forEach(([label, value], index) => {
      const x = 18 + (index % 2) * 88;
      const y = 62 + Math.floor(index / 2) * 27;
      document.setFillColor(244, 246, 249);
      document.roundedRect(x, y, 80, 21, 3, 3, "F");
      document.setTextColor(30, 34, 56);
      document.setFontSize(15);
      document.text(value, x + 6, y + 10);
      document.setTextColor(90, 99, 125);
      document.setFontSize(8);
      document.text(label, x + 6, y + 17);
    });

    let y = 124;
    document.setTextColor(30, 34, 56);
    document.setFontSize(14);
    document.text("Completed by category", 18, y);
    y += 10;
    Object.entries(analytics.categoryCounts).forEach(([category, count]) => {
      const percentage = Math.round(
        (count / Math.max(1, analytics.completedThisMonth)) * 100,
      );
      document.setTextColor(65, 70, 77);
      document.setFontSize(10);
      document.text(category, 18, y);
      document.text(`${percentage}%`, 178, y, { align: "right" });
      document.setFillColor(231, 234, 238);
      document.roundedRect(18, y + 3, 160, 3, 1.5, 1.5, "F");
      document.setFillColor(0, 108, 73);
      document.roundedRect(
        18,
        y + 3,
        Math.max(3, (160 * percentage) / 100),
        3,
        1.5,
        1.5,
        "F",
      );
      y += 13;
    });

    y += 7;
    document.setTextColor(30, 34, 56);
    document.setFontSize(14);
    document.text("Completed tasks", 18, y);
    y += 10;
    completedTasks.forEach((task) => {
      document.setTextColor(65, 70, 77);
      document.setFontSize(10);
      document.text(`• ${task.title}`, 20, y);
      y += 7;
      if (y > 275) {
        document.addPage();
        y = 20;
      }
    });

    document.setTextColor(120, 126, 140);
    document.setFontSize(8);
    document.text("Generated by TverTask", 18, 288);
    document.save(`tvertask-${monthKey}.pdf`);
  };
  const currentMonthCalendar = useMemo(() => {
    const year = analyticsMonth.getFullYear();
    const month = analyticsMonth.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
    const completedTasksThisMonth = isFutureMonth(monthKey)
      ? []
      : completedList.filter((task) => getCompletedMonthKey(task) === monthKey);
    const completedTasksByDate = completedTasksThisMonth.reduce<
      Record<string, string[]>
    >((tasksByDate, task) => {
      if (!task.completedAtExact) return tasksByDate;
      const completedAt = new Date(task.completedAtExact);
      const dateKey = getLocalDateKey(completedAt);
      tasksByDate[dateKey] = [...(tasksByDate[dateKey] ?? []), task.title];
      return tasksByDate;
    }, {});
    const totalTasksThisMonth = analytics.totalTrackedTasks;

    return {
      label: analyticsMonth.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
      completedTaskCount: completedTasksThisMonth.length,
      totalTaskCount: totalTasksThisMonth,
      completedDayCount: Object.keys(completedTasksByDate).length,
      days: [
        ...Array.from({ length: firstDayOffset }, () => null),
        ...Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1;
          const date = new Date(year, month, day);
          const key = getLocalDateKey(date);
          return {
            day,
            key,
            completed: Boolean(completedTasksByDate[key]),
            taskTitles: completedTasksByDate[key] ?? [],
          };
        }),
      ],
    };
  }, [analytics.totalTrackedTasks, analyticsMonth, completedList]);
  const selectedCalendarTasks = selectedCalendarDay
    ? (currentMonthCalendar.days.find((day) => day?.key === selectedCalendarDay)
        ?.taskTitles ?? [])
    : [];
  const focusProgress = analytics.currentMonthCompletionRate;
  const taskCalendar = useMemo(() => {
    const year = taskCalendarMonth.getFullYear();
    const month = taskCalendarMonth.getMonth();
    const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const tasksByDate = taskList.reduce<Record<string, number>>(
      (counts, task) => {
        let dateKey = task.date;
        if (
          task.date === "Today" ||
          task.date === "Tomorrow" ||
          task.date === "Yesterday"
        ) {
          const relativeDate = new Date(currentTime);
          const dayOffset =
            task.date === "Tomorrow" ? 1 : task.date === "Yesterday" ? -1 : 0;
          relativeDate.setDate(relativeDate.getDate() + dayOffset);
          dateKey = getLocalDateKey(relativeDate);
        }

        if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
          counts[dateKey] = (counts[dateKey] ?? 0) + 1;
        }
        return counts;
      },
      {},
    );
    const weekStart = new Date(
      currentTime.getFullYear(),
      currentTime.getMonth(),
      currentTime.getDate(),
    );
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    const todayKey = getLocalDateKey(currentTime);
    const weekDays = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + index);
      const key = getLocalDateKey(date);

      return {
        day: date.getDate(),
        key,
        weekday: date.toLocaleDateString("en-US", { weekday: "narrow" }),
        label: date.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
        }),
        taskCount: tasksByDate[key] ?? 0,
        isToday: key === todayKey,
      };
    });

    return {
      label: taskCalendarMonth.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
      weekDays,
      days: [
        ...Array.from({ length: firstDayOffset }, () => null),
        ...Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1;
          const date = new Date(year, month, day);
          const key = getLocalDateKey(date);
          return {
            day,
            key,
            taskCount: tasksByDate[key] ?? 0,
            isToday: key === getLocalDateKey(currentTime),
          };
        }),
      ],
    };
  }, [currentTime, taskCalendarMonth, taskList]);
  if (
    !authReady ||
    (user &&
      !isPasswordRecovery &&
      (!isCloudLoaded || loadedActivitySession !== authSessionVersion))
  ) {
    return (
      <main
        data-theme-loading="true"
        className={[
          "flex min-h-screen items-center justify-center px-5",
          isDarkMode ? "bg-[#101426]" : "bg-[#eff2f5]",
        ].join(" ")}
      >
        <div
          className={[
            "w-full max-w-sm rounded-2xl p-6 text-center shadow-sm",
            isDarkMode ? "bg-[#1e2238]" : "bg-[#fafafc]",
          ].join(" ")}
        >
          <h1
            className={[
              "text-xl font-semibold",
              isDarkMode ? "text-white" : "text-[#2d3135]",
            ].join(" ")}
          >
            {activityLoadError ? "Unable to load your tasks" : "Loading your account..."}
          </h1>
          {activityLoadError ? (
            <>
              <p
                role="alert"
                className={[
                  "mt-3 text-sm leading-relaxed",
                  isDarkMode ? "text-[#fca5a5]" : "text-[#ba1a1a]",
                ].join(" ")}
              >
                {activityLoadError}
              </p>
              <button
                type="button"
                onClick={() => {
                  setActivityLoadError("");
                  setActivityLoadAttempt((attempt) => attempt + 1);
                }}
                className={[
                  "mt-5 w-full rounded-lg px-4 py-2.5 text-sm font-semibold",
                  isDarkMode
                    ? "bg-[#6cf8bb] text-[#1e2238]"
                    : "bg-[#006c49] text-white",
                ].join(" ")}
              >
                Retry
              </button>
            </>
          ) : authReady && user ? (
            <p
              className={[
                "mt-2 text-sm",
                isDarkMode ? "text-[#c2c5e2]" : "text-[#77767e]",
              ].join(" ")}
            >
              Syncing your saved tasks securely.
            </p>
          ) : null}
        </div>
      </main>
    );
  }

  if (!supabase) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#eff2f5] px-5">
        <div className="w-full max-w-sm rounded-2xl bg-[#fafafc] p-6 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-[#2d3135]">
            Supabase is not configured
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#77767e]">
            Add the Supabase environment variables and restart the app.
          </p>
        </div>
      </main>
    );
  }

  if (isPasswordRecovery && user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#eff2f5] px-5">
        <form
          onSubmit={updatePassword}
          className="w-full max-w-sm rounded-2xl bg-[#fafafc] p-6 shadow-sm"
        >
          <div className="text-center">
            <Image
              alt="TverTask App Logo"
              className="mx-auto h-16 w-16 rounded-full object-cover"
              src="/New-logo.png"
              width={64}
              height={64}
            />
            <h1 className="mt-3 text-2xl font-semibold text-[#2d3135]">
              Reset your password
            </h1>
            <p className="mt-1 text-sm text-[#77767e]">
              Choose a new password for your account.
            </p>
          </div>
          <label
            className="mt-6 block text-sm font-semibold text-[#46464d]"
            htmlFor="new-password"
          >
            New password
          </label>
          <div className="relative mt-1.5">
            <input
              id="new-password"
              required
              minLength={6}
              type={showNewPassword ? "text" : "password"}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="w-full rounded-lg border border-[#d8dce0] py-2.5 pl-3 pr-10 text-sm outline-none focus:border-[#006c49]"
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowNewPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-[#77767e] hover:text-[#2d3135]"
              aria-label={showNewPassword ? "Hide new password" : "Show new password"}
            >
              {showNewPassword ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </button>
          </div>
          <label
            className="mt-4 block text-sm font-semibold text-[#46464d]"
            htmlFor="confirm-new-password"
          >
            Confirm new password
          </label>
          <div className="relative mt-1.5">
            <input
              id="confirm-new-password"
              required
              minLength={6}
              type={showConfirmNewPassword ? "text" : "password"}
              value={confirmNewPassword}
              onChange={(event) => setConfirmNewPassword(event.target.value)}
              className="w-full rounded-lg border border-[#d8dce0] py-2.5 pl-3 pr-10 text-sm outline-none focus:border-[#006c49]"
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowConfirmNewPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-[#77767e] hover:text-[#2d3135]"
              aria-label={
                showConfirmNewPassword
                  ? "Hide confirmed password"
                  : "Show confirmed password"
              }
            >
              {showConfirmNewPassword ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </button>
          </div>
          {authError && (
            <p className="mt-3 text-sm text-[#ba1a1a]">{authError}</p>
          )}
          {authMessage && (
            <p className="mt-3 text-sm text-[#006c49]">{authMessage}</p>
          )}
          <button
            type="submit"
            disabled={isAuthSubmitting}
            className="mt-5 w-full rounded-lg bg-[#006c49] px-4 py-2.5 text-sm font-semibold text-white transition-opacity disabled:cursor-wait disabled:opacity-60"
          >
            {isAuthSubmitting ? "Updating..." : "Update password"}
          </button>
        </form>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#eff2f5] px-5">
        <form
          onSubmit={submitAuth}
          className="w-full max-w-sm rounded-2xl bg-[#fafafc] p-6 shadow-sm"
        >
          <div className="text-center">
            <Image
              alt="TverTask App Logo"
              className="mx-auto h-16 w-16 rounded-full object-cover"
              src="/New-logo.png"
              width={64}
              height={64}
            />
            <h1 className="mt-3 text-2xl font-semibold text-[#2d3135]">
              Welcome to TverTask
            </h1>
            <p className="mt-1 text-sm text-[#77767e]">
              {authMode === "sign-in"
                ? "Sign in to access your tasks."
                : "Create your private task account."}
            </p>
          </div>
          <label
            className="mt-6 block text-sm font-semibold text-[#46464d]"
            htmlFor="auth-email"
          >
            Email
          </label>
          <input
            id="auth-email"
            required
            type="email"
            value={authEmail}
            onChange={(event) => setAuthEmail(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#d8dce0] px-3 py-2.5 text-sm outline-none focus:border-[#006c49]"
            autoComplete="email"
          />
          <div className="mt-4 flex items-center justify-between">
            <label
              className="block text-sm font-semibold text-[#46464d]"
              htmlFor="auth-password"
            >
              Password
            </label>
            {authMode === "sign-in" && (
              <button
                type="button"
                disabled={isAuthSubmitting}
                onClick={() => void requestPasswordReset()}
                className="text-[14px] font-medium text-[#006c49] hover:underline disabled:opacity-60"
                style={{ fontSize: "14px" }}
              >
                Forgot your password?
              </button>
            )}
          </div>
          <div className="relative mt-1.5">
            <input
              id="auth-password"
              required
              minLength={6}
              type={showPassword ? "text" : "password"}
              value={authPassword}
              onChange={(event) => setAuthPassword(event.target.value)}
              className="w-full rounded-lg border border-[#d8dce0] py-2.5 pl-3 pr-10 text-sm outline-none focus:border-[#006c49]"
              autoComplete={
                authMode === "sign-in" ? "current-password" : "new-password"
              }
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-[#77767e] hover:text-[#2d3135]"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </button>
          </div>
          {authError && (
            <p className="mt-3 text-sm text-[#ba1a1a]">{authError}</p>
          )}
          {authMessage && (
            <p className="mt-3 text-sm text-[#006c49]">{authMessage}</p>
          )}
          <button
            type="submit"
            disabled={isAuthSubmitting}
            className="mt-5 w-full rounded-lg bg-[#006c49] px-4 py-2.5 text-sm font-semibold text-white transition-opacity disabled:cursor-wait disabled:opacity-60"
          >
            {isAuthSubmitting
              ? "Please wait..."
              : authMode === "sign-in"
                ? "Sign in"
                : "Create account"}
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode((mode) =>
                mode === "sign-in" ? "sign-up" : "sign-in",
              );
              setAuthError("");
              setAuthMessage("");
            }}
            className="mt-4 w-full text-center text-[14px] font-semibold text-[#006c49]"
            style={{ fontSize: "14px" }}
          >
            {authMode === "sign-in"
              ? "Create a new account"
              : "I already have an account"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <div
      className={
        isDarkMode
          ? "app-dark min-h-screen bg-[#101426] text-[#f4f7ff]"
          : "app-light min-h-screen bg-[#eff2f5] text-[#2d3135]"
      }
    >
      {activitySaveError && (
        <div
          role="alert"
          className="fixed inset-x-4 top-20 z-[60] mx-auto max-w-[440px] rounded-lg bg-[#fff1f0] px-4 py-3 text-sm text-[#ba1a1a] shadow-lg"
        >
          {activitySaveError}
        </div>
      )}
      <header
        className={[
          "fixed inset-x-0 top-0 z-50 border-b backdrop-blur-xl",
          isDarkMode
            ? "border-[#39415e] bg-[#101426]/90"
            : "border-black/5 bg-[#eff2f5]/80",
        ].join(" ")}
      >
        <div className="mx-auto flex h-16 max-w-[480px] items-center justify-between px-5">
          <div className="flex items-center gap-3">
            <Image
              alt="TverTask App Logo"
              className="h-11 w-11 rounded-full object-cover"
              src="/New-logo.png"
              width={44}
              height={44}
            />
            <h1 className="text-[18px] font-semibold tracking-[-0.01em] text-[#2d3135]">
              TverTask
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <div ref={notificationRef} className="relative">
              <button
                type="button"
                aria-label={`Notifications${overdueTasks.length ? `, ${overdueTasks.length} overdue` : ""}`}
                aria-expanded={isNotificationsOpen}
                onClick={() => setIsNotificationsOpen((open) => !open)}
                className={[
                  "notification-trigger relative flex h-11 w-11 items-center justify-center rounded-full border transition-all hover:scale-105",
                  isDarkMode
                    ? "border-[#39415e] bg-[#1e2238] text-[#6cf8bb] hover:bg-[#282e47]"
                    : "border-[#c7cbd0] bg-[#fafafc] text-[#2d3135] hover:bg-[#f2f4f6]",
                ].join(" ")}
              >
                <Bell className="h-5 w-5" />
                {overdueTasks.length > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ba1a1a] px-1 text-[9px] font-bold text-white">
                    {overdueTasks.length > 9 ? "9+" : overdueTasks.length}
                  </span>
                )}
              </button>
              {isNotificationsOpen && (
                <div
                  className={[
                    "notification-popover absolute right-0 top-11 z-40 w-64 rounded-xl border p-3 shadow-[0_10px_24px_rgba(25,28,30,0.14)]",
                    isDarkMode
                      ? "border-[#39415e] bg-[#1e2238]"
                      : "border-[#e6e8ea] bg-[#fafafc]",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between">
                    <h2 className="notification-heading text-[13px] font-semibold text-[#2d3135]">
                      Notifications
                    </h2>
                    <span className="notification-overdue-count text-[10px] font-medium text-[#ba1a1a]">
                      {overdueTasks.length} overdue
                    </span>
                  </div>
                  {overdueTasks.length === 0 ? (
                    <p className="notification-empty mt-3 text-[12px] text-[#77767e]">
                      You have no missed deadlines.
                    </p>
                  ) : (
                    <div className="mt-2 flex max-h-56 flex-col gap-2 overflow-y-auto">
                      {overdueTasks.map((task) => (
                        <div
                          key={task.id}
                          className="notification-item rounded-lg bg-[#ffdad6]/40 p-2"
                        >
                          <p className="notification-task-title text-[12px] font-semibold leading-tight text-[#2d3135]">
                            {task.title}
                          </p>
                          <p className="notification-deadline mt-1 text-[10px] text-[#ba1a1a]">
                            Missed deadline: {formatDeadline(task.date)}
                            {task.deadlineTime
                              ? ` at ${formatDeadlineTime(task.deadlineTime)}`
                              : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div ref={profileRef} className="relative">
              <button
                type="button"
                aria-label="Open profile"
                aria-expanded={isProfileOpen}
                onClick={() => setIsProfileOpen((open) => !open)}
                className={[
                  "flex h-11 w-11 items-center justify-center rounded-full border transition-all hover:scale-105",
                  isDarkMode
                    ? "border-[#39415e] bg-[#1e2238] text-[#6cf8bb] hover:bg-[#282e47]"
                    : "border-[#c7cbd0] bg-[#fafafc] text-[#2d3135] hover:bg-[#f2f4f6]",
                ].join(" ")}
              >
                <CircleUserRound className="h-5 w-5" />
              </button>
              {isProfileOpen && (
                <div
                  className={[
                    "profile-popover absolute right-0 top-11 z-40 w-64 rounded-xl border p-3 shadow-[0_10px_24px_rgba(25,28,30,0.14)]",
                    isDarkMode
                      ? "border-[#39415e] bg-[#1e2238]"
                      : "border-[#e6e8ea] bg-[#fafafc]",
                  ].join(" ")}
                >
                  <div className="border-b border-[#e6e8ea] px-1 pb-3">
                    <h2 className="profile-heading text-[14px] font-semibold leading-5 text-[#2d3135]">
                      Profile
                    </h2>
                    <p className="profile-email mt-1 truncate text-[12px] leading-4 text-[#77767e]">
                      {user.email}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-1 py-3">
                    <div className="flex items-center gap-2">
                      {isDarkMode ? (
                        <Moon className="h-4 w-4 text-[#006c49]" />
                      ) : (
                        <Sun className="h-4 w-4 text-[#006c49]" />
                      )}
                      <span className="profile-mode-label profile-option-label text-[13px] font-medium leading-5 text-[#46464d]">
                        {isDarkMode ? "Dark mode" : "Light mode"}
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isDarkMode}
                      aria-label={
                        isDarkMode
                          ? "Switch to light mode"
                          : "Switch to dark mode"
                      }
                      onClick={() => setIsDarkMode((darkMode) => !darkMode)}
                      className={[
                        "relative h-6 w-11 rounded-full p-0.5 transition-colors",
                        isDarkMode ? "bg-[#006c49]" : "bg-[#c7cbd0]",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "block h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                          isDarkMode ? "translate-x-5" : "translate-x-0",
                        ].join(" ")}
                      />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      setActivityBackupsError("");
                      setIsActivityBackupsLoading(true);
                      setActivityBackupsPage(0);
                      setIsActivityBackupsOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-1 py-2.5 text-left text-[#46464d] transition-colors hover:bg-[#f2f4f6]"
                  >
                    <History className="h-4 w-4 text-[#006c49]" />
                    <span className="text-[13px] font-medium leading-5">
                      Task backup history
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      setIsSignOutConfirmOpen(true);
                    }}
                    className="profile-sign-out flex w-full items-center gap-2 rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-[#ffdad6]/40"
                  >
                    <LogOut className="h-4 w-4 text-[#ba1a1a]" />
                    <span className="profile-option-label text-[13px] font-medium leading-5 text-[#ba1a1a]">
                      Sign out
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {isSignOutConfirmOpen && (
        <div
          className="modal-backdrop fixed inset-0 z-[90] flex items-center justify-center bg-[#2d3135]/35 px-5"
          onClick={() => setIsSignOutConfirmOpen(false)}
          role="presentation"
        >
          <div
            className="w-full max-w-[320px] rounded-xl bg-[#fafafc] p-5 shadow-[0_16px_40px_rgba(25,28,30,0.2)]"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[15px] font-semibold text-[#2d3135]">
              Are you sure you want to sign out?
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-[#77767e]">
              You will need to sign in again to access your tasks.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsSignOutConfirmOpen(false)}
                className="rounded-md px-3 py-2 text-[11px] font-semibold text-[#46464d] hover:bg-[#eceef0]"
              >
                No
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSignOutConfirmOpen(false);
                  void signOut();
                }}
                className="rounded-md bg-[#ba1a1a] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#9b1515]"
              >
                Yes, sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {isActivityBackupsOpen && (
        <div
          className="modal-backdrop fixed inset-0 z-[90] flex items-center justify-center bg-[#2d3135]/45 px-4 py-6"
          onClick={() => {
            setIsActivityBackupsOpen(false);
            setBackupToRestore(null);
          }}
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-backups-title"
            className={[
              "flex max-h-full w-full max-w-[440px] flex-col overflow-hidden rounded-xl p-4 shadow-[0_16px_40px_rgba(25,28,30,0.2)]",
              isDarkMode ? "bg-[#1e2238] text-white" : "bg-[#fafafc] text-[#2d3135]",
            ].join(" ")}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="task-backups-title"
                  className="text-[17px] font-semibold"
                >
                  Task backup history
                </h2>
                <p className="mt-1 text-[12px] text-[#77767e]">
                  Cloud snapshots are kept indefinitely. Restoring a snapshot
                  first backs up your current tasks.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close task backup history"
                onClick={() => {
                  setIsActivityBackupsOpen(false);
                  setBackupToRestore(null);
                }}
                className="rounded-full p-1 text-[#77767e] hover:bg-[#f2f4f6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activityBackupsError && (
              <div
                role="alert"
                className="mt-3 rounded-lg bg-[#ffdad6]/60 p-3 text-[12px] text-[#ba1a1a]"
              >
                {activityBackupsError}
                <button
                  type="button"
                  onClick={() => {
                    setActivityBackupsError("");
                    setIsActivityBackupsLoading(true);
                    setActivityBackupsRefresh((refresh) => refresh + 1);
                  }}
                  className="ml-2 font-semibold underline"
                >
                  Retry
                </button>
              </div>
            )}

            {backupToRestore && (
              <div className="mt-3 rounded-lg border border-[#d8dce0] p-3">
                <p className="text-[13px] font-semibold">
                  Restore this snapshot?
                </p>
                <p className="mt-1 text-[12px] text-[#77767e]">
                  This replaces your current task lists with the selected
                  snapshot. Your current cloud data will be backed up first.
                </p>
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={isRestoringBackup}
                    onClick={() => setBackupToRestore(null)}
                    className="rounded-md px-3 py-2 text-[11px] font-semibold text-[#46464d] hover:bg-[#f2f4f6] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isRestoringBackup}
                    onClick={() => void restoreActivityBackup()}
                    className="rounded-md bg-[#006c49] px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-50"
                  >
                    {isRestoringBackup ? "Restoring..." : "Restore snapshot"}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
              {isActivityBackupsLoading ? (
                <p className="py-8 text-center text-[13px] text-[#77767e]">
                  Loading backups...
                </p>
              ) : activityBackups.length === 0 && !activityBackupsError ? (
                <p className="py-8 text-center text-[13px] text-[#77767e]">
                  No cloud snapshots yet. A snapshot is created automatically
                  before the next task-data change.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {activityBackups.map((backup) => (
                    <div
                      key={backup.id}
                      className={[
                        "flex items-center justify-between gap-3 rounded-lg p-3",
                        isDarkMode ? "bg-[#282e47]" : "bg-[#f2f4f6]",
                      ].join(" ")}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold">
                          {new Date(backup.backed_up_at).toLocaleString()}
                        </p>
                        <p className="mt-1 text-[11px] text-[#77767e]">
                          {backup.state.taskList.length} active,{" "}
                          {backup.state.completedList.length} completed,{" "}
                          {backup.state.deletedList.length} deleted
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isRestoringBackup}
                        onClick={() => setBackupToRestore(backup)}
                        className="shrink-0 rounded-md border border-[#c7cbd0] px-2.5 py-1.5 text-[11px] font-semibold text-[#006c49] disabled:opacity-50"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {activityBackupsCount > ACTIVITY_BACKUPS_PAGE_SIZE && (
              <div className="mt-3 flex items-center justify-between border-t border-[#d8dce0] pt-3">
                <button
                  type="button"
                  disabled={activityBackupsPage === 0 || isActivityBackupsLoading}
                  onClick={() => {
                    setIsActivityBackupsLoading(true);
                    setActivityBackupsPage((page) => page - 1);
                  }}
                  className="rounded-md px-3 py-2 text-[11px] font-semibold text-[#006c49] disabled:opacity-40"
                >
                  Newer
                </button>
                <span className="text-[11px] text-[#77767e]">
                  Page {activityBackupsPage + 1} of{" "}
                  {Math.ceil(activityBackupsCount / ACTIVITY_BACKUPS_PAGE_SIZE)}
                </span>
                <button
                  type="button"
                  disabled={
                    (activityBackupsPage + 1) * ACTIVITY_BACKUPS_PAGE_SIZE >=
                      activityBackupsCount || isActivityBackupsLoading
                  }
                  onClick={() => {
                    setIsActivityBackupsLoading(true);
                    setActivityBackupsPage((page) => page + 1);
                  }}
                  className="rounded-md px-3 py-2 text-[11px] font-semibold text-[#006c49] disabled:opacity-40"
                >
                  Older
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      <main className="mx-auto flex min-h-screen w-full max-w-[480px] flex-col bg-[#eff2f5] px-5 pb-32 pt-20">
        {showDeletedTasks &&
          (activeTab === "done" || activeTab === "analytics") && (
            <div className="recently-deleted-page fixed inset-0 z-[60] overflow-y-auto bg-[#eff2f5] px-4 pb-28 pt-4">
              <div className="mx-auto flex w-full max-w-[480px] flex-col gap-3">
                <button
                  type="button"
                  onClick={closeDeletedTasks}
                  className="recently-deleted-back flex w-fit items-center gap-1 rounded-md px-1.5 py-1 text-[12px] font-semibold text-[#46464d] hover:bg-[#eceef0]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Back to {activeTab === "analytics" ? "Analytics" : "Done"}
                </button>
                <div className="recently-deleted-card rounded-xl bg-[#fafafc] p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h2 className="recently-deleted-title text-[18px] font-semibold text-[#2d3135]">
                        Recently deleted
                      </h2>
                      <p className="recently-deleted-count mt-1 text-[11px] font-medium text-[#46464d]">
                        {retainedDeletedList.length}{" "}
                        {retainedDeletedList.length === 1 ? "task" : "tasks"} -
                        {" "}Tasks are permanently deleted after 30 days.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={toggleAllDeletedTasks}
                      disabled={retainedDeletedList.length === 0}
                      className="recently-deleted-select-all mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md border border-[#d8dce0] px-2 py-1.5 text-[10px] font-semibold text-[#46464d] hover:bg-[#f2f4f6] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {allDeletedSelected ? "Unselect all" : "Select all"}
                    </button>
                  </div>
                  {retainedDeletedList.length === 0 ? (
                    <p className="mt-5 text-center text-[12px] text-[#77767e]">
                      No recently deleted tasks.
                    </p>
                  ) : (
                    <div className="mt-4 flex flex-col gap-2">
                      {retainedDeletedList.map((task) => {
                        const daysLeft = Math.max(
                          0,
                          30 -
                            Math.ceil(
                              (currentTime.getTime() -
                                new Date(task.deletedAt).getTime()) /
                                86400000,
                            ),
                        );
                        return (
                          <div
                            key={task.id}
                            className="recently-deleted-item flex items-center gap-2 rounded-lg bg-[#f2f4f6] p-2.5"
                          >
                            <button
                              type="button"
                              role="checkbox"
                              aria-label={`Select ${task.title}`}
                              aria-checked={selectedDeletedIds.includes(
                                task.id,
                              )}
                              onClick={() => toggleDeletedTask(task.id)}
                              className={[
                                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                                selectedDeletedIds.includes(task.id)
                                  ? isDarkMode
                                    ? "border-[#6cf8bb] bg-[#6cf8bb] text-[#1e2238]"
                                    : "border-[#006c49] bg-[#006c49] text-white"
                                  : "border-[#c7cbd0] bg-[#fafafc] text-transparent hover:border-[#006c49] hover:bg-[#6cf8bb]/30",
                              ].join(" ")}
                            >
                              <Check className="h-3 w-3" />
                            </button>
                            <div className="min-w-0 flex-1">
                              <p className="recently-deleted-task-title break-words text-[12px] font-semibold leading-snug text-[#2d3135]">
                                {task.title}
                              </p>
                              <p
                                className={[
                                  "mt-1 text-[9px]",
                                  daysLeft <= 7
                                    ? "recently-deleted-expiry-warning text-[#ba1a1a]"
                                    : "text-[#77767e]",
                                ].join(" ")}
                              >
                                Permanently deleted in {daysLeft} day
                                {daysLeft === 1 ? "" : "s"}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRestoreDeleted(task.id)}
                              className="recently-deleted-restore ml-auto shrink-0 rounded-md bg-[#006c49] px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-[#005236]"
                            >
                              Restore
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              {selectedDeletedCount > 0 && (
                <div className="fixed bottom-4 left-4 right-4 z-[70] mx-auto flex w-auto max-w-[448px] items-center justify-between gap-3 rounded-xl border border-[#e6e8ea] bg-[#fafafc]/95 p-3 shadow-[0_10px_28px_rgba(25,28,30,0.16)] backdrop-blur">
                  <span className="text-[11px] font-semibold text-[#2d3135]">
                    {selectedDeletedCount} selected
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsDeleteAllConfirmOpen(true)}
                    className="destructive-delete-button inline-flex items-center gap-1 rounded-md bg-[#ba1a1a] px-3 py-2 text-[10px] font-semibold text-white hover:bg-[#9b1515]"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete selected
                  </button>
                </div>
              )}
              {isDeleteAllConfirmOpen && selectedDeletedCount > 0 && (
                <div className="modal-backdrop fixed inset-0 z-[80] flex items-center justify-center bg-[#2d3135]/35 px-5">
                  <div className="w-full max-w-[340px] rounded-xl bg-[#fafafc] p-5 shadow-[0_16px_40px_rgba(25,28,30,0.2)]">
                    <p className="text-[15px] font-semibold text-[#2d3135]">
                      Are you sure you want to delete {selectedDeletedCount}{" "}
                      task
                      {selectedDeletedCount === 1 ? "" : "s"}?
                    </p>
                    <p className="mt-2 text-[12px] leading-relaxed text-[#77767e]">
                      This action permanently removes the selected tasks and
                      cannot be undone.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsDeleteAllConfirmOpen(false)}
                        className="rounded-md px-3 py-2 text-[11px] font-semibold text-[#46464d] hover:bg-[#eceef0]"
                      >
                        No
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const selectedIds = new Set(selectedDeletedIds);
                          setDeletedList((previous) =>
                            previous.filter(
                              (task) => !selectedIds.has(task.id),
                            ),
                          );
                          setSelectedDeletedIds([]);
                          setIsDeleteAllConfirmOpen(false);
                        }}
                        className="destructive-delete-button rounded-md bg-[#ba1a1a] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#9b1515]"
                      >
                        Yes, delete selected
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        {doneActionConfirm && (
          <div
            className="modal-backdrop fixed inset-0 z-[80] flex items-center justify-center bg-[#2d3135]/35 px-5"
            onClick={() => setDoneActionConfirm(null)}
            role="presentation"
          >
            <div
              className="w-full max-w-[320px] rounded-xl bg-[#fafafc] p-5 shadow-[0_16px_40px_rgba(25,28,30,0.2)]"
              onClick={(event) => event.stopPropagation()}
            >
              <p className="text-[15px] font-semibold text-[#2d3135]">
                {doneActionConfirm.action === "restore"
                  ? "Restore this task?"
                  : "Delete this task permanently?"}
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-[#77767e]">
                {doneActionConfirm.action === "restore"
                  ? "The task will move back to your active tasks."
                  : "This task will be moved to Recently deleted and kept for 30 days."}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDoneActionConfirm(null)}
                  className="rounded-md px-3 py-2 text-[11px] font-semibold text-[#46464d] hover:bg-[#eceef0]"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={confirmDoneAction}
                  className={[
                    "done-action-confirm rounded-md px-3 py-2 text-[11px] font-semibold text-white",
                    doneActionConfirm.action === "restore"
                      ? "bg-[#006c49] hover:bg-[#005236]"
                      : "confirm-delete-action bg-[#ba1a1a] hover:bg-[#9b1515]",
                  ].join(" ")}
                >
                  Yes
                </button>
              </div>
            </div>
          </div>
        )}
        {activeTab !== "done" ? (
          <div className="flex flex-col gap-5">
            <div
              className={
                activeTab === "analytics"
                  ? "hidden"
                  : [
                      "flex items-center justify-between rounded-2xl border px-4 py-3.5 shadow-sm",
                      isDarkMode
                        ? "border-[#39415e] bg-[#1e2238]"
                        : "border-[#d9e5dd] bg-[#f3f7f4]",
                    ].join(" ")
              }
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={[
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                    isDarkMode
                      ? "bg-[#30364f] text-[#6cf8bb]"
                      : "bg-[#006c49] text-white",
                  ].join(" ")}
                >
                  <CheckCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div
                    id="task-counter"
                    className="truncate text-[17px] font-bold tracking-[-0.02em] text-[#2d3135]"
                  >
                    {remaining}{" "}
                    {remaining === 1 ? "active task" : "active tasks"}
                  </div>
                  <div
                    className={[
                      "mt-0.5 text-[11px] font-medium tracking-[0.02em]",
                      isDarkMode ? "text-[#c2c5e2]" : "text-[#59665f]",
                    ].join(" ")}
                  >
                    {focusProgress}% on track · Live focus flow
                  </div>
                </div>
              </div>
            </div>

            <div
              className={
                activeTab === "analytics"
                  ? "hidden"
                  : "rounded-xl bg-[#fafafc] p-4 shadow-sm"
              }
            >
              {isAddFormOpen && (
                <div className="modal-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-[#2d3135]/35 px-5">
                  <div className="max-h-[calc(100vh-7rem)] w-full max-w-[440px] overflow-y-auto rounded-xl bg-[#fafafc] p-4 shadow-[0_16px_40px_rgba(25,28,30,0.2)]">
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        handleAddTask();
                      }}
                      className="flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between">
                        <h2 className="text-[16px] font-semibold text-[#2d3135]">
                          {editingTaskId === null
                            ? "Add new task"
                            : "Edit task"}
                        </h2>
                        {editingTaskId !== null && (
                          <span className="text-[11px] text-[#77767e]">
                            Update task details
                          </span>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor="new-task-name"
                          className="mb-1 block text-[11px] font-semibold text-[#46464d]"
                        >
                          Task name
                        </label>
                        <textarea
                          id="new-task-name"
                          ref={taskNameInputRef}
                          autoFocus
                          required
                          rows={1}
                          className="w-full resize-none overflow-hidden rounded-lg bg-[#f2f4f6] px-3 py-2.5 text-[16px] leading-5 text-[#2d3135] placeholder:text-[#77767e] focus:outline-none focus:ring-2 focus:ring-[#6cf8bb]"
                          placeholder="What needs to get done?"
                          value={quickInput}
                          onChange={(event) =>
                            setQuickInput(event.target.value)
                          }
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="min-w-0">
                          <label
                            htmlFor="new-task-deadline"
                            className="mb-1 block text-[11px] font-semibold text-[#46464d]"
                          >
                            Deadline{" "}
                            <span className="font-normal text-[#77767e]">
                              (defaults to tomorrow)
                            </span>
                          </label>
                          <input
                            id="new-task-deadline"
                            className="task-date-time-input block w-full min-w-0 max-w-full rounded-lg bg-[#f2f4f6] px-3 py-2.5 text-[16px] text-[#2d3135] focus:outline-none focus:ring-2 focus:ring-[#6cf8bb]"
                            type="date"
                            value={newTaskDeadline}
                            onChange={(event) =>
                              setNewTaskDeadline(event.target.value)
                            }
                          />
                        </div>
                        <div className="min-w-0">
                          <label
                            htmlFor="new-task-deadline-time"
                            className="mb-1 block text-[11px] font-semibold text-[#46464d]"
                          >
                            Time{" "}
                            <span className="font-normal text-[#77767e]">
                              (optional)
                            </span>
                          </label>
                          <input
                            id="new-task-deadline-time"
                            className="task-date-time-input block w-full min-w-0 max-w-full rounded-lg bg-[#f2f4f6] px-3 py-2.5 text-[16px] text-[#2d3135] focus:outline-none focus:ring-2 focus:ring-[#6cf8bb]"
                            type="time"
                            value={newTaskDeadlineTime}
                            onChange={(event) =>
                              setNewTaskDeadlineTime(event.target.value)
                            }
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="new-task-type"
                            className="mb-1 block text-[11px] font-semibold text-[#46464d]"
                          >
                            Type{" "}
                            <span className="font-normal text-[#77767e]">
                              (optional)
                            </span>
                          </label>
                          <select
                            id="new-task-type"
                            className="w-full rounded-lg bg-[#f2f4f6] px-3 py-2.5 text-[16px] text-[#2d3135] focus:outline-none focus:ring-2 focus:ring-[#6cf8bb]"
                            value={newTaskType}
                            onChange={(event) =>
                              setNewTaskType(
                                event.target.value as Category | "none" | "",
                              )
                            }
                          >
                            <option value="" disabled hidden>
                              Choose type
                            </option>
                            <option value="none">No type</option>
                            <option value="Work">Work</option>
                            <option value="Personal">Personal</option>
                            <option value="School">School</option>
                            <option value="People">People</option>
                            <option value="Strategy">Strategy</option>
                            <option value="Audit">Audit</option>
                            <option value="Maintenance">Maintenance</option>
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="new-task-priority"
                            className="mb-1 block text-[11px] font-semibold text-[#46464d]"
                          >
                            Priority{" "}
                            <span className="font-normal text-[#77767e]">
                              (optional)
                            </span>
                          </label>
                          <select
                            id="new-task-priority"
                            className="w-full rounded-lg bg-[#f2f4f6] px-3 py-2.5 text-[16px] text-[#2d3135] focus:outline-none focus:ring-2 focus:ring-[#6cf8bb]"
                            value={newTaskPriority}
                            onChange={(event) =>
                              setNewTaskPriority(
                                event.target.value as Priority | "none" | "",
                              )
                            }
                          >
                            <option value="" disabled hidden>
                              Choose priority
                            </option>
                            <option value="none">No priority</option>
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={resetTaskForm}
                          className="cancel-task-button rounded-lg px-3 py-2 text-[12px] font-medium text-[#46464d] hover:bg-[#f2f4f6]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="save-task-button rounded-lg bg-[#006c49] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#005236]"
                        >
                          {editingTaskId === null
                            ? "Save task"
                            : "Save changes"}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2 rounded-lg bg-[#f2f4f6] px-3 py-2">
                <Search className="h-[18px] w-[18px] text-[#77767e]" />
                <input
                  className="min-w-0 flex-1 bg-transparent text-[14px] text-[#2d3135] placeholder:text-[#77767e] focus:outline-none"
                  placeholder="Search tasks, priorities, tags..."
                  type="text"
                  value={newTaskSearch}
                  onChange={(event) => setNewTaskSearch(event.target.value)}
                />
                {newTaskSearch && (
                  <button
                    type="button"
                    aria-label="Clear task search"
                    onClick={() => setNewTaskSearch("")}
                    className="search-clear-button rounded-full p-1 text-[#77767e] hover:bg-[#e6e8ea] hover:text-[#2d3135]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="mt-3 rounded-lg border border-[#e6e8ea] bg-[#fafafc] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#46464d]">
                    {remaining} {remaining === 1 ? "task" : "tasks"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsTaskCalendarOpen((open) => !open)}
                    aria-expanded={isTaskCalendarOpen}
                    className="flex items-center gap-1 text-[#006c49] hover:text-[#005236]"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    <span className="text-[11px] font-semibold">
                      {isTaskCalendarOpen ? "Hide calendar" : "View calendar"}
                    </span>
                  </button>
                </div>
                {!isTaskCalendarOpen && (
                  <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
                    {taskCalendar.weekDays.map((day) => (
                      <div
                        key={day.key}
                        aria-label={`${day.label}${day.taskCount ? `, ${day.taskCount} ${day.taskCount === 1 ? "task" : "tasks"}` : ""}`}
                        className={[
                          "task-calendar-day flex min-h-14 flex-col items-center justify-center gap-y-0.5 rounded-lg px-1 py-2 text-[11px] font-medium transition-colors",
                          day.isToday
                            ? [
                                "current-task-calendar-day ring-2 ring-inset",
                                isDarkMode
                                  ? "bg-[#30364f] text-[#6cf8bb] ring-[#6cf8bb]"
                                  : "bg-[#e0eee6] text-[#006c49] ring-[#006c49]",
                              ].join(" ")
                            : "",
                          !day.isToday && day.taskCount > 0
                            ? "bg-[#f2f4f6] text-[#46464d]"
                            : !day.isToday
                              ? "text-[#77767e]"
                              : "",
                        ].join(" ")}
                      >
                        <span className="text-[9px] font-semibold uppercase leading-3 tracking-wide">
                          {day.weekday}
                        </span>
                        <span className="text-[12px] font-semibold leading-3">
                          {day.day}
                        </span>
                        {day.taskCount > 0 && (
                          <span className="mt-0.5 flex max-w-8 flex-wrap justify-center gap-0.5">
                            {Array.from(
                              { length: day.taskCount },
                              (_, dotIndex) => (
                                <span
                                  key={dotIndex}
                                  className="block h-1.5 w-1.5 shrink-0 rounded-full bg-[#006c49]"
                                />
                              ),
                            )}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {isTaskCalendarOpen && (
                  <>
                    <div className="mt-3 flex items-center justify-center gap-3">
                      <button
                        type="button"
                        aria-label="Previous month"
                        onClick={() =>
                          setTaskCalendarMonth(
                            (month) =>
                              new Date(
                                month.getFullYear(),
                                month.getMonth() - 1,
                                1,
                              ),
                          )
                        }
                        className="task-calendar-nav rounded p-1 text-[#46464d] transition-colors hover:bg-[#e6e8ea]"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="min-w-32 text-center text-[12px] font-semibold text-[#2d3135]">
                        {taskCalendar.label}
                      </span>
                      <button
                        type="button"
                        aria-label="Next month"
                        onClick={() =>
                          setTaskCalendarMonth(
                            (month) =>
                              new Date(
                                month.getFullYear(),
                                month.getMonth() + 1,
                                1,
                              ),
                          )
                        }
                        className="task-calendar-nav rounded p-1 text-[#46464d] transition-colors hover:bg-[#e6e8ea]"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
                      {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
                        <span
                          key={`${day}-${index}`}
                          className="text-[9px] font-medium text-[#77767e]"
                        >
                          {day}
                        </span>
                      ))}
                      {taskCalendar.days.map((day, index) =>
                        day ? (
                          <div
                            key={day.key}
                            className={[
                              "task-calendar-day flex min-h-9 flex-col items-center justify-center overflow-hidden rounded-md text-[11px] font-medium",
                              day.isToday
                                ? "current-task-calendar-day ring-2 ring-[#006c49] ring-inset"
                                : "",
                              day.taskCount > 0
                                ? "bg-[#f2f4f6] text-[#46464d]"
                                : "text-[#77767e]",
                            ].join(" ")}
                          >
                            <span>{day.day}</span>
                            {day.taskCount > 0 && (
                              <span
                                className="-translate-y-1 mt-0.5 flex max-w-8 flex-wrap justify-center gap-0.5"
                                aria-label={`${day.taskCount} tasks`}
                              >
                                {Array.from(
                                  { length: day.taskCount },
                                  (_, dotIndex) => (
                                    <span
                                      key={dotIndex}
                                      className="block shrink-0 rounded-full bg-[#006c49]"
                                      style={{
                                        width: "6px",
                                        height: "6px",
                                        minWidth: "6px",
                                        minHeight: "6px",
                                      }}
                                    />
                                  ),
                                )}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div key={`empty-${index}`} aria-hidden="true" />
                        ),
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {filteredTasks.length === 0 && activeTab === "new-task" ? (
              <div className="flex flex-col items-center justify-center rounded-xl bg-[#fafafc] p-8 text-center shadow-sm">
                <div
                  className={[
                    "empty-state-icon mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#6cf8bb] text-[#006c49]",
                  ].join(" ")}
                >
                  {newTaskSearch.trim() || activeFilter !== "All" ? (
                    <FolderSearch className="h-[30px] w-[30px]" />
                  ) : (
                    <CheckCircle2 className="h-[32px] w-[32px]" />
                  )}
                </div>
                <h3 className="text-[18px] font-semibold text-[#2d3135]">
                  {newTaskSearch.trim() || activeFilter !== "All"
                    ? "No matching tasks found"
                    : "You are all caught up!"}
                </h3>
                <p className="mt-1 max-w-[260px] text-[14px] text-[#46464d]">
                  {newTaskSearch.trim() || activeFilter !== "All"
                    ? "Try a different search term or choose another filter."
                    : "All focus tasks have been achieved. Enjoy your momentum or plan ahead."}
                </p>
              </div>
            ) : activeTab !== "analytics" ? (
              <div className="flex flex-col gap-3">
                {filteredTasks.map((task, index) => {
                  const activeSwipe =
                    swipingTask?.taskId === task.id ? swipingTask : null;
                  const sectionLabel = getTaskSectionLabel(task, currentTime);
                  const priorityColor =
                    !task.priority
                      ? isDarkMode
                        ? "#94A3B8"
                        : "#334155"
                      : task.priority === "High" || task.urgent
                      ? isDarkMode
                        ? "#FCA5A5"
                        : "#B91C1C"
                      : task.priority === "Medium"
                        ? isDarkMode
                          ? "#FCD34D"
                          : "#B45309"
                        : task.priority === "Low"
                          ? isDarkMode
                            ? "#CBD5E1"
                            : "#475569"
                          : "#CBD5E1";
                  const previousTask = filteredTasks[index - 1];
                  const startsSection =
                    !previousTask ||
                    getTaskSectionLabel(previousTask, currentTime) !==
                      sectionLabel;

                  return (
                  <Fragment key={task.id}>
                    {startsSection && (
                      sectionLabel === "Overdue" ? (
                        <button
                          type="button"
                          aria-expanded={isOverdueExpanded}
                          aria-label={`${isOverdueExpanded ? "Collapse" : "Expand"} overdue tasks, ${taskSectionCounts[sectionLabel]} ${taskSectionCounts[sectionLabel] === 1 ? "task" : "tasks"}`}
                          onClick={() =>
                            setIsOverdueExpanded((expanded) => !expanded)
                          }
                          className={[
                            "flex w-full items-center justify-between rounded-xl px-4 py-3 text-left",
                            isDarkMode
                              ? "bg-[#1e2238] text-white"
                              : "bg-[#ffffff] text-[#0F172A]",
                          ].join(" ")}
                        >
                          <span className="flex items-center gap-1.5">
                            <ChevronRight
                              className={[
                                "h-4 w-4 transition-transform",
                                isOverdueExpanded ? "rotate-90" : "",
                              ].join(" ")}
                            />
                            <span className="text-[15px] font-semibold">
                              {sectionLabel}
                            </span>
                          </span>
                          <span
                            className={[
                              "text-[11px] font-medium",
                              isDarkMode
                                ? "text-[#F87171]"
                                : "text-[#B91C1C]",
                            ].join(" ")}
                          >
                            {taskSectionCounts[sectionLabel]}{" "}
                            {taskSectionCounts[sectionLabel] === 1
                              ? "task"
                              : "tasks"}
                          </span>
                        </button>
                      ) : (
                        <h2
                          className={[
                            "flex w-full items-center justify-between text-[15px] font-semibold",
                            isDarkMode ? "text-white" : "text-[#2d3135]",
                          ].join(" ")}
                        >
                          <span>{sectionLabel}</span>
                          <span
                            className={[
                              "text-[11px] font-medium",
                              isDarkMode
                                ? "text-[#c2c5e2]"
                                : "text-[#77767e]",
                            ].join(" ")}
                          >
                            {taskSectionCounts[sectionLabel]}{" "}
                            {taskSectionCounts[sectionLabel] === 1
                              ? "task"
                              : "tasks"}
                          </span>
                        </h2>
                      )
                    )}
                    <div
                      className={[
                        "task-swipe-container relative rounded-xl",
                        sectionLabel === "Overdue" && !isOverdueExpanded
                          ? "hidden"
                          : "",
                      ].join(" ")}
                      style={{ touchAction: "pan-y" }}
                      onPointerDown={(event) => {
                      if (
                        event.target instanceof Element &&
                        event.target.closest(
                          "button, input, select, textarea, a, [role='button']",
                        )
                      ) {
                        return;
                      }

                      taskSwipeRef.current = {
                        taskId: task.id,
                        pointerId: event.pointerId,
                        startX: event.clientX,
                        startY: event.clientY,
                        width: event.currentTarget.clientWidth,
                        offset: 0,
                        isDragging: false,
                      };
                    }}
                    onPointerMove={(event) => {
                      const gesture = taskSwipeRef.current;
                      if (!gesture || gesture.pointerId !== event.pointerId) {
                        return;
                      }

                      const deltaX = event.clientX - gesture.startX;
                      const deltaY = event.clientY - gesture.startY;
                      if (!gesture.isDragging) {
                        if (Math.abs(deltaX) < 8) return;
                        if (Math.abs(deltaY) >= Math.abs(deltaX) || deltaX > 0) {
                          taskSwipeRef.current = null;
                          return;
                        }
                        gesture.isDragging = true;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        event.currentTarget.dataset.swiping = "true";
                        setSwipingTask({ taskId: task.id, isReady: false });
                      }

                      event.preventDefault();
                      const offset = Math.min(
                        Math.max(0, -deltaX),
                        gesture.width / 2,
                      );
                      const isReady = -deltaX >= gesture.width / 2;
                      gesture.offset = offset;
                      const progress = Math.min(
                        1,
                        Math.max(
                          0,
                          (offset - gesture.width * 0.15) /
                            (gesture.width * 0.35),
                        ),
                      );
                      event.currentTarget.style.setProperty(
                        "--swipe-offset",
                        `${-offset}px`,
                      );
                      event.currentTarget.style.setProperty(
                        "--swipe-progress",
                        String(progress),
                      );
                      event.currentTarget.style.setProperty(
                        "--swipe-icon-size",
                        `${16 + progress * 40}px`,
                      );
                      if (activeSwipe?.isReady !== isReady) {
                        setSwipingTask({ taskId: task.id, isReady });
                      }
                    }}
                    onPointerUp={(event) => {
                      const gesture = taskSwipeRef.current;
                      if (gesture?.pointerId === event.pointerId) {
                        taskSwipeRef.current = null;
                        event.currentTarget.dataset.swiping = "false";
                        event.currentTarget.style.removeProperty(
                          "--swipe-offset",
                        );
                        event.currentTarget.style.removeProperty(
                          "--swipe-progress",
                        );
                        event.currentTarget.style.removeProperty(
                          "--swipe-icon-size",
                        );
                        if (
                          gesture.isDragging &&
                          gesture.offset >= gesture.width / 2
                        ) {
                          completeTaskWithCelebration(task.id);
                        } else {
                          setSwipingTask((current) =>
                            current?.taskId === task.id ? null : current,
                          );
                        }
                      }
                    }}
                    onPointerCancel={(event) => {
                      event.currentTarget.dataset.swiping = "false";
                      event.currentTarget.style.removeProperty(
                        "--swipe-offset",
                      );
                      event.currentTarget.style.removeProperty(
                        "--swipe-progress",
                      );
                      event.currentTarget.style.removeProperty(
                        "--swipe-icon-size",
                      );
                      taskSwipeRef.current = null;
                      setSwipingTask((current) =>
                        current?.taskId === task.id ? null : current,
                      );
                    }}
                    >
                    <div
                      aria-hidden="true"
                      className={[
                        "absolute inset-y-0 right-2 flex w-20 flex-col items-center justify-center gap-1",
                        isDarkMode ? "text-[#6cf8bb]" : "text-[#006c49]",
                      ].join(" ")}
                      style={{
                        opacity: "var(--swipe-progress, 0)",
                        transition: "opacity 180ms ease-out",
                      }}
                    >
                      <span
                        className={[
                          "flex items-center justify-center rounded-full border-2 transition-colors",
                          activeSwipe?.isReady
                            ? "shadow-lg ring-4"
                            : "",
                          isDarkMode
                            ? activeSwipe?.isReady
                              ? "border-[#6cf8bb] bg-[#6cf8bb] text-[#1e2238] ring-[#6cf8bb]/40"
                              : "border-[#6cf8bb] bg-transparent text-[#6cf8bb]"
                            : activeSwipe?.isReady
                              ? "border-[#006c49] bg-[#006c49] text-white ring-[#006c49]/25"
                              : "border-[#006c49] bg-transparent text-[#006c49]",
                        ].join(" ")}
                        style={{
                          width: "var(--swipe-icon-size, 16px)",
                          height: "var(--swipe-icon-size, 16px)",
                          transition: "width 180ms ease-out, height 180ms ease-out",
                        }}
                      >
                        <Check
                          className="h-6 w-6 transition-transform duration-100 ease-out"
                          strokeWidth={2.5}
                          style={{
                            transform:
                              "scale(calc(0.4 + var(--swipe-progress, 0) * 0.6))",
                          }}
                        />
                      </span>
                      <span
                        className={[
                          "text-[11px] font-semibold",
                          activeSwipe?.isReady ? "font-bold" : "",
                        ].join(" ")}
                        style={{
                          opacity: activeSwipe?.isReady
                            ? 1
                            : "var(--swipe-progress, 0)",
                        }}
                      >
                        {activeSwipe?.isReady ? "Release" : "Done"}
                      </span>
                    </div>
                    <div
                      className="task-swipe-card relative rounded-xl p-4 shadow-sm hover:shadow-md"
                      style={{
                        background: `linear-gradient(to right, ${sectionLabel === "Overdue" || task.priority === "High" || task.urgent ? "#EF4444" : task.priority === "Medium" ? isDarkMode ? "#FBBF24" : "#F59E0B" : isDarkMode ? "#6cf8bb" : "#006837"} 0 6px, ${sectionLabel === "Overdue" ? isDarkMode ? "#2b2028" : "#fff5f5" : isDarkMode ? "#1e2238" : "#ffffff"} 6px 100%)`,
                      }}
                    >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        aria-label="Mark task complete"
                        onClick={() => completeTaskWithCelebration(task.id)}
                        className="new-task-complete-checkbox mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f2f4f6] text-transparent transition-colors hover:bg-[#6cf8bb] hover:text-[#00714d]"
                      >
                        <Check className="h-[16px] w-[16px] font-bold" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-[18px] font-semibold leading-tight tracking-[-0.01em] text-[#2d3135]">
                            {task.title}
                          </h2>
                          <div
                            ref={
                              openTaskMenuId === task.id
                                ? taskMenuRef
                                : undefined
                            }
                            className="relative shrink-0"
                          >
                            <button
                              type="button"
                              aria-label={`Actions for ${task.title}`}
                              onClick={() =>
                                setOpenTaskMenuId((current) =>
                                  current === task.id ? null : task.id,
                                )
                              }
                              className={[
                                "task-menu-trigger shrink-0 rounded-lg border p-1.5 transition-colors",
                                openTaskMenuId === task.id
                                  ? "border-[#2d3135] bg-[#f2f4f6] text-[#2d3135]"
                                  : "border-transparent text-[#77767e] hover:border-[#2d3135] hover:bg-[#f2f4f6] hover:text-[#2d3135]",
                              ].join(" ")}
                            >
                              <MoreVertical className="h-[18px] w-[18px]" />
                            </button>
                            {openTaskMenuId === task.id && (
                              <div
                                className={[
                                  "absolute right-0 top-11 z-30 flex w-32 flex-col overflow-hidden rounded-xl border py-1 shadow-[0_10px_24px_rgba(25,28,30,0.14)]",
                                  isDarkMode
                                    ? "border-[#39415e] bg-[#1e2238]"
                                    : "border-[#e6e8ea] bg-[#fafafc]",
                                ].join(" ")}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleEditTask(task)}
                                  className="edit-task-menu flex h-9 w-full items-center gap-2 whitespace-nowrap px-3 text-left text-[12px] font-medium text-[#2d3135] hover:bg-[#f2f4f6]"
                                >
                                  <Pencil className="h-3.5 w-3.5 text-[#46464d]" />
                                  Edit task
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteActive(task.id)}
                                  className="delete-task-menu flex h-9 w-full items-center gap-2 whitespace-nowrap px-3 text-left text-[12px] font-medium text-[#ba1a1a] hover:bg-[#ffdad6]/40"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Delete task
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="mt-1 flex items-center gap-1 text-[#46464d]">
                          <History className="h-[14px] w-[14px] text-[#595d76]" />
                          <span className="text-[12px]">
                            {formatCreatedAt(task.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pl-9">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold"
                          style={{
                            backgroundColor: task.priority
                              ? isDarkMode
                                ? "#30364f"
                                : "#f1f5f9"
                              : isDarkMode
                                ? "#334155"
                                : "#E2E8F0",
                            color: priorityColor,
                          }}
                        >
                          {task.priority && (
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                backgroundColor: priorityColor,
                              }}
                            />
                          )}
                          {task.priority
                            ? `${task.priority} Priority`
                            : "No priority"}
                        </span>
                        {task.category && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#f2f4f6] px-2 py-1 text-[10px] font-medium text-[#46464d]">
                            {task.category === "School" ? (
                              <School className="h-[13px] w-[13px] text-[#006c49]" />
                            ) : task.category === "Work" ? (
                              <BriefcaseBusiness className="h-[13px] w-[13px] text-[#006c49]" />
                            ) : task.category === "Personal" ? (
                              <Heart className="h-[13px] w-[13px] text-[#006c49]" />
                            ) : (
                              <Users className="h-[13px] w-[13px] text-[#006c49]" />
                            )}
                            {task.category}
                          </span>
                        )}
                      </div>
                      <div
                        className="ml-auto flex items-center gap-3 text-[11px] font-semibold"
                        style={{
                          color:
                            sectionLabel === "Overdue"
                              ? isDarkMode
                                ? "#F87171"
                                : "#B91C1C"
                              : isDarkMode
                                ? "#94A3B8"
                                : "#64748B",
                        }}
                      >
                        <span className="flex items-center gap-1">
                          <CalendarDays className="h-[14px] w-[14px]" />
                          {formatDeadline(task.date)}
                        </span>
                        {task.deadlineTime && (
                          <span className="flex items-center gap-1">
                            <Clock3 className="h-[14px] w-[14px]" />
                            {formatDeadlineTime(task.deadlineTime)}
                          </span>
                        )}
                      </div>
                    </div>
                    </div>
                    </div>
                  </Fragment>
                  );
                })}
              </div>
            ) : (
              <div className="flex w-full flex-col gap-5">
                <div
                  className={[
                    "relative overflow-hidden rounded-xl p-5 shadow-md",
                    isDarkMode
                      ? "bg-[#1e2238] text-white"
                      : "bg-[#dcebe2] text-[#18352b]",
                  ].join(" ")}
                >
                  <div className="relative z-10 flex items-center justify-between gap-5">
                    <div className="min-w-0 flex-1">
                      <span
                        className={[
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold",
                          isDarkMode
                            ? "bg-[#6cf8bb] text-[#00714d]"
                            : "bg-[#006c49] text-white",
                        ].join(" ")}
                      >
                        <BarChart3 className="h-[14px] w-[14px]" />
                        Weekly overview
                      </span>
                      <h2 className="mt-2 whitespace-nowrap text-[24px] font-semibold tracking-[-0.03em] sm:text-[28px]">
                        Activity Insights
                      </h2>
                      <p
                        className={[
                          "mt-1 max-w-[260px] text-[13px]",
                          isDarkMode ? "text-[#dee1ff]" : "text-[#365b4a]",
                        ].join(" ")}
                      >
                        A clear view of your progress across active and
                        completed tasks.
                      </p>
                    </div>
                    <div
                      className={[
                        "flex w-40 shrink-0 flex-col items-end gap-1.5 rounded-2xl p-2.5",
                        isDarkMode ? "bg-white/[0.06]" : "bg-white/55",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[9px] font-semibold tracking-[0.04em]",
                          isDarkMode
                            ? "bg-[#6cf8bb]/10 text-[#9bf6ce]"
                            : "bg-white/70 text-[#005236]",
                        ].join(" ")}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        Live data
                      </span>
                      <svg
                        aria-hidden="true"
                        className={[
                          "h-[68px] w-full",
                          isDarkMode ? "text-[#6cf8bb]" : "text-[#006c49]",
                        ].join(" ")}
                        viewBox="0 0 144 68"
                        fill="none"
                      >
                        <path
                          d="M5 14.5H139M5 34H139M5 53.5H139"
                          stroke="currentColor"
                          strokeDasharray="2 4"
                          opacity="0.16"
                        />
                        <path
                          d="M8 49C20 46 22 37 34 39S51 48 63 34 81 30 92 25 112 29 121 18 133 15 138 10V58H8V49Z"
                          fill="currentColor"
                          opacity="0.12"
                        />
                        <path
                          d="M8 49C20 46 22 37 34 39S51 48 63 34 81 30 92 25 112 29 121 18 133 15 138 10"
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2.5"
                        />
                        <circle
                          cx="138"
                          cy="10"
                          r="4"
                          fill="currentColor"
                          stroke={isDarkMode ? "#1e2238" : "#e6f0e9"}
                          strokeWidth="2"
                        />
                      </svg>
                      <div
                        className={[
                          "flex w-full justify-between px-1 text-[8px] font-medium",
                          isDarkMode ? "text-[#c2c5e2]/70" : "text-[#46685a]/75",
                        ].join(" ")}
                      >
                        <span>M</span>
                        <span>T</span>
                        <span>W</span>
                        <span>T</span>
                        <span>F</span>
                        <span>S</span>
                        <span>S</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="analytics-month-selector flex items-center justify-between rounded-full bg-[#fafafc] px-3 py-2 shadow-sm">
                  <button
                    type="button"
                    aria-label="View previous month"
                    onClick={() =>
                      setAnalyticsMonth(
                        (month) =>
                          new Date(
                            month.getFullYear(),
                            month.getMonth() - 1,
                            1,
                          ),
                      )
                    }
                    className="analytics-month-nav rounded-full p-1.5 text-[#46464d] hover:bg-[#f2f4f6]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-1.5 rounded-full bg-[#f2f4f6] px-3 py-1.5 text-[14px] font-semibold text-[#2d3135]">
                    <CalendarDays className="h-4 w-4 text-[#006c49]" />
                    {analyticsMonth.toLocaleDateString("en-US", {
                      month: "long",
                      year: "numeric",
                    })}
                  </div>
                  <button
                    type="button"
                    aria-label="View next month"
                    onClick={() =>
                      setAnalyticsMonth(
                        (month) =>
                          new Date(
                            month.getFullYear(),
                            month.getMonth() + 1,
                            1,
                          ),
                      )
                    }
                    className="analytics-month-nav rounded-full p-1.5 text-[#46464d] hover:bg-[#f2f4f6]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      label: "Completion rate",
                      value: `${analytics.completionRate}%`,
                      icon: CheckCircle2,
                    },
                    {
                      label: "Completed this month",
                      value: analytics.completedThisMonth,
                      icon: CalendarCheck2,
                    },
                    {
                      label: "Active tasks",
                      value: analytics.activeThisMonth,
                      icon: ListTodo,
                    },
                    {
                      label: "All tasks",
                      value: analytics.totalTrackedTasks,
                      icon: Layers,
                    },
                  ].map(({ label, value, icon: Icon }) => (
                    <div
                      key={label}
                      className="rounded-xl bg-[#fafafc] p-4 shadow-sm"
                    >
                      <Icon className="h-5 w-5 text-[#006c49]" />
                      <div className="mt-3 text-[24px] font-semibold tracking-[-0.03em] text-[#2d3135]">
                        {value}
                      </div>
                      <div className="mt-1 text-[11px] font-medium text-[#77767e]">
                        {label}
                      </div>
                    </div>
                  ))}
                </div>

                <section className="rounded-xl bg-[#fafafc] p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[16px] font-semibold text-[#2d3135]">
                      Completed by category
                    </h2>
                    <span className="text-[11px] text-[#77767e]">
                      {analytics.completedThisMonth} total
                    </span>
                  </div>
                  <div className="mt-4 flex items-center gap-4">
                    {Object.entries(analytics.categoryCounts).length === 0 ? (
                      <p className="text-[13px] text-[#77767e]">
                        Complete a task to start building your analytics.
                      </p>
                    ) : (
                      <>
                        <div
                          className="category-donut relative h-32 w-32 shrink-0 rounded-full"
                          style={{
                            background: `conic-gradient(${Object.entries(
                              analytics.categoryCounts,
                            )
                              .reduce<{ stops: string[]; offset: number }>(
                                (result, [category, count]) => {
                                  const start = result.offset;
                                  const end =
                                    start +
                                    (count / analytics.completedThisMonth) *
                                      100;
                                  const gap =
                                    Object.keys(analytics.categoryCounts)
                                      .length > 1
                                      ? Math.min(0.8, (end - start) / 4)
                                      : 0;
                                  const color =
                                    categoryChartColors[category as Category];
                                  result.stops.push(
                                    `var(--category-chart-gap) ${start}% ${start + gap / 2}%`,
                                    `${color} ${start + gap / 2}% ${end - gap / 2}%`,
                                    `var(--category-chart-gap) ${end - gap / 2}% ${end}%`,
                                  );
                                  result.offset = end;
                                  return result;
                                },
                                { stops: [], offset: 0 },
                              )
                              .stops.join(", ")})`,
                          }}
                          aria-label={`${analytics.completedThisMonth} completed tasks by category`}
                        >
                          <div className="absolute inset-4 flex flex-col items-center justify-center rounded-full bg-[#fafafc] text-center">
                            <span className="text-[20px] font-semibold text-[#2d3135]">
                              {analytics.completedThisMonth}
                            </span>
                            <span className="text-[10px] text-[#77767e]">
                              Tasks
                            </span>
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          {Object.entries(analytics.categoryCounts).map(
                            ([category, count]) => {
                              const percentage = Math.round(
                                (count / analytics.completedThisMonth) * 100,
                              );
                              const color =
                                categoryChartColors[category as Category];

                              return (
                                <div key={category} className="mb-2 last:mb-0">
                                  <div className="flex items-center justify-between gap-2 text-[11px]">
                                    <span
                                      className="flex min-w-0 items-center gap-2 font-semibold"
                                      style={{ color }}
                                    >
                                      <span
                                        className="h-3 w-3 shrink-0 rounded-full ring-2 ring-[#fafafc]"
                                        style={{ backgroundColor: color }}
                                        aria-hidden="true"
                                      />
                                      <span className="truncate">
                                        {category}
                                      </span>
                                    </span>
                                    <span
                                      className="shrink-0 font-semibold"
                                      style={{ color }}
                                    >
                                      {percentage}%
                                    </span>
                                  </div>
                                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#f2f4f6]">
                                    <div
                                      className="h-full rounded-full transition-all"
                                      style={{
                                        width: `${percentage}%`,
                                        backgroundColor: color,
                                      }}
                                    />
                                  </div>
                                </div>
                              );
                            },
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </section>

                <section className="rounded-xl bg-[#fafafc] p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[16px] font-semibold text-[#2d3135]">
                        {currentMonthCalendar.label} activity
                      </h2>
                      <p className="mt-1 text-[11px] text-[#77767e]">
                        Green days show when you finished a task.
                      </p>
                    </div>
                    <span className="analytics-task-count shrink-0 rounded-full bg-[#d8fbe9] px-2 py-1 text-[10px] font-semibold text-[#006c49]">
                      {currentMonthCalendar.completedTaskCount}/
                      {currentMonthCalendar.totalTaskCount} tasks
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-7 gap-2 text-center">
                    {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
                      <span
                        key={`${day}-${index}`}
                        className="text-[10px] font-medium text-[#77767e]"
                      >
                        {day}
                      </span>
                    ))}
                    {currentMonthCalendar.days.map((day, index) =>
                      day ? (
                        <button
                          key={day.key}
                          type="button"
                          disabled={!day.completed}
                          onClick={() =>
                            day.completed &&
                            setSelectedCalendarDay((selectedDay) =>
                              selectedDay === day.key ? null : day.key,
                            )
                          }
                          aria-label={`${currentMonthCalendar.label} ${day.day}${day.completed ? ", task completed" : ""}`}
                          className={[
                            "analytics-calendar-day flex aspect-square items-center justify-center rounded-md text-[11px] font-semibold transition-colors",
                            day.completed
                              ? "bg-[#006c49] text-white hover:bg-[#00583c]"
                              : "bg-[#f2f4f6] text-[#77767e]",
                          ].join(" ")}
                        >
                          {day.day}
                        </button>
                      ) : (
                        <div key={`empty-${index}`} aria-hidden="true" />
                      ),
                    )}
                  </div>
                  {selectedCalendarTasks.length > 0 && (
                    <div className="analytics-selected-day mt-3 rounded-lg border border-[#b9efd3] bg-[#effdf5] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="analytics-selected-day-heading text-[11px] font-semibold leading-[normal] text-[#006c49]">
                          Completed on{" "}
                          {new Date(
                            `${selectedCalendarDay}T00:00:00`,
                          ).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedCalendarDay(null)}
                          className="analytics-selected-day-heading text-[11px] font-semibold leading-[normal] text-[#006c49] hover:text-[#004d35]"
                          style={{ fontSize: "11px", lineHeight: "normal" }}
                        >
                          {selectedCalendarTasks.length} task
                          {selectedCalendarTasks.length === 1 ? "" : "s"}
                        </button>
                      </div>
                      <ul className="mt-2 flex list-disc flex-col gap-1 pl-4">
                        {selectedCalendarTasks.map((title, index) => (
                          <li
                            key={`${selectedCalendarDay}-${index}`}
                            className="analytics-selected-day-task text-[11px] text-[#46464d]"
                          >
                            {title}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>

                <section className="rounded-xl bg-[#fafafc] p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[16px] font-semibold text-[#2d3135]">
                      Monthly completion rate
                    </h2>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`View ${analyticsYear - 1}`}
                        onClick={() => setAnalyticsYear((year) => year - 1)}
                        className="analytics-year-nav rounded-md p-1 text-[#46464d] hover:bg-[#f2f4f6]"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="min-w-10 text-center text-[12px] font-semibold text-[#2d3135]">
                        {analyticsYear}
                      </span>
                      <button
                        type="button"
                        aria-label={`View ${analyticsYear + 1}`}
                        onClick={() => setAnalyticsYear((year) => year + 1)}
                        className="analytics-year-nav rounded-md p-1 text-[#46464d] hover:bg-[#f2f4f6]"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div
                    ref={monthlyCompletionScrollRef}
                    className="monthly-completion-scroll mt-5 overflow-x-auto"
                  >
                    <div className="grid min-w-[720px] grid-cols-12 items-end gap-2">
                      {analytics.monthlyCompletionCounts.map((month) => (
                        <div
                          key={month.key}
                          data-current-month={
                            month.key ===
                            `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`
                          }
                          className="flex min-w-0 flex-col items-center gap-2"
                        >
                          <span className="text-[11px] font-semibold text-[#006c49]">
                            {month.rate}%
                          </span>
                          <div className="relative h-24 min-h-0 w-full overflow-hidden rounded-md bg-[#f2f4f6]">
                            <div
                              className="absolute inset-x-0 bottom-0 rounded-md bg-[#006c49] transition-all"
                              style={{
                                height: `${Math.min(100, Math.max(0, month.rate))}%`,
                              }}
                            />
                          </div>
                          <span className="text-[10px] font-medium text-[#77767e]">
                            {month.label}
                          </span>
                          <span className="text-[9px] text-[#77767e]">
                            {month.completed}/{month.tracked}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                <button
                  type="button"
                  onClick={() => setShowDeletedTasks(true)}
                  className="flex items-center justify-between rounded-xl bg-[#fafafc] p-4 text-left shadow-sm transition-colors hover:bg-[#fbfcfd]"
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={[
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        isDarkMode
                          ? "bg-[#30364f] text-[#6cf8bb]"
                          : "bg-[#e8f2f0] text-[#006c49]",
                      ].join(" ")}
                    >
                      <Trash2 className="h-5 w-5" />
                    </span>
                    <span>
                      <span className="block text-[16px] font-semibold text-[#2d3135]">
                        Recently deleted
                      </span>
                      <span className="mt-1 block text-[11px] text-[#77767e]">
                        View deleted tasks
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 text-[#46464d]" />
                </button>

                <section className="monthly-export-card rounded-xl bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div
                      className={[
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        isDarkMode
                          ? "bg-[#30364f] text-[#6cf8bb]"
                          : "bg-[#e8f2f0] text-[#006c49]",
                      ].join(" ")}
                    >
                      <TrendingUp className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[14px] font-semibold text-[#2d3135]">
                        Monthly cadence cleared
                      </h2>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#77767e]">
                        Export clean summary report for{" "}
                        {analyticsMonth.toLocaleDateString("en-US", {
                          month: "long",
                          year: "numeric",
                        })}
                        .
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={exportMonthlyReport}
                      className={[
                        "monthly-export-button inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold transition-colors",
                        isDarkMode
                          ? "bg-[#6cf8bb] text-[#1e2238] hover:bg-[#86ffc7]"
                          : "bg-[#006c49] text-white hover:bg-[#005236]",
                      ].join(" ")}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export
                    </button>
                  </div>
                </section>
              </div>
            )}
          </div>
        ) : (
          <div className="flex w-full flex-col gap-5">
            <div
              className={[
                "relative overflow-hidden rounded-xl p-5 shadow-md",
                isDarkMode
                  ? "bg-[#1e2238] text-white"
                  : "bg-[#dcebe2] text-[#18352b]",
              ].join(" ")}
            >
              <div
                className={[
                  "absolute -bottom-5 -right-5 h-28 w-28 rounded-full bg-[#6ffbbe] blur-2xl",
                  isDarkMode ? "opacity-10" : "opacity-20",
                ].join(" ")}
              />
              <div
                className={[
                  "pointer-events-none absolute right-4 top-2",
                  isDarkMode ? "text-[#c0c1ff]/10" : "text-[#006837]/5",
                ].join(" ")}
                aria-hidden="true"
              >
                <Sparkles className="h-16 w-16" />
              </div>
              <div className="relative z-10 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={[
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold",
                      isDarkMode
                        ? "bg-[#6cf8bb] text-[#00714d]"
                        : "bg-[#006c49] text-white",
                    ].join(" ")}
                  >
                    <Bolt className="h-[14px] w-[14px]" />
                    Weekly High
                  </span>
                  <span
                    className={[
                      "text-[12px] font-medium",
                      isDarkMode ? "text-[#dee1ff]" : "text-[#365b4a]",
                    ].join(" ")}
                  >
                    {completedList.length} completed
                  </span>
                </div>
                <div>
                  <div className="text-[24px] font-semibold tracking-[-0.03em] sm:text-[28px]">
                    Momentum is strong
                  </div>
                  <p
                    className={[
                      "mt-1 text-[13px]",
                      isDarkMode ? "text-[#dee1ff]" : "text-[#365b4a]",
                    ].join(" ")}
                  >
                    You closed {analytics.completedToday}{" "}
                    {analytics.completedToday === 1 ? "task" : "tasks"} today.
                  </p>
                </div>
                <div className="relative top-1 flex items-baseline gap-1.5">
                  <div className="text-[30px] font-semibold tracking-[-0.03em]">
                  {focusProgress}%
                  </div>
                  <div
                    className={[
                      "text-[11px]",
                      isDarkMode ? "text-[#c2c5e2]" : "text-[#46685a]",
                    ].join(" ")}
                  >
                    completion rate
                  </div>
                </div>
                <div
                  className="flex items-center gap-2"
                  aria-label={`Completion rate ${focusProgress}% out of 100%`}
                >
                  <div
                    className={[
                      "h-2 min-w-0 flex-1 overflow-hidden rounded-full",
                      isDarkMode ? "bg-[#0d1730]" : "bg-[#c3d9cc]",
                    ].join(" ")}
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={focusProgress}
                  >
                    <div
                      className={[
                        "h-full rounded-full transition-[width] duration-500",
                        isDarkMode ? "bg-[#6cf8bb]" : "bg-[#006c49]",
                      ].join(" ")}
                      style={{ width: `${focusProgress}%` }}
                    />
                  </div>
                  <span
                    className={[
                      "shrink-0 text-[11px] font-semibold",
                      isDarkMode ? "text-[#6cf8bb]" : "text-[#006c49]",
                    ].join(" ")}
                  >
                    100%
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#fafafc] p-3 shadow-sm">
              <div className="flex items-center gap-2 rounded-lg bg-[#f2f4f6] px-3 py-2">
                <Search className="h-[18px] w-[18px] text-[#77767e]" />
                <input
                  value={doneSearch}
                  onChange={(event) => setDoneSearch(event.target.value)}
                  className="w-full bg-transparent text-[14px] text-[#2d3135] placeholder:text-[#77767e] focus:outline-none"
                  placeholder="Search completed tasks..."
                />
                {doneSearch && (
                  <button
                    type="button"
                    aria-label="Clear completed task search"
                    onClick={() => setDoneSearch("")}
                    className="search-clear-button rounded-full p-1 text-[#77767e] hover:bg-[#e6e8ea] hover:text-[#2d3135]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="mt-3 flex items-center gap-1">
                <div
                  ref={filterScrollRef}
                  className="filter-scroll flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1"
                >
                  {doneFilters.map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setDoneFilter(filter)}
                      className={[
                        "shrink-0 rounded-full px-3 py-1.5 text-[11px] font-medium transition-all",
                        doneFilter === filter
                          ? isDarkMode
                            ? "bg-[#6cf8bb] text-[#1e2238] shadow-sm"
                            : "bg-[#006c49] text-white shadow-sm"
                          : "bg-[#f2f4f6] text-[#46464d] hover:bg-[#eceef0]",
                      ].join(" ")}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {groupedCompleted.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl bg-[#fafafc] p-8 text-center shadow-sm">
                <div className="empty-state-icon mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#6cf8bb] text-[#006c49]">
                  <FolderSearch className="h-[30px] w-[30px]" />
                </div>
                <h4 className="text-[18px] font-semibold text-[#2d3135]">
                  No matching completed tasks
                </h4>
                <p className="mt-1 text-[12px] text-[#77767e]">
                  Try searching with a different term or adjust the filter.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {groupedCompleted.map((group) => {
                  const isExpanded =
                    doneMonthExpansion[group.monthKey] ??
                    group.monthKey === currentMonthKey();

                  return (
                    <section key={group.monthKey} className="flex flex-col gap-3">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setDoneMonthExpansion((previous) => ({
                            ...previous,
                            [group.monthKey]: !isExpanded,
                          }))
                        }
                        className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-left"
                      >
                        <span className="flex items-center gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#46464d]">
                            {group.label}
                          </span>
                          <span className="done-month-task-count rounded-full bg-[#006c49] px-2 py-0.5 text-[10px] font-semibold text-white">
                            {group.items.length} task
                            {group.items.length > 1 ? "s" : ""}
                          </span>
                        </span>
                        <ChevronDown
                          className={[
                            "h-4 w-4 text-[#46464d] transition-transform duration-200",
                            isExpanded ? "" : "-rotate-90",
                          ].join(" ")}
                        />
                      </button>
                      {isExpanded && (
                        <div className="flex flex-col gap-3">
                      {group.items.map((item) => (
                        <article
                          key={item.id}
                          className="rounded-xl bg-[#fafafc] p-3 shadow-sm transition-all"
                        >
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked="true"
                              aria-label={`Reopen ${item.title}`}
                              onClick={() =>
                                requestDoneActionConfirmation(
                                  "restore",
                                  item.id,
                                )
                              }
                              className="done-checkbox mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#006c49] text-white shadow-sm transition-transform active:scale-90"
                              title="Uncheck to reopen task"
                            >
                              <Check className="h-[16px] w-[16px] font-bold" />
                            </button>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="done-task-priority rounded bg-[#e1e0ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#07006c]">
                                  {item.priority}
                                </span>
                                <span className="rounded-full bg-[#eceef0] px-2 py-0.5 text-[10px] font-medium text-[#46464d]">
                                  {item.category}
                                </span>
                              </div>
                              <p className="mt-1 break-words text-[14px] text-[#77767e] line-through">
                                {item.title}
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  requestDoneActionConfirmation(
                                    "restore",
                                    item.id,
                                  )
                                }
                                className="done-restore-button rounded-lg p-1.5 text-[#46464d] hover:bg-[#f2f4f6] hover:text-[#2d3135]"
                                title="Restore task"
                              >
                                <Undo2 className="h-[18px] w-[18px]" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  requestDoneActionConfirmation(
                                    "delete",
                                    item.id,
                                  )
                                }
                                className="delete-task-action rounded-lg p-1.5 text-[#46464d] hover:bg-[#ffdad6] hover:text-[#ba1a1a]"
                                title="Delete permanently"
                              >
                                <Trash2 className="h-[18px] w-[18px]" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#e6e8ea] pt-2 text-[11px] text-[#77767e]">
                            <span className="flex min-w-0 items-center gap-1">
                              <CalendarDays className="h-[13px] w-[13px]" />
                              {formatExactDateTime(item.addedAt, item.added)}
                            </span>
                            <span className="flex items-center gap-1 text-[#006c49]">
                              <CheckCheck className="h-[13px] w-[13px]" />
                              {formatExactDateTime(
                                item.completedAtExact,
                                item.completedAt,
                              )}
                            </span>
                          </div>
                        </article>
                      ))}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}

          </div>
        )}
      </main>

      {celebrationIds.map((celebrationId) => (
        <div
          key={celebrationId}
          aria-hidden="true"
          className="task-confetti-burst pointer-events-none fixed inset-0 z-[100]"
        >
          {Array.from({ length: 20 }, (_, particleIndex) => (
            <span
              key={particleIndex}
              className="task-confetti-particle"
            />
          ))}
        </div>
      ))}

      <nav className="fixed inset-x-0 bottom-0 z-50 pointer-events-none pb-safe">
        <div className="mx-auto flex max-w-[480px] items-center gap-2 px-5 pb-4 pt-2">
          <div className="pointer-events-auto flex h-[72px] min-w-0 flex-1 items-stretch rounded-full bg-[#fafafc]/90 p-1 shadow-[0_12px_32px_-6px_rgba(30,34,56,0.12),0_4px_12px_-2px_rgba(30,34,56,0.04)] backdrop-blur-xl">
            <button
              type="button"
              onClick={() => {
                closeDeletedTasks();
                handleTabChange("new-task");
              }}
              className={[
                "flex min-h-0 min-w-0 flex-1 items-center justify-center p-1 text-[#46464d]",
              ].join(" ")}
            >
              <span
                className={[
                  "flex h-full w-full flex-col items-center justify-center rounded-full transition-colors",
                  activeTab === "new-task"
                    ? isDarkMode
                      ? "bg-[#285747] font-semibold text-[#6cf8bb]"
                      : "bg-[#e6f4ed] font-semibold text-[#006c49]"
                    : "",
                ].join(" ")}
              >
                <span className="flex h-8 w-8 items-center justify-center">
                  <LayoutList className="h-[22px] w-[22px]" />
                </span>
                <span className="mt-0.5 text-[11px] font-medium leading-3">
                  Tasks
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                closeDeletedTasks();
                handleTabChange("done");
              }}
              className={[
                "flex min-h-0 min-w-0 flex-1 items-center justify-center p-1 text-[#46464d]",
              ].join(" ")}
            >
              <span
                className={[
                  "flex h-full w-full flex-col items-center justify-center rounded-full transition-colors",
                  activeTab === "done"
                    ? isDarkMode
                      ? "bg-[#285747] font-semibold text-[#6cf8bb]"
                      : "bg-[#e6f4ed] font-semibold text-[#006c49]"
                    : "",
                ].join(" ")}
              >
                <span className="flex h-8 w-8 items-center justify-center">
                  <CircleCheck className="h-[22px] w-[22px]" />
                </span>
                <span className="mt-0.5 text-[11px] font-medium leading-3">
                  Done
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                closeDeletedTasks();
                handleTabChange("analytics");
              }}
              className={[
                "flex min-h-0 min-w-0 flex-1 items-center justify-center p-1 text-[#46464d]",
              ].join(" ")}
            >
              <span
                className={[
                  "flex h-full w-full flex-col items-center justify-center rounded-full transition-colors",
                  activeTab === "analytics"
                    ? isDarkMode
                      ? "bg-[#285747] font-semibold text-[#6cf8bb]"
                      : "bg-[#e6f4ed] font-semibold text-[#006c49]"
                    : "",
                ].join(" ")}
              >
                <span className="flex h-8 w-8 items-center justify-center">
                  <BarChart3 className="h-[22px] w-[22px]" />
                </span>
                <span className="mt-0.5 text-[11px] font-medium leading-3">
                  Analytics
                </span>
              </span>
            </button>
          </div>
          <button
            type="button"
            aria-label="Add new task"
            aria-pressed={isAddFormOpen}
            onClick={() => {
              closeDeletedTasks();
              handleTabChange("new-task");
              resetTaskForm();
              setIsAddFormOpen(true);
            }}
            className="pointer-events-auto flex h-[72px] w-[88px] shrink-0 items-center justify-center rounded-full text-[#46464d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6cf8bb] focus-visible:ring-offset-2"
          >
            <span
              className={[
                "flex h-full w-full flex-col items-center justify-center rounded-full px-1.5 shadow-[0_6px_18px_rgba(0,108,73,0.32)] transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(0,108,73,0.38)] active:translate-y-0 active:scale-[0.97]",
                isDarkMode
                  ? "bg-[#6cf8bb] text-[#1e2238] hover:bg-[#86ffc7]"
                  : "bg-[#006c49] text-white hover:bg-[#005236]",
              ].join(" ")}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full">
                <CirclePlus className="h-6 w-6" strokeWidth={2.5} />
              </span>
              <span className="mt-0.5 text-[11px] font-bold leading-3">
                Add Task
              </span>
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
