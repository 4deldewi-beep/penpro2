import React, { useState } from 'react';
import { EVENT_INFO, ZONE_CONFIGS, formatRupiah } from '../shared/types.ts';

interface EventHeroProps {
  availableCount: number;
  totalSeats: number;
  onJumpToSeats: () => void;
  onOpenLookup: () => void;
}

const STAGE_IMAGE_URL = '/src/assets/images/stage_performance_korean_1797470922491.jpg';

export const EventHero: React.FC<EventHeroProps> = ({
  availableCount,
  totalSeats,
  onJumpToSeats,
  onOpenLookup,
}) => {
  const [imageError, setImageError] = useState(false);

  return (
    <section
      id="schedule"
      className="print-hidden mx-auto max-w-6xl px-4 pt-8 pb-6 sm:px-6 lg:pt-10 lg:pb-8"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-zinc-500">
              <span>{EVENT_INFO.date}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{EVENT_INFO.time}</span>
              <span aria-hidden="true">·</span>
              <span>{EVENT_INFO.location}</span>
            </div>

            <h1 className="font-display mt-3 text-[clamp(2.15rem,4vw,3.25rem)] font-bold leading-[1.08] tracking-tight text-zinc-950 [text-wrap:balance]">
              {EVENT_INFO.title}
            </h1>

            <p className="mt-4 max-w-[65ch] text-[15px] leading-relaxed text-zinc-600">
              Select up to two seats directly from the auditorium floor plan. Seats are held
              exclusively for 10 minutes during checkout, with instant alphanumeric e-ticket
              verification and zero administrative fees.
            </p>
          </div>

          <div id="zones" className="mt-8 border-t border-zinc-200 pt-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {(['VVIP', 'VIP', 'CAT 1'] as const).map((zoneKey) => {
                const zone = ZONE_CONFIGS[zoneKey];
                return (
                  <div
                    key={zone.id}
                    className="rounded-xl border border-zinc-200 bg-[#F8F7F4] p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`h-3 w-3 rounded-sm ${zone.badgeBgClass} border border-black/15`}
                      />
                      <span className="text-xs font-semibold tracking-wide text-zinc-900">
                        {zone.label}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums mt-1.5 text-base font-bold text-zinc-950">
                      {formatRupiah(zone.price)}
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      Rows {zone.rows[0]}–{zone.rows[zone.rows.length - 1]}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-zinc-600">
                Live Availability:{' '}
                <span className="font-mono tabular-nums font-semibold text-zinc-950">
                  {availableCount} / {totalSeats}
                </span>{' '}
                seats open
              </div>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={onOpenLookup}
                  className="text-xs font-semibold text-zinc-700 underline underline-offset-4 hover:text-zinc-950 cursor-pointer md:hidden"
                >
                  Verify Ticket
                </button>
                <button
                  type="button"
                  onClick={onJumpToSeats}
                  className="rounded-lg bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Choose Your Seats
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="relative min-h-[240px] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-900 lg:col-span-5">
          {!imageError ? (
            <img
              src={STAGE_IMAGE_URL}
              alt="Architectural performance hall stage in Korean"
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="h-full w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-800 to-amber-950/60 p-8 text-center">
              <span className="font-display text-xl font-semibold text-amber-200">
                {EVENT_INFO.title}
              </span>
              <span className="mt-1 text-xs text-zinc-300">
                {EVENT_INFO.location} · {EVENT_INFO.date}
              </span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white">
            <div className="text-xs font-medium text-amber-300">Main Auditorium · {EVENT_INFO.location}</div>
            <div className="font-display mt-1 text-lg font-semibold leading-snug">
              Two-Day Live Showcase
            </div>
            <div className="mt-1 font-mono tabular-nums text-xs text-zinc-200">
              {EVENT_INFO.date} · {EVENT_INFO.time}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
