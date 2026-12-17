import React from 'react';
import { ArrowLeft, CheckCircle2, Download, Printer } from 'lucide-react';
import { formatRupiah, type DigitalTicket } from '../shared/types.ts';
import { downloadTicketPdf } from '../utils/pdfTicket.ts';

interface DigitalTicketViewProps {
  ticket: DigitalTicket;
  onBookAnother: () => void;
}

export const DigitalTicketView: React.FC<DigitalTicketViewProps> = ({
  ticket,
  onBookAnother,
}) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <section
      aria-labelledby="eticket-heading"
      className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10"
    >
      {/* Confirmation Banner (hidden on print) */}
      <div className="print-hidden mb-6 flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <h1 id="eticket-heading" className="font-display text-lg font-bold text-zinc-950">
              Booking Confirmed — Digital E-Ticket Issued
            </h1>
            <p className="mt-0.5 text-sm text-zinc-700">
              Save your PDF or print this pass. Present the alphanumeric code at venue entry.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBookAnother}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:self-center"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Seat Map</span>
        </button>
      </div>

      {/* Print-Friendly Digital E-Ticket Card (strictly NO QR codes or barcodes) */}
      <article className="print-ticket-shell overflow-hidden rounded-2xl border border-zinc-900 bg-white shadow-sm">
        {/* Top Dark Ticket Header */}
        <div className="bg-zinc-950 px-6 py-6 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
            <span className="font-semibold tracking-wider uppercase text-amber-300">
              Official Digital E-Ticket
            </span>
            <span className="font-mono tabular-nums">
              Issued {new Date(ticket.issuedAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>

          <h2 className="font-display mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            {ticket.eventTitle}
          </h2>

          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-300">
            <span>{ticket.eventDate}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{ticket.eventTime}</span>
            <span aria-hidden="true">·</span>
            <span>Venue: {ticket.eventLocation}</span>
          </div>
        </div>

        {/* Alphanumeric Entry Verification Code Block (No QR / No Barcode) */}
        <div className="border-b border-dashed border-zinc-300 bg-[#F8F7F4] px-6 py-6 sm:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Entry Verification Code
              </div>
              <div className="font-mono tabular-nums mt-1 text-3xl font-bold tracking-wider text-zinc-950 sm:text-4xl">
                {ticket.bookingCode}
              </div>
            </div>
            <div className="text-xs text-zinc-600 sm:text-right">
              <div>Alphanumeric Gate Check</div>
              <div className="mt-0.5 text-zinc-500">No barcode or QR scan required</div>
            </div>
          </div>
        </div>

        {/* Ticket Details Grid */}
        <div className="grid grid-cols-1 gap-6 px-6 py-6 sm:grid-cols-2 sm:px-8">
          <div>
            <div className="text-xs font-medium text-zinc-500">Event Name</div>
            <div className="mt-1 text-base font-semibold text-zinc-950">{ticket.eventTitle}</div>
          </div>

          <div>
            <div className="text-xs font-medium text-zinc-500">Buyer Name</div>
            <div className="mt-1 text-base font-semibold text-zinc-950">{ticket.buyerName}</div>
          </div>

          <div>
            <div className="text-xs font-medium text-zinc-500">Zone Category</div>
            <div className="mt-1 text-base font-semibold text-zinc-950">
              {ticket.zoneCategories.join(' / ')}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-zinc-500">Seat Number(s)</div>
            <div className="font-mono tabular-nums mt-1 text-lg font-bold text-zinc-950">
              {ticket.seatIds.join(', ')}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-zinc-500">Total Payment</div>
            <div className="font-mono tabular-nums mt-1 text-base font-semibold text-zinc-950">
              {formatRupiah(ticket.totalAmount)}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-zinc-500">Payment Channel</div>
            <div className="mt-1 text-sm font-medium text-zinc-800">
              {ticket.paymentMethod === 'qris'
                ? 'QRIS Instant Payment'
                : `Virtual Account (${ticket.vaBank ?? 'BCA'})`}
            </div>
          </div>
        </div>

        {/* Privacy-safe Footer */}
        <div className="border-t border-zinc-200 bg-[#F8F7F4] px-6 py-4 text-xs text-zinc-500 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Present code <strong className="font-mono text-zinc-900">{ticket.bookingCode}</strong>{' '}
              and photo ID at venue check-in.
            </span>
            <span className="font-mono tabular-nums">ID Ref: {ticket.maskedIdentityRef}</span>
          </div>
        </div>
      </article>

      {/* Download PDF & Print Actions */}
      <div className="print-hidden mt-6 flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 transition-colors cursor-pointer"
        >
          <Printer className="h-4 w-4" />
          <span>Print E-Ticket</span>
        </button>

        <button
          type="button"
          onClick={() => downloadTicketPdf(ticket)}
          className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 transition-colors cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>Download PDF</span>
        </button>
      </div>
    </section>
  );
};
