package com.shreebartan.ranjhi.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Autorenew
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.CurrencyRupee
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.LocalShipping
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.PowerSettingsNew
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Straighten
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.Whatshot
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material.icons.rounded.ZoomIn
import androidx.compose.material.icons.rounded.ZoomOut
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.shreebartan.ranjhi.app.R
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.Customer
import com.shreebartan.ranjhi.app.data.model.HighlightType
import com.shreebartan.ranjhi.app.data.model.Product
import com.shreebartan.ranjhi.app.data.model.ProductHighlight
import com.shreebartan.ranjhi.app.data.model.ShopProfile
import com.shreebartan.ranjhi.app.data.util.BilingualCatalog
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import com.shreebartan.ranjhi.app.ui.components.BrandNameText
import com.shreebartan.ranjhi.app.ui.components.SbbProductImage
import com.shreebartan.ranjhi.app.ui.theme.SbbColors
import com.shreebartan.ranjhi.app.ui.theme.SbbMonoFontFamily
import com.shreebartan.ranjhi.app.ui.util.IntentUtils
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProductDetailScreen(
    product: Product,
    allProducts: List<Product>,
    customer: Customer?,
    shopProfile: ShopProfile?,
    lang: AppLanguage,
    isFavorite: Boolean,
    favoriteIds: Set<Long>,
    onBack: () -> Unit,
    onToggleFavorite: (Long) -> Unit,
    onSelectProduct: (Product) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    val images = remember(product) { FormatUtils.parseProductImages(product) }
    val pricing = remember(product) { FormatUtils.getProductPricing(product) }
    val sizeOptions = remember(product, lang) { FormatUtils.parseProductSizes(product, lang) }
    val sellingUnitLabel = remember(sizeOptions, lang) {
        FormatUtils.formatSellingUnitDisplay(sizeOptions?.packUnit, lang)
    }
    val sizeRates = remember(product) { FormatUtils.parseProductSizeRates(product) }
    val isCashOnly = remember(product) { FormatUtils.isProductCashOnly(product) }
    val warranty = remember(product, lang) { FormatUtils.getProductWarranty(product, lang) }
    val highlights = remember(product, lang) { FormatUtils.extractProductHighlights(product, lang) }
    val cleanDescription = remember(product) { FormatUtils.getCleanProductDescription(product.description) }
    val similarProducts = remember(product, allProducts) {
        BilingualCatalog.getSimilarProducts(product, allProducts, limit = 8)
    }
    val localizedName = remember(product, lang) { BilingualCatalog.localizeCatalogText(product.name, lang) }
    val localizedCategory = remember(product, lang) {
        BilingualCatalog.localizeCatalogText(product.category ?: "अन्य बर्तन", lang)
    }
    val isRestricted = FormatUtils.isAccountRestricted(customer?.status)

    val shopName = FormatUtils.resolveShopDisplayName(shopProfile?.shopName)
    val shopPhone = shopProfile?.phone?.takeIf { it.isNotBlank() } ?: "+91 78799 97777"

    var quantity by remember(product.id) { mutableIntStateOf(1) }
    var selectedSize by remember(product.id, lang) { mutableStateOf<String?>(null) }
    var showSizeReminder by remember(product.id, lang) { mutableStateOf(false) }
    var lightboxOpen by remember(product.id) { mutableStateOf(false) }
    var assuranceDialogOpen by remember { mutableStateOf(false) }

    val selectedSizeRate = remember(sizeRates, selectedSize) {
        FormatUtils.findRateForSize(sizeRates, selectedSize)
    }
    val hasExactSelectedSizeRate = selectedSize != null && selectedSizeRate != null && selectedSizeRate > 0.0
    val effectiveUnitPrice = when {
        hasExactSelectedSizeRate -> selectedSizeRate!!
        !pricing.isApproxRange && pricing.sellingPrice > 0.0 -> pricing.sellingPrice
        else -> 0.0
    }

    val detailListState = rememberLazyListState()
    val pagerState = rememberPagerState(initialPage = 0, pageCount = { images.size.coerceAtLeast(1) })

    val triggerWhatsAppInquiry: () -> Unit = {
        if (sizeOptions?.isMultiSize == true && selectedSize == null && !showSizeReminder) {
            showSizeReminder = true
            scope.launch { detailListState.animateScrollToItem(1) }
        } else {
            showSizeReminder = false
            val chosenSize = selectedSize
            val chosenExactRate = selectedSizeRate?.takeIf { chosenSize != null && it > 0.0 }
            val msg = buildString {
                if (chosenExactRate != null && !chosenSize.isNullOrBlank()) {
                    append(lang.pick("नमस्ते $shopName!\n", "Hello $shopName!\n"))
                    append(lang.pick("मुझे यह बर्तन ऑर्डर / जानकारी चाहिए:\n", "I would like to order / inquire about:\n"))
                    append("• ${product.name}\n")
                    append("• ${lang.pick("चुना हुआ साइज", "Selected Size")}: $chosenSize\n")
                    if (!sizeOptions?.packUnit.isNullOrBlank()) {
                        append("• ${lang.pick("पैक / इकाई", "Pack / Unit")}: ${sizeOptions?.packUnit}\n")
                    }
                    if (!product.metalType.isNullOrBlank()) append("• ${lang.pick("धातु", "Metal")}: ${product.metalType}\n")
                    append("• ${lang.pick("मात्रा", "Quantity")}: $quantity\n")
                    val totalEst = chosenExactRate * quantity
                    val unitRateText = FormatUtils.formatPriceWithUnit(FormatUtils.formatINR(chosenExactRate), sizeOptions?.packUnit, lang)
                    append(
                        "• ${lang.pick("कीमत", "Price")}: $unitRateText × $quantity = ${FormatUtils.formatINR(totalEst)}\n"
                    )
                } else if (pricing.isApproxRange || pricing.isContactForPrice) {
                    if (!chosenSize.isNullOrBlank()) {
                        append(
                            lang.pick(
                                "नमस्ते, मुझे ${product.name} — साइज: $chosenSize का आज का रेट जानना है।\n",
                                "Hello, I would like today's rate for ${product.name} — Size: $chosenSize.\n"
                            )
                        )
                    } else {
                        append(
                            lang.pick(
                                "नमस्ते, मुझे ${product.name} का आज का रेट जानना है।\n",
                                "Hello, I would like today's rate for ${product.name}.\n"
                            )
                        )
                    }
                    if (!sellingUnitLabel.isNullOrBlank()) {
                        append("• ${lang.pick("पैक / इकाई", "Pack / Unit")}: $sellingUnitLabel\n")
                    }
                    if (!product.metalType.isNullOrBlank()) {
                        append("• ${lang.pick("धातु", "Metal")}: ${product.metalType}\n")
                    }
                    append("• ${lang.pick("मात्रा", "Quantity")}: $quantity\n")
                    if (pricing.isApproxRange) {
                        val rangeWithUnit = FormatUtils.formatPriceWithUnit(
                            FormatUtils.formatPriceRange(pricing.rangeMinPrice, pricing.rangeMaxPrice),
                            sizeOptions?.packUnit,
                            lang
                        )
                        append(
                            "• ${lang.pick("अनुमानित रेट", "Approx. Rate")}: $rangeWithUnit ${lang.pick("(लगभग)", "(Approx.)")}\n"
                        )
                    }
                } else {
                    append(lang.pick("नमस्ते $shopName!\n", "Hello $shopName!\n"))
                    append(lang.pick("मुझे यह बर्तन ऑर्डर / जानकारी चाहिए:\n", "I would like to order / inquire about:\n"))
                    append("• ${product.name}\n")
                    if (!chosenSize.isNullOrBlank()) {
                        append("• ${lang.pick("साइज", "Size")}: $chosenSize\n")
                    } else if (!sizeOptions?.rawSizePart.isNullOrBlank()) {
                        append("• ${lang.pick("साइज", "Size")}: ${sizeOptions?.rawSizePart}\n")
                    }
                    if (!sellingUnitLabel.isNullOrBlank()) {
                        append("• ${lang.pick("पैक / इकाई", "Pack / Unit")}: $sellingUnitLabel\n")
                    }
                    if (!product.metalType.isNullOrBlank()) append("• ${lang.pick("धातु", "Metal")}: ${product.metalType}\n")
                    append("• ${lang.pick("मात्रा", "Quantity")}: $quantity\n")
                    if (pricing.sellingPrice > 0) {
                        val totalEst = pricing.sellingPrice * quantity
                        val unitRateText = FormatUtils.formatPriceWithUnit(
                            FormatUtils.formatINR(pricing.sellingPrice),
                            sizeOptions?.packUnit,
                            lang
                        )
                        append("• ${lang.pick("कीमत", "Price")}: $unitRateText × $quantity = ${FormatUtils.formatINR(totalEst)}\n")
                    }
                }
                if (isCashOnly) {
                    append("• ${lang.pick("भुगतान: केवल नकद", "Payment: Cash Only")}\n")
                }
                if (customer != null) {
                    append("\n${lang.pick("ग्राहक", "Customer")}: ${customer.name}")
                    if (!customer.phone.isNullOrBlank()) append(" (${customer.phone})")
                    if (!customer.bookNumber.isNullOrBlank()) {
                        append(" | ${lang.pick("बुक", "Book")}: ${customer.bookNumber}")
                    }
                }
            }
            IntentUtils.openWhatsAppMessage(context, shopPhone, msg, lang)
        }
    }

    LaunchedEffect(product.id) {
        detailListState.scrollToItem(0)
        if (pagerState.currentPage != 0) {
            pagerState.scrollToPage(0)
        }
    }

    BackHandler(enabled = true) {
        if (lightboxOpen) {
            lightboxOpen = false
        } else {
            onBack()
        }
    }

    Scaffold(
        containerColor = SbbColors.BrandSurface,
        topBar = {
            Surface(
                color = SbbColors.BrandMaroon,
                shadowElevation = 4.dp
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = 8.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.testTag("product_detail_back")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = lang.pick("वापस जाएँ", "Back"),
                            tint = SbbColors.PureWhite
                        )
                    }
                    BrandNameText(
                        shopName = shopName,
                        primaryFontSize = 19.sp,
                        subFontSize = 12.sp,
                        color = Color(0xFFFCD34D),
                        subColor = Color(0xFFFDE68A),
                        stacked = false,
                        maxLines = 2,
                        modifier = Modifier
                            .weight(1f)
                            .padding(end = 12.dp)
                    )
                }
            }
        },
        bottomBar = {
            Surface(
                color = SbbColors.PureWhite,
                shadowElevation = 10.dp,
                border = BorderStroke(1.dp, SbbColors.Slate200)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .navigationBarsPadding()
                        .padding(horizontal = 16.dp, vertical = 12.dp)
                ) {
                    if (isRestricted) {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = SbbColors.Crimson50,
                            border = BorderStroke(1.dp, SbbColors.CrimsonBorder),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Lock,
                                    contentDescription = null,
                                    tint = SbbColors.Crimson700
                                )
                                Text(
                                    text = lang.pick(
                                        "आपका खाता अस्थायी रूप से अवरुद्ध है। ऑर्डर के लिए कृपया दुकान पर संपर्क करें।",
                                        "Your account is currently restricted. Please contact the shop to place orders."
                                    ),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SbbColors.Crimson700,
                                    modifier = Modifier.weight(1f)
                                )
                                TextButton(
                                    onClick = {
                                        IntentUtils.openWhatsAppMessage(
                                            context,
                                            shopPhone,
                                            lang.pick(
                                                "नमस्ते $shopName, मेरा खाता अवरुद्ध है, कृपया सहायता करें।",
                                                "Hello $shopName, my account is restricted. Please help."
                                            ),
                                            lang
                                        )
                                    }
                                ) {
                                    Text("WhatsApp", color = SbbColors.Emerald700, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    } else {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            val whatsappButtonLabel = when {
                                hasExactSelectedSizeRate ->
                                    lang.pick(
                                        "$selectedSize (${FormatUtils.formatINR(selectedSizeRate!!)}) — ऑर्डर करें",
                                        "Order $selectedSize (${FormatUtils.formatINR(selectedSizeRate!!)})"
                                    )
                                selectedSize != null && (pricing.isApproxRange || pricing.isContactForPrice) ->
                                    lang.pick(
                                        "$selectedSize का रेट WhatsApp पर पूछें",
                                        "Ask $selectedSize Rate on WhatsApp"
                                    )
                                selectedSize != null ->
                                    lang.pick(
                                        "$selectedSize — WhatsApp पर ऑर्डर करें",
                                        "Order ($selectedSize) on WhatsApp"
                                    )
                                pricing.isContactForPrice || pricing.isApproxRange ->
                                    lang.pick("WhatsApp पर रेट पूछें", "Ask Rate on WhatsApp")
                                else ->
                                    lang.pick("WhatsApp पर ऑर्डर करें", "Order on WhatsApp")
                            }
                            Button(
                                onClick = triggerWhatsAppInquiry,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(50.dp)
                                    .testTag("product_whatsapp_order_btn"),
                                shape = RoundedCornerShape(14.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = SbbColors.Emerald700,
                                    contentColor = SbbColors.PureWhite
                                )
                            ) {
                                Icon(
                                    painter = painterResource(R.drawable.ic_whatsapp),
                                    contentDescription = null,
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = whatsappButtonLabel,
                                    style = MaterialTheme.typography.labelLarge,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }
    ) { innerPadding ->
        LazyColumn(
            state = detailListState,
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Swipeable Image Gallery
            item(key = "gallery") {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(1.05f)
                            .background(SbbColors.WarmCardBg)
                    ) {
                        if (images.isEmpty()) {
                            Box(
                                modifier = Modifier.fillMaxSize(),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Image(
                                        painter = painterResource(R.drawable.sbb_emblem),
                                        contentDescription = null,
                                        modifier = Modifier.size(90.dp),
                                        alpha = 0.28f
                                    )
                                    Text(
                                        text = lang.pick("फ़ोटो शीघ्र उपलब्ध होगी", "Photo coming soon"),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SbbColors.Slate500
                                    )
                                }
                            }
                        } else {
                            HorizontalPager(
                                state = pagerState,
                                modifier = Modifier.fillMaxSize()
                            ) { page ->
                                Box(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .clickable { lightboxOpen = true }
                                ) {
                                    SbbProductImage(
                                        url = images[page],
                                        contentDescription = "$localizedName ${page + 1}",
                                        contentScale = ContentScale.Fit,
                                        useThumbnail = false,
                                        showRetryOnError = true,
                                        retryLabel = lang.pick("पुनः लोड करें", "Retry"),
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .background(SbbColors.PureWhite)
                                    )
                                }
                            }

                            // Zoom hint pill
                            Surface(
                                modifier = Modifier
                                    .align(Alignment.BottomEnd)
                                    .padding(12.dp)
                                    .testTag("open_zoom_lightbox"),
                                shape = RoundedCornerShape(999.dp),
                                color = SbbColors.InkPrimary.copy(alpha = 0.72f),
                                onClick = { lightboxOpen = true }
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.ZoomIn,
                                        contentDescription = null,
                                        tint = SbbColors.PureWhite,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = "${pagerState.currentPage + 1} / ${images.size}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = SbbColors.PureWhite
                                    )
                                }
                            }
                        }

                        // Translucent side-by-side Favorite & Custom Share buttons at top-right of photo
                        Row(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(12.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Surface(
                                onClick = { onToggleFavorite(product.id) },
                                shape = CircleShape,
                                color = SbbColors.InkPrimary.copy(alpha = 0.52f),
                                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.28f)),
                                modifier = Modifier
                                    .size(42.dp)
                                    .testTag("product_detail_favorite")
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = if (isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                                        contentDescription = lang.pick("पसंदीदा", "Favorite"),
                                        tint = if (isFavorite) Color(0xFFFB7185) else SbbColors.PureWhite,
                                        modifier = Modifier.size(21.dp)
                                    )
                                }
                            }

                            Surface(
                                onClick = {
                                    val priceLine = when {
                                        hasExactSelectedSizeRate ->
                                            "\n${lang.pick("साइज", "Size")}: $selectedSize — ${lang.pick("दाम", "Price")}: ${
                                                FormatUtils.formatPriceWithUnit(
                                                    FormatUtils.formatINR(selectedSizeRate!!),
                                                    sizeOptions?.packUnit,
                                                    lang
                                                )
                                            }"
                                        pricing.isApproxRange ->
                                            "\n${lang.pick("अनुमानित रेट", "Approx. Rate")}: ${
                                                FormatUtils.formatPriceWithUnit(
                                                    FormatUtils.formatPriceRange(pricing.rangeMinPrice, pricing.rangeMaxPrice),
                                                    sizeOptions?.packUnit,
                                                    lang
                                                )
                                            }"
                                        pricing.sellingPrice > 0 ->
                                            "\n${lang.pick("दाम", "Price")}: ${
                                                FormatUtils.formatPriceWithUnit(
                                                    FormatUtils.formatINR(pricing.sellingPrice),
                                                    sizeOptions?.packUnit,
                                                    lang
                                                )
                                            }"
                                        else -> ""
                                    }
                                    val sizeLine = if (!hasExactSelectedSizeRate && sizeOptions?.isMultiSize == true) {
                                        "\n${sizeOptions.badgeText}"
                                    } else ""
                                    val productUrl = "${com.shreebartan.ranjhi.app.BuildConfig.API_BASE_URL.trimEnd('/')}/?productId=${product.id}"
                                    val shareBody = "$localizedName$priceLine$sizeLine\n$productUrl\n$shopName — ${lang.pick("रांझी, जबलपुर", "Ranjhi, Jabalpur")}\n${lang.pick("संपर्क", "Contact")}: $shopPhone"
                                    IntentUtils.shareText(context, localizedName, shareBody)
                                },
                                shape = CircleShape,
                                color = SbbColors.InkPrimary.copy(alpha = 0.52f),
                                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.28f)),
                                modifier = Modifier
                                    .size(42.dp)
                                    .testTag("product_detail_share")
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        painter = painterResource(R.drawable.ic_share_forward),
                                        contentDescription = lang.pick("शेयर करें", "Share"),
                                        tint = SbbColors.PureWhite,
                                        modifier = Modifier.size(21.dp)
                                    )
                                }
                            }
                        }

                        // Multi-size badge on photo bottom-left (e.g. "साइज: 1–18 नंबर")
                        if (sizeOptions?.isMultiSize == true && sizeOptions.badgeText.isNotBlank()) {
                            Surface(
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(start = 12.dp, bottom = 12.dp, end = 96.dp),
                                shape = RoundedCornerShape(999.dp),
                                color = SbbColors.InkPrimary.copy(alpha = 0.76f),
                                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.22f))
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Straighten,
                                        contentDescription = null,
                                        tint = SbbColors.Amber300,
                                        modifier = Modifier.size(15.dp)
                                    )
                                    Text(
                                        text = sizeOptions.badgeText,
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = SbbColors.PureWhite,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        }
                    }

                    // Thumbnail strip if multiple photos
                    if (images.size > 1) {
                        LazyRow(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(SbbColors.PureWhite)
                                .padding(vertical = 10.dp),
                            contentPadding = PaddingValues(horizontal = 16.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            itemsIndexed(images) { idx, url ->
                                val selected = idx == pagerState.currentPage
                                Box(
                                    modifier = Modifier
                                        .size(58.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .border(
                                            width = if (selected) 2.dp else 1.dp,
                                            color = if (selected) SbbColors.BrandMaroon else SbbColors.Slate200,
                                            shape = RoundedCornerShape(10.dp)
                                        )
                                        .clickable { scope.launch { pagerState.animateScrollToPage(idx) } }
                                ) {
                                    SbbProductImage(
                                        url = url,
                                        contentDescription = null,
                                        contentScale = ContentScale.Crop,
                                        useThumbnail = true,
                                        thumbnailWidthPx = 180,
                                        placeholderIconSize = 24.dp,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Core Product Info Card
            item(key = "product_core_info") {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp),
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
                    border = BorderStroke(1.dp, SbbColors.Slate200)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = SbbColors.WarmCardBg
                            ) {
                                Text(
                                    text = localizedCategory,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = SbbColors.BrandMaroon,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = if (product.inStock) SbbColors.Emerald50 else SbbColors.Crimson50
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        imageVector = if (product.inStock) Icons.Rounded.CheckCircle else Icons.Rounded.Info,
                                        contentDescription = null,
                                        tint = if (product.inStock) SbbColors.Emerald700 else SbbColors.Crimson700,
                                        modifier = Modifier.size(13.dp)
                                    )
                                    Text(
                                        text = if (product.inStock) {
                                            lang.pick("स्टॉक में उपलब्ध", "In Stock")
                                        } else {
                                            lang.pick("फिलहाल स्टॉक में नहीं", "Out of Stock")
                                        },
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (product.inStock) SbbColors.Emerald700 else SbbColors.Crimson700,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }

                        Text(
                            text = localizedName,
                            style = MaterialTheme.typography.headlineSmall.copy(fontSize = 20.sp),
                            color = SbbColors.InkPrimary
                        )

                        // Pricing Block: Selected Size Exact Rate / Approx Range / Fixed Price / Contact for Rate
                        if (hasExactSelectedSizeRate) {
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                FlowRow(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(
                                        text = buildAnnotatedString {
                                            withStyle(
                                                SpanStyle(
                                                    fontFamily = SbbMonoFontFamily,
                                                    fontSize = 24.sp,
                                                    fontWeight = FontWeight.ExtraBold,
                                                    color = SbbColors.BrandMaroon
                                                )
                                            ) {
                                                append(FormatUtils.formatINR(selectedSizeRate!!))
                                            }
                                            if (!sellingUnitLabel.isNullOrBlank()) {
                                                withStyle(
                                                    SpanStyle(
                                                        fontSize = 14.sp,
                                                        fontWeight = FontWeight.SemiBold,
                                                        color = SbbColors.Slate700
                                                    )
                                                ) {
                                                    append(" / $sellingUnitLabel")
                                                }
                                            }
                                        },
                                        modifier = Modifier
                                            .align(Alignment.CenterVertically)
                                            .testTag("product_live_size_price")
                                    )
                                    Surface(
                                        shape = RoundedCornerShape(8.dp),
                                        color = SbbColors.Emerald50,
                                        border = BorderStroke(1.dp, SbbColors.Emerald700.copy(alpha = 0.35f)),
                                        modifier = Modifier.align(Alignment.CenterVertically)
                                    ) {
                                        Text(
                                            text = lang.pick(
                                                "✓ $selectedSize का रेट",
                                                "✓ Rate for $selectedSize"
                                            ),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = SbbColors.Emerald700,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                        )
                                    }
                                }
                                if (pricing.isApproxRange) {
                                    Text(
                                        text = lang.pick(
                                            "सभी साइज रेंज: ${FormatUtils.formatPriceRange(pricing.rangeMinPrice, pricing.rangeMaxPrice)}",
                                            "All sizes range: ${FormatUtils.formatPriceRange(pricing.rangeMinPrice, pricing.rangeMaxPrice)}"
                                        ),
                                        style = MaterialTheme.typography.labelSmall.copy(fontFamily = SbbMonoFontFamily),
                                        color = SbbColors.Slate500
                                    )
                                }
                            }
                        } else if (pricing.isApproxRange) {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                val rangeSuffix = if (sizeRates.isNotEmpty) {
                                    ""
                                } else {
                                    " ${lang.pick("(लगभग)", "(Approx.)")}"
                                }
                                Text(
                                    text = buildAnnotatedString {
                                        withStyle(
                                            SpanStyle(
                                                fontFamily = SbbMonoFontFamily,
                                                fontSize = 21.sp,
                                                fontWeight = FontWeight.ExtraBold,
                                                color = SbbColors.BrandMaroon
                                            )
                                        ) {
                                            append(FormatUtils.formatPriceRange(pricing.rangeMinPrice, pricing.rangeMaxPrice))
                                        }
                                        if (!sellingUnitLabel.isNullOrBlank()) {
                                            withStyle(
                                                SpanStyle(
                                                    fontSize = 13.5.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = SbbColors.Slate700
                                                )
                                            ) {
                                                append(" / $sellingUnitLabel")
                                            }
                                        }
                                        if (rangeSuffix.isNotEmpty()) {
                                            withStyle(
                                                SpanStyle(
                                                    fontSize = 13.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = SbbColors.Slate500
                                                )
                                            ) {
                                                append(rangeSuffix)
                                            }
                                        }
                                    }
                                )
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = SbbColors.Slate50,
                                    border = BorderStroke(1.dp, SbbColors.Slate200),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        modifier = Modifier.padding(10.dp),
                                        verticalAlignment = Alignment.Top,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Info,
                                            contentDescription = null,
                                            tint = SbbColors.BrandMaroon,
                                            modifier = Modifier
                                                .padding(top = 1.dp)
                                                .size(16.dp)
                                        )
                                        Text(
                                            text = if (sizeRates.isNotEmpty) {
                                                lang.pick(
                                                    "सटीक रेट देखने के लिए नीचे साइज चुनें — या सही रेट कन्फर्म करने के लिए दुकानदार से संपर्क करें।",
                                                    "Tap a size below to see its exact rate — or contact the shopkeeper to confirm."
                                                )
                                            } else {
                                                lang.pick(
                                                    "अनुमानित रेट — सही रेट कन्फर्म करने के लिए दुकानदार से संपर्क करें।",
                                                    "Approximate rate — contact the shopkeeper to confirm the exact rate."
                                                )
                                            },
                                            style = MaterialTheme.typography.bodySmall,
                                            color = SbbColors.Slate700
                                        )
                                    }
                                }
                            }
                        } else if (pricing.sellingPrice > 0) {
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = buildAnnotatedString {
                                        withStyle(
                                            SpanStyle(
                                                fontFamily = SbbMonoFontFamily,
                                                fontSize = 24.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = SbbColors.BrandMaroon
                                            )
                                        ) {
                                            append(FormatUtils.formatINR(pricing.sellingPrice))
                                        }
                                        if (!sellingUnitLabel.isNullOrBlank()) {
                                            withStyle(
                                                SpanStyle(
                                                    fontSize = 14.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = SbbColors.Slate700
                                                )
                                            ) {
                                                append(" / $sellingUnitLabel")
                                            }
                                        }
                                    },
                                    modifier = Modifier.align(Alignment.CenterVertically)
                                )
                                if (pricing.hasDiscount) {
                                    Text(
                                        text = FormatUtils.formatINR(pricing.mrp),
                                        style = MaterialTheme.typography.bodyLarge.copy(
                                            fontFamily = SbbMonoFontFamily,
                                            textDecoration = TextDecoration.LineThrough
                                        ),
                                        color = SbbColors.Slate500,
                                        modifier = Modifier.align(Alignment.CenterVertically)
                                    )
                                    Surface(
                                        shape = RoundedCornerShape(8.dp),
                                        color = SbbColors.Emerald700,
                                        modifier = Modifier.align(Alignment.CenterVertically)
                                    ) {
                                        Text(
                                            text = "${pricing.savingsPercent}% ${lang.pick("बचत", "OFF")}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = SbbColors.PureWhite,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                        )
                                    }
                                }
                            }
                        } else {
                            Surface(
                                onClick = { if (!isRestricted) triggerWhatsAppInquiry() },
                                shape = RoundedCornerShape(12.dp),
                                color = SbbColors.Emerald50,
                                border = BorderStroke(1.dp, SbbColors.Emerald700.copy(alpha = 0.45f)),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("product_zero_rate_whatsapp_badge")
                            ) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(
                                        painter = painterResource(R.drawable.ic_whatsapp),
                                        contentDescription = null,
                                        tint = SbbColors.Emerald700,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Text(
                                        text = if (!sellingUnitLabel.isNullOrBlank()) {
                                            lang.pick(
                                                "आज के रेट के लिए WhatsApp करें ($sellingUnitLabel)",
                                                "WhatsApp for today's latest rate ($sellingUnitLabel)"
                                            )
                                        } else {
                                            lang.pick(
                                                "आज के रेट के लिए WhatsApp करें",
                                                "WhatsApp for today's latest rate"
                                            )
                                        },
                                        style = MaterialTheme.typography.titleSmall,
                                        color = SbbColors.Emerald700,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }

                        // Optional Pack / Selling Unit Pill (from "size • pack_unit" or standalone unit)
                        if (!sellingUnitLabel.isNullOrBlank()) {
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = SbbColors.WarmCardBg,
                                border = BorderStroke(1.dp, SbbColors.Slate200)
                            ) {
                                Text(
                                    text = "${lang.pick("बिक्री इकाई / पैक", "Selling Unit / Pack")}: $sellingUnitLabel",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = SbbColors.InkPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                            }
                        }

                        // Warranty & Key Feature Highlight Chips (parsed cleanly from description)
                        if (highlights.isNotEmpty()) {
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(7.dp),
                                verticalArrangement = Arrangement.spacedBy(7.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("product_highlights_chips")
                            ) {
                                highlights.forEachIndexed { idx, highlight ->
                                    ProductHighlightChip(
                                        highlight = highlight,
                                        modifier = Modifier.testTag("product_highlight_chip_$idx")
                                    )
                                }
                            }
                        }

                        // Interactive Multi-Size Selector (e.g. 1-18 नंबर कढ़ाई / comma list)
                        if (sizeOptions?.isMultiSize == true) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(if (showSizeReminder) SbbColors.Amber50 else SbbColors.WarmCardBg)
                                    .border(
                                        width = if (showSizeReminder) 1.5.dp else 1.dp,
                                        color = if (showSizeReminder) SbbColors.BrandMaroon else SbbColors.Slate200,
                                        shape = RoundedCornerShape(14.dp)
                                    )
                                    .padding(vertical = 10.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Straighten,
                                            contentDescription = null,
                                            tint = SbbColors.BrandMaroon,
                                            modifier = Modifier.size(17.dp)
                                        )
                                        Text(
                                            text = lang.pick(
                                                "उपलब्ध साइज चुनें (${sizeOptions.options.size})",
                                                "Choose Size (${sizeOptions.options.size})"
                                            ),
                                            style = MaterialTheme.typography.titleSmall,
                                            color = SbbColors.InkPrimary
                                        )
                                    }
                                    val headerStatusText = when {
                                        hasExactSelectedSizeRate ->
                                            "$selectedSize · ${FormatUtils.formatINR(selectedSizeRate!!)}"
                                        selectedSize != null -> selectedSize!!
                                        sizeRates.isNotEmpty ->
                                            lang.pick("साइज चुनकर रेट देखें", "Pick size for rate")
                                        else ->
                                            lang.pick("रेट हेतु चुनें", "Tap to pick")
                                    }
                                    Text(
                                        text = headerStatusText,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (selectedSize != null) SbbColors.BrandMaroon else SbbColors.Slate500,
                                        fontWeight = if (selectedSize != null) FontWeight.Bold else FontWeight.Medium
                                    )
                                }
                                if (showSizeReminder && selectedSize == null) {
                                    Text(
                                        text = lang.pick(
                                            "कृपया अपनी पसंद का साइज चुनें — या बिना साइज के पूछने के लिए WhatsApp बटन फिर से दबाएँ।",
                                            "Please pick a size first — or tap WhatsApp again for a general inquiry."
                                        ),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = SbbColors.BrandMaroon,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier.padding(horizontal = 12.dp)
                                    )
                                }
                                LazyRow(
                                    contentPadding = PaddingValues(horizontal = 12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    itemsIndexed(sizeOptions.options) { idx, sizeLabel ->
                                        val isPicked = selectedSize == sizeLabel
                                        val chipRate = remember(sizeRates, sizeLabel) {
                                            FormatUtils.findRateForSize(sizeRates, sizeLabel)
                                        }
                                        Surface(
                                            onClick = {
                                                selectedSize = if (isPicked) null else sizeLabel
                                                showSizeReminder = false
                                            },
                                            shape = RoundedCornerShape(10.dp),
                                            color = if (isPicked) SbbColors.BrandMaroon else SbbColors.PureWhite,
                                            border = BorderStroke(
                                                width = if (isPicked) 1.5.dp else 1.dp,
                                                color = if (isPicked) SbbColors.BrandMaroon else SbbColors.Slate200
                                            ),
                                            modifier = Modifier.testTag("product_size_chip_$idx")
                                        ) {
                                            if (chipRate != null && chipRate > 0.0) {
                                                Column(
                                                    horizontalAlignment = Alignment.CenterHorizontally,
                                                    verticalArrangement = Arrangement.spacedBy(1.dp),
                                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                                                ) {
                                                    Text(
                                                        text = sizeLabel,
                                                        style = MaterialTheme.typography.labelMedium,
                                                        color = if (isPicked) SbbColors.PureWhite else SbbColors.InkPrimary,
                                                        fontWeight = FontWeight.Bold
                                                    )
                                                    Text(
                                                        text = FormatUtils.formatINR(chipRate),
                                                        style = MaterialTheme.typography.labelSmall.copy(
                                                            fontFamily = SbbMonoFontFamily,
                                                            fontSize = 11.sp
                                                        ),
                                                        color = if (isPicked) SbbColors.Amber300 else SbbColors.BrandMaroon,
                                                        fontWeight = FontWeight.Bold
                                                    )
                                                }
                                            } else {
                                                Text(
                                                    text = sizeLabel,
                                                    style = MaterialTheme.typography.labelMedium,
                                                    color = if (isPicked) SbbColors.PureWhite else SbbColors.InkPrimary,
                                                    fontWeight = if (isPicked) FontWeight.Bold else FontWeight.Medium,
                                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp)
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        // Cash-only notice (Red/Orange badge)
                        if (isCashOnly) {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = SbbColors.Crimson50,
                                border = BorderStroke(1.dp, Color(0xFFEA580C)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Text(
                                        text = lang.pick(
                                            "💵 केवल नकद (उधार उपलब्ध नहीं)",
                                            "💵 Cash Only (No credit available)"
                                        ),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = Color(0xFFC2410C),
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }

                        // Quantity Selector
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(SbbColors.Slate50)
                                .border(1.dp, SbbColors.Slate200, RoundedCornerShape(14.dp))
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column {
                                Text(
                                    text = lang.pick("मात्रा चुनें", "Select Quantity"),
                                    style = MaterialTheme.typography.titleSmall,
                                    color = SbbColors.InkPrimary
                                )
                                if (effectiveUnitPrice > 0.0) {
                                    Text(
                                        text = "${lang.pick("कुल", "Total")}: ${FormatUtils.formatINR(effectiveUnitPrice * quantity)}",
                                        style = MaterialTheme.typography.bodySmall.copy(fontFamily = SbbMonoFontFamily),
                                        color = SbbColors.BrandMaroon,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Surface(
                                    shape = CircleShape,
                                    color = SbbColors.PureWhite,
                                    border = BorderStroke(1.dp, SbbColors.Slate200),
                                    modifier = Modifier
                                        .size(36.dp)
                                        .testTag("qty_decrease_btn"),
                                    onClick = { if (quantity > 1) quantity -= 1 }
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(
                                            imageVector = Icons.Rounded.Remove,
                                            contentDescription = lang.pick("कम करें", "Decrease"),
                                            tint = SbbColors.BrandMaroon,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = "$quantity",
                                    style = MaterialTheme.typography.titleMedium.copy(fontFamily = SbbMonoFontFamily),
                                    color = SbbColors.InkPrimary,
                                    modifier = Modifier.width(28.dp),
                                    textAlign = TextAlign.Center
                                )
                                Surface(
                                    shape = CircleShape,
                                    color = SbbColors.BrandMaroon,
                                    modifier = Modifier
                                        .size(36.dp)
                                        .testTag("qty_increase_btn"),
                                    onClick = { if (quantity < 25) quantity += 1 }
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(
                                            imageVector = Icons.Rounded.Add,
                                            contentDescription = lang.pick("बढ़ाएँ", "Increase"),
                                            tint = SbbColors.PureWhite,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                }
                            }
                        }

                        if (cleanDescription.isNotEmpty()) {
                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(
                                    text = lang.pick("उत्पाद विवरण", "Product Description"),
                                    style = MaterialTheme.typography.titleSmall,
                                    color = SbbColors.InkPrimary
                                )
                                Text(
                                    text = cleanDescription,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = SbbColors.Slate700
                                )
                            }
                        }
                    }
                }
            }

            // 4-Item Service & Replacement Assurance Strip
            item(key = "service_assurance_strip") {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .testTag("service_assurance_card"),
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
                    border = BorderStroke(1.dp, SbbColors.Slate200),
                    onClick = { assuranceDialogOpen = true }
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = lang.pick("$shopName सेवा आश्वासन", "$shopName Service Assurance"),
                                style = MaterialTheme.typography.titleSmall,
                                color = SbbColors.BrandMaroon
                            )
                            Icon(
                                imageVector = Icons.Rounded.Info,
                                contentDescription = null,
                                tint = SbbColors.RoyalGold,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            AssuranceBadgeItem(
                                icon = Icons.Rounded.VerifiedUser,
                                label = lang.pick("7 दिन समस्या समाधान", "7 Days Resolution"),
                                modifier = Modifier.weight(1f)
                            )
                            AssuranceBadgeItem(
                                icon = Icons.Rounded.LocalShipping,
                                label = lang.pick("पिक व ड्रॉप सेवा", "Pick & Drop"),
                                modifier = Modifier.weight(1f)
                            )
                            AssuranceBadgeItem(
                                icon = Icons.Rounded.CurrencyRupee,
                                label = lang.pick("100% तक रिफंड", "Up to 100% Refund"),
                                modifier = Modifier.weight(1f)
                            )
                            AssuranceBadgeItem(
                                icon = Icons.Rounded.Autorenew,
                                label = lang.pick("पीस टू पीस बदली", "Piece Replace"),
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }

            // Technical Specifications
            val specs = listOfNotNull(
                product.metalType?.trim()?.takeIf { it.isNotEmpty() }?.let {
                    Triple(
                        Icons.Rounded.WorkspacePremium,
                        lang.pick("धातु / मटेरियल", "Metal / Material"),
                        BilingualCatalog.localizeCatalogText(it, lang)
                    )
                },
                sizeOptions?.rawSizePart?.takeIf { it.isNotBlank() }?.let {
                    Triple(
                        Icons.Rounded.Straighten,
                        lang.pick("साइज़ / क्षमता", "Size / Capacity"),
                        it
                    )
                },
                sellingUnitLabel?.takeIf { it.isNotBlank() }?.let {
                    Triple(
                        Icons.Rounded.LocalShipping,
                        lang.pick("पैक / बिक्री इकाई", "Pack / Selling Unit"),
                        it
                    )
                },
                warranty?.let {
                    Triple(
                        Icons.Rounded.Shield,
                        lang.pick("वारंटी", "Warranty"),
                        it
                    )
                }
            )
            if (specs.isNotEmpty()) {
                item(key = "product_specs") {
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        shape = RoundedCornerShape(18.dp),
                        colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
                        border = BorderStroke(1.dp, SbbColors.Slate200)
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                text = lang.pick("मुख्य विशेषताएँ", "Specifications"),
                                style = MaterialTheme.typography.titleSmall,
                                color = SbbColors.InkPrimary
                            )
                            specs.forEach { (icon, title, value) ->
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(SbbColors.WarmCardBg)
                                        .padding(12.dp)
                                ) {
                                    Icon(
                                        imageVector = icon,
                                        contentDescription = null,
                                        tint = SbbColors.BrandMaroon,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Column {
                                        Text(
                                            text = title,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = SbbColors.Slate500
                                        )
                                        Text(
                                            text = value,
                                            style = MaterialTheme.typography.titleSmall,
                                            color = SbbColors.InkPrimary
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Similar Utensils
            if (similarProducts.isNotEmpty()) {
                item(key = "similar_header") {
                    Text(
                        text = lang.pick("मिलते-जुलते बर्तन", "Similar Utensils"),
                        style = MaterialTheme.typography.titleMedium,
                        color = SbbColors.InkPrimary,
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                }
                val simRows = similarProducts.chunked(2)
                items(simRows.size, key = { idx -> "sim_row_$idx" }) { idx ->
                    val pair = simRows[idx]
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        pair.forEach { item ->
                            CatalogProductCard(
                                product = item,
                                lang = lang,
                                isFavorite = favoriteIds.contains(item.id),
                                onClick = { onSelectProduct(item) },
                                onToggleFavorite = { onToggleFavorite(item.id) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                        if (pair.size == 1) Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }

    // Pinch-to-Zoom Lightbox Dialog
    if (lightboxOpen && images.isNotEmpty()) {
        ImageZoomLightboxDialog(
            images = images,
            initialIndex = pagerState.currentPage,
            title = localizedName,
            lang = lang,
            onDismiss = { lightboxOpen = false }
        )
    }

    // Service Assurance Details Dialog
    if (assuranceDialogOpen) {
        AlertDialog(
            onDismissRequest = { assuranceDialogOpen = false },
            containerColor = SbbColors.PureWhite,
            title = {
                Text(
                    text = lang.pick("सेवा एवं बदलाव आश्वासन", "Service & Replacement Assurance"),
                    style = MaterialTheme.typography.titleLarge,
                    color = SbbColors.BrandMaroon
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    AssuranceDetailRow(
                        lang.pick("7 दिन समस्या समाधान", "7 Days Issue Resolution"),
                        lang.pick("खरीद के 7 दिनों के भीतर किसी भी विनिर्माण दोष का त्वरित समाधान।", "Quick resolution for any manufacturing defect within 7 days of purchase.")
                    )
                    AssuranceDetailRow(
                        lang.pick("स्थानीय पिक व ड्रॉप सेवा", "Local Pick & Drop Support"),
                        lang.pick("रांझी एवं आसपास के क्षेत्रों में सुविधाजनक सहायता उपलब्ध।", "Convenient local shop support available in Ranjhi & nearby Jabalpur areas.")
                    )
                    AssuranceDetailRow(
                        lang.pick("पीस टू पीस रिप्लेसमेंट / रिफंड", "Piece-to-Piece Replacement / Refund"),
                        lang.pick("बदलाव योग्य स्थिति में पीस टू पीस बदली या 100% तक रिफंड की सुविधा।", "Piece-to-piece replacement or up to 100% refund on eligible unused/defective items.")
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = { assuranceDialogOpen = false }) {
                    Text(lang.pick("ठीक है", "Got It"), color = SbbColors.BrandMaroon)
                }
            }
        )
    }
}

private data class HighlightChipStyle(
    val icon: ImageVector,
    val bgColor: Color,
    val borderColor: Color,
    val contentColor: Color
)

@Composable
private fun ProductHighlightChip(
    highlight: ProductHighlight,
    modifier: Modifier = Modifier
) {
    val style = when (highlight.type) {
        HighlightType.WARRANTY -> HighlightChipStyle(
            icon = Icons.Rounded.VerifiedUser,
            bgColor = SbbColors.Emerald50,
            borderColor = SbbColors.Emerald700.copy(alpha = 0.35f),
            contentColor = SbbColors.Emerald700
        )
        HighlightType.ISI_MARK -> HighlightChipStyle(
            icon = Icons.Rounded.WorkspacePremium,
            bgColor = SbbColors.Amber50,
            borderColor = SbbColors.RoyalGoldLight,
            contentColor = SbbColors.BrandMaroon
        )
        HighlightType.GAS_AND_INDUCTION -> HighlightChipStyle(
            icon = Icons.Rounded.Whatshot,
            bgColor = Color(0xFFFFF7ED),
            borderColor = Color(0xFFFDBA74),
            contentColor = Color(0xFFC2410C)
        )
        HighlightType.INDUCTION,
        HighlightType.COPPER_MOTOR,
        HighlightType.LOW_POWER -> HighlightChipStyle(
            icon = Icons.Rounded.Bolt,
            bgColor = Color(0xFFEFF6FF),
            borderColor = Color(0xFFBFDBFE),
            contentColor = Color(0xFF1D4ED8)
        )
        HighlightType.AUTO_CUTOFF -> HighlightChipStyle(
            icon = Icons.Rounded.PowerSettingsNew,
            bgColor = Color(0xFFFFF7ED),
            borderColor = Color(0xFFFDBA74),
            contentColor = Color(0xFFC2410C)
        )
        HighlightType.SHOCK_PROOF,
        HighlightType.SCRATCH_RESISTANT,
        HighlightType.RUST_FREE_STEEL -> HighlightChipStyle(
            icon = Icons.Rounded.Shield,
            bgColor = Color(0xFFF0FDF4),
            borderColor = Color(0xFFBBF7D0),
            contentColor = Color(0xFF15803D)
        )
        HighlightType.HEAVY_GAUGE,
        HighlightType.STRONG_GRIP -> HighlightChipStyle(
            icon = Icons.Rounded.Shield,
            bgColor = SbbColors.WarmCardBg,
            borderColor = SbbColors.RoyalGoldLight,
            contentColor = SbbColors.BrandMaroon
        )
        HighlightType.THREE_LAYER_COATING -> HighlightChipStyle(
            icon = Icons.Rounded.Layers,
            bgColor = Color(0xFFF5F3FF),
            borderColor = Color(0xFFDDD6FE),
            contentColor = Color(0xFF6D28D9)
        )
        HighlightType.FOOD_GRADE,
        HighlightType.PFOA_FREE,
        HighlightType.DISHWASHER_SAFE -> HighlightChipStyle(
            icon = Icons.Rounded.CheckCircle,
            bgColor = SbbColors.Emerald50,
            borderColor = SbbColors.Emerald700.copy(alpha = 0.28f),
            contentColor = SbbColors.Emerald700
        )
        HighlightType.PURE_METAL,
        HighlightType.DURABLE_POLISH,
        HighlightType.TRADITIONAL_DESIGN -> HighlightChipStyle(
            icon = Icons.Rounded.AutoAwesome,
            bgColor = SbbColors.Amber50,
            borderColor = SbbColors.RoyalGoldLight,
            contentColor = SbbColors.BrandMaroon
        )
    }
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = style.bgColor,
        border = BorderStroke(1.dp, style.borderColor),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Icon(
                imageVector = style.icon,
                contentDescription = null,
                tint = style.contentColor,
                modifier = Modifier.size(14.dp)
            )
            Text(
                text = highlight.label,
                style = MaterialTheme.typography.labelSmall.copy(
                    fontWeight = FontWeight.Bold
                ),
                color = style.contentColor,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun AssuranceBadgeItem(
    icon: ImageVector,
    label: String,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(SbbColors.WarmCardBg)
            .padding(vertical = 8.dp, horizontal = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = SbbColors.BrandMaroon,
            modifier = Modifier.size(18.dp)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = SbbColors.InkPrimary,
            textAlign = TextAlign.Center,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun AssuranceDetailRow(title: String, body: String) {
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(text = title, style = MaterialTheme.typography.titleSmall, color = SbbColors.InkPrimary)
        Text(text = body, style = MaterialTheme.typography.bodySmall, color = SbbColors.Slate700)
    }
}

@Composable
private fun ImageZoomLightboxDialog(
    images: List<String>,
    initialIndex: Int,
    title: String,
    lang: AppLanguage,
    onDismiss: () -> Unit
) {
    val safeInitial = initialIndex.coerceIn(0, (images.size - 1).coerceAtLeast(0))
    val lightboxPagerState = rememberPagerState(initialPage = safeInitial, pageCount = { images.size })
    val scope = rememberCoroutineScope()
    var currentPageZoomed by remember { mutableStateOf(false) }
    var externalZoomToggleTick by remember { mutableIntStateOf(0) }

    LaunchedEffect(lightboxPagerState.currentPage) {
        currentPageZoomed = false
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.97f))
        ) {
            HorizontalPager(
                state = lightboxPagerState,
                userScrollEnabled = !currentPageZoomed,
                modifier = Modifier.fillMaxSize()
            ) { page ->
                ZoomableLightboxPage(
                    imageUrl = images[page],
                    contentDescription = "$title ${page + 1}",
                    isActivePage = page == lightboxPagerState.currentPage,
                    zoomToggleTick = if (page == lightboxPagerState.currentPage) externalZoomToggleTick else 0,
                    retryLabel = lang.pick("पुनः लोड करें", "Retry"),
                    onZoomedChanged = { zoomed ->
                        if (page == lightboxPagerState.currentPage) {
                            currentPageZoomed = zoomed
                        }
                    }
                )
            }

            // Top bar: page counter + quick zoom toggle + close button
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = Color.White.copy(alpha = 0.14f)
                ) {
                    Text(
                        text = "${lightboxPagerState.currentPage + 1} / ${images.size}",
                        style = MaterialTheme.typography.titleSmall,
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                    )
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = Color.White.copy(alpha = 0.16f),
                        onClick = { externalZoomToggleTick += 1 },
                        modifier = Modifier.testTag("lightbox_zoom_toggle_btn")
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                        ) {
                            Icon(
                                imageVector = if (currentPageZoomed) Icons.Rounded.ZoomOut else Icons.Rounded.ZoomIn,
                                contentDescription = lang.pick("ज़ूम बदलें", "Toggle Zoom"),
                                tint = Color.White,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = if (currentPageZoomed) "1x" else lang.pick("ज़ूम", "Zoom"),
                                style = MaterialTheme.typography.labelMedium,
                                color = Color.White,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier.testTag("lightbox_close_btn")
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = lang.pick("बंद करें", "Close"),
                            tint = Color.White
                        )
                    }
                }
            }

            // Bottom controls: Prev/Next arrows (if multi-image) + clear double-tap / pinch hint
            Column(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (images.size > 1) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(24.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = Color.White.copy(alpha = 0.2f),
                            onClick = {
                                val prev = if (lightboxPagerState.currentPage == 0) images.lastIndex else lightboxPagerState.currentPage - 1
                                scope.launch { lightboxPagerState.animateScrollToPage(prev) }
                            }
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowLeft,
                                contentDescription = lang.pick("पिछली फ़ोटो", "Previous photo"),
                                tint = Color.White,
                                modifier = Modifier.padding(12.dp)
                            )
                        }

                        Surface(
                            shape = CircleShape,
                            color = Color.White.copy(alpha = 0.2f),
                            onClick = {
                                val next = if (lightboxPagerState.currentPage == images.lastIndex) 0 else lightboxPagerState.currentPage + 1
                                scope.launch { lightboxPagerState.animateScrollToPage(next) }
                            }
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                                contentDescription = lang.pick("अगली फ़ोटो", "Next photo"),
                                tint = Color.White,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }
                }

                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = Color.Black.copy(alpha = 0.55f)
                ) {
                    Text(
                        text = if (currentPageZoomed) {
                            lang.pick("सामान्य करने के लिए डबल टैप करें", "Double-tap to reset zoom")
                        } else {
                            lang.pick("बड़ा करने के लिए डबल टैप करें या दो उँगलियों से फैलाएँ", "Double-tap or pinch to zoom")
                        },
                        style = MaterialTheme.typography.labelSmall,
                        color = Color.White.copy(alpha = 0.88f),
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun ZoomableLightboxPage(
    imageUrl: String,
    contentDescription: String,
    isActivePage: Boolean,
    zoomToggleTick: Int,
    retryLabel: String,
    onZoomedChanged: (Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val scaleAnim = remember(imageUrl) { Animatable(1f) }
    val offsetXAnim = remember(imageUrl) { Animatable(0f) }
    val offsetYAnim = remember(imageUrl) { Animatable(0f) }
    var containerSize by remember { mutableStateOf(IntSize.Zero) }

    fun clampOffset(x: Float, y: Float, scale: Float): Pair<Float, Float> {
        if (scale <= 1f || containerSize.width == 0 || containerSize.height == 0) {
            return 0f to 0f
        }
        val maxX = (containerSize.width * (scale - 1f)) / 2f
        val maxY = (containerSize.height * (scale - 1f)) / 2f
        return x.coerceIn(-maxX, maxX) to y.coerceIn(-maxY, maxY)
    }

    // Reset zoom automatically when user swipes away from this page
    LaunchedEffect(isActivePage) {
        if (!isActivePage && scaleAnim.value > 1f) {
            scaleAnim.snapTo(1f)
            offsetXAnim.snapTo(0f)
            offsetYAnim.snapTo(0f)
        }
    }

    // Respond to top-bar Zoom toggle button
    LaunchedEffect(zoomToggleTick) {
        if (zoomToggleTick > 0) {
            val targetScale = if (scaleAnim.value > 1.25f) 1f else 2.75f
            val spec = spring<Float>(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioNoBouncy)
            launch { scaleAnim.animateTo(targetScale, spec) }
            if (targetScale <= 1f) {
                launch { offsetXAnim.animateTo(0f, spec) }
                launch { offsetYAnim.animateTo(0f, spec) }
            }
            onZoomedChanged(targetScale > 1.05f)
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .onSizeChanged { containerSize = it }
            // Double-tap to zoom in smoothly toward tap point, or reset to 1x
            .pointerInput(imageUrl) {
                detectTapGestures(
                    onDoubleTap = { tapOffset ->
                        scope.launch {
                            val spec = spring<Float>(
                                stiffness = Spring.StiffnessMediumLow,
                                dampingRatio = Spring.DampingRatioNoBouncy
                            )
                            if (scaleAnim.value > 1.25f) {
                                onZoomedChanged(false)
                                launch { scaleAnim.animateTo(1f, spec) }
                                launch { offsetXAnim.animateTo(0f, spec) }
                                launch { offsetYAnim.animateTo(0f, spec) }
                            } else {
                                val targetScale = 2.75f
                                val centerX = containerSize.width / 2f
                                val centerY = containerSize.height / 2f
                                val rawX = (centerX - tapOffset.x) * (targetScale - 1f)
                                val rawY = (centerY - tapOffset.y) * (targetScale - 1f)
                                val (clampedX, clampedY) = clampOffset(rawX, rawY, targetScale)
                                onZoomedChanged(true)
                                launch { scaleAnim.animateTo(targetScale, spec) }
                                launch { offsetXAnim.animateTo(clampedX, spec) }
                                launch { offsetYAnim.animateTo(clampedY, spec) }
                            }
                        }
                    }
                )
            }
            // Pinch-to-zoom (2 fingers) + 1-finger pan only when zoomed (keeps HorizontalPager swipe & double-tap clean)
            .pointerInput(imageUrl) {
                val touchSlop = viewConfiguration.touchSlop
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false)
                    var pastTouchSlop = false
                    var totalPanX = 0f
                    var totalPanY = 0f
                    do {
                        val event = awaitPointerEvent()
                        val pointerCount = event.changes.count { it.pressed }
                        val zoomChange = event.calculateZoom()
                        val panChange = event.calculatePan()

                        if (!pastTouchSlop) {
                            totalPanX += panChange.x
                            totalPanY += panChange.y
                            val panDistSq = totalPanX * totalPanX + totalPanY * totalPanY
                            if (pointerCount >= 2 || kotlin.math.abs(zoomChange - 1f) > 0.01f || panDistSq > touchSlop * touchSlop) {
                                pastTouchSlop = true
                            }
                        }

                        if (pastTouchSlop && (pointerCount >= 2 || scaleAnim.value > 1.03f)) {
                            val nextScale = (scaleAnim.value * zoomChange).coerceIn(1f, 5f)
                            val (clampedX, clampedY) = clampOffset(
                                x = offsetXAnim.value + panChange.x,
                                y = offsetYAnim.value + panChange.y,
                                scale = nextScale
                            )
                            scope.launch {
                                scaleAnim.snapTo(nextScale)
                                offsetXAnim.snapTo(clampedX)
                                offsetYAnim.snapTo(clampedY)
                            }
                            onZoomedChanged(nextScale > 1.05f)
                            event.changes.forEach { it.consume() }
                        }
                    } while (event.changes.any { it.pressed })
                }
            },
        contentAlignment = Alignment.Center
    ) {
        SbbProductImage(
            url = imageUrl,
            contentDescription = contentDescription,
            contentScale = ContentScale.Fit,
            useThumbnail = false,
            darkSurface = true,
            showRetryOnError = true,
            retryLabel = retryLabel,
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer(
                    scaleX = scaleAnim.value,
                    scaleY = scaleAnim.value,
                    translationX = offsetXAnim.value,
                    translationY = offsetYAnim.value
                )
        )
    }
}
