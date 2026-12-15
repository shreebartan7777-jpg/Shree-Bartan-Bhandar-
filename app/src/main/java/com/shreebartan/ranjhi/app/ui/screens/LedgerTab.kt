package com.shreebartan.ranjhi.app.ui.screens

import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.shreebartan.ranjhi.app.R
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.LedgerBillGroup
import com.shreebartan.ranjhi.app.data.model.LedgerFilterType
import com.shreebartan.ranjhi.app.data.model.Transaction
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import com.shreebartan.ranjhi.app.ui.components.BrandNameText
import com.shreebartan.ranjhi.app.ui.components.SbbProductImage
import com.shreebartan.ranjhi.app.ui.theme.SbbColors
import com.shreebartan.ranjhi.app.ui.theme.SbbMonoFontFamily
import com.shreebartan.ranjhi.app.ui.util.IntentUtils
import com.shreebartan.ranjhi.app.ui.viewmodel.AppUiState
import java.util.Calendar
import java.util.Locale
import kotlin.math.abs
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun LedgerTab(
    state: AppUiState,
    onOpenQrModal: () -> Unit,
    onPromoClick: () -> Unit,
    onHighlightConsumed: () -> Unit = {}
) {
    val customer = state.customer ?: return
    val lang = state.language
    val context = LocalContext.current
    val shopProfile = state.shopProfile
    val shopName = FormatUtils.resolveShopDisplayName(shopProfile?.shopName)
    val shopPhone = shopProfile?.phone?.takeIf { it.isNotBlank() } ?: "+91 78799 97777"

    var filterType by remember(customer.id) { mutableStateOf(LedgerFilterType.ALL) }
    var selectedMonth by remember(customer.id) { mutableStateOf("ALL") }
    var searchQuery by remember(customer.id) { mutableStateOf("") }
    var searchOpen by remember(customer.id) { mutableStateOf(false) }
    var detailsExpanded by remember(customer.id) { mutableStateOf(false) }
    var breakdownExpanded by remember(customer.id) { mutableStateOf(false) }
    var monthDropdownOpen by remember(customer.id) { mutableStateOf(false) }
    var showAllEntries by remember(customer.id) { mutableStateOf(false) }
    var showPdfRangeDialog by remember(customer.id) { mutableStateOf(false) }
    val expandedBillIds = remember(customer.id) { mutableStateMapOf<String, Boolean>() }

    val restricted = remember(customer.status) { FormatUtils.isAccountRestricted(customer.status) }
    val summary = remember(state.ledgerMeta, state.transactions) {
        state.ledgerMeta?.allTimeSummary ?: FormatUtils.computeLedgerSummary(state.transactions)
    }
    val blockReminder = remember(state.transactions, summary.netBalance, customer.status, state.ledgerMeta) {
        FormatUtils.computeBlockReminderStatus(state.transactions, summary.netBalance, customer.status, state.ledgerMeta)
    }
    val allGroupedBills = remember(state.transactions) {
        FormatUtils.groupLedgerTransactions(state.transactions)
    }

    val availableMonths = remember(allGroupedBills, state.ledgerMeta, lang) {
        val map = linkedMapOf<String, Int>()
        val cal = Calendar.getInstance().apply { set(Calendar.DAY_OF_MONTH, 1) }
        val windowMonths = (state.ledgerMeta?.windowMonths ?: 7).coerceIn(1, 7)
        for (i in 0 until windowMonths) {
            val c = (cal.clone() as Calendar).apply { add(Calendar.MONTH, -i) }
            val key = String.format(Locale.US, "%04d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1)
            map[key] = 0
        }
        allGroupedBills.forEach { bill ->
            val key = FormatUtils.getMonthKey(bill.date)
            if (key in map) map[key] = (map[key] ?: 0) + 1
        }
        map.entries.sortedByDescending { it.key }.map { (k, count) ->
            Triple(k, FormatUtils.formatMonthLabel(k, lang), count)
        }
    }

    val filteredBills = remember(allGroupedBills, filterType, selectedMonth, searchQuery, lang) {
        val q = searchQuery.trim().lowercase(Locale.ROOT)
        allGroupedBills.filter { bill ->
            val normalizedType = FormatUtils.normalizeTransactionType(bill.type)
            val matchesType = when (filterType) {
                LedgerFilterType.ALL -> true
                LedgerFilterType.GOODS_PROVIDED -> normalizedType == "GOODS_PROVIDED"
                LedgerFilterType.PAYMENT_DEPOSIT -> normalizedType == "PAYMENT_DEPOSIT"
                LedgerFilterType.GOODS_RETURNED -> normalizedType == "GOODS_RETURNED"
            }
            val matchesMonth = selectedMonth == "ALL" || FormatUtils.getMonthKey(bill.date) == selectedMonth
            val matchesSearch = if (q.isEmpty()) true else {
                val haystack = buildString {
                    append(FormatUtils.getTransactionTypeLabel(bill.type, AppLanguage.HI)).append(' ')
                    append(FormatUtils.getTransactionTypeLabel(bill.type, AppLanguage.EN)).append(' ')
                    append(FormatUtils.formatHindiDate(bill.date, lang)).append(' ')
                    append(bill.totalAmount).append(' ')
                    bill.items.forEach {
                        append(it.itemDescription.orEmpty()).append(' ')
                        append(it.notes.orEmpty()).append(' ')
                    }
                }.lowercase(Locale.ROOT)
                haystack.contains(q)
            }
            matchesType && matchesMonth && matchesSearch
        }
    }

    val visibleBills = remember(filteredBills, showAllEntries, selectedMonth, searchQuery) {
        if (showAllEntries || selectedMonth != "ALL" || searchQuery.isNotBlank()) filteredBills
        else filteredBills.take(10)
    }

    val liveAnnouncement = listOfNotNull(
        shopProfile?.announcement,
        shopProfile?.announcementText,
        shopProfile?.notice
    ).firstOrNull { it.isNotBlank() }?.trim().orEmpty()

    val headerImageUrl = remember(shopProfile) {
        if (shopProfile?.showHeaderImage == false) ""
        else listOfNotNull(
            shopProfile?.headerImageUrl,
            shopProfile?.headerAnimationUrl,
            if (shopProfile?.showLogo == false) null else shopProfile?.logoUrl
        ).firstOrNull { it.isNotBlank() }?.trim().orEmpty()
    }

    val promoBannerUrl = listOfNotNull(
        shopProfile?.promoBannerUrl,
        shopProfile?.bannerUrl
    ).firstOrNull { it.isNotBlank() }?.trim().orEmpty()
    val showPromo = shopProfile?.showPromoBanner != false && promoBannerUrl.isNotEmpty()
    val promoClickable = state.catalogEnabled && (
        shopProfile?.promoLinkedProductId != null ||
            !shopProfile?.promoTargetSearch.isNullOrBlank()
        )

    val listState = rememberLazyListState()
    var glowingBillId by remember(customer.id) { mutableStateOf<String?>(null) }
    var glowNonce by remember(customer.id) { mutableLongStateOf(0L) }

    val billsStartIndex = (if (headerImageUrl.isNotEmpty() || liveAnnouncement.isNotEmpty()) 1 else 0) +
        (if (restricted) 1 else 0) +
        (if (!restricted && blockReminder != null) 1 else 0) +
        1 + // customer_identity
        1 + // financial_summary_card
        (if (showPromo) 1 else 0) +
        1 // ledger_controls

    LaunchedEffect(state.highlightedTransactionId, state.highlightTriggerNonce, allGroupedBills) {
        val targetTxId = state.highlightedTransactionId ?: return@LaunchedEffect
        val billIndex = allGroupedBills.indexOfFirst { bill ->
            bill.items.any { it.id == targetTxId }
        }
        if (billIndex < 0) {
            if (!state.loadingLedger) {
                onHighlightConsumed()
            }
            return@LaunchedEffect
        }
        val targetBill = allGroupedBills[billIndex]
        filterType = LedgerFilterType.ALL
        selectedMonth = "ALL"
        searchQuery = ""
        searchOpen = false
        if (billIndex >= 10) {
            showAllEntries = true
        }
        if (targetBill.isMultiItem) {
            expandedBillIds[targetBill.id] = true
        }
        delay(110L)
        val targetListIndex = (billsStartIndex + billIndex).coerceAtLeast(0)
        runCatching {
            listState.animateScrollToItem(index = targetListIndex, scrollOffset = -120)
        }
        glowingBillId = targetBill.id
        glowNonce = state.highlightTriggerNonce
        delay(2400L)
        if (glowNonce == state.highlightTriggerNonce) {
            glowingBillId = null
            onHighlightConsumed()
        }
    }

    LazyColumn(
        state = listState,
        contentPadding = PaddingValues(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 22.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier
            .fillMaxSize()
            .background(SbbColors.BrandSurface)
    ) {
        // Optional Live Header Banner & Announcement
        if (headerImageUrl.isNotEmpty() || liveAnnouncement.isNotEmpty()) {
            item(key = "header_announcement") {
                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = SbbColors.BrandMaroon),
                    border = BorderStroke(1.dp, SbbColors.BrandMaroonBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column {
                        if (headerImageUrl.isNotEmpty()) {
                            val headerAspect = if (FormatUtils.isAnimatedImageUrl(headerImageUrl)) {
                                2.35f
                            } else {
                                1080f / 422f
                            }
                            SbbProductImage(
                                url = headerImageUrl,
                                contentDescription = shopName,
                                contentScale = ContentScale.Crop,
                                useThumbnail = false,
                                darkSurface = true,
                                showRetryOnError = true,
                                retryLabel = lang.pick("पुनः प्रयास करें", "Retry"),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .aspectRatio(headerAspect)
                                    .heightIn(max = 155.dp)
                            )
                        }
                        if (liveAnnouncement.isNotEmpty()) {
                            Row(
                                verticalAlignment = Alignment.Top,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Campaign,
                                    contentDescription = null,
                                    tint = SbbColors.Amber300,
                                    modifier = Modifier
                                        .size(18.dp)
                                        .padding(top = 2.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = liveAnnouncement,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SbbColors.Amber100
                                )
                            }
                        }
                    }
                }
            }
        }

        // Blocked / Inactive Account Warning
        if (restricted) {
            item(key = "restricted_banner") {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = SbbColors.Crimson50,
                    border = BorderStroke(1.dp, SbbColors.CrimsonBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.Default.Warning,
                                contentDescription = null,
                                tint = SbbColors.Crimson700,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = lang.pick(
                                    "खाता स्थिति: ${FormatUtils.getStatusLabel(customer.status, lang)} — ऑर्डर लॉक है",
                                    "Account: ${FormatUtils.getStatusLabel(customer.status, lang)} — Orders Locked"
                                ),
                                style = MaterialTheme.typography.titleSmall,
                                color = SbbColors.Crimson700
                            )
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = lang.pick(
                                "आपका खाता वर्तमान में अवरुद्ध या निष्क्रिय है। खाता पुनः सक्रिय कराने हेतु कृपया बकाया भुगतान करें या दुकान से संपर्क करें।",
                                "Your account is currently blocked or inactive. Please settle your due balance or call the shop to reactivate."
                            ),
                            style = MaterialTheme.typography.bodySmall,
                            color = SbbColors.Crimson700
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Button(
                            onClick = {
                                IntentUtils.openWhatsAppMessage(
                                    context,
                                    shopPhone,
                                    lang.pick(
                                        "नमस्ते $shopName, मेरा खाता (${customer.name}) पुनः सक्रिय कराने के लिए संपर्क कर रहा हूँ।",
                                        "Hello $shopName, I am messaging regarding reactivating my account (${customer.name})."
                                    ),
                                    lang
                                )
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = SbbColors.Emerald700),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(
                                painter = painterResource(R.drawable.ic_whatsapp),
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(lang.pick("WhatsApp पर संपर्क करें", "Message on WhatsApp"))
                        }
                    }
                }
            }
        }

        // 90-Day Pre-Block Payment Reminder
        if (!restricted && blockReminder != null) {
            item(key = "block_reminder") {
                val bg = if (blockReminder.isUrgent) SbbColors.Crimson50 else SbbColors.Amber50
                val borderCol = if (blockReminder.isUrgent) SbbColors.CrimsonBorder else SbbColors.RoyalGoldLight
                val accent = if (blockReminder.isUrgent) SbbColors.Crimson700 else SbbColors.RoyalGold
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = bg,
                    border = BorderStroke(1.dp, borderCol),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = if (blockReminder.isUrgent) Icons.Default.Warning else Icons.Default.Schedule,
                                contentDescription = null,
                                tint = accent,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = if (blockReminder.daysRemaining > 0) {
                                    lang.pick(
                                        "भुगतान रिमाइंडर: ${blockReminder.daysRemaining} दिन शेष",
                                        "Payment Reminder: ${blockReminder.daysRemaining} Days Left"
                                    )
                                } else {
                                    lang.pick(
                                        "अति आवश्यक: खाता कभी भी ब्लॉक हो सकता है",
                                        "Urgent: Account May Be Blocked Anytime"
                                    )
                                },
                                style = MaterialTheme.typography.titleSmall,
                                color = accent
                            )
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = lang.pick(
                                "आपकी पेमेंट पिछले ${blockReminder.daysSincePayment} दिनों से प्राप्त नहीं हुई है। कृपया जल्द से जल्द भुगतान जमा करें।",
                                "Payment has been overdue for ${blockReminder.daysSincePayment} days. Please deposit soon to keep credit active."
                            ),
                            style = MaterialTheme.typography.bodySmall,
                            color = SbbColors.InkPrimary
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = onOpenQrModal,
                                colors = ButtonDefaults.buttonColors(containerColor = accent),
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Icon(Icons.Default.QrCode2, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(lang.pick("QR से भुगतान करें", "Pay via QR"))
                            }
                            OutlinedButton(
                                onClick = {
                                    IntentUtils.openWhatsAppMessage(
                                        context,
                                        shopPhone,
                                        lang.pick(
                                            "नमस्ते $shopName, मैं ${customer.name} बोल रहा हूँ। खाते के भुगतान के बारे में बात करनी है।",
                                            "Hello $shopName, this is ${customer.name} regarding my ledger payment."
                                        ),
                                        lang
                                    )
                                },
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.2.dp, SbbColors.Emerald700)
                            ) {
                                Icon(
                                    painter = painterResource(R.drawable.ic_whatsapp),
                                    contentDescription = null,
                                    tint = SbbColors.Emerald700,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("WhatsApp", color = SbbColors.Emerald700)
                            }
                        }
                    }
                }
            }
        }

        // Account Holder Card (Compact Cream-Ivory Card matching Reference Proportions)
        item(key = "customer_identity") {
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = Color.Transparent),
                border = BorderStroke(1.dp, Color(0xFFF1DC9E)),
                elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("customer_identity_card")
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.horizontalGradient(
                                listOf(Color(0xFFFEF5DA), Color(0xFFFFFDF6))
                            )
                        )
                        .clickable { detailsExpanded = !detailsExpanded }
                        .padding(horizontal = 15.dp, vertical = 12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = lang.pick("खाताधारक", "Account Holder"),
                                    style = MaterialTheme.typography.bodySmall.copy(
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.Medium
                                    ),
                                    color = Color(0xFF6B5B45)
                                )
                                Text(
                                    text = "  ·  ${FormatUtils.getStatusLabel(customer.status, lang)}",
                                    style = MaterialTheme.typography.bodySmall.copy(
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.Bold
                                    ),
                                    color = if (restricted) SbbColors.Crimson700 else SbbColors.Emerald700
                                )
                            }
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = customer.name,
                                style = MaterialTheme.typography.titleLarge.copy(
                                    fontSize = 18.sp,
                                    lineHeight = 23.sp,
                                    fontWeight = FontWeight.ExtraBold
                                ),
                                color = Color(0xFF4A121C),
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = SbbColors.PureWhite,
                            border = BorderStroke(1.dp, Color(0xFFE7DEC8)),
                            modifier = Modifier.heightIn(min = 36.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(3.dp),
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp)
                            ) {
                                Text(
                                    text = lang.pick("विवरण", "Details"),
                                    style = MaterialTheme.typography.labelLarge.copy(
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold
                                    ),
                                    color = Color(0xFF4A121C)
                                )
                                Icon(
                                    imageVector = if (detailsExpanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                                    contentDescription = null,
                                    tint = Color(0xFF4A121C),
                                    modifier = Modifier.size(17.dp)
                                )
                            }
                        }
                    }

                    AnimatedVisibility(visible = detailsExpanded) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            HorizontalDivider(color = Color(0xFFEBD7A0))
                            val bookDisplay = customer.bookNumber?.takeIf { it.isNotBlank() } ?: "—"
                            val pageDisplay = customer.pageNumber?.takeIf { it.isNotBlank() } ?: "—"
                            val folderSuffix = state.activeFolder?.name?.takeIf { it.isNotBlank() }?.let { " · $it" } ?: ""
                            IdentityDetailLine(
                                icon = Icons.Default.Phone,
                                label = lang.pick("संपर्क नंबर", "Contact Number"),
                                value = customer.phone?.takeIf { it.isNotBlank() }
                                    ?.let { FormatUtils.formatPhoneDisplay(it) }
                                    ?: "—"
                            )
                            IdentityDetailLine(
                                icon = Icons.Default.MenuBook,
                                label = lang.pick("बही नं. / पेज नं.", "Book No. / Page No."),
                                value = "${lang.pick("बही", "Book")}: $bookDisplay · ${lang.pick("पेज", "Page")}: $pageDisplay$folderSuffix"
                            )
                            IdentityDetailLine(
                                icon = Icons.Default.Person,
                                label = lang.pick("पता", "Address"),
                                value = customer.address?.takeIf { it.isNotBlank() }
                                    ?: lang.pick("पता दर्ज नहीं है", "Address not available")
                            )
                        }
                    }
                }
            }
        }

        // Signature 50/50 Maroon & Gold Net Due + QR Payment Hero Card (Balanced Reference Proportions)
        item(key = "financial_summary_card") {
            val isSettled = abs(summary.netBalance) < 0.005
            val isAdvance = summary.netBalance <= -0.005
            val formattedBalance = FormatUtils.formatINR(if (isSettled) 0.0 else abs(summary.netBalance))
            val balanceFontSize = when {
                formattedBalance.length <= 7 -> 28.sp
                formattedBalance.length <= 9 -> 24.sp
                else -> 20.sp
            }
            Card(
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = SbbColors.BrandMaroon),
                border = BorderStroke(1.dp, SbbColors.BrandMaroonBorder),
                elevation = CardDefaults.cardElevation(defaultElevation = 4.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(
                                Brush.horizontalGradient(
                                    listOf(SbbColors.BrandMaroon, Color(0xFF5D1020))
                                )
                            )
                            .padding(vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // Left 50%: Net Due Amount
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .padding(horizontal = 10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.AccountBalanceWallet,
                                    contentDescription = null,
                                    tint = Color(0xFFFCD34D),
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(5.dp))
                                Text(
                                    text = if (isAdvance) {
                                        lang.pick("अग्रिम जमा शेष", "Advance Credit")
                                    } else {
                                        lang.pick("कुल बकाया राशि", "Net Due Amount")
                                    },
                                    style = MaterialTheme.typography.titleSmall.copy(
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold
                                    ),
                                    color = Color.White,
                                    textAlign = TextAlign.Center
                                )
                            }
                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = formattedBalance,
                                style = MaterialTheme.typography.headlineMedium.copy(
                                    fontFamily = SbbMonoFontFamily,
                                    fontSize = balanceFontSize,
                                    lineHeight = (balanceFontSize.value + 4f).sp,
                                    fontWeight = FontWeight.ExtraBold
                                ),
                                color = Color(0xFFFACC15),
                                maxLines = 1
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = when {
                                    isSettled -> lang.pick("हिसाब बराबर (₹ 0)", "Settled (₹ 0)")
                                    isAdvance -> lang.pick("ग्राहक का अग्रिम जमा", "Customer advance")
                                    else -> lang.pick("दुकान को देय", "Payable to shop")
                                },
                                style = MaterialTheme.typography.bodySmall.copy(
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.Medium
                                ),
                                color = Color(0xFFF3D5DB),
                                textAlign = TextAlign.Center
                            )
                        }

                        VerticalDivider(
                            color = Color.White.copy(alpha = 0.22f),
                            modifier = Modifier.height(94.dp)
                        )

                        // Right 50%: Tap to Open QR Code Payment
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clickable(onClick = onOpenQrModal)
                                .padding(horizontal = 10.dp, vertical = 2.dp)
                                .testTag("open_qr_pay_button"),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .size(50.dp)
                                    .clip(RoundedCornerShape(13.dp))
                                    .background(SbbColors.PureWhite)
                                    .border(2.dp, Color(0xFFFACC15), RoundedCornerShape(13.dp))
                            ) {
                                Icon(
                                    imageVector = Icons.Default.QrCode2,
                                    contentDescription = lang.pick("QR भुगतान", "QR Payment"),
                                    tint = Color(0xFF4A121C),
                                    modifier = Modifier.size(34.dp)
                                )
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = lang.pick("QR से भुगतान करें", "Pay via QR Code"),
                                style = MaterialTheme.typography.labelLarge.copy(
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.Bold
                                ),
                                color = Color.White,
                                textAlign = TextAlign.Center
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = Color(0xFFFACC15)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp)
                                ) {
                                    Text(
                                        text = lang.pick("QR खोलें", "Tap to open QR"),
                                        style = MaterialTheme.typography.labelMedium.copy(
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.ExtraBold
                                        ),
                                        color = Color(0xFF4A121C)
                                    )
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                        contentDescription = null,
                                        tint = Color(0xFF4A121C),
                                        modifier = Modifier.size(15.dp)
                                    )
                                }
                            }
                        }
                    }

                    // Collapsible Breakdown Trigger
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 40.dp)
                            .background(SbbColors.BrandMaroonDeep)
                            .clickable { breakdownExpanded = !breakdownExpanded }
                            .padding(horizontal = 14.dp, vertical = 9.dp)
                            .testTag("toggle_breakdown_button")
                    ) {
                        Text(
                            text = if (breakdownExpanded) {
                                lang.pick("कुल खरीदारी व जमा छुपाएं", "Hide Purchases & Deposits")
                            } else {
                                lang.pick("कुल खरीदारी व जमा देखें", "View Purchases & Deposits")
                            },
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold
                            ),
                            color = Color(0xFFFCD34D)
                        )
                        Spacer(modifier = Modifier.width(5.dp))
                        Icon(
                            imageVector = if (breakdownExpanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                            contentDescription = null,
                            tint = Color(0xFFFCD34D),
                            modifier = Modifier.size(18.dp)
                        )
                    }

                    AnimatedVisibility(visible = breakdownExpanded) {
                        Column(
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(SbbColors.Slate50)
                                .padding(12.dp)
                        ) {
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                BreakdownMiniCard(
                                    title = lang.pick("कुल खरीदारी", "Total Purchases"),
                                    subtitle = lang.pick("दिया गया सामान", "Goods Provided"),
                                    amount = FormatUtils.formatINR(summary.totalGoods),
                                    amountColor = SbbColors.InkPrimary,
                                    modifier = Modifier.weight(1f)
                                )
                                BreakdownMiniCard(
                                    title = lang.pick("कुल जमा", "Total Deposits"),
                                    subtitle = lang.pick("प्राप्त भुगतान", "Payment Deposit"),
                                    amount = FormatUtils.formatINR(summary.totalDeposit),
                                    amountColor = SbbColors.Emerald700,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            if (summary.totalReturned > 0.0) {
                                BreakdownMiniCard(
                                    title = lang.pick("कुल सामान वापसी", "Total Goods Returned"),
                                    subtitle = lang.pick("वापस किया गया सामान", "Returned Items Credit"),
                                    amount = FormatUtils.formatINR(summary.totalReturned),
                                    amountColor = Color(0xFFB45309),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .testTag("breakdown_returned_card")
                                )
                            }
                        }
                    }
                }
            }
        }

        // Optional Promo Banner
        if (showPromo) {
            item(key = "promo_banner") {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = lang.pick("विशेष सूचना एवं त्योहार ऑफर", "Special Offers & Greetings"),
                            style = MaterialTheme.typography.titleSmall,
                            color = SbbColors.InkPrimary
                        )
                        if (promoClickable) {
                            Text(
                                text = lang.pick("देखने के लिए टैप करें", "Tap to view"),
                                style = MaterialTheme.typography.labelSmall,
                                color = SbbColors.RoyalGold
                            )
                        }
                    }
                    Card(
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, SbbColors.Slate200),
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(16f / 9f)
                            .then(if (promoClickable) Modifier.clickable(onClick = onPromoClick) else Modifier)
                            .testTag("ledger_promo_banner")
                    ) {
                        Box(modifier = Modifier.fillMaxSize()) {
                            SbbProductImage(
                                url = promoBannerUrl,
                                contentDescription = lang.pick("विशेष ऑफर बैनर", "Promo Banner"),
                                contentScale = ContentScale.Crop,
                                useThumbnail = false,
                                showRetryOnError = true,
                                retryLabel = lang.pick("पुनः प्रयास करें", "Retry"),
                                modifier = Modifier.fillMaxSize()
                            )
                            if (promoClickable) {
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = SbbColors.BrandMaroon.copy(alpha = 0.90f),
                                    modifier = Modifier
                                        .align(Alignment.BottomEnd)
                                        .padding(10.dp)
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(2.dp),
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                    ) {
                                        Text(
                                            text = lang.pick("प्रोडक्ट देखें", "View Product"),
                                            style = MaterialTheme.typography.labelSmall.copy(
                                                fontWeight = FontWeight.Bold
                                            ),
                                            color = SbbColors.Amber300
                                        )
                                        Icon(
                                            imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                            contentDescription = null,
                                            tint = SbbColors.Amber300,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Transaction Ledger Header + Compact Filter Pills + Month Dropdown (Matching Reference)
        item(key = "ledger_controls") {
            Card(
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
                border = BorderStroke(1.dp, Color(0xFFECE8E1)),
                elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                            Text(
                                text = lang.pick("लेन-देन खाता", "Transaction Ledger"),
                                style = MaterialTheme.typography.titleLarge.copy(
                                    fontSize = 17.sp,
                                    lineHeight = 22.sp,
                                    fontWeight = FontWeight.ExtraBold
                                ),
                                color = SbbColors.InkPrimary
                            )
                            Spacer(modifier = Modifier.height(1.dp))
                            Text(
                                text = lang.pick("कुल ${filteredBills.size} प्रविष्टियाँ", "Total ${filteredBills.size} entries"),
                                style = MaterialTheme.typography.bodySmall.copy(
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.Medium
                                ),
                                color = SbbColors.Slate500
                            )
                        }

                        Button(
                            onClick = { showPdfRangeDialog = true },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = SbbColors.BrandMaroon,
                                contentColor = Color(0xFFFCD34D)
                            ),
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                            modifier = Modifier
                                .heightIn(min = 38.dp)
                                .testTag("download_pdf_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.PictureAsPdf,
                                contentDescription = null,
                                tint = Color(0xFFFCD34D),
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(5.dp))
                            Text(
                                text = lang.pick("PDF स्टेटमेंट", "PDF Statement"),
                                style = MaterialTheme.typography.labelMedium.copy(
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.Bold
                                ),
                                color = Color(0xFFFCD34D)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // 4 Compact Filter Pill Buttons matching Reference Screenshot
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(7.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState())
                    ) {
                        val chipSpecs = listOf(
                            LedgerFilterType.ALL to lang.pick("सभी एंट्री", "All Entries"),
                            LedgerFilterType.GOODS_PROVIDED to lang.pick("खरीदारी", "Purchases"),
                            LedgerFilterType.PAYMENT_DEPOSIT to lang.pick("जमा", "Deposits"),
                            LedgerFilterType.GOODS_RETURNED to lang.pick("वापसी", "Returns")
                        )
                        chipSpecs.forEach { (type, label) ->
                            val isSelected = filterType == type
                            Surface(
                                onClick = { filterType = type },
                                shape = RoundedCornerShape(11.dp),
                                color = if (isSelected) SbbColors.BrandMaroon else Color(0xFFF3F4F6),
                                modifier = Modifier
                                    .heightIn(min = 36.dp)
                                    .testTag("filter_pill_${type.name.lowercase(Locale.ROOT)}")
                            ) {
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier.padding(horizontal = 13.dp, vertical = 8.dp)
                                ) {
                                    Text(
                                        text = label,
                                        style = MaterialTheme.typography.labelLarge.copy(
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Bold
                                        ),
                                        color = if (isSelected) Color(0xFFFDE68A) else SbbColors.InkPrimary
                                    )
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    // Month Selector Bar with Calendar Icon + Expandable Search Button
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(modifier = Modifier.weight(1f)) {
                            val currentMonthLabel = if (selectedMonth == "ALL") {
                                if (showAllEntries || filteredBills.size <= 10) {
                                    lang.pick("सभी महीने (सभी एंट्री)", "All Months (All Entries)")
                                } else {
                                    lang.pick("सभी महीने (ताज़ा 10)", "All Months (Latest 10)")
                                }
                            } else {
                                FormatUtils.formatMonthLabel(selectedMonth, lang)
                            }
                            Surface(
                                onClick = { monthDropdownOpen = true },
                                shape = RoundedCornerShape(12.dp),
                                color = SbbColors.PureWhite,
                                border = BorderStroke(1.dp, SbbColors.Slate200),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 42.dp)
                                    .testTag("month_filter_dropdown_btn")
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.CalendarMonth,
                                        contentDescription = null,
                                        tint = SbbColors.BrandMaroon,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = currentMonthLabel,
                                        style = MaterialTheme.typography.bodyMedium.copy(
                                            fontSize = 13.5.sp,
                                            fontWeight = FontWeight.SemiBold
                                        ),
                                        color = SbbColors.InkPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f)
                                    )
                                    Icon(
                                        imageVector = Icons.Default.ExpandMore,
                                        contentDescription = null,
                                        tint = SbbColors.Slate500,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }
                            }
                            DropdownMenu(
                                expanded = monthDropdownOpen,
                                onDismissRequest = { monthDropdownOpen = false }
                            ) {
                                DropdownMenuItem(
                                    text = {
                                        Text(
                                            text = lang.pick("सभी महीने (ताज़ा 10)", "All Months (Latest 10)"),
                                            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 14.sp)
                                        )
                                    },
                                    onClick = {
                                        selectedMonth = "ALL"
                                        showAllEntries = false
                                        monthDropdownOpen = false
                                    }
                                )
                                availableMonths.forEach { (key, label, count) ->
                                    DropdownMenuItem(
                                        text = {
                                            Text(
                                                text = "$label ($count)",
                                                style = MaterialTheme.typography.bodyMedium.copy(fontSize = 14.sp)
                                            )
                                        },
                                        onClick = {
                                            selectedMonth = key
                                            monthDropdownOpen = false
                                        }
                                    )
                                }
                            }
                        }

                        Surface(
                            onClick = {
                                if (searchOpen) {
                                    searchOpen = false
                                    searchQuery = ""
                                } else {
                                    searchOpen = true
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            color = if (searchOpen) SbbColors.Amber100 else SbbColors.PureWhite,
                            border = BorderStroke(
                                width = 1.dp,
                                color = if (searchOpen) SbbColors.RoyalGold else SbbColors.Slate200
                            ),
                            modifier = Modifier
                                .size(42.dp)
                                .testTag("ledger_search_toggle_btn")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = if (searchOpen) Icons.Default.Close else Icons.Default.Search,
                                    contentDescription = lang.pick("खोजें", "Search"),
                                    tint = SbbColors.BrandMaroon,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }

                    AnimatedVisibility(visible = searchOpen) {
                        OutlinedTextField(
                            value = searchQuery,
                            onValueChange = { searchQuery = it },
                            textStyle = MaterialTheme.typography.bodyMedium.copy(fontSize = 14.sp),
                            placeholder = {
                                Text(
                                    text = lang.pick("आइटम, राशि या तारीख खोजें...", "Search item, amount, date..."),
                                    style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.5.sp)
                                )
                            },
                            singleLine = true,
                            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                            trailingIcon = {
                                if (searchQuery.isNotEmpty()) {
                                    IconButton(onClick = { searchQuery = "" }) {
                                        Icon(Icons.Default.Close, contentDescription = lang.pick("साफ करें", "Clear"))
                                    }
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 10.dp)
                        )
                    }
                }
            }
        }

        // Empty State or High-Contrast Left-Accent-Stripe Bill Cards
        if (visibleBills.isEmpty()) {
            item(key = "empty_ledger") {
                Card(
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
                    border = BorderStroke(1.dp, SbbColors.Slate200),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(32.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.MenuBook,
                            contentDescription = null,
                            tint = SbbColors.Slate500,
                            modifier = Modifier.size(44.dp)
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = if (state.loadingLedger) {
                                lang.pick("लेन-देन लोड हो रहा है...", "Loading transactions...")
                            } else {
                                lang.pick("इस फ़िल्टर में कोई लेन-देन नहीं मिला।", "No transactions found for this filter.")
                            },
                            style = MaterialTheme.typography.bodyLarge.copy(
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Medium
                            ),
                            color = SbbColors.Slate700,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        } else {
            items(visibleBills, key = { it.id }) { bill ->
                LedgerBillCard(
                    bill = bill,
                    expanded = expandedBillIds[bill.id] == true,
                    onToggleExpand = {
                        expandedBillIds[bill.id] = !(expandedBillIds[bill.id] ?: false)
                    },
                    lang = lang,
                    isHighlighted = glowingBillId == bill.id,
                    highlightNonce = if (glowingBillId == bill.id) glowNonce else 0L
                )
            }

            if (!showAllEntries && filteredBills.size > visibleBills.size) {
                item(key = "show_more_tx") {
                    OutlinedButton(
                        onClick = { showAllEntries = true },
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.5.dp, SbbColors.BrandMaroon),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 52.dp)
                            .testTag("view_all_entries_btn")
                    ) {
                        Text(
                            text = lang.pick(
                                "सभी ${filteredBills.size} लेन-देन देखें (+${filteredBills.size - visibleBills.size} और)",
                                "View All ${filteredBills.size} Entries (+${filteredBills.size - visibleBills.size} more)"
                            ),
                            style = MaterialTheme.typography.titleSmall.copy(
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = SbbColors.BrandMaroon
                        )
                    }
                }
            }
        }

        // Compact Opening Balance strip (only shown if customer carries a non-zero prior balance)
        val openingBal = state.ledgerMeta?.openingBalance ?: 0.0
        if (abs(openingBal) >= 0.005) {
            item(key = "opening_balance_footer") {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = SbbColors.WarmCardBg,
                    border = BorderStroke(1.dp, SbbColors.Slate200),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("opening_balance_card")
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 11.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = lang.pick("पिछला शेष (Opening Balance)", "Opening Balance"),
                            style = MaterialTheme.typography.bodyMedium.copy(
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold
                            ),
                            color = SbbColors.Slate700
                        )
                        Text(
                            text = FormatUtils.formatINR(openingBal),
                            style = MaterialTheme.typography.titleSmall.copy(
                                fontFamily = SbbMonoFontFamily,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.ExtraBold
                            ),
                            color = SbbColors.BrandMaroon
                        )
                    }
                }
            }
        }

        // Bottom Digital Ledger Trial Disclaimer Note (Exact style & copy requested by user)
        item(key = "ledger_digital_disclaimer_note") {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = Color(0xFFFFFBEB),
                border = BorderStroke(1.dp, Color(0xFFF6D97A)),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("ledger_digital_disclaimer_card")
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(34.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color(0xFFFEF3C7))
                            .border(1.dp, Color(0xFFFCD34D), RoundedCornerShape(10.dp))
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Info,
                            contentDescription = null,
                            tint = Color(0xFF92400E),
                            modifier = Modifier.size(19.dp)
                        )
                    }

                    Text(
                        text = buildAnnotatedString {
                            withStyle(
                                SpanStyle(
                                    fontWeight = FontWeight.ExtraBold,
                                    color = Color(0xFF78350F)
                                )
                            ) {
                                append(lang.pick("नोट: ", "Note: "))
                            }
                            append(
                                lang.pick(
                                    "यह एक कंप्यूटरीकृत (डिजिटल) बहीखाता प्रणाली है, जो वर्तमान में परीक्षण (ट्रायल) चरण में है। खाता विवरण या बकाया राशि में किसी भी प्रकार की त्रुटि अथवा अंतर प्रतीत होने पर कृपया पुष्टि व सुधार के लिए व्हाट्सएप के माध्यम से दुकानदार से संपर्क करें।",
                                    "This is a computerized (digital) ledger system currently in its trial phase. If you notice any discrepancy or error in your account statement or due balance, please contact the shopkeeper via WhatsApp for confirmation and correction."
                                )
                            )
                        },
                        style = MaterialTheme.typography.bodyMedium.copy(
                            fontSize = 13.5.sp,
                            lineHeight = 20.sp
                        ),
                        color = Color(0xFF374151),
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }

    if (showPdfRangeDialog) {
        PdfStatementRangeDialog(
            customer = customer,
            shopProfile = shopProfile,
            folderName = state.activeFolder?.name,
            summary = summary,
            allTransactions = state.transactions,
            initialFilterType = filterType,
            windowMonths = (state.ledgerMeta?.windowMonths ?: 7).coerceIn(1, 7),
            lang = lang,
            onDismiss = { showPdfRangeDialog = false }
        )
    }
}

