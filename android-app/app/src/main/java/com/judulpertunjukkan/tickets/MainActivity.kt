package com.judulpertunjukkan.tickets

import android.content.Context
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import android.os.Bundle
import android.os.Environment
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import java.io.File
import java.io.FileOutputStream

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = Color(0xFFF8F7F4)
                ) {
                    TicketBookingApp()
                }
            }
        }
    }
}

@Composable
fun TicketBookingApp(vm: TicketViewModel = viewModel()) {
    val state by vm.uiState.collectAsState()

    Column(modifier = Modifier.fillMaxSize()) {
        // Header & Event Info
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF18181B))
                .padding(horizontal = 16.dp, vertical = 14.dp)
        ) {
            Text(
                text = EventConstants.TITLE,
                color = Color.White,
                fontSize = 20.sp,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "${EventConstants.DATE} · ${EventConstants.TIME} · ${EventConstants.LOCATION}",
                color = Color(0xFFD4D4D8),
                fontSize = 12.sp
            )
        }

        when (state.screen) {
            AppScreen.SEAT_MAP -> SeatSelectionScreen(state = state, vm = vm)
            AppScreen.CHECKOUT -> CheckoutScreen(state = state, vm = vm)
            AppScreen.DIGITAL_TICKET -> state.issuedTicket?.let { ticket ->
                DigitalTicketScreen(ticket = ticket, onBackToMap = { vm.backToSeats() })
            }
        }
    }
}

@Composable
fun SeatSelectionScreen(state: TicketUiState, vm: TicketViewModel) {
    val selectedSeats = state.seats.filter { state.selectedSeatIds.contains(it.id) }
    val totalPayment = selectedSeats.sumOf { it.price }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        state.warningMessage?.let { msg ->
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF3C7))) {
                Text(
                    text = msg,
                    modifier = Modifier.padding(12.dp),
                    color = Color(0xFF78350F),
                    fontSize = 13.sp
                )
            }
        }

        // Stage at Top
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(44.dp)
                .background(Color(0xFF18181B), RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp)),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = "STAGE",
                color = Color(0xFFFCD34D),
                fontWeight = FontWeight.Bold,
                letterSpacing = 4.sp
            )
        }

        // Seat Grid with Center Aisle
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            val byId = state.seats.associateBy { it.id }
            EventConstants.ROW_ORDER.forEach { row ->
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = row,
                        modifier = Modifier.width(24.dp),
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                    (1..5).forEach { n ->
                        byId["$row$n"]?.let { seat ->
                            SeatTile(
                                seat = seat,
                                selected = state.selectedSeatIds.contains(seat.id),
                                onClick = { vm.toggleSeat(seat) }
                            )
                        }
                    }
                    Text(
                        text = "AISLE",
                        fontSize = 9.sp,
                        color = Color.Gray,
                        modifier = Modifier.padding(horizontal = 6.dp)
                    )
                    (6..10).forEach { n ->
                        byId["$row$n"]?.let { seat ->
                            SeatTile(
                                seat = seat,
                                selected = state.selectedSeatIds.contains(seat.id),
                                onClick = { vm.toggleSeat(seat) }
                            )
                        }
                    }
                }
            }
        }

        // Booking Summary (Only Seat Numbers & Total Payment, zero fees)
        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = Color.White),
            border = BorderStroke(1.dp, Color(0xFFE4E4E7))
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Booking Summary", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Text(
                    text = "Selected Seats: ${if (selectedSeats.isEmpty()) "None" else selectedSeats.joinToString(", ") { it.id }}",
                    fontFamily = FontFamily.Monospace
                )
                Text(
                    text = "Total Payment: ${formatRupiah(totalPayment)}",
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    fontFamily = FontFamily.Monospace
                )
                Button(
                    onClick = { vm.startCheckout() },
                    enabled = selectedSeats.isNotEmpty() && !state.isSubmitting,
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text(if (state.isSubmitting) "Locking Seats..." else "Proceed to Checkout")
                }
            }
        }
    }
}

@Composable
fun SeatTile(seat: SeatDto, selected: Boolean, onClick: () -> Unit) {
    val unavailable = seat.status == SeatStatus.SOLD || (seat.status == SeatStatus.LOCKED && !seat.lockedBySelf)
    val bg = when {
        unavailable -> Color(0xFFE4E4E7)
        selected -> Color(0xFFEA580C)
        else -> Color(0xFFF97316)
    }
    val borderColor = if (selected) Color(0xFF09090B) else Color.Transparent

    Box(
        modifier = Modifier
            .size(44.dp)
            .background(bg, RoundedCornerShape(8.dp))
            .border(if (selected) 3.dp else 0.dp, borderColor, RoundedCornerShape(8.dp))
            .clickable(enabled = !unavailable, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = seat.id,
            color = if (unavailable) Color(0xFF9CA3AF) else Color.White,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace
        )
    }
}

