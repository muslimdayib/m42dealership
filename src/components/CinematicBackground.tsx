import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

// Configuration for the 3 custom videos the user will provide in the public folder.
// User must place video1.mp4, video2.mp4, and video3.mp4 in the /public/ directory.
const VIDEO_CONFIG = {
  auth: {
    src: "/video1.mp4",
    poster: "/video1-poster.jpg", // Optional fallback
    type: "AUTH", // Fullscreen, high blur, dramatic first impression
  },
  dashboard: {
    src: "/video2.mp4",
    poster: "/video2-poster.jpg",
    type: "DASHBOARD", // Behind cards, low transparency for readability
  },
  inner: {
    src: "/video3.mp4",
    poster: "/video3-poster.jpg",
    type: "INNER", // Cars, Installments, Services
  },
  showroom: {
    src: "/video4.mp4",
    poster: "/video4-poster.jpg",
    type: "SHOWROOM", // Customer-facing showroom pages (vivid, clear)
  },
  reports: {
    src: "/video5.mp4",
    poster: "/video5-poster.jpg",
    type: "REPORTS", // Reports / Analytics / settings pages
  }
};

export function CinematicBackground() {
  const location = useLocation();
  const [config, setConfig] = useState(VIDEO_CONFIG.dashboard);

  // Determine which video to show based on routing
  useEffect(() => {
    const path = location.pathname;
    
    if (path.includes('auth')) {
      setConfig(VIDEO_CONFIG.auth);
    } else if (path === '/admin/dashboard' || path === '/admin') {
      setConfig(VIDEO_CONFIG.dashboard);
    } else if (path === '/' || path.startsWith('/showroom') || path === '/contact') {
      setConfig(VIDEO_CONFIG.showroom);
    } else if (path.includes('reports') || path.includes('settings') || path.includes('budgets')) {
      setConfig(VIDEO_CONFIG.reports);
    } else {
      // Inventory, Sales, etc.
      setConfig(VIDEO_CONFIG.inner);
    }
  }, [location.pathname]);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-matte">
      {/* 
        The Cinematic Video Engine 
        Crossfades smoothly between the 3 custom user videos
      */}
      <AnimatePresence mode="popLayout">
        <motion.div
          key={config.src}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.5, ease: "easeInOut" }}
          className="absolute inset-0 w-full h-full"
        >
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            poster={config.poster}
            className={`absolute inset-0 w-full h-full object-cover mix-blend-screen transition-all duration-1000 ${
              config.type === 'AUTH' ? 'opacity-65 blur-[1px] scale-105' : 
              config.type === 'DASHBOARD' ? 'opacity-80 blur-none' : 
              config.type === 'SHOWROOM' ? 'opacity-85 blur-none' : 
              config.type === 'REPORTS' ? 'opacity-65 blur-[0.5px]' : 
              'opacity-75 blur-none' // Inner pages - completely sharp and clear luxury cars
            }`}
            onCanPlay={(e) => {
              const video = e.target as HTMLVideoElement;
              video.playbackRate = config.type === 'AUTH' ? 0.75 : 0.85; // Slower on login page
            }}
          >
            <source src={config.src} type="video/mp4" />
          </video>
        </motion.div>
      </AnimatePresence>

      {/* Dynamic Overlays depending on page context */}
      <div className={`absolute inset-0 transition-colors duration-1000 ${
        config.type === 'AUTH' 
          ? 'bg-gradient-to-b from-black/40 via-transparent to-black/70' 
          : config.type === 'SHOWROOM'
          ? 'bg-gradient-to-b from-black/30 via-transparent to-black/60'
          : 'bg-gradient-to-b from-black/35 via-transparent to-black/65'
      }`}></div>
      
      {/* Ambient Edge Lighting */}
      <div className="absolute top-0 left-0 w-1/3 h-full bg-electric/10 blur-[200px] animate-pulse-slow"></div>
      <div className="absolute bottom-0 right-0 w-1/3 h-full bg-purple/10 blur-[200px] animate-pulse-slow" style={{ animationDelay: "2s" }}></div>

      {/* Moving Smoke / Cinematic Noise layer */}
      <div className="absolute inset-0 opacity-[0.15] bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] animate-smoke mix-blend-screen"></div>

      {/* Giant Animated Watermark Silhouette */}
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.02] overflow-hidden mix-blend-overlay">
        <h1 className="text-[20rem] font-display font-black tracking-tighter text-white whitespace-nowrap animate-scroll-watermark">
          LUXURY DEALERSHIP SYSTEM
        </h1>
      </div>
    </div>
  );
}
