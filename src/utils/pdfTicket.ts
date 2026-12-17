import { jsPDF } from 'jspdf';
import { formatRupiah, type DigitalTicket } from '../shared/types.ts';

/**
 * Generates a crisp, print-ready vector PDF Digital E-Ticket client-side via jsPDF.
 * Intentionally omits QR codes and barcodes per event entry verification specification
 * (uses Alphanumeric Booking Code verification only).
 */
export function downloadTicketPdf(ticket: DigitalTicket): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // Outer architectural frame
  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(0.6);
  doc.rect(margin - 2, 12, contentWidth + 4, 184);

  // Header band
  doc.setFillColor(24, 24, 27);
  doc.rect(margin - 2, 12, contentWidth + 4, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('OFFICIAL DIGITAL E-TICKET', margin + 4, 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(ticket.eventTitle, margin + 4, 29);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(212, 212, 216);
  doc.text(`${ticket.eventDate}  |  ${ticket.eventTime}  |  ${ticket.eventLocation}`, margin + 4, 35.5);

  // Entry Verification Code Box (Alphanumeric only, no QR/barcode)
  doc.setFillColor(248, 247, 244);
  doc.setDrawColor(212, 212, 216);
  doc.setLineWidth(0.4);
  doc.rect(margin + 2, 47, contentWidth - 4, 24, 'FD');

  doc.setTextColor(82, 82, 91);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('ENTRY VERIFICATION CODE', margin + 6, 54);

  doc.setTextColor(24, 24, 27);
  doc.setFont('courier', 'bold');
  doc.setFontSize(19);
  doc.text(ticket.bookingCode, margin + 6, 65);

  // Details grid
  let y = 82;
  const addField = (label: string, value: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(113, 113, 122);
    doc.text(label, margin + 2, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    doc.text(value, margin + 2, y + 5.5);

    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.25);
    doc.line(margin + 2, y + 9.5, pageWidth - margin - 2, y + 9.5);
    y += 16;
  };

  addField('Buyer Name', ticket.buyerName);
  addField('Zone Category', ticket.zoneCategories.join(' / '));
  addField('Seat Number(s)', ticket.seatIds.join(', '));
  addField(
    'Total Paid (No Admin Fee)',
    `${formatRupiah(ticket.totalAmount)} via ${
      ticket.paymentMethod === 'qris'
        ? 'QRIS'
        : `Virtual Account (${ticket.vaBank ?? 'BCA'})`
    }`,
  );
  addField('Venue & Schedule', `${ticket.eventLocation} — ${ticket.eventDate}, ${ticket.eventTime}`);

  // Footer note
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(113, 113, 122);
  doc.text(
    'Present this alphanumeric verification code and matching photo ID at venue entry.',
    margin + 2,
    174,
  );
  doc.text(
    `Issued: ${new Date(ticket.issuedAt).toLocaleString('en-US')}   |   ID Ref: ${ticket.maskedIdentityRef}`,
    margin + 2,
    181,
  );

  const safeFileCode = ticket.bookingCode.replace(/[^A-Z0-9-]/gi, '');
  doc.save(`E-Ticket-${safeFileCode}.pdf`);
}
