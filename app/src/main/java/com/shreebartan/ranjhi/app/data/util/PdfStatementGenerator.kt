package com.shreebartan.ranjhi.app.data.util

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.Customer
import com.shreebartan.ranjhi.app.data.model.LedgerSummary
import com.shreebartan.ranjhi.app.data.model.ShopProfile
import com.shreebartan.ranjhi.app.data.model.Transaction
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs

data class SavedPdfResult(
    val uri: Uri,
    val fileName: String,
    val savedToPublicDownloads: Boolean,
    val cacheFile: File
)

private data class PdfRowStyle(
    val cardBg: Int,
    val cardBorder: Int,
    val accentBar: Int,
    val badgeBg: Int,
    val badgeText: Int,
    val amountText: Int,
    val subtextColor: Int
)

private data class PdfTxCard(
    val index: Int,
    val dateText: String,
    val badgeText: String,
    val descLines: List<String>,
    val metaLine: String?,
    val amountText: String,
    val directionLabel: String,
    val style: PdfRowStyle,
    val cardHeight: Float
)

object PdfStatementGenerator {

    fun generateStatementFile(
        context: Context,
        shopProfile: ShopProfile?,
        customer: Customer,
        folderName: String?,
        summary: LedgerSummary,
        transactions: List<Transaction>,
        filterLabel: String,
        lang: AppLanguage,
        fileTag: String? = null
    ): Result<File> = runCatching {
        val pdf = PdfDocument()
        try {
            val pageWidth = 595
            val pageHeight = 842
            val margin = 30f
            val contentWidth = pageWidth - margin * 2f
            val footerLineY = pageHeight - 38f
            val maxContentBottomY = footerLineY - 10f

            // --- Brand & Semantic Paints ---
            val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
            val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 1f
            }

            val headerTitlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = 18f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val headerSubPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#FDE68A")
                textSize = 9.5f
            }
            val headerWhiteSmallPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = 9.5f
            }
            val headerRightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#FDE68A")
                textSize = 8.8f
                textAlign = Paint.Align.RIGHT
            }
            val headerBadgeTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#6B1426")
                textSize = 8.8f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }

            val labelSmallPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#64748B")
                textSize = 8.2f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val customerNamePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#1E1B24")
                textSize = 13f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val bodyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#334155")
                textSize = 9.3f
            }
            val bodyRightBoldPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#6B1426")
                textSize = 9.5f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.RIGHT
            }
            val bodyRightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#475569")
                textSize = 9f
                textAlign = Paint.Align.RIGHT
            }

            val summaryTitlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                textSize = 8.5f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val summaryValuePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                textSize = 14f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val sectionTitlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#1E1B24")
                textSize = 11.5f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val legendPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#475569")
                textSize = 8.4f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val colHeaderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#475569")
                textSize = 8.5f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val colHeaderRightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#475569")
                textSize = 8.5f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.RIGHT
            }

            // Transaction Card Paints
            val txIndexPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#94A3B8")
                textSize = 7.8f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val txDatePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#1E293B")
                textSize = 9.3f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val txBadgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                textSize = 8.2f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val txDescPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#1E1B24")
                textSize = 9.8f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val txMetaPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#475569")
                textSize = 8.4f
            }
            val txAmountPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                textSize = 12f
                textAlign = Paint.Align.RIGHT
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val txDirSubPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                textSize = 7.8f
                textAlign = Paint.Align.RIGHT
            }
            val footerLeftPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#64748B")
                textSize = 8f
            }
            val footerRightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#475569")
                textSize = 8.5f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.RIGHT
            }

            // Row color palettes: Red for Purchases, Green for Payments, Blue for Returns
            val purchaseStyle = PdfRowStyle(
                cardBg = Color.parseColor("#FFF5F5"),
                cardBorder = Color.parseColor("#FECACA"),
                accentBar = Color.parseColor("#DC2626"),
                badgeBg = Color.parseColor("#FEE2E2"),
                badgeText = Color.parseColor("#B91C1C"),
                amountText = Color.parseColor("#B91C1C"),
                subtextColor = Color.parseColor("#991B1B")
            )
            val depositStyle = PdfRowStyle(
                cardBg = Color.parseColor("#F0FDF4"),
                cardBorder = Color.parseColor("#BBF7D0"),
                accentBar = Color.parseColor("#16A34A"),
                badgeBg = Color.parseColor("#DCFCE7"),
                badgeText = Color.parseColor("#15803D"),
                amountText = Color.parseColor("#15803D"),
                subtextColor = Color.parseColor("#166534")
            )
            val returnStyle = PdfRowStyle(
                cardBg = Color.parseColor("#EFF6FF"),
                cardBorder = Color.parseColor("#BFDBFE"),
                accentBar = Color.parseColor("#2563EB"),
                badgeBg = Color.parseColor("#DBEAFE"),
                badgeText = Color.parseColor("#1D4ED8"),
                amountText = Color.parseColor("#1D4ED8"),
                subtextColor = Color.parseColor("#1E40AF")
            )

            // --- Text Helpers ---
            fun fitText(text: String, paint: Paint, maxWidth: Float): String {
                if (paint.measureText(text) <= maxWidth) return text
                val ellipsis = "…"
                val ellipsisWidth = paint.measureText(ellipsis)
                val targetWidth = (maxWidth - ellipsisWidth).coerceAtLeast(10f)
                val count = paint.breakText(text, true, targetWidth, null)
                return if (count > 0) text.substring(0, count).trimEnd() + ellipsis else text.take(1)
            }

            fun wrapText(text: String, paint: Paint, maxWidth: Float, maxLines: Int = 2): List<String> {
                val cleaned = text.replace(Regex("\\s+"), " ").trim()
                if (cleaned.isEmpty()) return listOf("—")
                if (paint.measureText(cleaned) <= maxWidth) return listOf(cleaned)
                val lines = mutableListOf<String>()
                var remaining = cleaned
                while (remaining.isNotEmpty() && lines.size < maxLines) {
                    if (lines.size == maxLines - 1) {
                        lines.add(fitText(remaining, paint, maxWidth))
                        break
                    }
                    val count = paint.breakText(remaining, true, maxWidth, null)
                    if (count <= 0) {
                        lines.add(fitText(remaining, paint, maxWidth))
                        break
                    }
                    if (count >= remaining.length) {
                        lines.add(remaining)
                        break
                    }
                    val lastSpace = remaining.lastIndexOf(' ', count - 1)
                    val splitAt = if (lastSpace > count / 3) lastSpace else count
                    lines.add(remaining.substring(0, splitAt).trimEnd())
                    remaining = remaining.substring(splitAt).trimStart()
                }
                return lines.ifEmpty { listOf("—") }
            }

            // --- Prepare Metadata & Pre-Layout Cards for Accurate Page Count ---
            val shopName = FormatUtils.resolveShopDisplayName(shopProfile?.shopName, lang)
            val shopPhone = shopProfile?.phone?.takeIf { it.isNotBlank() } ?: "+91 78799 97777"
            val shopAddress = shopProfile?.address?.takeIf { it.isNotBlank() }
                ?: lang.pick(
                    "बड़ा पत्थर, रांझी, जबलपुर (म.प्र.)",
                    "Bada Patthar, Ranjhi, Jabalpur (M.P.)"
                )
            val generatedOn = SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.US).format(Date())
            val periodSummary = FormatUtils.computeLedgerSummary(transactions)

            val dateZoneX = margin + 15f
            val dateMaxWidth = 84f
            val dividerX = margin + 104f
            val midZoneX = margin + 114f
            val midMaxWidth = 288f
            val amountRightX = pageWidth - margin - 12f
            val cardGap = 6.5f

            val txCards: List<PdfTxCard> = transactions.mapIndexed { idx, tx ->
                val normalizedType = FormatUtils.normalizeTransactionType(tx.type)
                val style = when (normalizedType) {
                    "PAYMENT_DEPOSIT" -> depositStyle
                    "GOODS_RETURNED" -> returnStyle
                    else -> purchaseStyle
                }
                val badgeText = when (normalizedType) {
                    "PAYMENT_DEPOSIT" -> lang.pick("भुगतान जमा", "Payment")
                    "GOODS_RETURNED" -> lang.pick("सामान वापसी", "Return")
                    else -> lang.pick("सामान खरीदारी", "Purchase")
                }
                val directionLabel = when (normalizedType) {
                    "PAYMENT_DEPOSIT" -> lang.pick("जमा हुआ", "Credited")
                    "GOODS_RETURNED" -> lang.pick("वापसी घटाया", "Returned")
                    else -> lang.pick("उधार जोड़ा", "Added to due")
                }
                val sign = if (normalizedType == "PAYMENT_DEPOSIT" || normalizedType == "GOODS_RETURNED") "-" else "+"
                val amountText = "$sign ${FormatUtils.formatINR(tx.totalAmount)}"
                val dateText = fitText(FormatUtils.formatHindiDate(tx.date, lang), txDatePaint, dateMaxWidth)
                val rawDesc = tx.itemDescription?.trim()?.takeIf { it.isNotBlank() }
                    ?.let { BilingualCatalog.localizeTransactionText(it, lang) }
                    ?: FormatUtils.getTransactionTypeLabel(normalizedType, lang)
                val descLines = wrapText(rawDesc, txDescPaint, midMaxWidth, maxLines = 2)

                // Build optional concise metadata line (qty/rate or note)
                val qtyVal = tx.quantityDouble ?: tx.quantity
                val qtyText = if (qtyVal != null && qtyVal > 0.0 && normalizedType != "PAYMENT_DEPOSIT") {
                    val qStr = FormatUtils.formatQuantity(qtyVal)
                    val unitStr = tx.unitType?.trim()?.takeIf { it.isNotBlank() }
                        ?.let { BilingualCatalog.localizeCatalogText(it, lang) }
                    val unitPart = if (unitStr != null) "$qStr $unitStr" else "${lang.pick("मात्रा", "Qty")}: $qStr"
                    val ratePart = tx.unitPrice?.takeIf { it > 0.0 }?.let { " × ${FormatUtils.formatINR(it)}" }.orEmpty()
                    "$unitPart$ratePart"
                } else null
                val noteText = tx.notes?.trim()?.takeIf { it.isNotBlank() }
                    ?.let { BilingualCatalog.localizeTransactionText(it, lang) }
                val rawMeta = listOfNotNull(qtyText, noteText).joinToString("  •  ").takeIf { it.isNotBlank() }
                val metaLine = rawMeta?.let { fitText(it, txMetaPaint, midMaxWidth) }

                val metaExtra = if (metaLine != null) 13f else 0f
                val calculatedHeight = (39f + (descLines.size - 1) * 13f + metaExtra + 10f)
                    .coerceAtLeast(50f)

                PdfTxCard(
                    index = idx + 1,
                    dateText = dateText,
                    badgeText = badgeText,
                    descLines = descLines,
                    metaLine = metaLine,
                    amountText = amountText,
                    directionLabel = directionLabel,
                    style = style,
                    cardHeight = calculatedHeight
                )
            }

            // Compute exact top layout height on Page 1 & Page 2+
            val showPeriodStrip = transactions.isNotEmpty()
            val showReturnedNote = summary.totalReturned > 0.0
            val extraStripHeight = when {
                showPeriodStrip && showReturnedNote -> 36f
                showPeriodStrip || showReturnedNote -> 22f
                else -> 0f
            }
            val page1EntriesStartY = 84f + 12f + 66f + 10f + 56f +
                (if (extraStripHeight > 0f) 8f + extraStripHeight else 0f) +
                14f + 18f + 22f + 8f
            val nextPageEntriesStartY = 44f + 12f + 22f + 8f

            // Paginate cards deterministically so footer shows exact "Page X / Y"
            val pages: List<List<PdfTxCard>> = buildList {
                if (txCards.isEmpty()) {
                    add(emptyList())
                } else {
                    var currentPage = mutableListOf<PdfTxCard>()
                    var cursorY = page1EntriesStartY
                    txCards.forEach { card ->
                        if (currentPage.isNotEmpty() && cursorY + card.cardHeight > maxContentBottomY) {
                            add(currentPage)
                            currentPage = mutableListOf()
                            cursorY = nextPageEntriesStartY
                        }
                        currentPage.add(card)
                        cursorY += card.cardHeight + cardGap
                    }
                    if (currentPage.isNotEmpty()) add(currentPage)
                }
            }
            val totalPages = pages.size

            // --- Reusable Drawing Helpers ---
            fun drawPage1Header(canvas: Canvas): Float {
                // Maroon top banner
                fillPaint.color = Color.parseColor("#6B1426")
                canvas.drawRect(0f, 0f, pageWidth.toFloat(), 80.5f, fillPaint)
                // Royal Gold accent border strip
                fillPaint.color = Color.parseColor("#D97706")
                canvas.drawRect(0f, 80.5f, pageWidth.toFloat(), 84f, fillPaint)

                val leftMaxW = contentWidth - 156f
                val subIdx = shopName.indexOf("& ENTERPRISES", ignoreCase = true)
                if (subIdx > 0) {
                    val primaryText = shopName.substring(0, subIdx).trimEnd()
                    val secondaryText = " " + shopName.substring(subIdx).trim()
                    val headerTitleSmallPaint = Paint(headerTitlePaint).apply {
                        textSize = headerTitlePaint.textSize * 0.62f
                        color = Color.parseColor("#FDE68A")
                    }
                    val primaryW = headerTitlePaint.measureText(primaryText)
                    val remainingW = (leftMaxW - primaryW).coerceAtLeast(0f)
                    if (remainingW > 24f) {
                        canvas.drawText(primaryText, margin, 31f, headerTitlePaint)
                        canvas.drawText(
                            fitText(secondaryText, headerTitleSmallPaint, remainingW),
                            margin + primaryW,
                            31f,
                            headerTitleSmallPaint
                        )
                    } else {
                        canvas.drawText(fitText(shopName, headerTitlePaint, leftMaxW), margin, 31f, headerTitlePaint)
                    }
                } else {
                    canvas.drawText(fitText(shopName, headerTitlePaint, leftMaxW), margin, 31f, headerTitlePaint)
                }
                canvas.drawText(fitText(shopAddress, headerSubPaint, leftMaxW), margin, 49f, headerSubPaint)
                canvas.drawText(fitText("WhatsApp / Ph: $shopPhone", headerWhiteSmallPaint, leftMaxW), margin, 66f, headerWhiteSmallPaint)

                // Right Statement Badge Pill + Date
                val badgeRect = RectF(pageWidth - margin - 134f, 18f, pageWidth - margin, 38f)
                fillPaint.color = Color.parseColor("#FDE68A")
                canvas.drawRoundRect(badgeRect, 10f, 10f, fillPaint)
                canvas.drawText(
                    lang.pick("खाता विवरण", "LEDGER STATEMENT"),
                    badgeRect.centerX(),
                    31f,
                    headerBadgeTextPaint
                )
                canvas.drawText(
                    fitText(generatedOn, headerRightPaint, 146f),
                    pageWidth - margin,
                    56f,
                    headerRightPaint
                )
                return 84f
            }

            fun drawContinuationHeader(canvas: Canvas): Float {
                fillPaint.color = Color.parseColor("#6B1426")
                canvas.drawRect(0f, 0f, pageWidth.toFloat(), 41.5f, fillPaint)
                fillPaint.color = Color.parseColor("#D97706")
                canvas.drawRect(0f, 41.5f, pageWidth.toFloat(), 44f, fillPaint)

                val leftTitle = "$shopName  •  ${lang.pick("खाता विवरण", "Ledger Statement")}"
                canvas.drawText(
                    fitText(leftTitle, headerWhiteSmallPaint.apply {
                        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                        textSize = 11f
                    }, contentWidth * 0.56f),
                    margin,
                    26f,
                    headerWhiteSmallPaint
                )
                // Reset size/typeface
                headerWhiteSmallPaint.textSize = 9.5f
                headerWhiteSmallPaint.typeface = Typeface.DEFAULT

                canvas.drawText(
                    fitText("${customer.name}  |  $filterLabel", headerRightPaint, contentWidth * 0.42f),
                    pageWidth - margin,
                    26f,
                    headerRightPaint
                )
                return 44f
            }

            fun drawColumnHeaderBar(canvas: Canvas, topY: Float): Float {
                val barRect = RectF(margin, topY, pageWidth - margin, topY + 22f)
                fillPaint.color = Color.parseColor("#F1F5F9")
                canvas.drawRoundRect(barRect, 6f, 6f, fillPaint)
                strokePaint.color = Color.parseColor("#CBD5E1")
                strokePaint.strokeWidth = 0.8f
                canvas.drawRoundRect(barRect, 6f, 6f, strokePaint)

                val textY = topY + 14.5f
                canvas.drawText(lang.pick("तारीख", "DATE"), dateZoneX, textY, colHeaderPaint)
                canvas.drawText(lang.pick("विवरण व प्रकार", "DETAILS & TYPE"), midZoneX, textY, colHeaderPaint)
                canvas.drawText(lang.pick("राशि", "AMOUNT"), amountRightX, textY, colHeaderRightPaint)
                return topY + 22f + 8f
            }

            fun drawFooter(canvas: Canvas, pageNum: Int) {
                strokePaint.color = Color.parseColor("#CBD5E1")
                strokePaint.strokeWidth = 0.8f
                canvas.drawLine(margin, footerLineY, pageWidth - margin, footerLineY, strokePaint)

                val footerLeft = "$shopName  •  ${
                    lang.pick(
                        "डिजिटल खाता विवरण — किसी त्रुटि के लिए दुकान पर संपर्क करें",
                        "Digital Statement — Contact shop for any discrepancy"
                    )
                }"
                canvas.drawText(fitText(footerLeft, footerLeftPaint, contentWidth - 90f), margin, footerLineY + 16f, footerLeftPaint)
                canvas.drawText(
                    "${lang.pick("पृष्ठ", "Page")} $pageNum / $totalPages",
                    pageWidth - margin,
                    footerLineY + 16f,
                    footerRightPaint
                )
            }

            fun drawSummaryCard(
                canvas: Canvas,
                left: Float,
                top: Float,
                width: Float,
                height: Float,
                bgColor: Int,
                borderColor: Int,
                accentColor: Int,
                titleColor: Int,
                valueColor: Int,
                title: String,
                value: String
            ) {
                val rect = RectF(left, top, left + width, top + height)
                fillPaint.color = bgColor
                canvas.drawRoundRect(rect, 9f, 9f, fillPaint)
                strokePaint.color = borderColor
                strokePaint.strokeWidth = 1f
                canvas.drawRoundRect(rect, 9f, 9f, strokePaint)

                // Top accent bar inside card
                val accentRect = RectF(left + 8f, top + 5f, left + width - 8f, top + 8.5f)
                fillPaint.color = accentColor
                canvas.drawRoundRect(accentRect, 2f, 2f, fillPaint)

                summaryTitlePaint.color = titleColor
                canvas.drawText(fitText(title, summaryTitlePaint, width - 18f), left + 10f, top + 24f, summaryTitlePaint)

                summaryValuePaint.color = valueColor
                canvas.drawText(fitText(value, summaryValuePaint, width - 18f), left + 10f, top + 45f, summaryValuePaint)
            }

            fun drawTransactionCard(canvas: Canvas, card: PdfTxCard, topY: Float) {
                val rect = RectF(margin, topY, pageWidth - margin, topY + card.cardHeight)
                fillPaint.color = card.style.cardBg
                canvas.drawRoundRect(rect, 8f, 8f, fillPaint)
                strokePaint.color = card.style.cardBorder
                strokePaint.strokeWidth = 0.9f
                canvas.drawRoundRect(rect, 8f, 8f, strokePaint)

                // Left vertical semantic color bar (Red = Purchase, Green = Deposit, Blue = Return)
                val barRect = RectF(margin + 5f, topY + 6f, margin + 9.2f, topY + card.cardHeight - 6f)
                fillPaint.color = card.style.accentBar
                canvas.drawRoundRect(barRect, 2.5f, 2.5f, fillPaint)

                // Left Zone: Entry number & Date
                canvas.drawText("#${card.index}", dateZoneX, topY + 17f, txIndexPaint)
                canvas.drawText(card.dateText, dateZoneX, topY + 32f, txDatePaint)

                // Subtle vertical separator between Date and Details
                strokePaint.color = card.style.cardBorder
                strokePaint.strokeWidth = 0.7f
                canvas.drawLine(dividerX, topY + 8f, dividerX, topY + card.cardHeight - 8f, strokePaint)

                // Middle Zone: Colored Badge Pill
                txBadgePaint.color = card.style.badgeText
                val badgeTextWidth = txBadgePaint.measureText(card.badgeText)
                val badgeRect = RectF(midZoneX, topY + 7f, midZoneX + badgeTextWidth + 14f, topY + 21.5f)
                fillPaint.color = card.style.badgeBg
                canvas.drawRoundRect(badgeRect, 7f, 7f, fillPaint)
                canvas.drawText(card.badgeText, midZoneX + 7f, topY + 17.2f, txBadgePaint)

                // Middle Zone: Description Lines (1–2 wrapped lines)
                var textY = topY + 35.5f
                card.descLines.forEach { line ->
                    canvas.drawText(line, midZoneX, textY, txDescPaint)
                    textY += 13f
                }

                // Middle Zone: Optional Meta Line (Qty × Rate / Notes)
                card.metaLine?.let { meta ->
                    canvas.drawText(meta, midZoneX, textY, txMetaPaint)
                }

                // Right Zone: Colored Bold Amount + Direction Sublabel
                val centerY = topY + card.cardHeight / 2f
                txAmountPaint.color = card.style.amountText
                canvas.drawText(card.amountText, amountRightX, centerY + 1f, txAmountPaint)

                txDirSubPaint.color = card.style.subtextColor
                canvas.drawText(card.directionLabel, amountRightX, centerY + 14f, txDirSubPaint)
            }

            // --- Render All Pages ---
            val isSettled = abs(summary.netBalance) < 0.005
            val isAdvance = summary.netBalance <= -0.005
            val balanceTitle = when {
                isSettled -> lang.pick("खाता स्थिति (चुकता)", "ACCOUNT SETTLED")
                isAdvance -> lang.pick("अग्रिम जमा (एडवांस)", "ADVANCE CREDIT")
                else -> lang.pick("कुल बकाया राशि", "NET BALANCE DUE")
            }
            val balanceDisplay = FormatUtils.formatINR(if (isSettled) 0.0 else abs(summary.netBalance))

            pages.forEachIndexed { pageIdx, pageCards ->
                val pageNum = pageIdx + 1
                val page = pdf.startPage(PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNum).create())
                val canvas = page.canvas

                var y: Float
                if (pageNum == 1) {
                    y = drawPage1Header(canvas) + 12f

                    // 1) Customer Details Card
                    val infoRect = RectF(margin, y, pageWidth - margin, y + 66f)
                    fillPaint.color = Color.parseColor("#FAF7F2")
                    canvas.drawRoundRect(infoRect, 10f, 10f, fillPaint)
                    strokePaint.color = Color.parseColor("#E2D6C3")
                    strokePaint.strokeWidth = 1f
                    canvas.drawRoundRect(infoRect, 10f, 10f, strokePaint)

                    val leftInfoMaxW = contentWidth * 0.54f
                    val rightInfoMaxW = contentWidth * 0.42f
                    canvas.drawText(lang.pick("खाताधारक", "ACCOUNT HOLDER"), margin + 12f, y + 17f, labelSmallPaint)
                    canvas.drawText(fitText(customer.name, customerNamePaint, leftInfoMaxW), margin + 12f, y + 35f, customerNamePaint)
                    val customerSub = listOfNotNull(
                        customer.phone?.takeIf { it.isNotBlank() }?.let { FormatUtils.formatPhoneDisplay(it) },
                        folderName?.takeIf { it.isNotBlank() },
                        customer.address?.takeIf { it.isNotBlank() }
                    ).joinToString("  •  ")
                    if (customerSub.isNotBlank()) {
                        canvas.drawText(fitText(customerSub, bodyPaint, leftInfoMaxW), margin + 12f, y + 53f, bodyPaint)
                    }

                    val bookText = "${lang.pick("बही नं.", "Book")}: ${customer.bookNumber?.takeIf { it.isNotBlank() } ?: "—"}  |  " +
                        "${lang.pick("पेज नं.", "Page")}: ${customer.pageNumber?.takeIf { it.isNotBlank() } ?: "—"}"
                    canvas.drawText(fitText(bookText, bodyRightBoldPaint, rightInfoMaxW), pageWidth - margin - 12f, y + 21f, bodyRightBoldPaint)
                    canvas.drawText(
                        fitText("${lang.pick("अवधि", "Period")}: $filterLabel", bodyRightPaint, rightInfoMaxW),
                        pageWidth - margin - 12f,
                        y + 38f,
                        bodyRightPaint
                    )
                    canvas.drawText(
                        fitText("${lang.pick("कुल एंट्री", "Total Entries")}: ${transactions.size}", bodyRightPaint, rightInfoMaxW),
                        pageWidth - margin - 12f,
                        y + 54f,
                        bodyRightPaint
                    )
                    y += 66f + 10f

                    // 2) Three Color-Coded Summary Boxes
                    val boxGap = 8f
                    val boxWidth = (contentWidth - boxGap * 2f) / 3f
                    val boxHeight = 56f

                    // Box 1: Purchases (Red)
                    drawSummaryCard(
                        canvas = canvas,
                        left = margin,
                        top = y,
                        width = boxWidth,
                        height = boxHeight,
                        bgColor = Color.parseColor("#FEF2F2"),
                        borderColor = Color.parseColor("#FECACA"),
                        accentColor = Color.parseColor("#DC2626"),
                        titleColor = Color.parseColor("#991B1B"),
                        valueColor = Color.parseColor("#B91C1C"),
                        title = lang.pick("कुल खरीदारी (उधार)", "TOTAL PURCHASES"),
                        value = FormatUtils.formatINR(summary.totalGoods)
                    )

                    // Box 2: Deposits (Green)
                    drawSummaryCard(
                        canvas = canvas,
                        left = margin + boxWidth + boxGap,
                        top = y,
                        width = boxWidth,
                        height = boxHeight,
                        bgColor = Color.parseColor("#ECFDF5"),
                        borderColor = Color.parseColor("#A7F3D0"),
                        accentColor = Color.parseColor("#16A34A"),
                        titleColor = Color.parseColor("#065F46"),
                        valueColor = Color.parseColor("#15803D"),
                        title = lang.pick("कुल भुगतान जमा", "TOTAL DEPOSITS"),
                        value = FormatUtils.formatINR(summary.totalDeposit)
                    )

                    // Box 3: Net Balance (Maroon/Gold if Due, Green if Settled/Advance)
                    drawSummaryCard(
                        canvas = canvas,
                        left = margin + (boxWidth + boxGap) * 2f,
                        top = y,
                        width = boxWidth,
                        height = boxHeight,
                        bgColor = if (isSettled || isAdvance) Color.parseColor("#F0FDF4") else Color.parseColor("#FDF2F4"),
                        borderColor = if (isSettled || isAdvance) Color.parseColor("#86EFAC") else Color.parseColor("#D97706"),
                        accentColor = if (isSettled || isAdvance) Color.parseColor("#15803D") else Color.parseColor("#6B1426"),
                        titleColor = if (isSettled || isAdvance) Color.parseColor("#166534") else Color.parseColor("#6B1426"),
                        valueColor = if (isSettled || isAdvance) Color.parseColor("#15803D") else Color.parseColor("#6B1426"),
                        title = balanceTitle,
                        value = balanceDisplay
                    )
                    y += boxHeight

                    // Optional Period Totals & Returned Info Strip
                    if (extraStripHeight > 0f) {
                        y += 8f
                        val stripRect = RectF(margin, y, pageWidth - margin, y + extraStripHeight)
                        fillPaint.color = Color.parseColor("#F8FAFC")
                        canvas.drawRoundRect(stripRect, 7f, 7f, fillPaint)
                        strokePaint.color = Color.parseColor("#E2E8F0")
                        strokePaint.strokeWidth = 0.8f
                        canvas.drawRoundRect(stripRect, 7f, 7f, strokePaint)

                        var stripTextY = y + 14.5f
                        if (showPeriodStrip) {
                            val periodLine = "${lang.pick("चुनी अवधि का जोड़", "Selected Period")} (${transactions.size}):  " +
                                "${lang.pick("खरीदारी", "Buy")} ${FormatUtils.formatINR(periodSummary.totalGoods)}  •  " +
                                "${lang.pick("जमा", "Paid")} ${FormatUtils.formatINR(periodSummary.totalDeposit)}" +
                                if (periodSummary.totalReturned > 0.0) {
                                    "  •  ${lang.pick("वापसी", "Return")} ${FormatUtils.formatINR(periodSummary.totalReturned)}"
                                } else ""
                            canvas.drawText(fitText(periodLine, bodyPaint, contentWidth - 20f), margin + 10f, stripTextY, bodyPaint)
                            stripTextY += 14.5f
                        }
                        if (showReturnedNote) {
                            val retLine = "${lang.pick("कुल सामान वापसी (ऑल-टाइम)", "Total Goods Returned (All-Time)")}: ${FormatUtils.formatINR(summary.totalReturned)}"
                            canvas.drawText(fitText(retLine, bodyPaint, contentWidth - 20f), margin + 10f, stripTextY, bodyPaint)
                        }
                        y += extraStripHeight
                    }

                    y += 14f

                    // 3) Section Heading + Color Legend
                    canvas.drawText(
                        lang.pick("लेन-देन विवरण", "TRANSACTION HISTORY"),
                        margin,
                        y + 12f,
                        sectionTitlePaint
                    )

                    // Right-aligned color dots legend
                    val legendItems = listOf(
                        Color.parseColor("#DC2626") to lang.pick("खरीदारी (+)", "Purchase (+)"),
                        Color.parseColor("#16A34A") to lang.pick("जमा (-)", "Payment (-)"),
                        Color.parseColor("#2563EB") to lang.pick("वापसी (-)", "Return (-)")
                    )
                    var legendX = pageWidth - margin
                    legendItems.asReversed().forEach { (dotColor, label) ->
                        val textW = legendPaint.measureText(label)
                        legendX -= textW
                        canvas.drawText(label, legendX, y + 11.5f, legendPaint)
                        legendX -= 9f
                        fillPaint.color = dotColor
                        canvas.drawCircle(legendX, y + 8.5f, 3.3f, fillPaint)
                        legendX -= 13f
                    }
                    y += 18f

                    y = drawColumnHeaderBar(canvas, y)
                } else {
                    y = drawContinuationHeader(canvas) + 12f
                    y = drawColumnHeaderBar(canvas, y)
                }

                // Draw Transaction Cards (or empty state card)
                if (pageCards.isEmpty()) {
                    val emptyRect = RectF(margin, y + 8f, pageWidth - margin, y + 66f)
                    fillPaint.color = Color.parseColor("#F8FAFC")
                    canvas.drawRoundRect(emptyRect, 10f, 10f, fillPaint)
                    strokePaint.color = Color.parseColor("#CBD5E1")
                    strokePaint.strokeWidth = 0.9f
                    canvas.drawRoundRect(emptyRect, 10f, 10f, strokePaint)

                    val centerPaint = Paint(bodyPaint).apply { textAlign = Paint.Align.CENTER }
                    canvas.drawText(
                        lang.pick(
                            "चुनी हुई अवधि में कोई लेन-देन नहीं मिला।",
                            "No transactions found in the selected period."
                        ),
                        emptyRect.centerX(),
                        emptyRect.centerY() + 3f,
                        centerPaint
                    )
                } else {
                    pageCards.forEach { card ->
                        drawTransactionCard(canvas, card, y)
                        y += card.cardHeight + cardGap
                    }
                }

                drawFooter(canvas, pageNum)
                pdf.finishPage(page)
            }

            val dir = File(context.cacheDir, "statements").apply { mkdirs() }
            val safeName = customer.name.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(22).ifBlank { "customer" }
            val safeTag = fileTag?.replace(Regex("[^a-zA-Z0-9_-]"), "_")?.take(20)?.takeIf { it.isNotBlank() }
            val fileName = if (safeTag != null) {
                "SBB_Statement_${safeName}_${safeTag}.pdf"
            } else {
                "SBB_Statement_${safeName}.pdf"
            }
            val outFile = File(dir, fileName)
            FileOutputStream(outFile).use { pdf.writeTo(it) }
            outFile
        } finally {
            pdf.close()
        }
    }

    /**
     * Saves the generated PDF into the device's Downloads folder without requesting
     * any broad storage permissions (uses MediaStore.Downloads on Android 10+,
     * and app-scoped Documents storage via FileProvider on Android 8–9).
     */
    fun savePdfToDownloads(
        context: Context,
        sourceFile: File
    ): Result<SavedPdfResult> = runCatching {
        val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
        val baseName = sourceFile.nameWithoutExtension
        val displayName = "${baseName}_${stamp}.pdf"

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val resolver = context.contentResolver
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, displayName)
                put(MediaStore.Downloads.MIME_TYPE, "application/pdf")
                put(
                    MediaStore.Downloads.RELATIVE_PATH,
                    "${Environment.DIRECTORY_DOWNLOADS}/ShreeBartanBhandar"
                )
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val insertedUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                ?: error("Unable to create Downloads entry")
            try {
                resolver.openOutputStream(insertedUri)?.use { out ->
                    sourceFile.inputStream().use { input -> input.copyTo(out) }
                } ?: error("Unable to write PDF to Downloads")
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(insertedUri, values, null, null)
                SavedPdfResult(
                    uri = insertedUri,
                    fileName = displayName,
                    savedToPublicDownloads = true,
                    cacheFile = sourceFile
                )
            } catch (t: Throwable) {
                runCatching { resolver.delete(insertedUri, null, null) }
                throw t
            }
        } else {
            val docsDir = File(
                context.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS) ?: context.cacheDir,
                "statements"
            ).apply { mkdirs() }
            val destFile = File(docsDir, displayName)
            sourceFile.copyTo(destFile, overwrite = true)
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", destFile)
            SavedPdfResult(
                uri = uri,
                fileName = displayName,
                savedToPublicDownloads = false,
                cacheFile = sourceFile
            )
        }
    }

    fun openPdfInViewer(
        context: Context,
        saved: SavedPdfResult,
        shopProfile: ShopProfile?,
        customer: Customer,
        lang: AppLanguage
    ): Result<Unit> = runCatching {
        val viewIntent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(saved.uri, "application/pdf")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val opened = runCatching {
            context.startActivity(viewIntent)
            true
        }.getOrDefault(false)

        if (!opened) {
            val fallbackUri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                saved.cacheFile
            )
            val fallbackView = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(fallbackUri, "application/pdf")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            val openedFallback = runCatching {
                context.startActivity(
                    Intent.createChooser(fallbackView, lang.pick("PDF खोलें", "Open PDF"))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
                true
            }.getOrDefault(false)

            if (!openedFallback) {
                shareStatementFile(context, saved.cacheFile, shopProfile, customer, lang).getOrThrow()
            }
        }
    }

    fun shareStatementFile(
        context: Context,
        file: File,
        shopProfile: ShopProfile?,
        customer: Customer,
        lang: AppLanguage
    ): Result<Unit> = runCatching {
        val shopName = FormatUtils.resolveShopDisplayName(shopProfile?.shopName, lang)
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = "application/pdf"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, "$shopName - Ledger Statement (${customer.name})")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(
            Intent.createChooser(shareIntent, lang.pick("PDF स्टेटमेंट शेयर करें", "Share PDF Statement"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
    }
}
