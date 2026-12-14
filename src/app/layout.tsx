import type { Metadata, Viewport } from "next";
import { SyncBoot } from "@/components/sync-boot";
import { TabBar } from "@/components/tab-bar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Deep Think",
  description: "短めの英文を読んで、選択問題と表現の言い換えを解く",
  appleWebApp: { capable: true, title: "Deep Think", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <main className="flex flex-1 flex-col pt-[env(safe-area-inset-top)]">{children}</main>
        <TabBar />
        <SyncBoot />
      </body>
    </html>
  );
}
