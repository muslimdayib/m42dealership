import { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { Car, LogIn } from "lucide-react";

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b border-border/50 sticky top-0 z-30 backdrop-blur bg-background/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/showroom" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-gold flex items-center justify-center shadow-gold">
              <Car className="w-5 h-5 text-primary-foreground" strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="font-display font-bold text-gold leading-tight">Apex Motors</h1>
              <p className="text-[11px] text-muted-foreground -mt-0.5">Premium Showroom</p>
            </div>
          </Link>
          <nav className="flex items-center gap-1 sm:gap-3 text-sm">
            <NavLink to="/showroom" className={({ isActive }) => `px-3 py-1.5 rounded-md hover:text-primary ${isActive ? "text-primary" : "text-muted-foreground"}`}>Inventory</NavLink>
            <NavLink to="/contact" className={({ isActive }) => `px-3 py-1.5 rounded-md hover:text-primary ${isActive ? "text-primary" : "text-muted-foreground"}`}>Contact</NavLink>
            <Link
              to="/auth"
              className="ml-2 inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition"
            >
              <LogIn className="w-3.5 h-3.5" /> Login
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border/50 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 text-sm text-muted-foreground flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} Apex Motors. All rights reserved.</p>
          <p className="text-xs">Visit us · Quality vehicles, transparent pricing.</p>
        </div>
      </footer>
    </div>
  );
}
