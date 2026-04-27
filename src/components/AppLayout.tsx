import { ReactNode } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { BranchSwitcher } from "./BranchSwitcher";

export function AppLayout({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-16 flex items-center justify-between border-b border-border bg-card/50 backdrop-blur px-4 sticky top-0 z-30">
            <div className="flex items-center gap-4 min-w-0">
              <SidebarTrigger />
              {title && <h1 className="font-display text-xl font-semibold truncate">{title}</h1>}
            </div>
            <BranchSwitcher />
          </header>
          <main className="flex-1 p-6 overflow-auto animate-fade-in">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
