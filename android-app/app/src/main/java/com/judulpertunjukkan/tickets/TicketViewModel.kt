package com.judulpertunjukkan.tickets

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

enum class AppScreen { SEAT_MAP, CHECKOUT, DIGITAL_TICKET }

data class TicketUiState(
    val seats: List<SeatDto> = emptyList(),
    val selectedSeatIds: List<String> = emptyList(),
    val screen: AppScreen = AppScreen.SEAT_MAP,
    val isLoading: Boolean = true,
    val isSubmitting: Boolean = false,
    val warningMessage: String? = null,
    val remainingLockSeconds: Int = 0,
    val issuedTicket: DigitalTicket? = null
)

class TicketViewModel(
    private val repository: TicketApiRepository = TicketApiRepository()
) : ViewModel() {

    private val sessionId: String = UUID.randomUUID().toString()
    private val _uiState = MutableStateFlow(TicketUiState())
    val uiState: StateFlow<TicketUiState> = _uiState.asStateFlow()

    private var countdownJob: Job? = null

    init {
        refreshSeats()
    }

    fun refreshSeats() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, warningMessage = null) }
            runCatching { repository.fetchSeats(sessionId) }
                .onSuccess { seats ->
                    _uiState.update { it.copy(seats = seats, isLoading = false) }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(isLoading = false, warningMessage = err.message ?: "Failed to load seats.")
                    }
                }
        }
    }

    fun toggleSeat(seat: SeatDto) {
        if (seat.status == SeatStatus.SOLD || (seat.status == SeatStatus.LOCKED && !seat.lockedBySelf)) {
            return
        }
        _uiState.update { current ->
            val selected = current.selectedSeatIds
            if (selected.contains(seat.id)) {
                current.copy(selectedSeatIds = selected - seat.id, warningMessage = null)
            } else if (selected.size >= EventConstants.MAX_SEATS) {
                current.copy(
                    warningMessage = "Maximum of ${EventConstants.MAX_SEATS} seats per transaction."
                )
            } else {
                current.copy(selectedSeatIds = selected + seat.id, warningMessage = null)
            }
        }
    }

    fun startCheckout() {
        val selected = _uiState.value.selectedSeatIds
        if (selected.isEmpty()) return

        viewModelScope.launch {
            _uiState.update { it.copy(isSubmitting = true, warningMessage = null) }
            runCatching { repository.lockSeats(sessionId, selected) }
                .onSuccess { (seats, expiresAt) ->
                    _uiState.update {
                        it.copy(
                            seats = seats,
                            screen = AppScreen.CHECKOUT,
                            isSubmitting = false
                        )
                    }
                    startCountdown(expiresAt)
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(isSubmitting = false, warningMessage = err.message)
                    }
                    refreshSeats()
                }
        }
    }

    fun cancelCheckout() {
        countdownJob?.cancel()
        viewModelScope.launch {
            runCatching { repository.releaseSeats(sessionId) }
                .onSuccess { seats ->
                    _uiState.update {
                        it.copy(
                            seats = seats,
                            screen = AppScreen.SEAT_MAP,
                            remainingLockSeconds = 0
                        )
                    }
                }
        }
    }

    fun confirmPayment(buyer: BuyerFormState, paymentMethod: PaymentMethod, vaBank: String?) {
        val seatIds = _uiState.value.selectedSeatIds
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmitting = true, warningMessage = null) }
            runCatching { repository.confirmBooking(sessionId, seatIds, paymentMethod, vaBank, buyer) }
                .onSuccess { (ticket, seats) ->
                    countdownJob?.cancel()
                    _uiState.update {
                        it.copy(
                            seats = seats,
                            selectedSeatIds = emptyList(),
                            issuedTicket = ticket,
                            screen = AppScreen.DIGITAL_TICKET,
                            isSubmitting = false,
                            remainingLockSeconds = 0
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(isSubmitting = false, warningMessage = err.message)
                    }
                }
        }
    }

    fun backToSeats() {
        _uiState.update { it.copy(screen = AppScreen.SEAT_MAP) }
    }

    private fun startCountdown(expiresAtMs: Long) {
        countdownJob?.cancel()
        countdownJob = viewModelScope.launch {
            while (true) {
                val sec = ((expiresAtMs - System.currentTimeMillis()) / 1000L).toInt().coerceAtLeast(0)
                _uiState.update { it.copy(remainingLockSeconds = sec) }
                if (sec <= 0) {
                    runCatching { repository.releaseSeats(sessionId) }
                    _uiState.update {
                        it.copy(
                            screen = AppScreen.SEAT_MAP,
                            selectedSeatIds = emptyList(),
                            warningMessage = "Your 10-minute seat lock expired and seats were released."
                        )
                    }
                    refreshSeats()
                    break
                }
                delay(1000L)
            }
        }
    }
}
