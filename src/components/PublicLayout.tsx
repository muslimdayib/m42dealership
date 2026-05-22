import { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { Car, LogIn } from "lucide-react";
import { CinematicBackground } from "./CinematicBackground";

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col relative bg-transparent text-white">
      <CinematicBackground />
      
      <header className="border-b border-white/10 sticky top-0 z-30 backdrop-blur-xl bg-black/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            {/* Displaying logo.png if present, otherwise default icon */}
            <div className="w-9 h-9 rounded-lg bg-electric/15 border border-electric/30 flex items-center justify-center shadow-lg relative overflow-hidden">
              <img src="/logo.png" alt="M42 Motors Logo" className="w-full h-full object-cover" onError={(e) => {
                // If logo.png fails or is missing, fallback to lucide-react Car icon
                e.currentTarget.style.display = 'none';
                const parent = e.currentTarget.parentElement;
                if (parent) {
                  const icon = document.createElement('span');
                  icon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="text-electric"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>';
                  parent.appendChild(icon.firstChild!);
                }
              }} />
            </div>
            <div>
              <h1 className="font-bold tracking-tight text-white leading-tight neon-glow">M42 Motors</h1>
              <p className="text-[11px] text-electric/70 -mt-0.5 font-mono uppercase tracking-wider">Premium Showroom</p>
            </div>
          </Link>
          <nav className="flex items-center gap-1 sm:gap-3 text-sm">
            <NavLink to="/" end className={({ isActive }) => `px-3 py-1.5 rounded-md hover:text-electric transition-colors ${isActive ? "text-electric bg-electric/10 border border-electric/20" : "text-muted-foreground"}`}>Inventory</NavLink>
            <NavLink to="/contact" className={({ isActive }) => `px-3 py-1.5 rounded-md hover:text-electric transition-colors ${isActive ? "text-electric bg-electric/10 border border-electric/20" : "text-muted-foreground"}`}>Contact</NavLink>
            <Link
              to="/auth"
              className="ml-2 inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-electric text-black font-semibold hover:opacity-90 transition shadow-[0_0_15px_rgba(0,240,255,0.3)]"
            >
              <LogIn className="w-3.5 h-3.5" /> Login
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 relative z-10">{children}</main>

      <footer className="border-t border-white/5 mt-12 bg-black/20 backdrop-blur-md relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 text-sm text-muted-foreground flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} M42 Motors. All rights reserved.</p>
          <p className="text-xs font-mono text-electric/60">Quality vehicles · Transparent pricing · Immersive luxury</p>
        </div>
      </footer>
    </div>
  );
}
