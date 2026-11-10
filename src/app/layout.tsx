import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TverTask",
  description: "Todo task management dashboard",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "TverTask",
  },
  icons: {
    icon: "/New-logo.png",
    shortcut: "/New-logo.png",
    apple: "/New-logo.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f8fafc",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try {
              const activityKey = "focuspulse-activity";
              const userIds = [];
              for (let index = 0; index < localStorage.length; index += 1) {
                const key = localStorage.key(index);
                if (!key || !key.endsWith("-auth-token")) continue;
                const session = JSON.parse(localStorage.getItem(key) || "null");
                if (typeof session?.user?.id === "string") {
                  userIds.push(session.user.id);
                }
              }
              let isDarkMode;
              for (const userId of userIds) {
                const savedActivity = localStorage.getItem(
                  activityKey + ":" + userId
                );
                const activity = JSON.parse(savedActivity || "null");
                if (typeof activity?.isDarkMode === "boolean") {
                  isDarkMode = activity.isDarkMode;
                  break;
                }
              }
              let latestUpdatedAt = -Infinity;
              for (let index = 0; index < localStorage.length; index += 1) {
                const key = localStorage.key(index);
                if (
                  isDarkMode === undefined &&
                  key?.startsWith(activityKey + ":")
                ) {
                  const savedActivity = localStorage.getItem(key);
                  if (!savedActivity) continue;
                  const activity = JSON.parse(savedActivity);
                  if (typeof activity?.isDarkMode !== "boolean") continue;
                  const updatedAt = Date.parse(activity.updatedAt || "");
                  if (
                    isDarkMode === undefined ||
                    (Number.isFinite(updatedAt) && updatedAt > latestUpdatedAt)
                  ) {
                    isDarkMode = activity.isDarkMode;
                    latestUpdatedAt = Number.isFinite(updatedAt)
                      ? updatedAt
                      : latestUpdatedAt;
                  }
                }
              }
              if (isDarkMode === undefined) {
                const activity = JSON.parse(
                  localStorage.getItem(activityKey) || "null"
                );
                if (typeof activity?.isDarkMode === "boolean") {
                  isDarkMode = activity.isDarkMode;
                }
              }
              document.documentElement.dataset.theme =
                isDarkMode === true ? "dark" : "light";
              document.querySelector('meta[name="theme-color"]')?.setAttribute(
                "content",
                isDarkMode === true ? "#101426" : "#f8fafc"
              );
              document
                .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
                ?.setAttribute(
                  "content",
                  isDarkMode === true ? "black-translucent" : "default"
                );
            } catch (error) {
              console.error("Unable to restore the saved theme before render.", error);
            }`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
