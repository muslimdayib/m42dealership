import { ReactNode, useEffect, useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { BranchSwitcher } from "./BranchSwitcher";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "react-router-dom";
import { Bell, UserCircle } from "lucide-react";
import { CinematicBackground } from "./CinematicBackground";

export function AppLayout({ children, title }: { children: ReactNode; title?: string }) {
  const location = useLocation();
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full relative">
        <CinematicBackground />
        
        {/* Make sidebar and content relatively positioned over the video */}
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-16 flex items-center justify-between glass-header px-4 sticky top-0 z-30">
            <div className="flex items-center gap-4 min-w-0">
              <SidebarTrigger className="text-white hover:text-electric transition-colors" />
              {title && <h1 className="font-display tracking-tight text-xl font-medium truncate neon-glow text-white">{title}</h1>}
            </div>
            
            <div className="flex items-center gap-6">
              <div className="hidden md:flex items-center gap-2 text-sm font-mono text-electric/80 bg-electric/10 px-3 py-1.5 rounded-full border border-electric/20">
                <span className="w-2 h-2 rounded-full bg-electric animate-pulse" />
                {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </div>
              <div className="flex items-center gap-3">
                <button className="relative p-2 text-muted-foreground hover:text-electric transition-colors rounded-full hover:bg-white/5">
                  <Bell className="w-5 h-5" />
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-destructive rounded-full border border-background"></span>
                </button>
                <div className="h-6 w-px bg-white/10" />
                <BranchSwitcher />
              </div>
            </div>
          </header>
          
          <main className="flex-1 p-6 overflow-auto relative z-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 10, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.99 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="w-full h-full"
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