@Composable
private fun IdentityDetailLine(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    value: String
) {
    Row(verticalAlignment = Alignment.Top) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = SbbColors.RoyalGold,
            modifier = Modifier
                .size(18.dp)
                .padding(top = 2.dp)
        )
        Spacer(modifier = Modifier.width(9.dp))
        Column {
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium.copy(fontSize = 12.sp),
                color = Color(0xFF6B5B45)
            )
            Text(
                text = value,
                style = MaterialTheme.typography.bodyMedium.copy(
                    fontSize = 14.sp,
                    lineHeight = 19.sp,
                    fontWeight = FontWeight.SemiBold
                ),
                color = Color(0xFF1F2937)
            )
        }
    }
}

@Composable
private fun BreakdownMiniCard(
    title: String,
    subtitle: String,
    amount: String,
    amountColor: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = SbbColors.PureWhite,
        border = BorderStroke(1.dp, SbbColors.Slate200),
        modifier = modifier
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelLarge.copy(
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold
                ),
                color = SbbColors.Slate700
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = amount,
                style = MaterialTheme.typography.titleLarge.copy(
                    fontFamily = SbbMonoFontFamily,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.ExtraBold
                ),
                color = amountColor
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall.copy(fontSize = 13.sp),
                color = SbbColors.Slate500
            )
        }
    }
}

