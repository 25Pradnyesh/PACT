import { AppSidebar } from "@/components/pact/app-sidebar";

/** Cobalt sidebar + cream workspace for the app screens; the landing page at / has its own chrome. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <AppSidebar />
      <main className="w-full min-w-0 flex-1 px-5 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
