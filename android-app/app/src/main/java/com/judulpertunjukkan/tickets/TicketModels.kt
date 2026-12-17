package com.judulpertunjukkan.tickets

import java.text.NumberFormat
import java.util.Locale

enum class SeatZone(
    val label: String,
    val price: Int,
    val colorHex: Long,
    val rows: List<String>
) {
    VVIP("VVIP", 100_000, 0xFFD4AF37, listOf("A", "B")),
    VIP("VIP", 75_000, 0xFFEC4899, listOf("C", "D")),
    CAT1("CAT 1", 50_000, 0xFFEAB308, listOf("E", "F", "G"));

    companion object {
        fun fromApi(raw: String): SeatZone = when (raw) {
            "VVIP" -> VVIP
            "VIP" -> VIP
            else -> CAT1
        }
    }
}

enum class SeatStatus {
    AVAILABLE, LOCKED, SOLD;

    companion object {
        fun fromApi(raw: String): SeatStatus = when (raw) {
            "locked" -> LOCKED
            "sold" -> SOLD
            else -> AVAILABLE
        }
    }
}

enum class PaymentMethod(val apiValue: String, val label: String) {
    QRIS("qris", "QRIS Instant Payment"),
    VA("va", "Virtual Account Transfer")
}

data class SeatDto(
    val id: String,
    val row: String,
    val number: Int,
    val zone: SeatZone,
    val price: Int,
    val status: SeatStatus,
    val lockedBySelf: Boolean,
    val lockExpiresAt: Long?
)

data class BuyerFormState(
    val fullName: String = "",
    val email: String = "",
    val whatsapp: String = "",
    val identityNumber: String = ""
)

data class DigitalTicket(
    val bookingCode: String,
    val eventTitle: String,
    val eventDate: String,
    val eventTime: String,
    val eventLocation: String,
    val buyerName: String,
    val zoneCategories: List<String>,
    val seatIds: List<String>,
    val totalAmount: Int,
    val paymentMethod: String,
    val vaBank: String?,
    val issuedAt: String,
    val maskedIdentityRef: String
)

object EventConstants {
    const val TITLE = "Judul Pertunjukkan"
    const val DATE = "December 01–02, 2026"
    const val TIME = "08.00 WIB – 09.30 WIB"
    const val LOCATION = "Korean"
    const val MAX_SEATS = 2
    val ROW_ORDER = listOf("A", "B", "C", "D", "E", "F", "G")
}

fun formatRupiah(amount: Int): String {
    val nf = NumberFormat.getNumberInstance(Locale.US)
    return "Rp ${nf.format(amount)}"
}

fun formatCountdown(seconds: Int): String {
    val clamped = seconds.coerceAtLeast(0)
    val mins = clamped / 60
    val secs = clamped % 60
    return "%02d:%02d".format(mins, secs)
}
