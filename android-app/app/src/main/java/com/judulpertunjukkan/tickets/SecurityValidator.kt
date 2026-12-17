package com.judulpertunjukkan.tickets

object SecurityValidator {
    private val CONTROL_CHARS = Regex("[\\u0000-\\u001F\\u007F]")
    private val UNSAFE_CHARS = Regex("[<>\"`]")
    private val SCRIPT_SCHEME = Regex("(javascript:|data:|vbscript:)", RegexOption.IGNORE_CASE)

    private val NAME_REGEX = Regex("^[a-zA-Z\\u00C0-\\u024F\\s'.-]{2,80}$")
    private val EMAIL_REGEX = Regex("^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$")
    private val WHATSAPP_DIGITS = Regex("^\\d{9,15}$")
    private val IDENTITY_DIGITS = Regex("^\\d{8,16}$")

    fun sanitizePlainText(input: String, maxLength: Int = 120): String {
        return input
            .replace(CONTROL_CHARS, "")
            .replace(UNSAFE_CHARS, "")
            .replace(SCRIPT_SCHEME, "")
            .replace(Regex("\\s+"), " ")
            .trim()
            .take(maxLength)
    }

    fun sanitizeDigitsOnly(input: String, maxLength: Int = 16): String {
        return input.filter { it.isDigit() }.take(maxLength)
    }

    fun maskIdentityNumber(digits: String): String {
        val clean = sanitizeDigitsOnly(digits, 16)
        return if (clean.length < 4) "••••" else "•••• •••• ${clean.takeLast(4)}"
    }

    data class ValidationResult(
        val valid: Boolean,
        val errors: Map<String, String>,
        val sanitized: BuyerFormState
    )

    fun validateBuyer(form: BuyerFormState): ValidationResult {
        val fullName = sanitizePlainText(form.fullName, 80)
        val email = sanitizePlainText(form.email, 120).lowercase()
        val whatsapp = form.whatsapp.trim()
        val identity = form.identityNumber.trim()

        val errors = mutableMapOf<String, String>()
        if (!NAME_REGEX.matches(fullName)) {
            errors["fullName"] = "Enter a valid full name (2–80 characters)."
        }
        if (email.length > 120 || !EMAIL_REGEX.matches(email)) {
            errors["email"] = "Enter a valid email address."
        }
        if (!WHATSAPP_DIGITS.matches(whatsapp)) {
            errors["whatsapp"] = "WhatsApp must be digits only (9–15 digits)."
        }
        if (!IDENTITY_DIGITS.matches(identity)) {
            errors["identityNumber"] = "NIK / Student ID must be digits only (8–16 digits)."
        }

        return ValidationResult(
            valid = errors.isEmpty(),
            errors = errors,
            sanitized = BuyerFormState(
                fullName = fullName,
                email = email,
                whatsapp = sanitizeDigitsOnly(whatsapp, 15),
                identityNumber = sanitizeDigitsOnly(identity, 16)
            )
        )
    }
}
