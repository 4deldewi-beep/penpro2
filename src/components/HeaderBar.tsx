import React from 'react';
import { EVENT_INFO } from '../shared/types.ts';

interface HeaderBarProps {
  hasIssuedTicket: boolean;
  onOpenLookup: () => void;
  onViewTicket: () => void;
  onJumpToSeats: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  hasIssuedTicket,
  onOpenLookup,
  onViewTicket,
  onJumpToSeats,
}) => {
  return (
    <header className="print-hidden sticky top-0 z-30 border-b border-zinc-200/80 bg-[#F8F7F4]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0"
        >
          {EVENT_INFO.title}
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600"
        >
          <a
            href="#seat-map"
            className="hover:text-zinc-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Seat Map
          </a>
          <a
            href="#zones"
            className="hover:text-zinc-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Zones &amp; Pricing
          </a>
          <a
            href="#schedule"
            className="hover:text-zinc-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Schedule
          </a>
          <button
            type="button"
            onClick={onOpenLookup}
            className="hover:text-zinc-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Verify Ticket
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {hasIssuedTicket ? (
            <button
              type="button"
              onClick={onViewTicket}
              className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View E-Ticket
            </button>
          ) : (
            <button
              type="button"
              onClick={onJumpToSeats}
              className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Select Seats
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
