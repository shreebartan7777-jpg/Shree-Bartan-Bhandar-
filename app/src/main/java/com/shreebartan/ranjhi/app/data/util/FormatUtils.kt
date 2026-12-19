package com.shreebartan.ranjhi.app.data.util

import com.shreebartan.ranjhi.app.BuildConfig
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.BlockReminderStatus
import com.shreebartan.ranjhi.app.data.model.HighlightType
import com.shreebartan.ranjhi.app.data.model.LedgerBillGroup
import com.shreebartan.ranjhi.app.data.model.LedgerSummary
import com.shreebartan.ranjhi.app.data.model.LedgerWindowMeta
import com.shreebartan.ranjhi.app.data.model.Product
import com.shreebartan.ranjhi.app.data.model.ProductHighlight
import com.shreebartan.ranjhi.app.data.model.ProductPricing
import com.shreebartan.ranjhi.app.data.model.ProductSizeOptions
import com.shreebartan.ranjhi.app.data.model.ProductSizeRates
import com.shreebartan.ranjhi.app.data.model.SizeRateEntry
import com.shreebartan.ranjhi.app.data.model.Transaction
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import java.math.BigDecimal
import java.math.RoundingMode
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.roundToLong

object FormatUtils {

    private val hindiMonths = listOf(
        "जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून",
        "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"
    )

    private val englishShortMonths = listOf(
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    )

    const val DEFAULT_BRAND_NAME_HI = "श्री बर्तन भंडार"
    const val DEFAULT_BRAND_NAME_EN = "Shree Bartan Bhandar"
    const val DEFAULT_BRAND_NAME = DEFAULT_BRAND_NAME_HI

    fun isLegacyShopName(raw: String?): Boolean {
        val cleaned = raw?.trim()?.replace(Regex("\\s+"), " ").orEmpty()
        if (cleaned.isEmpty()) return true
        val lower = cleaned.lowercase(Locale.ROOT)
        return lower == "श्री बर्तन स्टोर" ||
            lower == "श्री बर्तन भंडार" ||
            lower == "shree bartan store" ||
            lower == "shree bartan bhandar" ||
            lower == "shri bartan store" ||
            lower == "shri bartan bhandar" ||
            lower == "shree metals" ||
            lower == "shri metals" ||
            lower.contains("श्री बर्तन स्टोर") ||
            lower.contains("श्री बर्तन भंडार") ||
            lower.contains("shree bartan") ||
            lower.contains("shri bartan") ||
            lower.contains("metals & enterprises") ||
            lower.contains("मेटल्स") ||
            lower.contains("श्री metals")
    }

    fun resolveShopDisplayName(
        rawShopName: String?,
        lang: AppLanguage = AppLanguage.HI
    ): String {
        val cleaned = rawShopName?.trim().orEmpty()
        return if (cleaned.isEmpty() || isLegacyShopName(cleaned)) {
            lang.pick(DEFAULT_BRAND_NAME_HI, DEFAULT_BRAND_NAME_EN)
        } else {
            cleaned
        }
    }

    fun normalizePhone10(raw: String?): String {
        val digits = raw.orEmpty().filter { it.isDigit() }
        return if (digits.length >= 10) digits.takeLast(10) else digits
    }

    fun formatPhoneDisplay(raw: String): String {
        val clean = normalizePhone10(raw)
        if (clean.length != 10) return raw.trim()
        return "+91 ${clean.substring(0, 5)} ${clean.substring(5)}"
    }

    fun formatINR(amount: Double): String {
        if (!amount.isFinite()) return "₹ 0"
        val sign = if (amount < -0.005) "-" else ""
        val totalPaise = (abs(amount) * 100.0).roundToLong()
        val rupees = totalPaise / 100L
        val paise = (totalPaise % 100L).toInt()
        val formattedInt = formatIndianGrouping(rupees)
        return if (paise == 0) {
            "${sign}₹ $formattedInt"
        } else {
            "${sign}₹ $formattedInt.${String.format(Locale.US, "%02d", paise)}"
        }
    }

    private fun formatIndianGrouping(n: Long): String {
        val s = abs(n).toString()
        if (s.length <= 3) return s
        val last3 = s.takeLast(3)
        val rest = s.dropLast(3)
        val sb = StringBuilder()
        var i = rest.length
        while (i > 0) {
            val start = max(0, i - 2)
            if (sb.isNotEmpty()) sb.insert(0, ',')
            sb.insert(0, rest.substring(start, i))
            i = start
        }
        sb.append(',').append(last3)
        return sb.toString()
    }

    fun formatQuantity(qty: Double): String {
        val isWhole = abs(qty - qty.roundToLong()) < 0.001
        return if (isWhole) {
            qty.roundToLong().toString()
        } else {
            DecimalFormat("#.##", DecimalFormatSymbols(Locale.US)).format(qty)
        }
    }

