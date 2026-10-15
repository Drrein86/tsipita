import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ניהול",
  robots: { index: false, follow: false, nocache: true },
};

/** Admin screens always render per request — never served from a static shell. */
export const dynamic = "force-dynamic";

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <div className="bg-coal min-h-screen">{children}</div>;
}
