package com.shreebartan.ranjhi.app.ui.screens

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.Customer
import com.shreebartan.ranjhi.app.data.model.LedgerFilterType
import com.shreebartan.ranjhi.app.data.model.LedgerSummary
import com.shreebartan.ranjhi.app.data.model.ShopProfile
import com.shreebartan.ranjhi.app.data.model.Transaction
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import com.shreebartan.ranjhi.app.data.util.PdfStatementGenerator
import com.shreebartan.ranjhi.app.ui.theme.SbbColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Calendar
import java.util.Locale

private const val MAX_CUSTOMER_PDF_MONTHS = 7

/**
 * Bank-statement style PDF export dialog strictly limited to the allowed 7-month window.
 * Allows quick 1/2/3/7-month presets or custom From-Month -> To-Month selection,
 * plus 1-tap Download & Open in Phone PDF Viewer or Share PDF.
 */
@Composable
fun PdfStatementRangeDialog(
    customer: Customer,
    shopProfile: ShopProfile?,
    folderName: String?,
    summary: LedgerSummary,
    allTransactions: List<Transaction>,
    initialFilterType: LedgerFilterType,
    windowMonths: Int,
    lang: AppLanguage,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    val effectiveMonthsCount = windowMonths.coerceIn(1, MAX_CUSTOMER_PDF_MONTHS)

    // Strictly build the allowed months list (newest first, capped to 7 months)
    val allowedMonths = remember(effectiveMonthsCount, lang) {
        val cal = Calendar.getInstance().apply { set(Calendar.DAY_OF_MONTH, 1) }
        (0 until effectiveMonthsCount).map { offset ->
            val c = (cal.clone() as Calendar).apply { add(Calendar.MONTH, -offset) }
            val key = String.format(Locale.US, "%04d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1)
            key to FormatUtils.formatMonthLabel(key, lang)
        }
    }

    val newestMonthKey = allowedMonths.first().first
    val oldestMonthKey = allowedMonths.last().first

    var fromMonthKey by remember(oldestMonthKey) { mutableStateOf(oldestMonthKey) }
    var toMonthKey by remember(newestMonthKey) { mutableStateOf(newestMonthKey) }
    var selectedType by remember(initialFilterType) { mutableStateOf(initialFilterType) }
    var fromDropdownOpen by remember { mutableStateOf(false) }
    var toDropdownOpen by remember { mutableStateOf(false) }
    var isProcessing by remember { mutableStateOf(false) }

    val allowedMonthKeySet = remember(allowedMonths) { allowedMonths.map { it.first }.toSet() }

    val matchingTransactions = remember(allTransactions, fromMonthKey, toMonthKey, selectedType, allowedMonthKeySet) {
        allTransactions
            .filter { tx ->
                val mk = FormatUtils.getMonthKey(tx.date)
                val inAllowedWindow = mk.isNotEmpty() && mk in allowedMonthKeySet
                val inSelectedRange = mk >= fromMonthKey && mk <= toMonthKey
                val normalizedType = FormatUtils.normalizeTransactionType(tx.type)
                val matchesType = when (selectedType) {
                    LedgerFilterType.ALL -> true
                    LedgerFilterType.GOODS_PROVIDED -> normalizedType == "GOODS_PROVIDED"
                    LedgerFilterType.PAYMENT_DEPOSIT -> normalizedType == "PAYMENT_DEPOSIT"
                    LedgerFilterType.GOODS_RETURNED -> normalizedType == "GOODS_RETURNED"
                }
                inAllowedWindow && inSelectedRange && matchesType
            }
            .sortedWith(
                compareByDescending<Transaction> { FormatUtils.parseDate(it.date)?.time ?: 0L }
                    .thenByDescending { it.id }
            )
    }

    val fromLabel = remember(fromMonthKey, lang) { FormatUtils.formatMonthLabel(fromMonthKey, lang) }
    val toLabel = remember(toMonthKey, lang) { FormatUtils.formatMonthLabel(toMonthKey, lang) }

    val periodLabel = remember(fromMonthKey, toMonthKey, fromLabel, toLabel, selectedType, lang) {
        val rangeText = if (fromMonthKey == toMonthKey) {
            fromLabel
        } else {
            lang.pick("$fromLabel से $toLabel", "$fromLabel to $toLabel")
        }
        val typeText = when (selectedType) {
            LedgerFilterType.ALL -> null
            LedgerFilterType.GOODS_PROVIDED -> lang.pick("खरीदारी", "Purchases")
            LedgerFilterType.PAYMENT_DEPOSIT -> lang.pick("जमा", "Deposits")
            LedgerFilterType.GOODS_RETURNED -> lang.pick("वापसी", "Returns")
        }
        listOfNotNull(rangeText, typeText).joinToString(" · ")
    }

    fun selectPresetMonths(monthsCount: Int) {
        val idx = (monthsCount - 1).coerceIn(0, allowedMonths.lastIndex)
        fromMonthKey = allowedMonths[idx].first
        toMonthKey = newestMonthKey
    }

    fun isPresetActive(monthsCount: Int): Boolean {
        val idx = (monthsCount - 1).coerceIn(0, allowedMonths.lastIndex)
        return toMonthKey == newestMonthKey && fromMonthKey == allowedMonths[idx].first
    }

    Dialog(
        onDismissRequest = { if (!isProcessing) onDismiss() },
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 20.dp)
                .widthIn(max = 440.dp)
                .testTag("pdf_statement_range_dialog")
        ) {
            Column {
                // Maroon Header
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SbbColors.BrandMaroon)
                        .padding(horizontal = 18.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = Icons.Default.PictureAsPdf,
                            contentDescription = null,
                            tint = SbbColors.Amber300,
                            modifier = Modifier.size(22.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Text(
                                text = lang.pick("PDF स्टेटमेंट डाउनलोड करें", "Download PDF Statement"),
                                style = MaterialTheme.typography.titleMedium.copy(
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Bold
                                ),
                                color = SbbColors.Amber300
                            )
                            Text(
                                text = lang.pick(
                                    "पिछले $effectiveMonthsCount महीनों तक का डेटा उपलब्ध",
                                    "Up to last $effectiveMonthsCount months available"
                                ),
                                style = MaterialTheme.typography.bodySmall.copy(fontSize = 12.sp),
                                color = Color.White.copy(alpha = 0.85f)
                            )
                        }
                    }
                    IconButton(
                        onClick = { if (!isProcessing) onDismiss() },
                        modifier = Modifier.testTag("pdf_dialog_close_btn")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = lang.pick("बंद करें", "Close"),
                            tint = Color.White
                        )
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // Quick 1-Tap Period Presets
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = lang.pick("झटपट अवधि चुनें", "Quick Period"),
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = SbbColors.InkPrimary
                        )
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(7.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                        ) {
                            val presets = buildList {
                                add(1 to lang.pick("1 महीना", "1 Month"))
                                if (effectiveMonthsCount >= 2) add(2 to lang.pick("2 महीने", "2 Months"))
                                if (effectiveMonthsCount >= 3) add(3 to lang.pick("3 महीने", "3 Months"))
                                if (effectiveMonthsCount > 3) {
                                    add(effectiveMonthsCount to lang.pick("पूरे $effectiveMonthsCount महीने", "All $effectiveMonthsCount Months"))
                                }
                            }
                            presets.forEach { (monthsCount, label) ->
                                val active = isPresetActive(monthsCount)
                                Surface(
                                    onClick = { selectPresetMonths(monthsCount) },
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (active) SbbColors.BrandMaroon else Color(0xFFF3F4F6),
                                    modifier = Modifier
                                        .heightIn(min = 36.dp)
                                        .testTag("pdf_preset_${monthsCount}m")
                                ) {
                                    Box(
                                        contentAlignment = Alignment.Center,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                                    ) {
                                        Text(
                                            text = label,
                                            style = MaterialTheme.typography.labelMedium.copy(
                                                fontSize = 12.5.sp,
                                                fontWeight = FontWeight.Bold
                                            ),
                                            color = if (active) Color(0xFFFDE68A) else SbbColors.InkPrimary
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Custom Month Range (From -> To)
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = lang.pick("या अपनी पसंद के महीने चुनें", "Or Choose Custom Month Range"),
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = SbbColors.InkPrimary
                        )
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            // From Month Selector
                            Box(modifier = Modifier.weight(1f)) {
                                MonthPickerCard(
                                    caption = lang.pick("कब से", "From Month"),
                                    value = fromLabel,
                                    onClick = { fromDropdownOpen = true },
                                    testTag = "pdf_from_month_btn"
                                )
                                DropdownMenu(
                                    expanded = fromDropdownOpen,
                                    onDismissRequest = { fromDropdownOpen = false }
                                ) {
                                    allowedMonths.forEach { (key, label) ->
                                        DropdownMenuItem(
                                            text = {
                                                Text(
                                                    text = label,
                                                    fontWeight = if (key == fromMonthKey) FontWeight.Bold else FontWeight.Normal,
                                                    color = if (key == fromMonthKey) SbbColors.BrandMaroon else SbbColors.InkPrimary
                                                )
                                            },
                                            onClick = {
                                                fromMonthKey = key
                                                if (fromMonthKey > toMonthKey) {
                                                    toMonthKey = fromMonthKey
                                                }
                                                fromDropdownOpen = false
                                            }
                                        )
                                    }
                                }
                            }

                            // To Month Selector
                            Box(modifier = Modifier.weight(1f)) {
                                MonthPickerCard(
                                    caption = lang.pick("कब तक", "To Month"),
                                    value = toLabel,
                                    onClick = { toDropdownOpen = true },
                                    testTag = "pdf_to_month_btn"
                                )
                                DropdownMenu(
                                    expanded = toDropdownOpen,
                                    onDismissRequest = { toDropdownOpen = false }
                                ) {
                                    allowedMonths.forEach { (key, label) ->
                                        DropdownMenuItem(
                                            text = {
                                                Text(
                                                    text = label,
                                                    fontWeight = if (key == toMonthKey) FontWeight.Bold else FontWeight.Normal,
                                                    color = if (key == toMonthKey) SbbColors.BrandMaroon else SbbColors.InkPrimary
                                                )
                                            },
                                            onClick = {
                                                toMonthKey = key
                                                if (toMonthKey < fromMonthKey) {
                                                    fromMonthKey = toMonthKey
                                                }
                                                toDropdownOpen = false
                                            }
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Entry Type Filter
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = lang.pick("लेन-देन प्रकार", "Entry Type"),
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = SbbColors.InkPrimary
                        )
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(7.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                        ) {
                            val typeOptions = listOf(
                                LedgerFilterType.ALL to lang.pick("सभी", "All"),
                                LedgerFilterType.GOODS_PROVIDED to lang.pick("खरीदारी", "Purchases"),
                                LedgerFilterType.PAYMENT_DEPOSIT to lang.pick("जमा", "Deposits"),
                                LedgerFilterType.GOODS_RETURNED to lang.pick("वापसी", "Returns")
                            )
                            typeOptions.forEach { (type, label) ->
                                val active = selectedType == type
                                Surface(
                                    onClick = { selectedType = type },
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (active) SbbColors.Amber100 else Color(0xFFF3F4F6),
                                    border = BorderStroke(
                                        width = 1.dp,
                                        color = if (active) SbbColors.RoyalGold else Color.Transparent
                                    ),
                                    modifier = Modifier.heightIn(min = 34.dp)
                                ) {
                                    Box(
                                        contentAlignment = Alignment.Center,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                    ) {
                                        Text(
                                            text = label,
                                            style = MaterialTheme.typography.labelMedium.copy(
                                                fontSize = 12.5.sp,
                                                fontWeight = FontWeight.SemiBold
                                            ),
                                            color = if (active) SbbColors.BrandMaroon else SbbColors.Slate700
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Live Match Count Summary Banner
                    val hasEntries = matchingTransactions.isNotEmpty()
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = if (hasEntries) Color(0xFFF0FDF7) else Color(0xFFFFFBEB),
                        border = BorderStroke(
                            1.dp,
                            if (hasEntries) Color(0xFFA7F3D0) else Color(0xFFF6D97A)
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("pdf_entry_count_banner")
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Text(
                                text = periodLabel,
                                style = MaterialTheme.typography.labelLarge.copy(
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold
                                ),
                                color = if (hasEntries) SbbColors.Emerald700 else Color(0xFF92400E)
                            )
                            Text(
                                text = if (hasEntries) {
                                    lang.pick(
                                        "इस अवधि में कुल ${matchingTransactions.size} प्रविष्टियाँ PDF में डाउनलोड होंगी।",
                                        "${matchingTransactions.size} entries ready to download as PDF."
                                    )
                                } else {
                                    lang.pick(
                                        "चुनी गई अवधि में कोई लेन-देन नहीं मिला। कृपया दूसरे महीने चुनें।",
                                        "No entries found in this period. Please select a different range."
                                    )
                                },
                                style = MaterialTheme.typography.bodySmall.copy(fontSize = 12.5.sp),
                                color = SbbColors.Slate700
                            )
                        }
                    }

                    // Primary Action: Download & View PDF in Phone
                    Button(
                        onClick = {
                            if (isProcessing || !hasEntries) return@Button
                            isProcessing = true
                            val tag = if (fromMonthKey == toMonthKey) fromMonthKey else "${fromMonthKey}_to_${toMonthKey}"
                            scope.launch {
                                val savedResult = withContext(Dispatchers.IO) {
                                    val genRes = PdfStatementGenerator.generateStatementFile(
                                        context = context,
                                        shopProfile = shopProfile,
                                        customer = customer,
                                        folderName = folderName,
                                        summary = summary,
                                        transactions = matchingTransactions,
                                        filterLabel = periodLabel,
                                        lang = lang,
                                        fileTag = tag
                                    )
                                    genRes.mapCatching { file ->
                                        PdfStatementGenerator.savePdfToDownloads(context, file).getOrThrow()
                                    }
                                }
                                isProcessing = false
                                savedResult.onSuccess { saved ->
                                    val msg = if (saved.savedToPublicDownloads) {
                                        lang.pick(
                                            "PDF डाउनलोड हो गई! (Downloads फ़ोल्डर में सेव)",
                                            "PDF downloaded! Saved to Downloads folder."
                                        )
                                    } else {
                                        lang.pick("PDF तैयार है! खोली जा रही है...", "PDF ready! Opening...")
                                    }
                                    Toast.makeText(context, msg, Toast.LENGTH_LONG).show()
                                    PdfStatementGenerator.openPdfInViewer(
                                        context = context,
                                        saved = saved,
                                        shopProfile = shopProfile,
                                        customer = customer,
                                        lang = lang
                                    ).onFailure {
                                        Toast.makeText(
                                            context,
                                            lang.pick("PDF खोलने के लिए कोई ऐप नहीं मिला", "No PDF viewer app found"),
                                            Toast.LENGTH_SHORT
                                        ).show()
                                    }
                                    onDismiss()
                                }.onFailure {
                                    Toast.makeText(
                                        context,
                                        lang.pick("PDF डाउनलोड करने में समस्या आई", "Failed to download PDF"),
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            }
                        },
                        enabled = hasEntries && !isProcessing,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = SbbColors.BrandMaroon,
                            contentColor = Color(0xFFFCD34D)
                        ),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                            .testTag("pdf_download_and_view_btn")
                    ) {
                        if (isProcessing) {
                            CircularProgressIndicator(
                                color = Color(0xFFFCD34D),
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(18.dp)
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Default.Download,
                                contentDescription = null,
                                tint = Color(0xFFFCD34D),
                                modifier = Modifier.size(19.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (isProcessing) {
                                lang.pick("PDF बन रही है...", "Creating PDF...")
                            } else {
                                lang.pick("PDF डाउनलोड करें व देखें", "Download & View PDF")
                            },
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = Color(0xFFFCD34D)
                        )
                    }

                    // Secondary Action: Share PDF Directly
                    OutlinedButton(
                        onClick = {
                            if (isProcessing || !hasEntries) return@OutlinedButton
                            isProcessing = true
                            val tag = if (fromMonthKey == toMonthKey) fromMonthKey else "${fromMonthKey}_to_${toMonthKey}"
                            scope.launch {
                                val fileRes = withContext(Dispatchers.IO) {
                                    PdfStatementGenerator.generateStatementFile(
                                        context = context,
                                        shopProfile = shopProfile,
                                        customer = customer,
                                        folderName = folderName,
                                        summary = summary,
                                        transactions = matchingTransactions,
                                        filterLabel = periodLabel,
                                        lang = lang,
                                        fileTag = tag
                                    )
                                }
                                isProcessing = false
                                fileRes.onSuccess { pdfFile ->
                                    PdfStatementGenerator.shareStatementFile(
                                        context = context,
                                        file = pdfFile,
                                        shopProfile = shopProfile,
                                        customer = customer,
                                        lang = lang
                                    ).onFailure {
                                        Toast.makeText(
                                            context,
                                            lang.pick("PDF शेयर करने में समस्या आई", "Failed to share PDF"),
                                            Toast.LENGTH_SHORT
                                        ).show()
                                    }
                                    onDismiss()
                                }.onFailure {
                                    Toast.makeText(
                                        context,
                                        lang.pick("PDF बनाने में समस्या आई", "Failed to create PDF"),
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            }
                        },
                        enabled = hasEntries && !isProcessing,
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.2.dp, SbbColors.BrandMaroon),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 46.dp)
                            .testTag("pdf_share_btn")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Share,
                            contentDescription = null,
                            tint = SbbColors.BrandMaroon,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = lang.pick("PDF शेयर करें", "Share PDF"),
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = SbbColors.BrandMaroon
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun MonthPickerCard(
    caption: String,
    value: String,
    onClick: () -> Unit,
    testTag: String
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = SbbColors.BrandSurface,
        border = BorderStroke(1.dp, SbbColors.Slate200),
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 54.dp)
            .testTag(testTag)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp)
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = caption,
                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 11.sp),
                    color = SbbColors.Slate500
                )
                Spacer(modifier = Modifier.height(2.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.CalendarMonth,
                        contentDescription = null,
                        tint = SbbColors.BrandMaroon,
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = value,
                        style = MaterialTheme.typography.bodyMedium.copy(
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Bold
                        ),
                        color = SbbColors.InkPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            Icon(
                imageVector = Icons.Default.ExpandMore,
                contentDescription = null,
                tint = SbbColors.Slate500,
                modifier = Modifier.size(18.dp)
            )
        }
    }
}
