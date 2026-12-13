package com.shreebartan.ranjhi.app.data.util

import com.shreebartan.ranjhi.app.BuildConfig
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.BlockReminderStatus
import com.shreebartan.ranjhi.app.data.model.LedgerBillGroup
import com.shreebartan.ranjhi.app.data.model.LedgerSummary
import com.shreebartan.ranjhi.app.data.model.LedgerWindowMeta
import com.shreebartan.ranjhi.app.data.model.PaymentQrConfig
import com.shreebartan.ranjhi.app.data.model.Product
import com.shreebartan.ranjhi.app.data.model.ProductPricing
import com.shreebartan.ranjhi.app.data.model.ProductSizeOptions
import com.shreebartan.ranjhi.app.data.model.ShopProfile
import com.shreebartan.ranjhi.app.data.model.Transaction
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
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

    const val DEFAULT_BRAND_NAME = "श्री METALS & ENTERPRISES"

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
            lower.contains("श्री बर्तन स्टोर") ||
            lower.contains("shree bartan store")
    }

    fun resolveShopDisplayName(rawShopName: String?): String {
        val cleaned = rawShopName?.trim().orEmpty()
        return if (cleaned.isEmpty() || isLegacyShopName(cleaned)) {
            DEFAULT_BRAND_NAME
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
        val absVal = abs(amount)
        val isWhole = abs(absVal - absVal.roundToLong()) < 0.005
        val rounded = if (isWhole) absVal.roundToLong().toDouble() else (absVal * 100.0).roundToLong() / 100.0
        val longPart = rounded.toLong()
        val fracPart = ((rounded - longPart) * 100.0).roundToInt()
        val formattedInt = formatIndianGrouping(longPart)
        val sign = if (amount < -0.005) "-" else ""
        return if (isWhole || fracPart == 0) {
            "${sign}₹ $formattedInt"
        } else {
            "${sign}₹ $formattedInt.${String.format(Locale.US, "%02d", fracPart)}"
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
            // Only split if multiple URLs are concatenated inside one string (e.g. "https://a.jpg, https://b.jpg")
            val splitMulti = content
                .split(Regex("[\\n\\r;|]+|,(?=\\s*(?:https?:)?//)"))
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
        // Keep primary cover photo first if present, then append every photo from multi-image fields
        product.imageUri?.let { extractUrlsFromString(it, list) }
        product.imageUrl?.let { extractUrlsFromString(it, list) }
        extractUrlsFromElement(product.imageUris, list)
        extractUrlsFromElement(product.images, list)
        extractUrlsFromElement(product.imageUrls, list)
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

    fun isPaymentQrProduct(product: Product, shopProfile: ShopProfile? = null): Boolean {
        val nameLower = product.name.trim().lowercase(Locale.ROOT)
        val catLower = product.category.orEmpty().trim().lowercase(Locale.ROOT)
        val descLower = product.description.orEmpty().trim().lowercase(Locale.ROOT)
        val barcodeLower = product.barcode.orEmpty().trim().lowercase(Locale.ROOT)
        val hay = "$nameLower $catLower $descLower $barcodeLower"

        val matchesQrToken =
            qrWordBoundaryRegex.containsMatchIn(nameLower) ||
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

        if (matchesQrToken) return true

        val shopQrNormalized = normalizeImageUrl(shopProfile?.qrCodeUrl)
        if (shopQrNormalized != null) {
            val productImgs = parseProductImages(product)
            if (productImgs.any { it.equals(shopQrNormalized, ignoreCase = true) }) {
                return true
            }
        }
        return false
    }

    fun extractPaymentQrConfig(products: List<Product>, shopProfile: ShopProfile?): PaymentQrConfig {
        val images = linkedSetOf<String>()
        normalizeImageUrl(shopProfile?.qrCodeUrl)?.let { images.add(it) }
        var upiId = shopProfile?.upiId?.trim()?.takeIf { it.contains("@") }
        products.filter { isPaymentQrProduct(it, shopProfile) }.forEach { qrProd ->
            parseProductImages(qrProd).forEach { images.add(it) }
            if (upiId == null) {
                val match = Regex("[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+").find(qrProd.description.orEmpty())
                if (match != null) upiId = match.value
            }
        }
        return PaymentQrConfig(
            images = images.toList(),
            upiId = upiId ?: "paytm.s3lv4nh@pty"
        )
    }

    private val rateRangeTagRegex = Regex(
        """\[\s*(?:rate|price|range|approx|रेट|दाम)\s*[:=]\s*₹?\s*([0-9,]+(?:\.[0-9]+)?)\s*(?:[-–—]|to|से)\s*₹?\s*([0-9,]+(?:\.[0-9]+)?)\s*]""",
        RegexOption.IGNORE_CASE
    )

    private val sizesTagRegex = Regex(
        """\[\s*(?:sizes?|साइज)\s*[:=]\s*([^\]]+)]""",
        RegexOption.IGNORE_CASE
    )

    private val numericSizeRangeRegex = Regex(
        """^(?:(?:no\.?|number|size|नंबर|नं\.?|साइज)\s*)?(\d{1,2})\s*(?:[-–—]|to|से)\s*(?:(?:no\.?|number|size|नंबर|नं\.?|साइज)\s*)?(\d{1,2})\s*(.*)$""",
        RegexOption.IGNORE_CASE
    )

    fun formatPriceRange(minPrice: Double, maxPrice: Double): String {
        return "${formatINR(minPrice)} – ${formatINR(maxPrice)}"
    }

    fun getProductPricing(product: Product): ProductPricing {
        val desc = product.description.orEmpty()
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
                        rangeMaxPrice = high
                    )
                }
            }
        }

        val selling = when {
            product.sellingPrice != null && product.sellingPrice > 0 -> product.sellingPrice
            product.price > 0 -> product.price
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
            savingsPercent = percent
        )
    }

    private val cashOnlyTagRegex = Regex("""\[\s*cash[\s_-]*only\s*]""", RegexOption.IGNORE_CASE)

    fun parseProductSizes(product: Product, lang: AppLanguage): ProductSizeOptions? {
        val tagSize = sizesTagRegex.find(product.description.orEmpty())
            ?.groupValues?.getOrNull(1)?.trim()?.takeIf { it.isNotBlank() }
        val rawFull = tagSize ?: product.sizeSpec?.trim()?.takeIf { it.isNotBlank() } ?: return null

        // Split optional selling/pack unit separated by " • " (e.g. "1-18 नंबर • 6 पीस का सेट")
        val bulletIdx = rawFull.indexOf('•')
        val sizePart: String
        val packUnit: String?
        if (bulletIdx >= 0) {
            sizePart = rawFull.substring(0, bulletIdx).trim()
            packUnit = rawFull.substring(bulletIdx + 1).trim().takeIf { it.isNotBlank() }
        } else {
            sizePart = rawFull
            packUnit = null
        }

        if (sizePart.isBlank()) {
            return ProductSizeOptions(
                rawLabel = rawFull,
                rawSizePart = "",
                packUnit = packUnit,
                badgeText = "",
                options = emptyList()
            )
        }

        // 1. Numeric range like "1-18 नंबर", "6-12 इंच", "1-5 लीटर", "16-28 सेमी", "No. 1-18"
        val rangeMatch = numericSizeRangeRegex.matchEntire(sizePart)
        if (rangeMatch != null) {
            val start = rangeMatch.groupValues[1].toIntOrNull()
            val end = rangeMatch.groupValues[2].toIntOrNull()
            val rawSuffix = rangeMatch.groupValues[3].trim()
            if (start != null && end != null && start < end && (end - start) in 1..36) {
                val lowerSize = sizePart.lowercase(Locale.ROOT)
                val isNumberUnit = rawSuffix.isEmpty() ||
                    rawSuffix.lowercase(Locale.ROOT) in setOf("no", "no.", "number", "num", "नंबर", "नं", "नं.", "साइज", "size") ||
                    lowerSize.startsWith("no") ||
                    lowerSize.contains("नंबर") ||
                    lowerSize.contains("नं.")

                val options = (start..end).map { num ->
                    if (isNumberUnit) {
                        if (lang == AppLanguage.HI) "$num नंबर" else "No. $num"
                    } else {
                        "$num $rawSuffix"
                    }
                }
                val badge = if (isNumberUnit) {
                    lang.pick("साइज उपलब्ध: $start से $end नंबर", "Sizes: No. $start to $end")
                } else {
                    lang.pick("साइज उपलब्ध: $start से $end $rawSuffix", "Sizes: $start to $end $rawSuffix")
                }
                return ProductSizeOptions(
                    rawLabel = rawFull,
                    rawSizePart = sizePart,
                    packUnit = packUnit,
                    badgeText = badge,
                    options = options
                )
            }
        }

        // 2. Comma / pipe / semicolon separated list like "10, 12, 14, 16 नंबर" or "छोटा, मध्यम, बड़ा"
        val rawParts = sizePart.split(Regex("[,;|]+"))
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .distinct()
        if (rawParts.size in 2..25) {
            val lastMatch = Regex("""^(\d+(?:\.\d+)?)\s+(.+)$""").matchEntire(rawParts.last())
            val sharedUnit = if (
                lastMatch != null &&
                rawParts.dropLast(1).all { Regex("""^\d+(?:\.\d+)?$""").matches(it) }
            ) {
                lastMatch.groupValues[2].trim()
            } else null

            val options = rawParts.mapIndexed { idx, part ->
                if (sharedUnit != null && idx < rawParts.lastIndex) {
                    "$part $sharedUnit"
                } else {
                    part
                }
            }
            val badge = if (options.size <= 3 && options.joinToString(", ").length <= 22) {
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
                options = options
            )
        }

        return ProductSizeOptions(
            rawLabel = rawFull,
            rawSizePart = sizePart,
            packUnit = packUnit,
            badgeText = "",
            options = listOf(sizePart)
        )
    }

    fun isProductCashOnly(product: Product): Boolean {
        if (product.cashOnly == true || product.onlyCash == true) return true
        val desc = product.description.orEmpty()
        val descLower = desc.lowercase(Locale.ROOT)
        return cashOnlyTagRegex.containsMatchIn(desc) ||
            descLower.contains("cash only") ||
            descLower.contains("केवल नकद")
    }

    fun getProductWarranty(product: Product): String? {
        val direct = listOfNotNull(product.warranty, product.warrantyPeriod, product.warrantyInfo)
            .firstOrNull { it.isNotBlank() }?.trim()
        if (!direct.isNullOrBlank()) return direct
        val match = Regex("\\[warranty:([^\\]]+)]", RegexOption.IGNORE_CASE).find(product.description.orEmpty())
        return match?.groupValues?.getOrNull(1)?.trim()?.takeIf { it.isNotBlank() }
    }

    fun getCleanProductDescription(raw: String?): String {
        if (raw.isNullOrBlank()) return ""
        return raw
            .replace(cashOnlyTagRegex, "")
            .replace(Regex("\\[warranty:[^\\]]+]", RegexOption.IGNORE_CASE), "")
            .replace(rateRangeTagRegex, "")
            .replace(sizesTagRegex, "")
            .replace(Regex("\\n{3,}"), "\n\n")
            .trim()
    }
}
