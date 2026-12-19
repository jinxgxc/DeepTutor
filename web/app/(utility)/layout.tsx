import UtilitySidebar from "@/components/sidebar/UtilitySidebar";
import { RouteTitle } from "@/components/common/RouteTitle";

export default function UtilityLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex h-screen overflow-hidden">
      <RouteTitle />
      <UtilitySidebar />
      <main className="flex-1 overflow-hidden bg-[var(--background)]">
        {children}
      </main>
    </div>
  );
}