@Composable
private fun LedgerBillCard(
    bill: LedgerBillGroup,
    expanded: Boolean,
    onToggleExpand: () -> Unit,
    lang: AppLanguage,
    isHighlighted: Boolean = false,
    highlightNonce: Long = 0L
) {
    val normalizedType = FormatUtils.normalizeTransactionType(bill.type)
    val isDeposit = normalizedType == "PAYMENT_DEPOSIT"
    val isReturn = normalizedType == "GOODS_RETURNED"

    val cardBg = when {
        isDeposit -> Color(0xFFF0FDF7)
        isReturn -> Color(0xFFFFFBEB)
        else -> Color(0xFFFEF7F7)
    }
    val cardBorder = when {
        isDeposit -> Color(0xFFA7F3D0)
        isReturn -> Color(0xFFFDE68A)
        else -> Color(0xFFFECACA)
    }
    val stripeColor = when {
        isDeposit -> Color(0xFF10B981)
        isReturn -> Color(0xFFD97706)
        else -> Color(0xFFB91C1C)
    }
    val accentFg = when {
        isDeposit -> Color(0xFF047857)
        isReturn -> Color(0xFFB45309)
        else -> Color(0xFF991B1B)
    }

    // Luminous light-pulse highlight animation when opened directly from a notification
    val glowIntensity = remember(bill.id) { Animatable(0f) }
    val lightSweep = remember(bill.id) { Animatable(-0.6f) }

    LaunchedEffect(isHighlighted, highlightNonce) {
        if (isHighlighted && highlightNonce > 0L) {
            glowIntensity.snapTo(0f)
            lightSweep.snapTo(-0.6f)
            val sweepJob = launch {
                lightSweep.animateTo(1.6f, animationSpec = tween(durationMillis = 780, easing = LinearEasing))
                lightSweep.snapTo(-0.6f)
                delay(120L)
                lightSweep.animateTo(1.6f, animationSpec = tween(durationMillis = 780, easing = LinearEasing))
            }
            glowIntensity.animateTo(1f, animationSpec = tween(durationMillis = 280, easing = FastOutSlowInEasing))
            glowIntensity.animateTo(0.32f, animationSpec = tween(durationMillis = 320, easing = FastOutSlowInEasing))
            glowIntensity.animateTo(1f, animationSpec = tween(durationMillis = 280, easing = FastOutSlowInEasing))
            delay(220L)
            glowIntensity.animateTo(0f, animationSpec = tween(durationMillis = 820, easing = FastOutSlowInEasing))
            sweepJob.cancel()
        } else {
            glowIntensity.snapTo(0f)
        }
    }

    val glowAlpha = glowIntensity.value
    val glowFillColor = when {
        isDeposit -> Color(0xFFD1FAE5)
        isReturn -> Color(0xFFFEF08A)
        else -> Color(0xFFFEF3C7)
    }
    val glowBorderColor = when {
        isDeposit -> Color(0xFF059669)
        isReturn -> Color(0xFFD97706)
        else -> SbbColors.RoyalGold
    }
    val animatedBg = if (glowAlpha > 0.005f) lerp(cardBg, glowFillColor, glowAlpha * 0.9f) else cardBg
    val animatedBorderColor = if (glowAlpha > 0.005f) lerp(cardBorder, glowBorderColor, glowAlpha) else cardBorder
    val animatedBorderWidth = (1f + 1.8f * glowAlpha).dp
    val animatedElevation = (0.5f + 9f * glowAlpha).dp

    val sign = if (isDeposit || isReturn) "-" else "+"
    val typeLabel = FormatUtils.getTransactionTypeLabel(bill.type, lang)
    val firstItem = bill.items.firstOrNull()
    val primaryTitle = if (bill.isMultiItem) {
        lang.pick(
            "$typeLabel (${bill.items.size} आइटम)",
            "$typeLabel (${bill.items.size} items)"
        )
    } else {
        firstItem?.itemDescription?.takeIf { it.isNotBlank() } ?: typeLabel
    }

    Surface(
        shape = RoundedCornerShape(14.dp),
        color = animatedBg,
        border = BorderStroke(animatedBorderWidth, animatedBorderColor),
        shadowElevation = animatedElevation,
        modifier = Modifier
            .fillMaxWidth()
            .then(if (bill.isMultiItem) Modifier.clickable(onClick = onToggleExpand) else Modifier)
            .drawWithContent {
                drawContent()
                if (glowAlpha > 0.01f) {
                    val beamCenterX = size.width * lightSweep.value
                    val beamHalfWidth = size.width * 0.34f
                    drawRect(
                        brush = Brush.linearGradient(
                            colors = listOf(
                                Color.Transparent,
                                Color(0xFFFFFBEB).copy(alpha = 0.65f * glowAlpha),
                                Color.White.copy(alpha = 0.85f * glowAlpha),
                                Color(0xFFFFFBEB).copy(alpha = 0.55f * glowAlpha),
                                Color.Transparent
                            ),
                            start = Offset(beamCenterX - beamHalfWidth, 0f),
                            end = Offset(beamCenterX + beamHalfWidth, size.height)
                        )
                    )
                }
            }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(IntrinsicSize.Min)
        ) {
            // Left Crisp Colored Accent Bar
            Box(
                modifier = Modifier
                    .width(4.5.dp)
                    .fillMaxHeight()
                    .background(stripeColor)
            )

            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 12.dp, vertical = 10.dp)
            ) {
                // Row 1: Date · Type Label (left) + Crisp Monospace Amount (right)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .padding(end = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = FormatUtils.formatHindiDate(bill.date, lang),
                            style = MaterialTheme.typography.bodySmall.copy(
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Medium
                            ),
                            color = Color(0xFF475569),
                            maxLines = 1
                        )
                        Text(
                            text = " · ",
                            style = MaterialTheme.typography.bodySmall.copy(
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = Color(0xFF94A3B8)
                        )
                        Text(
                            text = typeLabel,
                            style = MaterialTheme.typography.bodySmall.copy(
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = accentFg,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    Text(
                        text = "$sign${FormatUtils.formatINR(bill.totalAmount)}",
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontFamily = SbbMonoFontFamily,
                            fontSize = 16.5.sp,
                            fontWeight = FontWeight.ExtraBold
                        ),
                        color = accentFg,
                        maxLines = 1
                    )
                }

                Spacer(modifier = Modifier.height(4.dp))

                // Row 2: Crisp Item Description matching Reference Proportions
                Text(
                    text = primaryTitle,
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontSize = 14.5.sp,
                        lineHeight = 19.sp,
                        fontWeight = FontWeight.Bold
                    ),
                    color = Color(0xFF111827),
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis
                )

                // Row 3: Compact Qty · Rate · Notes Metadata
                if (!bill.isMultiItem && firstItem != null) {
                    Spacer(modifier = Modifier.height(3.dp))
                    TransactionMetaLine(firstItem, lang)
                }

                if (bill.isMultiItem) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = if (expanded) {
                                lang.pick("आइटम सूची छुपाएं", "Hide item details")
                            } else {
                                lang.pick("सभी ${bill.items.size} आइटम देखें", "Tap to view all ${bill.items.size} items")
                            },
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = accentFg
                        )
                        Icon(
                            imageVector = if (expanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                            contentDescription = null,
                            tint = accentFg,
                            modifier = Modifier.size(17.dp)
                        )
                    }

                    AnimatedVisibility(visible = expanded) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            HorizontalDivider(color = cardBorder)
                            bill.items.forEachIndexed { idx, item ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.Top
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "${idx + 1}. ${item.itemDescription?.takeIf { it.isNotBlank() } ?: FormatUtils.getTransactionTypeLabel(item.type, lang)}",
                                            style = MaterialTheme.typography.bodyMedium.copy(
                                                fontSize = 13.5.sp,
                                                fontWeight = FontWeight.SemiBold
                                            ),
                                            color = Color(0xFF111827)
                                        )
                                        TransactionMetaLine(item, lang)
                                    }
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = FormatUtils.formatINR(item.totalAmount),
                                        style = MaterialTheme.typography.labelLarge.copy(
                                            fontFamily = SbbMonoFontFamily,
                                            fontSize = 13.5.sp,
                                            fontWeight = FontWeight.Bold
                                        ),
                                        color = Color(0xFF1F2937)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TransactionMetaLine(tx: Transaction, lang: AppLanguage) {
    val qtyVal = tx.quantityDouble ?: tx.quantity
    val qtyRateParts = buildList {
        if (qtyVal != null && qtyVal > 0) {
            val unit = tx.unitType?.takeIf { it.isNotBlank() } ?: lang.pick("पीस", "pcs")
            add("${lang.pick("मात्रा", "Qty")}: ${FormatUtils.formatQuantity(qtyVal)} $unit")
        }
        if (tx.unitPrice != null && tx.unitPrice > 0) {
            add("${lang.pick("दर", "Rate")}: ${FormatUtils.formatINR(tx.unitPrice)}")
        }
    }
    val notesText = tx.notes?.trim().orEmpty()

    if (qtyRateParts.isNotEmpty() && notesText.isNotEmpty() && notesText.length <= 24) {
        Text(
            text = (qtyRateParts + notesText).joinToString("  ·  "),
            style = MaterialTheme.typography.bodySmall.copy(
                fontSize = 12.5.sp,
                lineHeight = 17.sp,
                fontWeight = FontWeight.Medium
            ),
            color = Color(0xFF475569),
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    } else {
        if (qtyRateParts.isNotEmpty()) {
            Text(
                text = qtyRateParts.joinToString("  ·  "),
                style = MaterialTheme.typography.bodySmall.copy(
                    fontSize = 12.5.sp,
                    lineHeight = 17.sp,
                    fontWeight = FontWeight.Medium
                ),
                color = Color(0xFF475569),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
        if (notesText.isNotEmpty()) {
            Spacer(modifier = Modifier.height(1.dp))
            Text(
                text = notesText,
                style = MaterialTheme.typography.bodySmall.copy(
                    fontSize = 12.5.sp,
                    lineHeight = 17.sp,
                    fontWeight = FontWeight.Normal
                ),
                color = Color(0xFF475569),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun QrPaymentDialog(
    state: AppUiState,
    onDismiss: () -> Unit
) {
    val lang = state.language
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val qrConfig = state.paymentQrConfig
    val shopName = FormatUtils.resolveShopDisplayName(state.shopProfile?.shopName)
    val upiId = qrConfig.upiId ?: "paytm.s3lv4nh@pty"

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 20.dp)
                .widthIn(max = 420.dp)
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SbbColors.BrandMaroon)
                        .padding(horizontal = 18.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = lang.pick("QR कोड / UPI भुगतान", "QR Code / UPI Payment"),
                            style = MaterialTheme.typography.titleMedium,
                            color = SbbColors.Amber300
                        )
                        BrandNameText(
                            shopName = shopName,
                            primaryFontSize = 13.5.sp,
                            subFontSize = 10.sp,
                            color = Color.White.copy(alpha = 0.92f),
                            subColor = Color.White.copy(alpha = 0.80f),
                            stacked = false,
                            maxLines = 2
                        )
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = lang.pick("बंद करें", "Close"), tint = Color.White)
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 16.dp, vertical = 16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    val qrImage = qrConfig.images.firstOrNull()
                    if (!qrImage.isNullOrBlank()) {
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            border = BorderStroke(1.dp, SbbColors.Slate200),
                            color = SbbColors.PureWhite,
                            modifier = Modifier
                                .fillMaxWidth(0.94f)
                                .aspectRatio(1f)
                                .testTag("qr_payment_code_card")
                        ) {
                            SbbProductImage(
                                url = qrImage,
                                fallbackUrls = qrConfig.images.drop(1),
                                contentDescription = lang.pick("दुकान का UPI QR कोड", "Shop UPI QR Code"),
                                contentScale = ContentScale.Fit,
                                useThumbnail = false,
                                showRetryOnError = true,
                                retryLabel = lang.pick("पुनः लोड करें", "Retry"),
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(6.dp)
                            )
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                    }

                    // Highlighted Green-Gold Verified Bank Account Name Badge
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = Color.Transparent,
                        border = BorderStroke(1.2.dp, Color(0xFFD9A326)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("qr_verified_bank_name_badge")
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(
                                    Brush.horizontalGradient(
                                        colors = listOf(
                                            Color(0xFFECFDF5),
                                            Color(0xFFFFFBEB)
                                        )
                                    )
                                )
                                .padding(horizontal = 12.dp, vertical = 10.dp)
                        ) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .size(30.dp)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(SbbColors.Emerald700)
                                    .border(1.dp, Color(0xFFFCD34D), RoundedCornerShape(9.dp))
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Verified,
                                    contentDescription = lang.pick("वेरिफाइड बैंक अकाउंट", "Verified Bank Account"),
                                    tint = Color(0xFFFDE68A),
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = buildAnnotatedString {
                                        append(lang.pick("स्कैन करने पर ", "Scanning shows "))
                                        withStyle(
                                            SpanStyle(
                                                fontWeight = FontWeight.ExtraBold,
                                                color = Color(0xFF065F46)
                                            )
                                        ) {
                                            append(lang.pick("“श्री बर्तन भंडार”", "“Shree Bartan Bhandar”"))
                                        }
                                        append(lang.pick(" नाम आएगा", ""))
                                    },
                                    style = MaterialTheme.typography.bodySmall.copy(
                                        fontSize = 13.sp,
                                        lineHeight = 18.sp,
                                        fontWeight = FontWeight.SemiBold
                                    ),
                                    color = Color(0xFF1F2937)
                                )
                                Text(
                                    text = lang.pick(
                                        "आधिकारिक बैंक अकाउंट (Shree Bartan Bhandar)",
                                        "Official Bank Account · Pay safely here"
                                    ),
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.Bold
                                    ),
                                    color = Color(0xFF92400E)
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = SbbColors.BrandSurface,
                        border = BorderStroke(1.dp, SbbColors.Slate200),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("qr_official_upi_id_card")
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = lang.pick("आधिकारिक UPI ID", "Official UPI ID"),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SbbColors.Slate500
                                )
                                Text(
                                    text = upiId,
                                    style = MaterialTheme.typography.titleSmall.copy(fontFamily = SbbMonoFontFamily),
                                    color = SbbColors.BrandMaroon
                                )
                            }
                            IconButton(
                                onClick = {
                                    clipboard.setText(AnnotatedString(upiId))
                                    Toast.makeText(
                                        context,
                                        lang.pick("UPI ID कॉपी हो गई!", "UPI ID copied!"),
                                        Toast.LENGTH_SHORT
                                    ).show()
                                },
                                modifier = Modifier.testTag("qr_copy_upi_id_btn")
                            ) {
                                Icon(Icons.Default.ContentCopy, contentDescription = lang.pick("कॉपी करें", "Copy"), tint = SbbColors.BrandMaroon)
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // Payment Screenshot / Details WhatsApp Reminder Note
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = Color(0xFFFFFBEB),
                        border = BorderStroke(1.dp, Color(0xFFF6D97A)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("qr_payment_whatsapp_reminder_note")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(Color(0xFFFEF3C7))
                                    .border(1.dp, Color(0xFFFCD34D), RoundedCornerShape(8.dp))
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.Info,
                                    contentDescription = null,
                                    tint = Color(0xFF92400E),
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                            Text(
                                text = buildAnnotatedString {
                                    withStyle(
                                        SpanStyle(
                                            fontWeight = FontWeight.ExtraBold,
                                            color = Color(0xFF78350F)
                                        )
                                    ) {
                                        append(lang.pick("नोट: ", "Note: "))
                                    }
                                    append(
                                        lang.pick(
                                            "UPI से पेमेंट करने के बाद कृपया स्क्रीनशॉट या पेमेंट की डिटेल WhatsApp पर ज़रूर शेयर करें।",
                                            "After making a UPI payment, please share the screenshot or payment details on WhatsApp."
                                        )
                                    )
                                },
                                style = MaterialTheme.typography.bodySmall.copy(
                                    fontSize = 13.sp,
                                    lineHeight = 19.sp
                                ),
                                color = Color(0xFF374151),
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
        }
    }
}