@Composable
fun CheckoutScreen(state: TicketUiState, vm: TicketViewModel) {
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var whatsapp by remember { mutableStateOf("") }
    var identity by remember { mutableStateOf("") }
    var paymentMethod by remember { mutableStateOf(PaymentMethod.QRIS) }
    var vaBank by remember { mutableStateOf("BCA") }
    var fieldErrors by remember { mutableStateOf<Map<String, String>>(emptyMap()) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF3C7))) {
            Text(
                text = "Seat Lock Timer: ${formatCountdown(state.remainingLockSeconds)}",
                modifier = Modifier.padding(14.dp),
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace
            )
        }

        state.warningMessage?.let {
            Text(text = it, color = Color(0xFFB91C1C), fontSize = 13.sp)
        }

        OutlinedTextField(
            value = fullName,
            onValueChange = { fullName = it },
            label = { Text("Full Name") },
            isError = fieldErrors.containsKey("fullName"),
            modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            isError = fieldErrors.containsKey("email"),
            modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
            value = whatsapp,
            onValueChange = { whatsapp = SecurityValidator.sanitizeDigitsOnly(it, 15) },
            label = { Text("WhatsApp Number (Digits Only)") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
            isError = fieldErrors.containsKey("whatsapp"),
            modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
            value = identity,
            onValueChange = { identity = SecurityValidator.sanitizeDigitsOnly(it, 16) },
            label = { Text("NIK / Student ID (Digits Only)") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            isError = fieldErrors.containsKey("identityNumber"),
            modifier = Modifier.fillMaxWidth()
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = paymentMethod == PaymentMethod.QRIS,
                onClick = { paymentMethod = PaymentMethod.QRIS },
                label = { Text("QRIS") }
            )
            FilterChip(
                selected = paymentMethod == PaymentMethod.VA,
                onClick = { paymentMethod = PaymentMethod.VA },
                label = { Text("Virtual Account ($vaBank)") }
            )
        }

        Button(
            onClick = {
                val res = SecurityValidator.validateBuyer(
                    BuyerFormState(fullName, email, whatsapp, identity)
                )
                if (!res.valid) {
                    fieldErrors = res.errors
                } else {
                    fieldErrors = emptyMap()
                    vm.confirmPayment(res.sanitized, paymentMethod, vaBank)
                }
            },
            enabled = !state.isSubmitting,
            modifier = Modifier.fillMaxWidth().height(48.dp)
        ) {
            Text(if (state.isSubmitting) "Processing..." else "Confirm Payment")
        }

        OutlinedButton(
            onClick = { vm.cancelCheckout() },
            modifier = Modifier.fillMaxWidth().height(48.dp)
        ) {
            Text("Cancel & Release Seats")
        }
    }
}

@Composable
fun DigitalTicketScreen(ticket: DigitalTicket, onBackToMap: () -> Unit) {
    val context = LocalContext.current
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = Color.White),
            border = BorderStroke(1.5.dp, Color(0xFF18181B))
        ) {
            Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("OFFICIAL DIGITAL E-TICKET", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text(ticket.eventTitle, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Text("${ticket.eventDate} · ${ticket.eventTime} · ${ticket.eventLocation}", fontSize = 12.sp)
                HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
                Text("ENTRY VERIFICATION CODE", fontSize = 11.sp, color = Color.Gray)
                Text(
                    text = ticket.bookingCode,
                    fontSize = 28.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace
                )
                Text("Buyer Name: ${ticket.buyerName}")
                Text("Zone Category: ${ticket.zoneCategories.joinToString(" / ")}")
                Text("Seat Number(s): ${ticket.seatIds.joinToString(", ")}", fontFamily = FontFamily.Monospace)
                Text("Total Paid: ${formatRupiah(ticket.totalAmount)}", fontFamily = FontFamily.Monospace)
            }
        }

        Button(
            onClick = { saveTicketPdfOnAndroid(context, ticket) },
            modifier = Modifier.fillMaxWidth().height(48.dp)
        ) {
            Text("Download PDF E-Ticket")
        }

        OutlinedButton(
            onClick = onBackToMap,
            modifier = Modifier.fillMaxWidth().height(48.dp)
        ) {
            Text("Back to Seat Map")
        }
    }
}

fun saveTicketPdfOnAndroid(context: Context, ticket: DigitalTicket) {
    val pdf = PdfDocument()
    val pageInfo = PdfDocument.PageInfo.Builder(420, 595, 1).create()
    val page = pdf.startPage(pageInfo)
    val canvas = page.canvas
    val paint = Paint().apply { textSize = 14f }

    canvas.drawText("OFFICIAL DIGITAL E-TICKET", 32f, 48f, paint)
    canvas.drawText(ticket.eventTitle, 32f, 76f, paint)
    canvas.drawText("Verification Code: ${ticket.bookingCode}", 32f, 116f, paint)
    canvas.drawText("Buyer: ${ticket.buyerName}", 32f, 146f, paint)
    canvas.drawText("Zone: ${ticket.zoneCategories.joinToString(" / ")}", 32f, 174f, paint)
    canvas.drawText("Seats: ${ticket.seatIds.joinToString(", ")}", 32f, 202f, paint)
    canvas.drawText("Total: ${formatRupiah(ticket.totalAmount)}", 32f, 230f, paint)

    pdf.finishPage(page)
    val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS) ?: context.filesDir
    val outFile = File(dir, "E-Ticket-${ticket.bookingCode}.pdf")
    FileOutputStream(outFile).use { pdf.writeTo(it) }
    pdf.close()
    Toast.makeText(context, "Saved PDF to ${outFile.name}", Toast.LENGTH_LONG).show()
}
