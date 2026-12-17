import React from 'react';
import { AlertCircle, Check, Lock } from 'lucide-react';
import {
  EVENT_INFO,
  ROW_ORDER,
  ZONE_CONFIGS,
  formatRupiah,
  getZoneForRow,
  type SeatDTO,
} from '../shared/types.ts';

interface SeatMapProps {
  seats: SeatDTO[];
  selectedSeatIds: string[];
  isCheckoutActive: boolean;
  maxLimitWarning: string | null;
  onToggleSeat: (seat: SeatDTO) => void;
}

export const SeatMap: React.FC<SeatMapProps> = ({
  seats,
  selectedSeatIds,
  isCheckoutActive,
  maxLimitWarning,
  onToggleSeat,
}) => {
  const seatById = new Map<string, SeatDTO>(seats.map((s) => [s.id, s]));

  return (
    <section
      id="seat-map"
      aria-labelledby="seat-map-heading"
      className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-7"
    >
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="seat-map-heading" className="font-display text-xl font-bold text-zinc-950">
            Interactive Seat Map
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            Click up to {EVENT_INFO.maxSeatsPerTransaction} available seats. Center aisle separates
            seats 1–5 and 6–10.
          </p>
        </div>

        {/* Seat Status Legend */}
        <div
          aria-label="Seat status legend"
          className="flex flex-wrap items-center gap-4 text-xs font-medium text-zinc-700"
        >
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-4 w-4 rounded bg-orange-500 shadow-xs"
            />
            <span>Available</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex h-4 w-4 items-center justify-center rounded border-2 border-zinc-950 bg-orange-600 ring-2 ring-zinc-950/30"
            >
              <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
            </span>
            <span>Selected (Border)</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-4 w-4 rounded bg-zinc-200 border border-zinc-300"
            />
            <span>Sold / Locked</span>
          </div>
        </div>
      </div>

      {/* Zone Color Key */}
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-zinc-100 pb-4 text-xs text-zinc-700">
        {(['VVIP', 'VIP', 'CAT 1'] as const).map((zoneKey) => {
          const z = ZONE_CONFIGS[zoneKey];
          return (
            <div key={z.id} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`inline-block h-3 w-5 rounded-xs ${z.badgeBgClass} border border-black/15`}
              />
              <span className="font-semibold text-zinc-900">{z.label}</span>
              <span aria-hidden="true" className="text-zinc-400">
                ·
              </span>
              <span className="font-mono tabular-nums text-zinc-700">{formatRupiah(z.price)}</span>
              <span className="text-zinc-500">
                (Rows {z.rows[0]}–{z.rows[z.rows.length - 1]})
              </span>
            </div>
          );
        })}
      </div>

      {/* Friendly Max-2-Seats or Conflict Warning */}
      {maxLimitWarning && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
          <span>{maxLimitWarning}</span>
        </div>
      )}

      {isCheckoutActive && (
        <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-zinc-200 bg-[#F8F7F4] px-4 py-3 text-xs font-medium text-zinc-700">
          <Lock className="h-4 w-4 shrink-0 text-zinc-700" />
          <span>
            Your selected seats are currently locked for checkout. Complete payment before the timer
            expires or cancel checkout to change seats.
          </span>
        </div>
      )}

      {/* Auditorium Stage + Scrollable Seat Grid */}
      <div className="mt-6 overflow-x-auto pb-2">
        <div className="mx-auto min-w-[540px] max-w-[660px]">
          {/* Visual Stage at the very Top */}
          <div className="mb-7">
            <div className="mx-auto flex h-12 w-full items-center justify-center rounded-t-2xl rounded-b-md border border-zinc-800 bg-zinc-950 text-white shadow-sm">
              <span className="font-display text-xs font-semibold tracking-[0.28em] uppercase text-amber-300">
                Stage
              </span>
            </div>
            <div className="mt-1.5 text-center text-[11px] font-medium text-zinc-400">
              Front Performance View
            </div>
          </div>

          {/* Rows A-G */}
          <div className="space-y-3">
            {ROW_ORDER.map((row) => {
              const zone = getZoneForRow(row);
              const leftSeats = [1, 2, 3, 4, 5].map((n) => seatById.get(`${row}${n}`));
              const rightSeats = [6, 7, 8, 9, 10].map((n) => seatById.get(`${row}${n}`));

              return (
                <div key={row} className="flex items-center justify-between gap-3">
                  {/* Row Label + Zone Indicator */}
                  <div className="flex w-20 shrink-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`h-6 w-2 rounded-xs ${zone.badgeBgClass} border border-black/15`}
                      title={`${zone.label} — ${formatRupiah(zone.price)}`}
                    />
                    <div className="leading-tight">
                      <div className="font-mono text-xs font-bold text-zinc-900">Row {row}</div>
                      <div className="text-[10px] font-medium text-zinc-500">{zone.label}</div>
                    </div>
                  </div>

                  {/* Left Block (1-5) */}
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {leftSeats.map((seat) =>
                      seat ? (
                        <SeatButton
                          key={seat.id}
                          seat={seat}
                          isSelected={selectedSeatIds.includes(seat.id)}
                          isCheckoutActive={isCheckoutActive}
                          onSelect={onToggleSeat}
                        />
                      ) : null,
                    )}
                  </div>

                  {/* Center Aisle */}
                  <div
                    aria-hidden="true"
                    className="flex h-10 w-8 sm:w-10 shrink-0 items-center justify-center border-x border-dashed border-zinc-200 text-[9px] font-semibold tracking-wider text-zinc-400"
                  >
                    AISLE
                  </div>

                  {/* Right Block (6-10) */}
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {rightSeats.map((seat) =>
                      seat ? (
                        <SeatButton
                          key={seat.id}
                          seat={seat}
                          isSelected={selectedSeatIds.includes(seat.id)}
                          isCheckoutActive={isCheckoutActive}
                          onSelect={onToggleSeat}
                        />
                      ) : null,
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

interface SeatButtonProps {
  seat: SeatDTO;
  isSelected: boolean;
  isCheckoutActive: boolean;
  onSelect: (seat: SeatDTO) => void;
}

const SeatButton: React.FC<SeatButtonProps> = ({
  seat,
  isSelected,
  isCheckoutActive,
  onSelect,
}) => {
  const zone = ZONE_CONFIGS[seat.zone];
  const isUnavailable =
    seat.status === 'sold' || (seat.status === 'locked' && !seat.lockedBySelf);
  const isDisabled = isUnavailable || isCheckoutActive;

  let statusClasses = '';
  let statusLabel = 'Available';

  if (isUnavailable) {
    statusClasses =
      'bg-zinc-200 text-zinc-400 border border-zinc-300 cursor-not-allowed opacity-75';
    statusLabel = seat.status === 'sold' ? 'Sold' : 'Locked by another guest';
  } else if (isSelected) {
    statusClasses =
      'bg-orange-600 text-white border-[3px] border-zinc-950 ring-2 ring-zinc-950/35 shadow-sm cursor-pointer';
    statusLabel = 'Selected';
  } else {
    statusClasses =
      'bg-orange-500 text-white border border-orange-600 hover:bg-orange-600 hover:-translate-y-0.5 cursor-pointer';
    statusLabel = 'Available';
  }

  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={() => onSelect(seat)}
      aria-pressed={isSelected}
      aria-label={`Seat ${seat.id}, ${zone.label}, ${formatRupiah(seat.price)}, ${statusLabel}`}
      title={`Seat ${seat.id} (${zone.label} · ${formatRupiah(seat.price)}) — ${statusLabel}`}
      className={`relative flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg font-mono text-xs font-semibold tabular-nums transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 ${statusClasses}`}
    >
      {/* Top 3px Zone Color Bar (Gold / Pink / Yellow) */}
      {!isUnavailable && (
        <span
          aria-hidden="true"
          className={`absolute inset-x-1 top-0.5 h-1 rounded-full ${zone.badgeBgClass}`}
        />
      )}
      <span className="mt-0.5 leading-none">{seat.id}</span>
    </button>
  );
};
