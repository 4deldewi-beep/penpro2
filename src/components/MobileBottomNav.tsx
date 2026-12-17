import React from 'react';
import { Armchair, Smartphone, Ticket } from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: 'seats' | 'tickets';
  savedTicketCount: number;
  onSelectSeats: () => void;
  onOpenWallet: () => void;
  onInstallOrGuide: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  savedTicketCount,
  onSelectSeats,
  onOpenWallet,
  onInstallOrGuide,
}) => {
  return (
    <nav
      aria-label="Mobile Android navigation"
      className="print-hidden fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 backdrop-blur-md md:hidden"
    >
      <div className="grid h-14 grid-cols-3 items-center">
        <button
          type="button"
          onClick={onSelectSeats}
          className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'seats' ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Armchair className="h-5 w-5" strokeWidth={activeTab === 'seats' ? 2.4 : 1.8} />
          <span>Seats</span>
        </button>

        <button
          type="button"
          onClick={onOpenWallet}
          className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'tickets' ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Ticket className="h-5 w-5" strokeWidth={activeTab === 'tickets' ? 2.4 : 1.8} />
          <span>
            My Tickets{savedTicketCount > 0 ? ` (${savedTicketCount})` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={onInstallOrGuide}
          className="flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer"
        >
          <Smartphone className="h-5 w-5" strokeWidth={1.8} />
          <span>Android App</span>
        </button>
      </div>
    </nav>
  );
};
