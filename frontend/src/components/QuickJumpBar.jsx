import React, { useEffect, useState } from 'react';
import {
  Map,
  Calendar,
  Wallet,
  Utensils,
  Luggage,
  ArrowUp
} from 'lucide-react';

const SECTIONS = [
  { id: 'map-section', label: 'Map', icon: Map },
  { id: 'schedule-section', label: 'Schedule', icon: Calendar },
  { id: 'budget-section', label: 'Budget', icon: Wallet },
  { id: 'dining-section', label: 'Dining', icon: Utensils },
  { id: 'packing-section', label: 'Packing & Safety', icon: Luggage }
];

export default function QuickJumpBar() {
  const [activeId, setActiveId] = useState('map-section');
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const updateOnScroll = () => {
      setShowTop(window.scrollY > 380);
      const markerY = window.scrollY + 170;
      let current = SECTIONS[0].id;
      for (const sec of SECTIONS) {
        const el = document.getElementById(sec.id);
        if (el && el.offsetTop <= markerY) {
          current = sec.id;
        }
      }
      setActiveId(current);
    };

    updateOnScroll();
    window.addEventListener('scroll', updateOnScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateOnScroll);
  }, []);

  const jumpTo = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveId(id);
    }
  };

  return (
    <>
      <nav
        aria-label="Itinerary sections"
        className="sticky top-[108px] sm:top-[69px] z-30 mb-6 -mx-1 px-1 py-1.5 print:hidden"
      >
        <div className="bg-slate-900/85 backdrop-blur-lg border border-white/10 rounded-xl px-2.5 py-1.5 shadow-lg flex items-center gap-1.5 overflow-x-auto">
          <span className="hidden md:inline-block text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2 shrink-0">
            Jump to:
          </span>
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeId === sec.id;
            return (
              <button
                type="button"
                key={sec.id}
                onClick={() => jumpTo(sec.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isActive
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80 border border-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-sky-400' : 'text-slate-400'}`} />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title="Back to top"
          aria-label="Back to top"
          className="fixed bottom-16 right-5 z-40 inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-slate-900/90 hover:bg-sky-600 text-slate-100 hover:text-white text-xs font-bold border border-white/15 shadow-xl backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 print:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <ArrowUp className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Top</span>
        </button>
      )}
    </>
  );
}