    fun parseDate(raw: String?): Date? {
        val text = raw?.trim().orEmpty()
        if (text.isEmpty()) return null
        val patterns = listOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
            "yyyy-MM-dd'T'HH:mm:ssXXX",
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            "yyyy-MM-dd'T'HH:mm:ss",
            "yyyy-MM-dd HH:mm:ss",
            "yyyy-MM-dd",
            "dd/MM/yyyy",
            "dd-MM-yyyy"
        )
        for (p in patterns) {
            runCatching {
                val sdf = SimpleDateFormat(p, Locale.US)
                if (p.endsWith("'Z'")) sdf.timeZone = TimeZone.getTimeZone("UTC")
                sdf.parse(text)
            }.getOrNull()?.let { return it }
        }
        return null
    }

    fun formatHindiDate(raw: String?, lang: AppLanguage): String {
        val date = parseDate(raw) ?: return raw?.take(10).orEmpty()
        val cal = Calendar.getInstance().apply { time = date }
        val day = cal.get(Calendar.DAY_OF_MONTH)
        val monthIdx = cal.get(Calendar.MONTH).coerceIn(0, 11)
        val year = cal.get(Calendar.YEAR)
        return if (lang == AppLanguage.HI) {
            String.format(Locale.US, "%02d %s %04d", day, hindiMonths[monthIdx], year)
        } else {
            String.format(Locale.US, "%02d %s %04d", day, englishShortMonths[monthIdx], year)
        }
    }

    fun getMonthKey(raw: String?): String {
        val date = parseDate(raw) ?: return raw?.takeIf { it.length >= 7 }?.substring(0, 7).orEmpty()
        val cal = Calendar.getInstance().apply { time = date }
        return String.format(Locale.US, "%04d-%02d", cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1)
    }

    fun formatMonthLabel(monthKey: String, lang: AppLanguage): String {
        val parts = monthKey.split("-")
        if (parts.size != 2) return monthKey
        val year = parts[0].toIntOrNull() ?: return monthKey
        val monthIdx = (parts[1].toIntOrNull() ?: return monthKey) - 1
        if (monthIdx !in 0..11) return monthKey
        val monthName = if (lang == AppLanguage.HI) hindiMonths[monthIdx] else englishShortMonths[monthIdx]
        return "$monthName $year"
    }

    fun isAccountRestricted(status: String?): Boolean {
        val s = status?.trim()?.lowercase(Locale.ROOT).orEmpty()
        return s in setOf("blocked", "inactive", "suspended", "closed", "locked", "restricted")
    }

    fun getStatusLabel(status: String?, lang: AppLanguage): String {
        return when (status?.trim()?.lowercase(Locale.ROOT)) {
            "blocked", "locked", "restricted" -> lang.pick("अवरुद्ध (Blocked)", "Blocked")
            "inactive", "closed", "suspended" -> lang.pick("निष्क्रिय", "Inactive")
            else -> lang.pick("सक्रिय", "Active")
        }
    }

    fun normalizeTransactionType(type: String?): String {
        return when (type?.trim()?.uppercase(Locale.ROOT)) {
            "GOODS_PROVIDED", "PURCHASE", "SALE", "BILL" -> "GOODS_PROVIDED"
            "PAYMENT_DEPOSIT", "PAYMENT", "DEPOSIT" -> "PAYMENT_DEPOSIT"
            "GOODS_RETURNED", "RETURN" -> "GOODS_RETURNED"
            else -> type?.trim()?.uppercase(Locale.ROOT).orEmpty()
        }
    }

    fun getTransactionTypeLabel(type: String?, lang: AppLanguage): String {
        return when (normalizeTransactionType(type)) {
            "GOODS_PROVIDED" -> lang.pick("सामान खरीदारी", "Purchase")
            "PAYMENT_DEPOSIT" -> lang.pick("भुगतान जमा", "Payment Deposit")
            "GOODS_RETURNED" -> lang.pick("सामान वापसी", "Goods Returned")
            else -> lang.pick("लेन-देन", "Entry")
        }
    }

    fun computeLedgerSummary(transactions: List<Transaction>): LedgerSummary {
        var totalGoods = 0.0
        var totalDeposit = 0.0
        var totalReturned = 0.0
        transactions.forEach { tx ->
            when (normalizeTransactionType(tx.type)) {
                "GOODS_PROVIDED" -> totalGoods += tx.totalAmount
                "PAYMENT_DEPOSIT" -> totalDeposit += tx.totalAmount
                "GOODS_RETURNED" -> totalReturned += tx.totalAmount
            }
        }
        val netBalance = totalGoods - totalDeposit - totalReturned
        return LedgerSummary(
            totalGoods = totalGoods,
            totalDeposit = totalDeposit,
            totalReturned = totalReturned,
            netBalance = netBalance
        )
    }

    fun groupLedgerTransactions(transactions: List<Transaction>): List<LedgerBillGroup> {
        if (transactions.isEmpty()) return emptyList()
        val sorted = transactions.sortedWith(
            compareByDescending<Transaction> { parseDate(it.date)?.time ?: 0L }
                .thenByDescending { it.id }
        )
        val dateTypeGroups = LinkedHashMap<String, MutableList<Transaction>>()
        sorted.forEach { tx ->
            val normalizedType = normalizeTransactionType(tx.type)
            val key = if (normalizedType == "GOODS_PROVIDED") {
                "${tx.date.take(16)}_${normalizedType}_${tx.customerId}"
            } else {
                "single_${tx.id}"
            }
            dateTypeGroups.getOrPut(key) { mutableListOf() }.add(tx)
        }
        return dateTypeGroups.values.mapNotNull { items ->
            val first = items.firstOrNull() ?: return@mapNotNull null
            val normalizedType = normalizeTransactionType(first.type)
            LedgerBillGroup(
                id = "${normalizedType}_${first.id}_${items.size}",
                type = normalizedType,
                customerId = first.customerId,
                date = first.date,
                totalAmount = items.sumOf { it.totalAmount },
                items = items,
                isMultiItem = items.size > 1
            )
        }
    }

    fun computeBlockReminderStatus(
        transactions: List<Transaction>,
        netBalance: Double,
        status: String?,
        ledgerMeta: LedgerWindowMeta?
    ): BlockReminderStatus? {
        if (isAccountRestricted(status) || netBalance <= 0.0) return null
        val lastPayDateStr = ledgerMeta?.latestPaymentDate
            ?: transactions.filter { normalizeTransactionType(it.type) == "PAYMENT_DEPOSIT" }
                .maxByOrNull { parseDate(it.date)?.time ?: 0L }?.date
        val refDateStr = lastPayDateStr
            ?: ledgerMeta?.oldestGoodsDate
            ?: transactions.filter { normalizeTransactionType(it.type) == "GOODS_PROVIDED" }
                .minByOrNull { parseDate(it.date)?.time ?: Long.MAX_VALUE }?.date
            ?: return null
        val refDate = parseDate(refDateStr) ?: return null
        val diffMs = System.currentTimeMillis() - refDate.time
        val days = (diffMs / (1000L * 60L * 60L * 24L)).toInt()
        if (days < 60) return null
        val remaining = (90 - days).coerceAtLeast(0)
        return BlockReminderStatus(
            isUrgent = days >= 80,
            daysSincePayment = days,
            daysRemaining = remaining,
            lastReferenceDate = refDateStr,
            hasPreviousPayment = !lastPayDateStr.isNullOrBlank()
        )
    }

    private val lenientJson = Json {
        isLenient = true
        ignoreUnknownKeys = true
    }

    private val cloudinaryTransformTokenRegex = Regex("^[a-z]{1,3}_.+")

    fun normalizeImageUrl(raw: String?): String? {
        val cleaned = raw
            ?.trim()
            ?.trim('"', '\'')
            ?.replace("\\/", "/")
            ?.trim()
            .orEmpty()
        if (cleaned.isEmpty() || cleaned.equals("null", ignoreCase = true)) return null
        return when {
            cleaned.startsWith("https://", ignoreCase = true) -> cleaned
            cleaned.startsWith("http://", ignoreCase = true) -> "https://" + cleaned.substring(7)
            cleaned.startsWith("//") -> "https:$cleaned"
            cleaned.startsWith("/") -> "${BuildConfig.API_BASE_URL.trimEnd('/')}$cleaned"
            cleaned.startsWith("data:image/", ignoreCase = true) -> cleaned
            else -> null
        }
    }

    private fun extractUrlsFromString(raw: String, out: MutableSet<String>) {
        val content = raw.trim()
        if (content.isEmpty()) return

        // Try strict JSON decoding first when content looks like a JSON array, object, or quoted string
        if (content.startsWith("[") || content.startsWith("{") || content.startsWith("\"")) {
            val parsed = runCatching { lenientJson.parseToJsonElement(content) }.getOrNull()
            if (parsed != null && (parsed !is JsonPrimitive || parsed.content != content)) {
                extractUrlsFromElement(parsed, out)
                if (out.isNotEmpty()) return
            }
        }

        // Single valid URL directly (preserves commas inside Cloudinary transformations!)
        normalizeImageUrl(content)?.let { single ->
            // Split if multiple URLs are concatenated inside one string (comma, newline, semicolon, pipe, or whitespace before http(s)://)
            val splitMulti = content
                .split(Regex("[\\n\\r;|]+|(?:,|\\s+)(?=\\s*(?:https?:)?//)"))
                .mapNotNull { normalizeImageUrl(it) }
            if (splitMulti.size > 1) {
                out.addAll(splitMulti)
            } else {
                out.add(single)
            }
            return
        }

        // Fallback regex extraction for any embedded http(s) URLs inside malformed strings
        Regex("""https?://[^\s"'<>\]}]+""").findAll(content.replace("\\/", "/")).forEach { match ->
            normalizeImageUrl(match.value.trimEnd(',', ';'))?.let { out.add(it) }
        }
    }

    private fun extractUrlsFromElement(element: JsonElement?, out: MutableSet<String>) {
        when (element) {
            null -> Unit
            is JsonArray -> {
                element.forEach { child -> extractUrlsFromElement(child, out) }
            }
            is JsonObject -> {
                val keys = listOf("secure_url", "secureUrl", "url", "uri", "image_uri", "imageUri", "imageUrl", "src")
                keys.forEach { key ->
                    element[key]?.let { extractUrlsFromElement(it, out) }
                }
            }
            is JsonPrimitive -> {
                if (element.isString) {
                    extractUrlsFromString(element.content, out)
                }
            }
        }
    }

    fun parseProductImages(product: Product): List<String> {
        val list = linkedSetOf<String>()
        // Prefer multi-image fields (image_uris comma-separated list, images, image_urls) first
        extractUrlsFromElement(product.imageUris, list)
        extractUrlsFromElement(product.images, list)
        extractUrlsFromElement(product.imageUrls, list)
        // Fall back to single cover photo (image_uri / image_url) only when image_uris is empty
        if (list.isEmpty()) {
            product.imageUri?.let { extractUrlsFromString(it, list) }
            product.imageUrl?.let { extractUrlsFromString(it, list) }
        }
        return list.toList()
    }

    fun parseImageUris(imageUris: JsonElement?, fallbackUri: String?): List<String> {
        val list = linkedSetOf<String>()
        fallbackUri?.let { extractUrlsFromString(it, list) }
        extractUrlsFromElement(imageUris, list)
        return list.toList()
    }

    private val animatedImageUrlRegex = Regex("""\.gif(\?.*)?$""", RegexOption.IGNORE_CASE)

    fun isAnimatedImageUrl(url: String?): Boolean {
        val cleaned = url?.trim().orEmpty()
        if (cleaned.isEmpty()) return false
        return animatedImageUrlRegex.containsMatchIn(cleaned) ||
            cleaned.startsWith("data:image/gif", ignoreCase = true)
    }

    /**
     * Returns an optimized thumbnail URL for Cloudinary assets used inside compact catalog grid cards,
     * while leaving animated GIFs, non-Cloudinary, signed, or already-transformed URLs untouched.
     * Avoids `f_auto` so Android Coil never receives unsupported formats (like AVIF on older APIs).
     */
    fun getCatalogThumbnailUrl(url: String, widthPx: Int = 440): String {
        val normalized = normalizeImageUrl(url) ?: return url.trim()
        if (isAnimatedImageUrl(normalized)) {
            return normalized
        }
        val marker = "/image/upload/"
        val idx = normalized.indexOf(marker)
        if (idx == -1 || !normalized.contains("res.cloudinary.com", ignoreCase = true)) {
            return normalized
        }
        val after = normalized.substring(idx + marker.length)
        val firstSegment = after.substringBefore('/')
        // Never alter signed Cloudinary URLs or URLs that already contain explicit transformations
        if (
            firstSegment.startsWith("s--") ||
            firstSegment.contains(",") ||
            cloudinaryTransformTokenRegex.matches(firstSegment)
        ) {
            return normalized
        }
        return buildString {
            append(normalized.substring(0, idx + marker.length))
            append("q_auto:good,w_")
            append(widthPx)
            append(",c_limit/")
            append(after)
        }
    }

    private val qrWordBoundaryRegex = Regex("""(^|[\s_\-/().,#])qr($|[\s_\-/().,#])""")

    fun isPaymentQrProduct(product: Product): Boolean {
        val nameLower = product.name.trim().lowercase(Locale.ROOT)
        val catLower = product.category.orEmpty().trim().lowercase(Locale.ROOT)
        val descLower = product.description.orEmpty().trim().lowercase(Locale.ROOT)
        val barcodeLower = product.barcode.orEmpty().trim().lowercase(Locale.ROOT)
        val hay = "$nameLower $catLower $descLower $barcodeLower"

        return qrWordBoundaryRegex.containsMatchIn(nameLower) ||
            qrWordBoundaryRegex.containsMatchIn(catLower) ||
            qrWordBoundaryRegex.containsMatchIn(barcodeLower) ||
            hay.contains("__payment_qr__") ||
            hay.contains("payment_qr") ||
            hay.contains("payment qr") ||
            hay.contains("upi_qr") ||
            hay.contains("upi qr") ||
            hay.contains("shop_qr") ||
            hay.contains("qr code") ||
            hay.contains("qrcode") ||
            hay.contains("qr_code") ||
            hay.contains("क्यूआर") ||
            hay.contains("क्युआर") ||
            hay.contains("क्\u200Dयूआर")
    }

    private const val MAX_SIZE_BUTTONS = 50

    private val rateRangeTagRegex = Regex(
        """\[\s*(?:rate|price|range|approx|रेट|दाम)\s*[:=]\s*₹?\s*([0-9,]+(?:\.[0-9]+)?)\s*(?:[-–—]|to|से)\s*₹?\s*([0-9,]+(?:\.[0-9]+)?)\s*]""",
        RegexOption.IGNORE_CASE
    )

    private val sizeRatesTagRegex = Regex(
        """\[\s*(?:size_?rates?|साइज_?रेट)\s*[:=]\s*([^\]]+)]""",
        RegexOption.IGNORE_CASE
    )

    private val sizesTagRegex = Regex(
        """\[\s*(?:sizes?|साइज)\s*[:=]\s*([^\]]+)]""",
        RegexOption.IGNORE_CASE
    )

    private val searchTagsBracketRegex = Regex(
        """\[\s*(?:tags?|keywords?|search|aliases?|टैग|टैग्स|कीवर्ड)\s*[:=]\s*[^\]]*]""",
        RegexOption.IGNORE_CASE
    )

    // Matches hidden search hashtags containing at least one letter (e.g. #गंजी, #भगोना, #patila)
    // while keeping numeric markings like #1 or #304 and URL anchors intact.
    private val hiddenHashtagRegex = Regex(
        """(?:^|(?<=[\s,;(\[]))[ \t]*[,;]*[ \t]*#(?=[^\s#.,;!?()\[\]{}]*[A-Za-z\u0900-\u097F])[^\s#.,;!?()\[\]{}]+""",
        RegexOption.MULTILINE
    )

    private val numericSizeRangeRegex = Regex(
        """^(?:(?:no\.?|number|num|size|नंबर|नं\.?|साइज)\s*)?(\d+(?:\.\d+)?)\s*(?:[-–—]|to|से)\s*(?:(?:no\.?|number|num|size|नंबर|नं\.?|साइज)\s*)?(\d+(?:\.\d+)?)\s*(.*)$""",
        RegexOption.IGNORE_CASE
    )

    private val leadingNumberUnitRegex = Regex(
        """^(?:no\.?|number|num|size|नंबर|नं\.?|साइज|#)\s*(\d+(?:\.\d+)?)$""",
        RegexOption.IGNORE_CASE
    )

    private val numberWithUnitRegex = Regex(
        """^(\d+(?:\.\d+)?)\s*(.*)$"""
    )

    private fun normalizeDigits(input: String): String {
        val sb = StringBuilder(input.length)
        for (ch in input) {
            if (ch in '\u0966'..'\u096F') {
                sb.append(('0'.code + (ch.code - '\u0966'.code)).toChar())
            } else {
                sb.append(ch)
            }
        }
        return sb.toString()
    }

    private fun formatSizeNumber(value: BigDecimal): String {
        val stripped = value.stripTrailingZeros()
        return if (stripped.scale() <= 0) {
            stripped.toBigInteger().toString()
        } else {
            stripped.toPlainString()
        }
    }

    private fun canonicalizeSizeUnit(rawUnit: String): String {
        val cleaned = rawUnit.trim().lowercase(Locale.ROOT)
        return when (cleaned) {
            "", "no", "no.", "number", "num", "#", "नंबर", "नं", "नं.", "साइज", "size" -> "no"
            "l", "l.", "ltr", "ltr.", "ltrs", "liter", "liters", "litre", "litres",
            "लीटर", "ली.", "ली", "लिटर", "लि." -> "l"
            "ml", "ml.", "m.l.", "milliliter", "milliliters", "millilitre", "millilitres",
            "मिली", "मि.ली.", "मिलीलीटर" -> "ml"
            "in", "in.", "inch", "inches", "\"", "''", "इंच" -> "in"
            "cm", "cm.", "centimeter", "centimeters", "centimetre", "centimetres",
            "सेमी", "से.मी.", "सेंमी" -> "cm"
            "kg", "kg.", "kgs", "kilo", "kilos", "kilogram", "kilograms",
            "किलो", "कि.ग्रा.", "किग्रा" -> "kg"
            "g", "gm", "gm.", "gms", "gram", "grams", "ग्राम" -> "g"
            "w", "w.", "watt", "watts", "वॉट", "वाट" -> "w"
            else -> cleaned.replace(Regex("\\s+"), "")
        }
    }

    private fun formatSizeUnitForDisplay(rawUnit: String, isNumberUnit: Boolean, lang: AppLanguage): String {
        if (isNumberUnit) {
            return if (lang == AppLanguage.HI) "नंबर" else "No."
        }
        return when (canonicalizeSizeUnit(rawUnit)) {
            "no" -> if (lang == AppLanguage.HI) "नंबर" else "No."
            "l" -> if (lang == AppLanguage.HI) "लीटर" else "L"
            "ml" -> "ml"
            "in" -> if (lang == AppLanguage.HI) "इंच" else "inch"
            "cm" -> if (lang == AppLanguage.HI) "सेमी" else "cm"
            "kg" -> if (lang == AppLanguage.HI) "किलो" else "kg"
            "g" -> if (lang == AppLanguage.HI) "ग्राम" else "g"
            "w" -> if (lang == AppLanguage.HI) "वॉट" else "W"
            else -> rawUnit.trim()
        }
    }

    private fun formatSizeOptionLabel(
        numStr: String,
        rawUnit: String,
        isNumberUnit: Boolean,
        lang: AppLanguage
    ): String {
        if (isNumberUnit) {
            return if (lang == AppLanguage.HI) "$numStr नंबर" else "No. $numStr"
        }
        val unitLabel = formatSizeUnitForDisplay(rawUnit, isNumberUnit = false, lang = lang)
        return if (unitLabel.isBlank()) numStr else "$numStr $unitLabel"
    }

    private fun formatRateEntryLabel(rawLabel: String, lang: AppLanguage): String {
        val cleaned = normalizeDigits(rawLabel).trim()
        val leadMatch = leadingNumberUnitRegex.matchEntire(cleaned)
        if (leadMatch != null) {
            val bd = leadMatch.groupValues[1].toBigDecimalOrNull()
            if (bd != null) {
                return formatSizeOptionLabel(formatSizeNumber(bd), "", isNumberUnit = true, lang = lang)
            }
        }
        val numMatch = numberWithUnitRegex.matchEntire(cleaned)
        if (numMatch != null) {
            val bd = numMatch.groupValues[1].toBigDecimalOrNull()
            val suffix = numMatch.groupValues[2].trim()
            if (bd != null) {
                val canon = canonicalizeSizeUnit(suffix)
                val isNum = canon == "no"
                return formatSizeOptionLabel(formatSizeNumber(bd), suffix, isNumberUnit = isNum, lang = lang)
            }
        }
        return rawLabel.trim()
    }

    private fun normalizeSizeKey(raw: String): Pair<String, String?> {
        val normalized = normalizeDigits(raw).trim()
        if (normalized.isEmpty()) return "" to null

        val leadMatch = leadingNumberUnitRegex.matchEntire(normalized)
        if (leadMatch != null) {
            val bd = leadMatch.groupValues[1].toBigDecimalOrNull()
            if (bd != null) {
                val numStr = formatSizeNumber(bd)
                return "$numStr|no" to numStr
            }
        }

        val numMatch = numberWithUnitRegex.matchEntire(normalized)
        if (numMatch != null) {
            val bd = numMatch.groupValues[1].toBigDecimalOrNull()
            if (bd != null) {
                val numStr = formatSizeNumber(bd)
                val canonUnit = canonicalizeSizeUnit(numMatch.groupValues[2])
                return "$numStr|$canonUnit" to numStr
            }
        }

        val lower = normalized.lowercase(Locale.ROOT)
        val textKey = when (lower) {
            "small", "s", "छोटा" -> "small"
            "medium", "med", "m", "मध्यम" -> "medium"
            "large", "lg", "l", "बड़ा" -> "large"
            "xl", "extra large" -> "xl"
            else -> lower.replace(Regex("\\s+"), "")
        }
        return textKey to null
    }

    fun parseProductSizeRates(product: Product): ProductSizeRates {
        val desc = product.description.orEmpty()
        if (desc.isBlank()) return ProductSizeRates()

        val byCanonical = LinkedHashMap<String, SizeRateEntry>()
        sizeRatesTagRegex.findAll(desc).forEach { match ->
            val body = match.groupValues.getOrNull(1)?.trim().orEmpty()
            if (body.isEmpty()) return@forEach

            val rawTokens = if (body.contains('|') || body.contains(';')) {
                body.split(Regex("[|;]+"))
            } else {
                body.split(Regex(",\\s*(?=[^,]*[=:])"))
            }

            rawTokens.forEach { rawToken ->
                val token = rawToken.trim()
                if (token.isEmpty()) return@forEach

                val sepIndex = token.lastIndexOf('=').takeIf { it > 0 }
                    ?: token.lastIndexOf(':').takeIf { it > 0 }
                    ?: return@forEach

                val rawSize = token.substring(0, sepIndex).trim()
                val rawPriceText = normalizeDigits(token.substring(sepIndex + 1))
                    .replace("₹", "")
                    .replace(Regex("(?i)rs\\.?"), "")
                    .replace("/-", "")
                    .replace(",", "")
                    .trim()
                val price = rawPriceText.toDoubleOrNull()
                if (rawSize.isNotBlank() && price != null && price > 0.0) {
                    val (canonicalKey, numericKey) = normalizeSizeKey(rawSize)
                    if (canonicalKey.isNotEmpty()) {
                        byCanonical[canonicalKey] = SizeRateEntry(
                            rawLabel = rawSize,
                            canonicalKey = canonicalKey,
                            numericKey = numericKey,
                            price = price
                        )
                    }
                }
            }
        }
        return ProductSizeRates(entries = byCanonical.values.toList())
    }

    fun findRateForSize(sizeRates: ProductSizeRates, sizeLabel: String?): Double? {
        if (sizeLabel.isNullOrBlank() || sizeRates.isEmpty) return null
        val (targetCanonical, targetNumeric) = normalizeSizeKey(sizeLabel)
        if (targetCanonical.isEmpty()) return null

        // Pass 1: Exact canonical match (handles "2L" == "2 लीटर" == "2 L", "No. 10" == "10 नंबर", etc.)
        sizeRates.entries.firstOrNull { it.canonicalKey == targetCanonical }?.let { return it.price }

        // Pass 2: Safe numeric fallback when only one entry has that numeric value
        if (targetNumeric != null) {
            val numericMatches = sizeRates.entries.filter { it.numericKey == targetNumeric }
            if (numericMatches.size == 1) {
                return numericMatches.first().price
            }
        }
        return null
    }

    fun formatPriceRange(minPrice: Double, maxPrice: Double): String {
        return "${formatINR(minPrice)} – ${formatINR(maxPrice)}"
    }

    fun getProductPricing(product: Product): ProductPricing {
        val desc = product.description.orEmpty()
        val sizeRates = parseProductSizeRates(product)
        val rangeMatch = rateRangeTagRegex.find(desc)
        if (rangeMatch != null) {
            val a = rangeMatch.groupValues.getOrNull(1)?.replace(",", "")?.toDoubleOrNull() ?: 0.0
            val b = rangeMatch.groupValues.getOrNull(2)?.replace(",", "")?.toDoubleOrNull() ?: 0.0
            if (a > 0.0 && b > 0.0) {
                val low = minOf(a, b)
                val high = maxOf(a, b)
                if (high > low) {
                    return ProductPricing(
                        sellingPrice = low,
                        mrp = high,
                        hasDiscount = false,
                        savingsAmount = 0.0,
                        savingsPercent = 0,
                        isApproxRange = true,
                        rangeMinPrice = low,
                        rangeMaxPrice = high,
                        hasSizeRates = sizeRates.isNotEmpty
                    )
                }
            }
        }

        // If [rate:...] tag isn't present, derive range cleanly from [size_rates:...]
        if (sizeRates.isNotEmpty && sizeRates.maxPrice > sizeRates.minPrice && sizeRates.minPrice > 0.0) {
            return ProductPricing(
                sellingPrice = sizeRates.minPrice,
                mrp = sizeRates.maxPrice,
                hasDiscount = false,
                savingsAmount = 0.0,
                savingsPercent = 0,
                isApproxRange = true,
                rangeMinPrice = sizeRates.minPrice,
                rangeMaxPrice = sizeRates.maxPrice,
                hasSizeRates = true
            )
        }

        val selling = when {
            product.sellingPrice != null && product.sellingPrice > 0 -> product.sellingPrice
            product.price > 0 -> product.price
            sizeRates.isNotEmpty && sizeRates.minPrice > 0 -> sizeRates.minPrice
            else -> 0.0
        }
        val mrp = when {
            product.mrp != null && product.mrp > selling -> product.mrp
            product.price > selling -> product.price
            else -> selling
        }
        val hasDiscount = mrp > selling && selling > 0.0
        val savings = if (hasDiscount) mrp - selling else 0.0
        val percent = if (hasDiscount && mrp > 0) ((savings / mrp) * 100.0).roundToInt() else 0
        return ProductPricing(
            sellingPrice = selling,
            mrp = mrp,
            hasDiscount = hasDiscount,
            savingsAmount = savings,
            savingsPercent = percent,
            hasSizeRates = sizeRates.isNotEmpty
        )
    }

    private val cashOnlyTagRegex = Regex("""\[\s*cash[\s_-]*only\s*]""", RegexOption.IGNORE_CASE)

    private fun buildShortCardSizeBadge(
        rawSizePart: String,
        options: List<String>,
        lang: AppLanguage
    ): String {
        val trimmed = rawSizePart.trim()
        if (options.size > 1) {
            return if (trimmed.isNotEmpty() && trimmed.length <= 13) {
                trimmed
            } else {
                lang.pick("${options.size} साइज", "${options.size} sizes")
            }
        }
        return if (trimmed.isNotEmpty() && trimmed.length <= 13) trimmed else ""
    }

    private fun buildSizeOptionsFromRateEntries(
        rawFull: String,
        sizePart: String,
        packUnit: String?,
        sizeRates: ProductSizeRates,
        lang: AppLanguage
    ): ProductSizeOptions {
        val options = sizeRates.entries
            .take(MAX_SIZE_BUTTONS)
            .map { formatRateEntryLabel(it.rawLabel, lang) }
            .distinct()
        val badge = when {
            options.size <= 1 -> ""
            options.size <= 3 && options.joinToString(", ").length <= 24 ->
                lang.pick("साइज उपलब्ध: ${options.joinToString(", ")}", "Sizes: ${options.joinToString(", ")}")
            else ->
                lang.pick(
                    "साइज उपलब्ध: ${options.first()} से ${options.last()}",
                    "Sizes: ${options.first()} to ${options.last()}"
                )
        }
        return ProductSizeOptions(
            rawLabel = rawFull,
            rawSizePart = sizePart.ifBlank { options.joinToString(", ") },
            packUnit = packUnit,
            badgeText = badge,
            options = options,
            shortBadgeText = buildShortCardSizeBadge(sizePart, options, lang)
        )
    }

    private val standaloneSellingUnitRegex = Regex(
        """^(?:""" +
            """(?:पर|प्रति|per)\s+.+""" +
            """|/\s*(?:पीस|किलो|दर्जन|जोड़ी|जोडी|सेट|pc|pcs|piece|pieces|kg|dozen|pair|set).*""" +
            """|(?:1\s*)?(?:जोड़ी|जोडी|pair|pairs)""" +
            """|(?:1\s*)?(?:दर्जन|dozen)""" +
            """|\d+(?:\s*/\s*\d+)*\s*(?:पीस|पिस|नग|pc|pcs|piece|pieces)\s*(?:का\s*)?(?:सेट|पैक|pack|set)""" +
            """|(?:सेट|पैक|set|pack)\s*(?:ऑफ|of)?\s*\d+.*""" +
            """|.*(?:का\s*सेट|पीस\s*सेट|पीस\s*का\s*पैक).*""" +
            """|(?:पीस|नग|सेट|piece|pieces|pcs|set)""" +
        """)$""",
        RegexOption.IGNORE_CASE
    )

    private val customPieceSetRegex = Regex(
        """^(\d+)\s*(?:पीस|पिस|नग|pc|pcs|piece|pieces)\s*(?:का\s*)?(?:सेट|पैक|set|pack)$""",
        RegexOption.IGNORE_CASE
    )

    fun isStandaloneSellingUnit(raw: String): Boolean {
        val cleaned = normalizeDigits(raw).trim()
        if (cleaned.isEmpty()) return false
        return standaloneSellingUnitRegex.matches(cleaned)
    }

    fun formatSellingUnitDisplay(packUnit: String?, lang: AppLanguage): String? {
        val trimmed = packUnit?.trim()?.removePrefix("/")?.trim().orEmpty()
        if (trimmed.isEmpty()) return null
        val normalized = normalizeDigits(trimmed).lowercase(Locale.ROOT)
        return when (normalized) {
            "पर पीस", "प्रति पीस", "पीस", "per piece", "per pc", "piece", "pcs" ->
                lang.pick("पर पीस", "per piece")
            "पर किलो", "प्रति किलो", "per kg", "per kilo", "per kilogram" ->
                lang.pick("पर किलो", "per kg")
            "जोड़ी", "जोडी", "1 जोड़ी", "pair", "1 pair", "per pair" ->
                lang.pick("जोड़ी", "pair")
            "पर दर्जन", "प्रति दर्जन", "दर्जन", "1 दर्जन", "per dozen", "dozen", "1 dozen" ->
                lang.pick("पर दर्जन", "per dozen")
            "पर सेट", "प्रति सेट", "सेट", "per set", "set" ->
                lang.pick("पर सेट", "per set")
            else -> {
                val setMatch = customPieceSetRegex.matchEntire(normalizeDigits(trimmed))
                if (setMatch != null) {
                    val count = setMatch.groupValues[1]
                    lang.pick("$count पीस का सेट", "Set of $count pcs")
                } else {
                    trimmed
                }
            }
        }
    }

    fun formatPriceWithUnit(priceText: String, packUnit: String?, lang: AppLanguage): String {
        val unitLabel = formatSellingUnitDisplay(packUnit, lang)
        return if (unitLabel.isNullOrBlank()) priceText else "$priceText / $unitLabel"
    }

    fun parseProductSizes(product: Product, lang: AppLanguage): ProductSizeOptions? {
        val sizeRates = parseProductSizeRates(product)
        val tagSize = sizesTagRegex.find(product.description.orEmpty())
            ?.groupValues?.getOrNull(1)?.trim()?.takeIf { it.isNotBlank() }
        val rawFull = tagSize ?: product.sizeSpec?.trim()?.takeIf { it.isNotBlank() }

        if (rawFull == null) {
            if (sizeRates.entries.size >= 2) {
                return buildSizeOptionsFromRateEntries(
                    rawFull = sizeRates.entries.joinToString(", ") { it.rawLabel },
                    sizePart = "",
                    packUnit = null,
                    sizeRates = sizeRates,
                    lang = lang
                )
            }
            return null
        }

        // Split optional selling/pack unit separated by " • " or " · " (e.g. "1-18 नंबर • 6 पीस का सेट")
        val bulletIdx = rawFull.indexOfFirst { it == '•' || it == '·' }
        val sizePart: String
        val packUnit: String?
        if (bulletIdx >= 0) {
            val leftPart = rawFull.substring(0, bulletIdx).trim()
            val rightPart = rawFull.substring(bulletIdx + 1).trim().takeIf { it.isNotBlank() }
            if (leftPart.isNotEmpty() && rightPart != null && isStandaloneSellingUnit(leftPart) && !isStandaloneSellingUnit(rightPart)) {
                sizePart = rightPart
                packUnit = leftPart
            } else {
                sizePart = leftPart
                packUnit = rightPart
            }
        } else if (isStandaloneSellingUnit(rawFull)) {
            // Standalone selling unit like "पर किलो", "प्रति किलो", "जोड़ी", "पर दर्जन", "6 पीस का सेट"
            // Note: physical weights like "1 किलो", "2.5 किलो" do NOT match and stay as physical size!
            sizePart = ""
            packUnit = rawFull
        } else {
            sizePart = rawFull
            packUnit = null
        }

        if (sizePart.isBlank()) {
            if (sizeRates.entries.size >= 2) {
                return buildSizeOptionsFromRateEntries(
                    rawFull = rawFull,
                    sizePart = "",
                    packUnit = packUnit,
                    sizeRates = sizeRates,
                    lang = lang
                )
            }
            return ProductSizeOptions(
                rawLabel = rawFull,
                rawSizePart = "",
                packUnit = packUnit,
                badgeText = "",
                options = emptyList(),
                shortBadgeText = ""
            )
        }

        val normalizedSizePart = normalizeDigits(sizePart)

        // 1. Numeric range (integer step 1, decimal step 0.5, max 50 buttons)
        // Supports: "1.5-5.5 लीटर", "1-18 नंबर", "6-12 इंच", "16-28 सेमी", "1-5 किलो", "500-1500 वॉट", "No. 1-18"
        val rangeMatch = numericSizeRangeRegex.matchEntire(normalizedSizePart)
        if (rangeMatch != null) {
            val startRaw = rangeMatch.groupValues[1]
            val endRaw = rangeMatch.groupValues[2]
            val rawSuffix = rangeMatch.groupValues[3].trim()
            val startBd = startRaw.toBigDecimalOrNull()
            val endBd = endRaw.toBigDecimalOrNull()

            if (startBd != null && endBd != null && startBd < endBd) {
                val isDecimalRange = startRaw.contains('.') || endRaw.contains('.')
                val step = if (isDecimalRange) BigDecimal("0.5") else BigDecimal.ONE
                val estimatedCount = try {
                    endBd.subtract(startBd)
                        .divide(step, 0, RoundingMode.FLOOR)
                        .toInt() + 1
                } catch (_: Exception) {
                    MAX_SIZE_BUTTONS + 1
                }

                // If range exceeds 50 steps (e.g. "250-1000 ml") and explicit [size_rates:...] exist, use those exact sizes
                if (estimatedCount > MAX_SIZE_BUTTONS && sizeRates.entries.size >= 2) {
                    return buildSizeOptionsFromRateEntries(
                        rawFull = rawFull,
                        sizePart = sizePart,
                        packUnit = packUnit,
                        sizeRates = sizeRates,
                        lang = lang
                    )
                }

                val generatedNumbers = mutableListOf<BigDecimal>()
                var current: BigDecimal = startBd
                while (current <= endBd && generatedNumbers.size < MAX_SIZE_BUTTONS) {
                    generatedNumbers.add(current)
                    current = current.add(step)
                }
                if (generatedNumbers.size < MAX_SIZE_BUTTONS && generatedNumbers.isNotEmpty() && generatedNumbers.last() < endBd) {
                    generatedNumbers.add(endBd)
                }

                if (generatedNumbers.size >= 2) {
                    val lowerSize = normalizedSizePart.lowercase(Locale.ROOT)
                    val isNumberUnit = rawSuffix.isEmpty() ||
                        canonicalizeSizeUnit(rawSuffix) == "no" ||
                        lowerSize.startsWith("no") ||
                        lowerSize.contains("नंबर") ||
                        lowerSize.contains("नं.")

                    val options = generatedNumbers.map { value ->
                        formatSizeOptionLabel(
                            numStr = formatSizeNumber(value),
                            rawUnit = rawSuffix,
                            isNumberUnit = isNumberUnit,
                            lang = lang
                        )
                    }
                    val startLabel = formatSizeNumber(startBd)
                    val endLabel = formatSizeNumber(generatedNumbers.last())
                    val badge = if (isNumberUnit) {
                        lang.pick("साइज उपलब्ध: $startLabel से $endLabel नंबर", "Sizes: No. $startLabel to $endLabel")
                    } else {
                        val unitDisplay = formatSizeUnitForDisplay(rawSuffix, isNumberUnit = false, lang = lang)
                        lang.pick(
                            "साइज उपलब्ध: $startLabel से $endLabel $unitDisplay",
                            "Sizes: $startLabel to $endLabel $unitDisplay"
                        )
                    }
                    return ProductSizeOptions(
                        rawLabel = rawFull,
                        rawSizePart = sizePart,
                        packUnit = packUnit,
                        badgeText = badge,
                        options = options,
                        shortBadgeText = buildShortCardSizeBadge(sizePart, options, lang)
                    )
                }
            }
        }

        // 2. Comma / pipe / semicolon separated list like "1.5, 2.5, 3.5 लीटर" or "250, 500, 1000 ml"
        val rawParts = sizePart.split(Regex("[,;|]+"))
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .distinct()
            .take(MAX_SIZE_BUTTONS)
        if (rawParts.size >= 2) {
            val normalizedLast = normalizeDigits(rawParts.last())
            val lastMatch = Regex("""^(\d+(?:\.\d+)?)\s*([^\d\s].*)$""").matchEntire(normalizedLast)
            val sharedUnit = if (
                lastMatch != null &&
                rawParts.dropLast(1).all { Regex("""^\d+(?:\.\d+)?$""").matches(normalizeDigits(it)) }
            ) {
                lastMatch.groupValues[2].trim()
            } else null

            val options = rawParts.mapIndexed { idx, part ->
                if (sharedUnit != null && idx < rawParts.lastIndex) {
                    val bd = normalizeDigits(part).toBigDecimalOrNull()
                    if (bd != null) {
                        val isNum = canonicalizeSizeUnit(sharedUnit) == "no"
                        formatSizeOptionLabel(formatSizeNumber(bd), sharedUnit, isNum, lang)
                    } else {
                        "$part $sharedUnit"
                    }
                } else if (sharedUnit != null && idx == rawParts.lastIndex && lastMatch != null) {
                    val bd = lastMatch.groupValues[1].toBigDecimalOrNull()
                    if (bd != null) {
                        val isNum = canonicalizeSizeUnit(sharedUnit) == "no"
                        formatSizeOptionLabel(formatSizeNumber(bd), sharedUnit, isNum, lang)
                    } else {
                        part
                    }
                } else {
                    part
                }
            }
            val badge = if (options.size <= 3 && options.joinToString(", ").length <= 24) {
                lang.pick("साइज उपलब्ध: ${options.joinToString(", ")}", "Sizes: ${options.joinToString(", ")}")
            } else {
                lang.pick(
                    "साइज उपलब्ध: ${options.first()} से ${options.last()}",
                    "Sizes: ${options.first()} to ${options.last()}"
                )
            }
            return ProductSizeOptions(
                rawLabel = rawFull,
                rawSizePart = sizePart,
                packUnit = packUnit,
                badgeText = badge,
                options = options,
                shortBadgeText = buildShortCardSizeBadge(sizePart, options, lang)
            )
        }

        // 3. If size_spec wasn't a range/list but [size_rates:...] defines multiple sizes, show those buttons
        if (sizeRates.entries.size >= 2) {
            return buildSizeOptionsFromRateEntries(
                rawFull = rawFull,
                sizePart = sizePart,
                packUnit = packUnit,
                sizeRates = sizeRates,
                lang = lang
            )
        }

        return ProductSizeOptions(
            rawLabel = rawFull,
            rawSizePart = sizePart,
            packUnit = packUnit,
            badgeText = "",
            options = listOf(sizePart),
            shortBadgeText = buildShortCardSizeBadge(sizePart, listOf(sizePart), lang)
        )
    }

    private val plainTextWarrantyRegex = Regex(
        """(\d+(?:\.\d+)?)\s*(साल|वर्ष|महीने|महीना|माह|year|years|yr|yrs|month|months)\s*(?:की\s*)?(?:वारंटी|गारंटी|warranty|guarantee)""",
        RegexOption.IGNORE_CASE
    )

    private val lifetimeWarrantyRegex = Regex(
        """(?:लाइफ\s*टाइम|लाइफटाइम|आजीवन|lifetime)\s*(?:वारंटी|गारंटी|warranty|guarantee)""",
        RegexOption.IGNORE_CASE
    )

    private val gasAndInductionHighlightRegex = Regex(
        """(?:गैस\s*(?:व|और|एवं|&|/|तथा)\s*इंडक्शन(?:\s*दोनों)?|इंडक्शन\s*(?:व|और|एवं|&|/|तथा)\s*गैस(?:\s*दोनों)?|gas\s*(?:and|&|/|\+)\s*induction(?:\s*both)?|induction\s*(?:and|&|/|\+)\s*gas(?:\s*both)?)""",
        RegexOption.IGNORE_CASE
    )

    private val inductionBaseExplicitRegex = Regex(
        """(?:इंडक्शन\s*(?:बेस|बॉटम|फ्रेंडली|कम्पैटिबल|सपोर्ट)|induction\s*(?:base|bottom|friendly|compatible))""",
        RegexOption.IGNORE_CASE
    )

    private val inductionGeneralRegex = Regex(
        """(?:इंडक्शन|\binduction\b)""",
        RegexOption.IGNORE_CASE
    )

    private val heavyGaugeHighlightRegex = Regex(
        """(?:(?:हैवी|हेवी|भारी)\s*गेज|heavy[\s-]*(?:gauge|duty|bottom)|thick[\s-]*gauge)""",
        RegexOption.IGNORE_CASE
    )

    private val foodGradeHighlightRegex = Regex(
        """(?:(?:फूड|फ़ूड)\s*ग्रेड(?:\s*स्टील)?|food[\s-]*grade(?:\s*(?:stainless\s*)?steel)?|\b304\s*(?:grade|स्टील|ss)\b)""",
        RegexOption.IGNORE_CASE
    )

    private val isiMarkHighlightRegex = Regex(
        """(?:\bisi\s*(?:मार्क|mark|certified|प्रमाणित)\b|आईएसआई\s*मार्क|\bisi\b)""",
        RegexOption.IGNORE_CASE
    )

    fun getProductWarranty(product: Product, lang: AppLanguage = AppLanguage.HI): String? {
        val direct = listOfNotNull(product.warranty, product.warrantyPeriod, product.warrantyInfo)
            .firstOrNull { it.isNotBlank() }?.trim()
        if (!direct.isNullOrBlank()) return direct

        val desc = product.description.orEmpty()
        val tagMatch = Regex("\\[warranty:([^\\]]+)]", RegexOption.IGNORE_CASE).find(desc)
        tagMatch?.groupValues?.getOrNull(1)?.trim()?.takeIf { it.isNotBlank() }?.let { return it }

        val normalizedDesc = normalizeDigits(desc)
        val plainMatch = plainTextWarrantyRegex.find(normalizedDesc)
        if (plainMatch != null) {
            val numRaw = plainMatch.groupValues[1]
            val numFormatted = numRaw.toBigDecimalOrNull()?.let { formatSizeNumber(it) } ?: numRaw
            val unitRaw = plainMatch.groupValues[2].lowercase(Locale.ROOT)
            val isMonth = unitRaw in setOf("महीने", "महीना", "माह", "month", "months")
            return if (isMonth) {
                lang.pick(
                    "$numFormatted महीने वारंटी",
                    if (numFormatted == "1") "1 Month Warranty" else "$numFormatted Months Warranty"
                )
            } else {
                lang.pick(
                    "$numFormatted साल वारंटी",
                    if (numFormatted == "1") "1 Year Warranty" else "$numFormatted Years Warranty"
                )
            }
        }

        if (lifetimeWarrantyRegex.containsMatchIn(normalizedDesc)) {
            return lang.pick("लाइफटाइम वारंटी", "Lifetime Warranty")
        }
        return null
    }

    private val copperMotorHighlightRegex = Regex(
        """(?:(?:कॉपर|कापर|तांबा|तांबे\s*की)\s*मोटर|copper\s*motor)""",
        RegexOption.IGNORE_CASE
    )

    private val autoCutoffHighlightRegex = Regex(
        """(?:(?:ऑटो|आटो)\s*कट[\s-]*ऑफ|auto[\s-]*cut[\s-]*off|auto[\s-]*shut[\s-]*off)""",
        RegexOption.IGNORE_CASE
    )

    private val shockProofHighlightRegex = Regex(
        """(?:(?:शॉक|शोक)\s*प्रूफ|shock[\s-]*proof)""",
        RegexOption.IGNORE_CASE
    )

    private val lowPowerHighlightRegex = Regex(
        """(?:कम\s*बिजली\s*(?:खपत|बचत)?|बिजली\s*बचत|low\s*power(?:\s*consumption)?|energy\s*sav(?:ing|er))""",
        RegexOption.IGNORE_CASE
    )

    private val threeLayerCoatingHighlightRegex = Regex(
        """(?:3[\s-]*लेयर\s*(?:नॉन[\s-]*स्टिक\s*)?कोटिंग|3[\s-]*layer\s*(?:non[\s-]*stick\s*)?coating|triple[\s-]*layer\s*coating)""",
        RegexOption.IGNORE_CASE
    )

    private val pfoaFreeHighlightRegex = Regex(
        """(?:\bpfoa\s*(?:फ्री|फ़्री|free)\b|पीएफओए\s*(?:फ्री|फ़्री))""",
        RegexOption.IGNORE_CASE
    )

    private val scratchResistantHighlightRegex = Regex(
        """(?:स्क्रैच\s*(?:रेज़िस्टेंट|रेजिस्टेंट|प्रूफ|रोधी)|scratch[\s-]*(?:resistant|proof))""",
        RegexOption.IGNORE_CASE
    )

    private val rustFreeSteelHighlightRegex = Regex(
        """(?:जंग[\s-]*(?:रहित|रोधी|मुक्त|फ्री)(?:\s*स्टील)?|rust[\s-]*(?:free|proof|resistant)(?:\s*steel)?)""",
        RegexOption.IGNORE_CASE
    )

    private val strongGripHighlightRegex = Regex(
        """(?:(?:मज़बूत|मजबूत)\s*(?:ग्रिप|पकड़|हैंडल)|(?:strong|sturdy|firm)\s*grip)""",
        RegexOption.IGNORE_CASE
    )

    private val dishwasherSafeHighlightRegex = Regex(
        """(?:(?:डिशवॉशर|डिशवाशर|डिश\s*वॉशर)\s*(?:सेफ|सेफ़|सुरक्षित)|dishwasher[\s-]*safe)""",
        RegexOption.IGNORE_CASE
    )

    private val pureMetalHighlightRegex = Regex(
        """(?:शुद्ध\s*(?:धातु|पीतल|तांबा|कांसा|स्टील)|pure\s*metal)""",
        RegexOption.IGNORE_CASE
    )

    private val durablePolishHighlightRegex = Regex(
        """(?:टिकाऊ\s*(?:पॉलिश|पालिश|चमक)|लंबे\s*समय\s*तक\s*चमक|(?:durable|long[\s-]*lasting|mirror)\s*polish)""",
        RegexOption.IGNORE_CASE
    )

    private val traditionalDesignHighlightRegex = Regex(
        """(?:(?:पारंपरिक|पारम्परिक)\s*(?:डिज़ाइन|डिजाइन|लुक|शैली)|traditional\s*design)""",
        RegexOption.IGNORE_CASE
    )

    fun extractProductHighlights(product: Product, lang: AppLanguage): List<ProductHighlight> {
        val seenTypes = LinkedHashSet<HighlightType>()
        val highlights = mutableListOf<ProductHighlight>()

        fun addUnique(type: HighlightType, label: String) {
            if (seenTypes.add(type)) {
                highlights.add(ProductHighlight(type, label))
            }
        }

        val warrantyLabel = getProductWarranty(product, lang)
        if (!warrantyLabel.isNullOrBlank()) {
            addUnique(HighlightType.WARRANTY, warrantyLabel)
        }

        val cleanDesc = normalizeDigits(getCleanProductDescription(product.description))
        if (cleanDesc.isNotBlank()) {
            // Split description by BOTH commas and newlines (plus pipes/bullets/semicolons)
            // so comma lists & multi-line bullet lists preserve natural order cleanly.
            val segments = cleanDesc
                .split(Regex("[,،;|\r\n•·]+"))
                .map { it.trim() }
                .filter { it.isNotEmpty() }

            val hasGasAndInductionOverall = gasAndInductionHighlightRegex.containsMatchIn(cleanDesc)

            fun scanChunk(chunk: String) {
                if (gasAndInductionHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(
                        HighlightType.GAS_AND_INDUCTION,
                        lang.pick("गैस व इंडक्शन दोनों", "Gas & Induction Both")
                    )
                }
                val hasExplicitInduction = inductionBaseExplicitRegex.containsMatchIn(chunk)
                if (hasExplicitInduction || (!hasGasAndInductionOverall && inductionGeneralRegex.containsMatchIn(chunk))) {
                    addUnique(HighlightType.INDUCTION, lang.pick("इंडक्शन बेस", "Induction Base"))
                }
                if (heavyGaugeHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.HEAVY_GAUGE, lang.pick("हैवी गेज", "Heavy Gauge"))
                }
                if (foodGradeHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.FOOD_GRADE, lang.pick("फूड ग्रेड स्टील", "Food Grade Steel"))
                }
                if (isiMarkHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.ISI_MARK, lang.pick("ISI मार्क", "ISI Mark"))
                }
                if (copperMotorHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.COPPER_MOTOR, lang.pick("कॉपर मोटर", "Copper Motor"))
                }
                if (autoCutoffHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.AUTO_CUTOFF, lang.pick("ऑटो कट-ऑफ", "Auto Cut-Off"))
                }
                if (shockProofHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.SHOCK_PROOF, lang.pick("शॉक प्रूफ", "Shock Proof"))
                }
                if (lowPowerHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.LOW_POWER, lang.pick("कम बिजली खपत", "Low Power Consumption"))
                }
                if (threeLayerCoatingHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.THREE_LAYER_COATING, lang.pick("3-लेयर कोटिंग", "3-Layer Coating"))
                }
                if (pfoaFreeHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.PFOA_FREE, lang.pick("PFOA फ्री", "PFOA Free"))
                }
                if (scratchResistantHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.SCRATCH_RESISTANT, lang.pick("स्क्रैच रेज़िस्टेंट", "Scratch Resistant"))
                }
                if (rustFreeSteelHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.RUST_FREE_STEEL, lang.pick("जंग रहित स्टील", "Rust-Free Steel"))
                }
                if (strongGripHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.STRONG_GRIP, lang.pick("मज़बूत ग्रिप", "Strong Grip"))
                }
                if (dishwasherSafeHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.DISHWASHER_SAFE, lang.pick("डिशवॉशर सेफ", "Dishwasher Safe"))
                }
                if (pureMetalHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.PURE_METAL, lang.pick("शुद्ध धातु", "Pure Metal"))
                }
                if (durablePolishHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.DURABLE_POLISH, lang.pick("टिकाऊ पॉलिश", "Durable Polish"))
                }
                if (traditionalDesignHighlightRegex.containsMatchIn(chunk)) {
                    addUnique(HighlightType.TRADITIONAL_DESIGN, lang.pick("पारंपरिक डिज़ाइन", "Traditional Design"))
                }
            }

            segments.forEach { scanChunk(it) }
            // Also scan full text in case a multi-word phrase spanned punctuation
            scanChunk(cleanDesc)
        }

        return highlights
    }

    private val catalogUppercaseAcronyms = setOf(
        "ss", "isi", "led", "lcd", "usb", "ac", "dc", "lpg", "png", "cng",
        "pfoa", "ptfe", "abs", "hd", "uv", "ro", "iso", "bis", "bpa", "gst",
        "mrp", "xl", "xxl", "xxxl", "2xl", "3xl", "3d", "2d", "hdpe", "pvc",
        "cnc", "diy", "hp", "rpm", "ss304", "ss202", "ss316", "430", "304", "202", "316"
    )

    private val catalogMinorWords = setOf(
        "of", "for", "with", "and", "or", "in", "on", "to", "by", "at", "from", "the", "a", "an", "per", "vs"
    )

    private val numericMeasureTokenRegex = Regex(
        """^(\d+(?:\.\d+)?)(l|ltr|ltrs|ml|kg|g|gm|gms|w|kw|v|hz|mah|cm|mm|in|pc|pcs)$""",
        RegexOption.IGNORE_CASE
    )

    private val wordAndDelimiterRegex = Regex("""([A-Za-z0-9]+)|([^A-Za-z0-9]+)""")

    private fun isAsciiUpperCase(ch: Char): Boolean = ch in 'A'..'Z'
    private fun isAsciiLowerCase(ch: Char): Boolean = ch in 'a'..'z'
    private fun isAsciiLetter(ch: Char): Boolean = isAsciiUpperCase(ch) || isAsciiLowerCase(ch)

    private fun formatMeasureToken(num: String, unitRaw: String): String {
        val unitFormatted = when (unitRaw.lowercase(Locale.ROOT)) {
            "l" -> "L"
            "w" -> "W"
            "v" -> "V"
            "kw" -> "kW"
            "hz" -> "Hz"
            "mah" -> "mAh"
            "pcs" -> "Pcs"
            "pc" -> "Pc"
            else -> unitRaw.lowercase(Locale.ROOT)
        }
        return "$num$unitFormatted"
    }

    private fun formatSingleWordSegment(
        segment: String,
        allowMinorLowercase: Boolean
    ): String {
        if (segment.isEmpty() || !segment.any { isAsciiLetter(it) }) return segment

        val measureMatch = numericMeasureTokenRegex.matchEntire(segment)
        if (measureMatch != null) {
            return formatMeasureToken(measureMatch.groupValues[1], measureMatch.groupValues[2])
        }

        val lower = segment.lowercase(Locale.ROOT)
        if (lower in catalogUppercaseAcronyms) {
            return lower.uppercase(Locale.ROOT)
        }

        if (allowMinorLowercase && lower in catalogMinorWords) {
            return lower
        }

        val hasDigit = segment.any { it.isDigit() }
        val hasUpper = segment.any { isAsciiUpperCase(it) }
        val hasLower = segment.any { isAsciiLowerCase(it) }
        if (hasDigit && hasUpper && !hasLower && segment.length <= 8) {
            return segment
        }

        val sb = StringBuilder(lower.length)
        var capitalized = false
        for (ch in lower) {
            if (!capitalized && isAsciiLetter(ch)) {
                sb.append(ch.uppercaseChar())
                capitalized = true
            } else {
                sb.append(ch)
            }
        }
        return sb.toString()
    }

    /**
     * Formats product names, brands, categories, and sub-categories in clean
     * Amazon/Flipkart-style Title Case while preserving Hindi text, known acronyms
     * (SS, ISI, LED, PFOA, LPG, etc.), and capacity/wattage units (5L, 500ml, 750W).
     */
    fun formatCatalogTitleCase(raw: String?): String {
        val cleaned = raw?.trim()?.replace(Regex("\\s+"), " ").orEmpty()
        if (cleaned.isEmpty()) return ""

        val spaceTokens = cleaned.split(' ')
        return spaceTokens.mapIndexed { tokenIdx, token ->
            val isFirstWordOverall = tokenIdx == 0
            val isLastWordOverall = tokenIdx == spaceTokens.lastIndex
            val matches = wordAndDelimiterRegex.findAll(token).toList()
            val sb = StringBuilder(token.length)
            var prevDelimiter = ""
            matches.forEachIndexed { partIdx, m ->
                val wordPart = m.groups[1]?.value
                val delimPart = m.groups[2]?.value
                if (wordPart != null) {
                    val isAfterApostrophe = prevDelimiter == "'" || prevDelimiter == "’"
                    if (isAfterApostrophe) {
                        sb.append(wordPart.lowercase(Locale.ROOT))
                    } else {
                        val isFirstInToken = partIdx == 0 || prevDelimiter in listOf("(", "[", "\"", ":")
                        val allowMinor = if (prevDelimiter == "-") {
                            wordPart.lowercase(Locale.ROOT) in catalogMinorWords && partIdx != 0
                        } else {
                            !(isFirstWordOverall && isFirstInToken) &&
                                !(isLastWordOverall && partIdx == matches.lastIndex) &&
                                prevDelimiter != ":"
                        }
                        sb.append(formatSingleWordSegment(wordPart, allowMinorLowercase = allowMinor))
                    }
                    prevDelimiter = ""
                } else if (delimPart != null) {
                    sb.append(delimPart)
                    prevDelimiter = delimPart
                }
            }
            sb.toString()
        }.joinToString(" ")
    }

    /**
     * Formats product descriptions into readable Sentence Case per line/sentence
     * while preserving Hindi text, acronyms, and deliberate mixed-case brand words.
     */
    fun formatCatalogSentenceCase(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return ""

        return trimmed.lines().joinToString("\n") { line ->
            val cleanLine = line.trim().replace(Regex(" {2,}"), " ")
            if (cleanLine.isEmpty()) return@joinToString ""

            val asciiLetters = cleanLine.filter { isAsciiLetter(it) }
            val allLower = asciiLetters.length >= 2 && asciiLetters.none { isAsciiUpperCase(it) }
            val allUpper = asciiLetters.length >= 3 && asciiLetters.none { isAsciiLowerCase(it) }

            val normalizedLine = if (allLower || allUpper) {
                wordAndDelimiterRegex.replace(cleanLine) { m ->
                    val word = m.groups[1]?.value ?: return@replace m.value
                    val measureMatch = numericMeasureTokenRegex.matchEntire(word)
                    when {
                        measureMatch != null ->
                            formatMeasureToken(measureMatch.groupValues[1], measureMatch.groupValues[2])
                        word.lowercase(Locale.ROOT) in catalogUppercaseAcronyms ->
                            word.uppercase(Locale.ROOT)
                        else -> word.lowercase(Locale.ROOT)
                    }
                }
            } else {
                cleanLine
            }

            val sb = StringBuilder(normalizedLine.length)
            var capitalizeNext = true
            for (i in normalizedLine.indices) {
                val ch = normalizedLine[i]
                if (capitalizeNext && isAsciiLetter(ch)) {
                    sb.append(ch.uppercaseChar())
                    capitalizeNext = false
                } else {
                    sb.append(ch)
                    if (ch == '.' || ch == '!' || ch == '?') {
                        val prevIsDigit = i > 0 && normalizedLine[i - 1].isDigit()
                        val nextIsDigit = i + 1 < normalizedLine.length && normalizedLine[i + 1].isDigit()
                        if (!(ch == '.' && prevIsDigit && nextIsDigit)) {
                            capitalizeNext = true
                        }
                    }
                }
            }
            sb.toString()
        }
    }

    fun getCleanProductDescription(raw: String?): String {
        if (raw.isNullOrBlank()) return ""
        val stripped = raw
            .replace(cashOnlyTagRegex, "")
            .replace(Regex("\\[warranty:[^\\]]+]", RegexOption.IGNORE_CASE), "")
            .replace(rateRangeTagRegex, "")
            .replace(sizeRatesTagRegex, "")
            .replace(sizesTagRegex, "")
            .replace(searchTagsBracketRegex, "")
            .replace(hiddenHashtagRegex, "")
            .lines()
            .joinToString("\n") { it.trim().replace(Regex(" {2,}"), " ") }
            .replace(Regex("\\n{3,}"), "\n\n")
            .trim()
        return formatCatalogSentenceCase(stripped)
    }
}
