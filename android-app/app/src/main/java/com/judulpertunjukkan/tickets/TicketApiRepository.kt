package com.judulpertunjukkan.tickets

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

class ApiConflictException(message: String) : Exception(message)

class TicketApiRepository(
    private val baseUrl: String = BuildConfig.API_BASE_URL.trimEnd('/')
) {
    suspend fun fetchSeats(sessionId: String): List<SeatDto> = withContext(Dispatchers.IO) {
        val encoded = URLEncoder.encode(sessionId, "UTF-8")
        val json = requestJson("GET", "$baseUrl/api/seats?sessionId=$encoded", null)
        parseSeats(json.getJSONArray("seats"))
    }

    suspend fun lockSeats(sessionId: String, seatIds: List<String>): Pair<List<SeatDto>, Long> =
        withContext(Dispatchers.IO) {
            val body = JSONObject().apply {
                put("sessionId", sessionId)
                put("seatIds", JSONArray(seatIds))
            }
            val json = requestJson("POST", "$baseUrl/api/seats/lock", body)
            val seats = parseSeats(json.getJSONArray("seats"))
            val expiresAt = json.getLong("lockExpiresAt")
            seats to expiresAt
        }

    suspend fun releaseSeats(sessionId: String): List<SeatDto> = withContext(Dispatchers.IO) {
        val body = JSONObject().apply { put("sessionId", sessionId) }
        val json = requestJson("POST", "$baseUrl/api/seats/release", body)
        parseSeats(json.getJSONArray("seats"))
    }

    suspend fun confirmBooking(
        sessionId: String,
        seatIds: List<String>,
        paymentMethod: PaymentMethod,
        vaBank: String?,
        buyer: BuyerFormState
    ): Pair<DigitalTicket, List<SeatDto>> = withContext(Dispatchers.IO) {
        val buyerJson = JSONObject().apply {
            put("fullName", buyer.fullName)
            put("email", buyer.email)
            put("whatsapp", buyer.whatsapp)
            put("identityNumber", buyer.identityNumber)
        }
        val body = JSONObject().apply {
            put("sessionId", sessionId)
            put("seatIds", JSONArray(seatIds))
            put("paymentMethod", paymentMethod.apiValue)
            if (paymentMethod == PaymentMethod.VA && vaBank != null) {
                put("vaBank", vaBank)
            }
            put("buyer", buyerJson)
        }
        val json = requestJson("POST", "$baseUrl/api/bookings/confirm", body)
        val t = json.getJSONObject("ticket")
        val ticket = DigitalTicket(
            bookingCode = t.getString("bookingCode"),
            eventTitle = t.getString("eventTitle"),
            eventDate = t.getString("eventDate"),
            eventTime = t.getString("eventTime"),
            eventLocation = t.getString("eventLocation"),
            buyerName = t.getString("buyerName"),
            zoneCategories = jsonArrayToList(t.getJSONArray("zoneCategories")),
            seatIds = jsonArrayToList(t.getJSONArray("seatIds")),
            totalAmount = t.getInt("totalAmount"),
            paymentMethod = t.getString("paymentMethod"),
            vaBank = t.optString("vaBank").takeIf { it.isNotEmpty() },
            issuedAt = t.getString("issuedAt"),
            maskedIdentityRef = t.getString("maskedIdentityRef")
        )
        val seats = parseSeats(json.getJSONArray("seats"))
        ticket to seats
    }

    private fun requestJson(method: String, urlStr: String, body: JSONObject?): JSONObject {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 10_000
            readTimeout = 15_000
            setRequestProperty("Accept", "application/json")
            if (body != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            }
        }
        try {
            if (body != null) {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
            val json = JSONObject(text)
            if (code !in 200..299) {
                throw ApiConflictException(json.optString("error", "Request failed ($code)"))
            }
            return json
        } finally {
            conn.disconnect()
        }
    }

    private fun parseSeats(array: JSONArray): List<SeatDto> {
        val result = ArrayList<SeatDto>(array.length())
        for (i in 0 until array.length()) {
            val item = array.getJSONObject(i)
            result.add(
                SeatDto(
                    id = item.getString("id"),
                    row = item.getString("row"),
                    number = item.getInt("number"),
                    zone = SeatZone.fromApi(item.getString("zone")),
                    price = item.getInt("price"),
                    status = SeatStatus.fromApi(item.getString("status")),
                    lockedBySelf = item.optBoolean("lockedBySelf", false),
                    lockExpiresAt = if (item.isNull("lockExpiresAt")) null else item.getLong("lockExpiresAt")
                )
            )
        }
        return result
    }

    private fun jsonArrayToList(array: JSONArray): List<String> {
        return List(array.length()) { idx -> array.getString(idx) }
    }
}
