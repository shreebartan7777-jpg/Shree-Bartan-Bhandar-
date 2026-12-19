package com.shreebartan.ranjhi.app.ui.screens

import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.LockOpen
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.ShoppingBag
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.Sort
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
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.CatalogSortOption
import com.shreebartan.ranjhi.app.data.model.Product
import com.shreebartan.ranjhi.app.data.util.BilingualCatalog
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import com.shreebartan.ranjhi.app.ui.components.SbbProductImage
import com.shreebartan.ranjhi.app.ui.theme.SbbColors
import com.shreebartan.ranjhi.app.ui.theme.SbbMonoFontFamily
import com.shreebartan.ranjhi.app.ui.viewmodel.ALL_CATEGORY_KEY
import com.shreebartan.ranjhi.app.ui.viewmodel.ALL_METAL_KEY
import com.shreebartan.ranjhi.app.ui.viewmodel.AppUiState
import java.util.Locale
import kotlin.random.Random

private fun metalDotColor(canonicalKey: String): Color {
    return when {
        canonicalKey == BilingualCatalog.OTHER_MAIN_CATEGORY_KEY -> Color(0xFF94A3B8)
        canonicalKey.contains("electronic") || canonicalKey.contains("इलेक्ट्रॉनिक") -> Color(0xFF0284C7)
        canonicalKey.contains("cutlery") || canonicalKey.contains("कटलरी") -> Color(0xFF7C3AED)
        canonicalKey.contains("brass") || canonicalKey.contains("पीतल") -> Color(0xFFD97706)
        canonicalKey.contains("copper") || canonicalKey.contains("तांब") || canonicalKey.contains("ताँब") -> Color(0xFFC2410C)
        canonicalKey.contains("bronze") || canonicalKey.contains("kansa") || canonicalKey.contains("कांस") -> Color(0xFF92400E)
        canonicalKey.contains("steel") || canonicalKey.contains("स्टील") -> Color(0xFF64748B)
        canonicalKey.contains("alumin") || canonicalKey.contains("एल्यु") -> Color(0xFF94A3B8)
        canonicalKey.contains("iron") || canonicalKey.contains("लोह") -> Color(0xFF334155)
        canonicalKey.contains("non-stick") || canonicalKey.contains("नॉन-स्टिक") -> Color(0xFF1E293B)
        canonicalKey.contains("glass") || canonicalKey.contains("कांच") -> Color(0xFF0284C7)
        else -> SbbColors.RoyalGold
    }
}

@Composable
fun CatalogTab(
    state: AppUiState,
    onSearchChange: (String) -> Unit,
    onSelectCategory: (String) -> Unit,
    onSelectMetal: (String) -> Unit,
    onSelectSort: (CatalogSortOption) -> Unit,
    onToggleFavoritesOnly: (Boolean) -> Unit,
    onShuffle: () -> Unit,
    onResetFilters: () -> Unit,
    onRetryLoad: () -> Unit,
    onSelectProduct: (Product) -> Unit,
    onToggleFavorite: (Long) -> Unit,
    onClearRecentlyViewed: () -> Unit,
    onPromoBannerClick: () -> Unit,
    onUnlockHiddenLedger: () -> Unit
) {
    val lang = state.language
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    var sortMenuOpen by remember { mutableStateOf(false) }
    var mainCategoryMenuOpen by remember { mutableStateOf(false) }
    var subCategorySheetOpen by remember { mutableStateOf(false) }
    var shuffleClicks by remember { mutableIntStateOf(0) }

    val voiceSearchLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val spoken = result.data
                ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                ?.firstOrNull()
                ?.trim()
                .orEmpty()
            if (spoken.isNotBlank()) {
                val cleanedQuery = BilingualCatalog.cleanVoiceSearchQuery(spoken)
                if (cleanedQuery.isNotBlank()) {
                    onSearchChange(cleanedQuery)
                }
            }
        }
    }

    val launchVoiceSearch: () -> Unit = {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            val speechLocale = if (lang == AppLanguage.HI) "hi-IN" else "en-IN"
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, speechLocale)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, speechLocale)
            putExtra(
                RecognizerIntent.EXTRA_PROMPT,
                lang.pick(
                    "बोलकर बर्तन खोजें (जैसे: पीतल का लोटा, भगौना)",
                    "Speak to search utensils (e.g. Cooker, Brass Lota)"
                )
            )
        }
        runCatching {
            voiceSearchLauncher.launch(intent)
        }.onFailure {
            Toast.makeText(
                context,
                lang.pick(
                    "इस फ़ोन में वॉइस सर्च उपलब्ध नहीं है",
                    "Voice search is not available on this device"
                ),
                Toast.LENGTH_SHORT
            ).show()
        }
    }
    val shuffleRotation by animateFloatAsState(
        targetValue = shuffleClicks * 180f,
        animationSpec = tween(durationMillis = 320),
        label = "catalog_shuffle_rotation"
    )

    val allProducts = state.catalogProducts
    val activeFavoriteCount = remember(allProducts, state.favoriteIds) {
        if (state.favoriteIds.isEmpty()) 0
        else allProducts.count { state.favoriteIds.contains(it.id) }
    }
    val selectedMetalCanonical = remember(state.selectedMetal) {
        if (state.selectedMetal == ALL_METAL_KEY) ALL_METAL_KEY
        else BilingualCatalog.canonicalMainCategoryKey(state.selectedMetal)
    }
    val selectedCatCanonical = remember(state.selectedCategory) {
        if (state.selectedCategory == ALL_CATEGORY_KEY) ALL_CATEGORY_KEY
        else BilingualCatalog.canonicalFilterKey(state.selectedCategory)
    }

    // Step 1: Main Categories dynamically extracted from products.metal_type (trim + case-insensitive distinct; blank -> "अन्य")
    val mainCategories = remember(allProducts, lang) {
        val grouped = LinkedHashMap<String, Pair<String, Int>>()
        var otherCount = 0
        allProducts.forEach { product ->
            val raw = product.metalType?.trim().orEmpty()
            val key = BilingualCatalog.canonicalMainCategoryKey(raw)
            if (key == BilingualCatalog.OTHER_MAIN_CATEGORY_KEY) {
                otherCount += 1
            } else {
                val existing = grouped[key]
                if (existing == null) {
                    grouped[key] = raw to 1
                } else {
                    grouped[key] = existing.first to (existing.second + 1)
                }
            }
        }
        val dynamicMain = grouped.entries
            .map { (key, pair) -> CatalogFilterChipItem(key = key, displayRaw = pair.first, count = pair.second) }
            .sortedWith(
                compareByDescending<CatalogFilterChipItem> { it.count }
                    .thenBy { BilingualCatalog.localizeCatalogText(it.displayRaw, lang).lowercase(Locale.ROOT) }
            )
        buildList {
            add(CatalogFilterChipItem(ALL_METAL_KEY, "", allProducts.size))
            addAll(dynamicMain)
            if (otherCount > 0) {
                add(CatalogFilterChipItem(BilingualCatalog.OTHER_MAIN_CATEGORY_KEY, "अन्य", otherCount))
            }
        }
    }

    // Products scoped to the selected Main Category (metal_type)
    val metalScopedProducts = remember(allProducts, selectedMetalCanonical) {
        if (selectedMetalCanonical == ALL_METAL_KEY) {
            allProducts
        } else {
            allProducts.filter { BilingualCatalog.canonicalMainCategoryKey(it.metalType) == selectedMetalCanonical }
        }
    }

    // Step 2: Sub-Categories dynamically extracted from category of products in the selected Main Category
    val categories = remember(metalScopedProducts, lang) {
        val grouped = LinkedHashMap<String, Pair<String, Int>>()
        metalScopedProducts.forEach { product ->
            val raw = product.category?.trim().orEmpty()
            val key = BilingualCatalog.canonicalFilterKey(raw)
            if (key.isNotEmpty()) {
                val existing = grouped[key]
                if (existing == null) {
                    grouped[key] = raw to 1
                } else {
                    grouped[key] = existing.first to (existing.second + 1)
                }
            }
        }
        val dynamicSub = grouped.entries
            .map { (key, pair) -> CatalogFilterChipItem(key = key, displayRaw = pair.first, count = pair.second) }
            .sortedWith(
                compareByDescending<CatalogFilterChipItem> { it.count }
                    .thenBy { BilingualCatalog.localizeCatalogText(it.displayRaw, lang).lowercase(Locale.ROOT) }
            )
        listOf(CatalogFilterChipItem(ALL_CATEGORY_KEY, "", metalScopedProducts.size)) + dynamicSub
    }

    // Safety sync: if products update or main category switches and selected sub-category no longer exists, auto-reset to "All"
    LaunchedEffect(selectedCatCanonical, categories) {
        if (selectedCatCanonical != ALL_CATEGORY_KEY && categories.none { it.key == selectedCatCanonical }) {
            onSelectCategory(ALL_CATEGORY_KEY)
        }
    }

    val hasActiveFilters = state.selectedCategory != ALL_CATEGORY_KEY ||
        state.selectedMetal != ALL_METAL_KEY ||
        state.favoritesOnly ||
        state.catalogSearch.isNotBlank()

    val filteredProducts = remember(
        metalScopedProducts,
        state.catalogSearch,
        selectedCatCanonical,
        state.favoritesOnly,
        state.favoriteIds,
        state.catalogSort,
        state.catalogSeed
    ) {
        val qRaw = state.catalogSearch.trim().lowercase(Locale.ROOT)
        val q = qRaw.trimStart('#').trim()
        val queryTokens = if (q.isEmpty()) emptyList() else {
            q.split(Regex("\\s+"))
                .map { it.trimStart('#') }
                .filter { it.isNotBlank() }
        }
        val queryVariantGroups = if (queryTokens.isEmpty()) emptyList() else {
            queryTokens.map { tok -> BilingualCatalog.expandSearchVariants(tok) }
        }
        val filtered = metalScopedProducts.filter { p ->
            val matchCat = selectedCatCanonical == ALL_CATEGORY_KEY ||
                BilingualCatalog.canonicalFilterKey(p.category) == selectedCatCanonical
            val matchFav = !state.favoritesOnly || state.favoriteIds.contains(p.id)
            val matchSearch = if (q.isEmpty()) true else {
                val hay = listOfNotNull(
                    p.name,
                    p.brand,
                    p.category,
                    p.metalType,
                    p.sizeSpec,
                    p.description,
                    p.description?.replace('#', ' '),
                    BilingualCatalog.translateForSearch(p.name, AppLanguage.EN),
                    BilingualCatalog.translateForSearch(p.name, AppLanguage.HI),
                    p.brand?.let { BilingualCatalog.translateForSearch(it, AppLanguage.EN) },
                    p.brand?.let { BilingualCatalog.translateForSearch(it, AppLanguage.HI) },
                    p.category?.let { BilingualCatalog.translateForSearch(it, AppLanguage.EN) },
                    p.category?.let { BilingualCatalog.translateForSearch(it, AppLanguage.HI) },
                    p.metalType?.let { BilingualCatalog.translateForSearch(it, AppLanguage.EN) },
                    p.metalType?.let { BilingualCatalog.translateForSearch(it, AppLanguage.HI) }
                ).joinToString(" ").lowercase(Locale.ROOT)
                hay.contains(q) || hay.contains(qRaw) || queryVariantGroups.all { variants ->
                    variants.any { v -> hay.contains(v) }
                }
            }
            matchCat && matchFav && matchSearch
        }

        when (state.catalogSort) {
            CatalogSortOption.PRICE_ASC -> filtered.sortedWith(
                compareBy<Product> { product ->
                    val price = FormatUtils.getProductPricing(product).sortPrice
                    if (price > 0.0) price else Double.MAX_VALUE
                }.thenBy { it.id }
            )
            CatalogSortOption.PRICE_DESC -> filtered.sortedWith(
                compareByDescending<Product> { FormatUtils.getProductPricing(it).sortPrice }
                    .thenByDescending { it.id }
            )
            CatalogSortOption.DISCOUNT_DESC -> filtered.sortedWith(
                compareByDescending<Product> { FormatUtils.getProductPricing(it).savingsPercent }
                    .thenByDescending { FormatUtils.getProductPricing(it).sortPrice }
                    .thenByDescending { it.id }
            )
            CatalogSortOption.NEWEST -> filtered.sortedByDescending { it.id }
            CatalogSortOption.FEATURED -> {
                if (state.catalogSeed == 101) filtered
                else filtered.shuffled(Random(state.catalogSeed))
            }
        }
    }

    val recentlyViewed = remember(state.recentlyViewedIds, allProducts) {
        val byId = allProducts.associateBy { it.id }
        state.recentlyViewedIds.mapNotNull { byId[it] }
    }

    val headerBannerUrl = remember(state.shopProfile) {
        if (state.shopProfile?.showHeaderImage == false) ""
        else listOfNotNull(
            state.shopProfile?.headerImageUrl,
            state.shopProfile?.headerAnimationUrl
        ).firstOrNull { it.isNotBlank() }?.trim().orEmpty()
    }
    val showHeaderBanner = headerBannerUrl.isNotEmpty()

    val pageSize = 30
    val listState = rememberLazyListState()
    var visibleCount by remember(
        state.catalogSearch,
        state.selectedCategory,
        state.selectedMetal,
        state.favoritesOnly,
        state.catalogSort,
        state.catalogSeed
    ) { mutableIntStateOf(pageSize) }

    // Group products by category for Flipkart/Amazon-style horizontal shelves on default browse
    val categoryShelves = remember(filteredProducts, categories) {
        if (filteredProducts.isEmpty()) {
            emptyList()
        } else {
            val grouped = LinkedHashMap<String, MutableList<Product>>()
            val uncategorized = mutableListOf<Product>()
            filteredProducts.forEach { product ->
                val key = BilingualCatalog.canonicalFilterKey(product.category)
                if (key.isEmpty()) {
                    uncategorized.add(product)
                } else {
                    grouped.getOrPut(key) { mutableListOf() }.add(product)
                }
            }
            val displayByKey = categories.associate { it.key to it.displayRaw }
            val ordered = grouped.entries
                .sortedWith(
                    compareByDescending<Map.Entry<String, MutableList<Product>>> { it.value.size }
                        .thenBy { it.key }
                )
                .map { (key, items) ->
                    CatalogCategoryShelfData(
                        key = key,
                        displayRaw = displayByKey[key]?.takeIf { it.isNotBlank() }
                            ?: items.firstOrNull()?.category.orEmpty(),
                        products = items,
                        isUncategorized = false
                    )
                }
                .toMutableList()
            if (uncategorized.isNotEmpty()) {
                ordered.add(
                    CatalogCategoryShelfData(
                        key = "__other__",
                        displayRaw = "",
                        products = uncategorized,
                        isUncategorized = true
                    )
                )
            }
            ordered
        }
    }

    val showCategoryShelves = !hasActiveFilters &&
        state.catalogSort == CatalogSortOption.FEATURED &&
        categoryShelves.size >= 2

    val pagedProducts = remember(filteredProducts, visibleCount) {
        filteredProducts.take(visibleCount.coerceAtMost(filteredProducts.size))
    }
    val hasMoreProducts = !showCategoryShelves && pagedProducts.size < filteredProducts.size
    val rows = remember(pagedProducts) { pagedProducts.chunked(3) }

    // Smooth infinite-scroll paging: automatically reveal next 30 items as user nears the bottom
    val shouldLoadMore by remember {
        derivedStateOf {
            val totalItems = listState.layoutInfo.totalItemsCount
            val lastVisible = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            totalItems > 0 && lastVisible >= (totalItems - 3)
        }
    }

    LaunchedEffect(shouldLoadMore, hasMoreProducts, filteredProducts.size) {
        if (shouldLoadMore && hasMoreProducts) {
            visibleCount = (visibleCount + pageSize).coerceAtMost(filteredProducts.size)
        }
    }

    LazyColumn(
        state = listState,
        contentPadding = PaddingValues(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier
            .fillMaxSize()
            .background(SbbColors.BrandSurface)
    ) {
        // Hidden Ledger Unlock Pill (if customer hid ledger)
        if (state.isLedgerConcealed) {
            item(key = "hidden_ledger_unlock") {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = SbbColors.Amber50,
                    border = BorderStroke(1.dp, SbbColors.RoyalGoldLight),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = lang.pick("आपका खाता गोपनीय मोड में छुपा है", "Your ledger is hidden in private mode"),
                            style = MaterialTheme.typography.bodyMedium,
                            color = SbbColors.BrandMaroon,
                            modifier = Modifier.weight(1f)
                        )
                        Button(
                            onClick = onUnlockHiddenLedger,
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = SbbColors.BrandMaroon),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                            modifier = Modifier.testTag("catalog_unlock_ledger_btn")
                        ) {
                            Icon(Icons.Rounded.LockOpen, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(lang.pick("खाता खोलें", "Open Ledger"), fontSize = 13.sp)
                        }
                    }
                }
            }
        }

        // Shop Header Banner (GIF or Image)
        if (showHeaderBanner) {
            item(key = "catalog_header_banner") {
                val headerAspect = if (FormatUtils.isAnimatedImageUrl(headerBannerUrl)) {
                    2.35f
                } else {
                    1080f / 422f
                }
                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = SbbColors.BrandMaroon),
                    border = BorderStroke(1.dp, SbbColors.BrandMaroonBorder),
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(headerAspect)
                        .heightIn(max = 155.dp)
                        .testTag("catalog_header_banner")
                ) {
                    SbbProductImage(
                        url = headerBannerUrl,
                        contentDescription = FormatUtils.resolveShopDisplayName(state.shopProfile?.shopName, lang),
                        contentScale = ContentScale.Crop,
                        useThumbnail = false,
                        darkSurface = true,
                        showRetryOnError = true,
                        retryLabel = lang.pick("पुनः प्रयास करें", "Retry"),
                        modifier = Modifier.fillMaxSize()
                    )
                }
            }
        }

        // Search + Sort + Shuffle + Favorites Controls
        item(key = "catalog_controls") {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = state.catalogSearch,
                    onValueChange = onSearchChange,
                    placeholder = {
                        Text(
                            text = lang.pick("बर्तन, कुकर, थाली, पीतल खोजें...", "Search utensils, cooker, thali, brass..."),
                            style = MaterialTheme.typography.bodyMedium
                        )
                    },
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = SbbColors.BrandMaroon) },
                    trailingIcon = {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (state.catalogSearch.isNotEmpty()) {
                                IconButton(
                                    onClick = { onSearchChange("") },
                                    modifier = Modifier.testTag("catalog_search_clear_btn")
                                ) {
                                    Icon(Icons.Rounded.Close, contentDescription = lang.pick("साफ करें", "Clear"))
                                }
                            }
                            IconButton(
                                onClick = launchVoiceSearch,
                                modifier = Modifier.testTag("catalog_voice_search_btn")
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Mic,
                                    contentDescription = lang.pick("बोलकर खोजें", "Voice search"),
                                    tint = SbbColors.BrandMaroon
                                )
                            }
                        }
                    },
                    shape = RoundedCornerShape(16.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = SbbColors.PureWhite,
                        unfocusedContainerColor = SbbColors.PureWhite,
                        focusedBorderColor = SbbColors.BrandMaroon,
                        unfocusedBorderColor = SbbColors.Slate200
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("catalog_search_input")
                )

                // Two Side-by-Side Dropdown Boxes: Main Category (metal_type) + Searchable Sub-Category (category)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val activeMainItem = mainCategories.firstOrNull { it.key == selectedMetalCanonical }
                    val isMainSelected = selectedMetalCanonical != ALL_METAL_KEY && activeMainItem != null
                    val mainValueText = when {
                        !isMainSelected || activeMainItem == null -> lang.pick("सभी", "All")
                        activeMainItem.key == BilingualCatalog.OTHER_MAIN_CATEGORY_KEY -> lang.pick("अन्य", "Other")
                        else -> BilingualCatalog.localizeCatalogText(activeMainItem.displayRaw, lang)
                    }

                    // Left Dropdown Box: Main Category (products.metal_type)
                    Box(modifier = Modifier.weight(1f)) {
                        Surface(
                            onClick = { mainCategoryMenuOpen = true },
                            shape = RoundedCornerShape(14.dp),
                            color = if (isMainSelected) {
                                MaterialTheme.colorScheme.secondaryContainer
                            } else {
                                MaterialTheme.colorScheme.surface
                            },
                            border = BorderStroke(
                                width = if (isMainSelected) 1.3.dp else 1.dp,
                                color = if (isMainSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 50.dp)
                                .testTag("main_category_dropdown_btn")
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp)
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = lang.pick("मुख्य कैटेगरी", "Main Category"),
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.SemiBold
                                        ),
                                        color = if (isMainSelected) {
                                            MaterialTheme.colorScheme.primary
                                        } else {
                                            MaterialTheme.colorScheme.onSurfaceVariant
                                        },
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                                    ) {
                                        if (isMainSelected) {
                                            when {
                                                selectedMetalCanonical.contains("electronic") ||
                                                    selectedMetalCanonical.contains("इलेक्ट्रॉनिक") -> Icon(
                                                    imageVector = Icons.Rounded.Bolt,
                                                    contentDescription = null,
                                                    tint = Color(0xFF0284C7),
                                                    modifier = Modifier.size(14.dp)
                                                )
                                                selectedMetalCanonical.contains("cutlery") ||
                                                    selectedMetalCanonical.contains("कटलरी") -> Icon(
                                                    imageVector = Icons.Rounded.Restaurant,
                                                    contentDescription = null,
                                                    tint = Color(0xFF7C3AED),
                                                    modifier = Modifier.size(13.dp)
                                                )
                                                else -> Box(
                                                    modifier = Modifier
                                                        .size(8.dp)
                                                        .clip(CircleShape)
                                                        .background(metalDotColor(selectedMetalCanonical))
                                                )
                                            }
                                        }
                                        Text(
                                            text = mainValueText,
                                            style = MaterialTheme.typography.labelLarge.copy(
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.Bold
                                            ),
                                            color = if (isMainSelected) {
                                                MaterialTheme.colorScheme.primary
                                            } else {
                                                MaterialTheme.colorScheme.onSurface
                                            },
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                                Icon(
                                    imageVector = Icons.Rounded.KeyboardArrowDown,
                                    contentDescription = lang.pick("मुख्य कैटेगरी चुनें", "Select main category"),
                                    tint = if (isMainSelected) {
                                        MaterialTheme.colorScheme.primary
                                    } else {
                                        MaterialTheme.colorScheme.onSurfaceVariant
                                    },
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }

                        DropdownMenu(
                            expanded = mainCategoryMenuOpen,
                            onDismissRequest = { mainCategoryMenuOpen = false }
                        ) {
                            mainCategories.forEach { item ->
                                val isSelected = selectedMetalCanonical == item.key
                                val itemLabel = when (item.key) {
                                    ALL_METAL_KEY -> lang.pick("सभी", "All")
                                    BilingualCatalog.OTHER_MAIN_CATEGORY_KEY -> lang.pick("अन्य", "Other")
                                    else -> BilingualCatalog.localizeCatalogText(item.displayRaw, lang)
                                }
                                DropdownMenuItem(
                                    leadingIcon = {
                                        when {
                                            item.key == ALL_METAL_KEY -> Box(
                                                modifier = Modifier
                                                    .size(9.dp)
                                                    .clip(CircleShape)
                                                    .background(MaterialTheme.colorScheme.primary)
                                            )
                                            item.key.contains("electronic") || item.key.contains("इलेक्ट्रॉनिक") -> Icon(
                                                imageVector = Icons.Rounded.Bolt,
                                                contentDescription = null,
                                                tint = Color(0xFF0284C7),
                                                modifier = Modifier.size(18.dp)
                                            )
                                            item.key.contains("cutlery") || item.key.contains("कटलरी") -> Icon(
                                                imageVector = Icons.Rounded.Restaurant,
                                                contentDescription = null,
                                                tint = Color(0xFF7C3AED),
                                                modifier = Modifier.size(16.dp)
                                            )
                                            else -> Box(
                                                modifier = Modifier
                                                    .size(9.dp)
                                                    .clip(CircleShape)
                                                    .background(metalDotColor(item.key))
                                            )
                                        }
                                    },
                                    text = {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Text(
                                                text = itemLabel,
                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                color = if (isSelected) {
                                                    MaterialTheme.colorScheme.primary
                                                } else {
                                                    MaterialTheme.colorScheme.onSurface
                                                }
                                            )
                                            Text(
                                                text = "(${item.count})",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = if (isSelected) {
                                                    MaterialTheme.colorScheme.primary
                                                } else {
                                                    MaterialTheme.colorScheme.onSurfaceVariant
                                                }
                                            )
                                        }
                                    },
                                    trailingIcon = if (isSelected) {
                                        {
                                            Icon(
                                                imageVector = Icons.Rounded.Check,
                                                contentDescription = null,
                                                tint = MaterialTheme.colorScheme.primary,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    } else null,
                                    onClick = {
                                        onSelectMetal(item.key)
                                        mainCategoryMenuOpen = false
                                    }
                                )
                            }
                        }
                    }

                    // Right Dropdown Box: Searchable Sub-Category / Item (products.category)
                    val activeSubItem = categories.firstOrNull { it.key == selectedCatCanonical }
                    val isSubSelected = selectedCatCanonical != ALL_CATEGORY_KEY && activeSubItem != null
                    val subCount = (categories.size - 1).coerceAtLeast(0)
                    val subValueText = if (isSubSelected && activeSubItem != null) {
                        "${BilingualCatalog.localizeCatalogText(activeSubItem.displayRaw, lang)} (${activeSubItem.count})"
                    } else if (subCount > 0) {
                        lang.pick("सभी ($subCount)", "All ($subCount)")
                    } else {
                        lang.pick("सभी", "All")
                    }

                    Box(modifier = Modifier.weight(1f)) {
                        Surface(
                            onClick = { if (categories.size > 1) subCategorySheetOpen = true },
                            shape = RoundedCornerShape(14.dp),
                            color = if (isSubSelected) {
                                MaterialTheme.colorScheme.secondaryContainer
                            } else {
                                MaterialTheme.colorScheme.surface
                            },
                            border = BorderStroke(
                                width = if (isSubSelected) 1.3.dp else 1.dp,
                                color = if (isSubSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 50.dp)
                                .testTag("sub_category_picker_btn")
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp)
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = lang.pick("सब-कैटेगरी", "Sub-Category"),
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.SemiBold
                                        ),
                                        color = if (isSubSelected) {
                                            MaterialTheme.colorScheme.primary
                                        } else {
                                            MaterialTheme.colorScheme.onSurfaceVariant
                                        },
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = subValueText,
                                        style = MaterialTheme.typography.labelLarge.copy(
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Bold
                                        ),
                                        color = if (isSubSelected) {
                                            MaterialTheme.colorScheme.primary
                                        } else {
                                            MaterialTheme.colorScheme.onSurface
                                        },
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Icon(
                                    imageVector = Icons.Rounded.KeyboardArrowDown,
                                    contentDescription = lang.pick("सब-कैटेगरी चुनें", "Select sub-category"),
                                    tint = if (isSubSelected) {
                                        MaterialTheme.colorScheme.primary
                                    } else {
                                        MaterialTheme.colorScheme.onSurfaceVariant
                                    },
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }
                }

                // Action Toolbar: Count + Reset Filters + Favorites + Sort + Shuffle
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text(
                            text = lang.pick("${filteredProducts.size} उत्पाद", "${filteredProducts.size} items"),
                            style = MaterialTheme.typography.titleSmall.copy(fontSize = 15.sp),
                            color = SbbColors.Slate700
                        )
                        if (hasActiveFilters) {
                            Surface(
                                onClick = onResetFilters,
                                shape = RoundedCornerShape(999.dp),
                                color = SbbColors.Crimson50,
                                border = BorderStroke(1.dp, SbbColors.BrandMaroon.copy(alpha = 0.3f)),
                                modifier = Modifier.testTag("catalog_reset_filters_chip")
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(3.dp),
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Close,
                                        contentDescription = null,
                                        tint = SbbColors.BrandMaroon,
                                        modifier = Modifier.size(13.dp)
                                    )
                                    Text(
                                        text = lang.pick("फ़िल्टर हटाएँ", "Reset"),
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = SbbColors.BrandMaroon
                                    )
                                }
                            }
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Surface(
                            onClick = { onToggleFavoritesOnly(!state.favoritesOnly) },
                            shape = RoundedCornerShape(12.dp),
                            color = if (state.favoritesOnly) SbbColors.Crimson50 else SbbColors.PureWhite,
                            border = BorderStroke(1.dp, if (state.favoritesOnly) SbbColors.Rose600 else SbbColors.Slate200),
                            modifier = Modifier
                                .heightIn(min = 40.dp)
                                .testTag("catalog_favorites_filter_btn")
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                            ) {
                                Icon(
                                    imageVector = if (state.favoritesOnly) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                                    contentDescription = lang.pick("पसंदीदा", "Favorites"),
                                    tint = if (state.favoritesOnly) SbbColors.Rose600 else SbbColors.Slate700,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = "$activeFavoriteCount",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (state.favoritesOnly) SbbColors.Rose600 else SbbColors.Slate700
                                )
                            }
                        }

                        val sortActive = state.catalogSort != CatalogSortOption.FEATURED
                        Box {
                            Surface(
                                onClick = { sortMenuOpen = true },
                                shape = RoundedCornerShape(12.dp),
                                color = if (sortActive) SbbColors.Amber50 else SbbColors.PureWhite,
                                border = BorderStroke(1.dp, if (sortActive) SbbColors.RoyalGold else SbbColors.Slate200),
                                modifier = Modifier
                                    .heightIn(min = 40.dp)
                                    .testTag("catalog_sort_btn")
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                ) {
                                    Icon(Icons.Rounded.Sort, contentDescription = null, tint = SbbColors.BrandMaroon, modifier = Modifier.size(18.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(
                                        text = lang.pick("क्रम", "Sort"),
                                        style = MaterialTheme.typography.labelMedium.copy(
                                            fontWeight = if (sortActive) FontWeight.Bold else FontWeight.Medium
                                        ),
                                        color = if (sortActive) SbbColors.BrandMaroon else SbbColors.InkPrimary
                                    )
                                }
                            }
                            DropdownMenu(expanded = sortMenuOpen, onDismissRequest = { sortMenuOpen = false }) {
                                listOf(
                                    CatalogSortOption.FEATURED to lang.pick("विशेष (Featured)", "Featured"),
                                    CatalogSortOption.PRICE_ASC to lang.pick("कम दाम पहले", "Price: Low to High"),
                                    CatalogSortOption.PRICE_DESC to lang.pick("ज्यादा दाम पहले", "Price: High to Low"),
                                    CatalogSortOption.DISCOUNT_DESC to lang.pick("सबसे ज़्यादा छूट", "Biggest Discount"),
                                    CatalogSortOption.NEWEST to lang.pick("नए उत्पाद", "Newest")
                                ).forEach { (opt, title) ->
                                    val isSelectedOpt = state.catalogSort == opt
                                    DropdownMenuItem(
                                        text = {
                                            Text(
                                                text = title,
                                                fontWeight = if (isSelectedOpt) FontWeight.Bold else FontWeight.Normal,
                                                color = if (isSelectedOpt) SbbColors.BrandMaroon else SbbColors.InkPrimary
                                            )
                                        },
                                        trailingIcon = if (isSelectedOpt) {
                                            {
                                                Icon(
                                                    imageVector = Icons.Rounded.Check,
                                                    contentDescription = null,
                                                    tint = SbbColors.BrandMaroon,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                            }
                                        } else null,
                                        onClick = {
                                            onSelectSort(opt)
                                            sortMenuOpen = false
                                        }
                                    )
                                }
                            }
                        }

                        val isShuffledActive = state.catalogSort == CatalogSortOption.FEATURED && state.catalogSeed != 101
                        Surface(
                            onClick = {
                                shuffleClicks += 1
                                onShuffle()
                                coroutineScope.launch { listState.animateScrollToItem(0) }
                            },
                            shape = RoundedCornerShape(12.dp),
                            color = if (isShuffledActive) SbbColors.Amber50 else SbbColors.PureWhite,
                            border = BorderStroke(1.dp, if (isShuffledActive) SbbColors.RoyalGold else SbbColors.Slate200),
                            modifier = Modifier
                                .size(40.dp)
                                .testTag("catalog_shuffle_btn")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Rounded.Shuffle,
                                    contentDescription = lang.pick("क्रम बदलें", "Shuffle"),
                                    tint = SbbColors.BrandMaroon,
                                    modifier = Modifier
                                        .size(18.dp)
                                        .graphicsLayer { rotationZ = shuffleRotation }
                                )
                            }
                        }
                    }
                }
            }
        }

        // Recently Viewed Carousel
        if (recentlyViewed.isNotEmpty() && state.catalogSearch.isBlank()) {
            item(key = "recently_viewed") {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = lang.pick("हाल ही में देखे गए", "Recently Viewed"),
                            style = MaterialTheme.typography.titleMedium,
                            color = SbbColors.InkPrimary
                        )
                        TextButton(onClick = onClearRecentlyViewed) {
                            Text(lang.pick("साफ करें", "Clear"), color = SbbColors.BrandMaroon)
                        }
                    }
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                        items(recentlyViewed, key = { "recent_${it.id}" }) { product ->
                            val imgs = remember(product) { FormatUtils.parseProductImages(product) }
                            val pricing = remember(product) { FormatUtils.getProductPricing(product) }
                            val sizeOpts = remember(product, lang) { FormatUtils.parseProductSizes(product, lang) }
                            Card(
                                shape = RoundedCornerShape(13.dp),
                                colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
                                border = BorderStroke(1.dp, SbbColors.Slate200),
                                modifier = Modifier
                                    .width(114.dp)
                                    .clickable { onSelectProduct(product) }
                            ) {
                                Column {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .aspectRatio(1f)
                                            .background(SbbColors.PureWhite)
                                    ) {
                                        SbbProductImage(
                                            url = imgs.firstOrNull(),
                                            fallbackUrls = imgs.drop(1),
                                            contentDescription = BilingualCatalog.localizeCatalogText(product.name, lang),
                                            contentScale = ContentScale.Fit,
                                            useThumbnail = true,
                                            thumbnailWidthPx = 300,
                                            placeholderIconSize = 34.dp,
                                            modifier = Modifier
                                                .fillMaxSize()
                                                .padding(3.dp)
                                        )
                                    }
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(0.8.dp)
                                            .background(Color(0xFFF1EDE6))
                                    )
                                    Column(modifier = Modifier.padding(horizontal = 7.dp, vertical = 6.dp)) {
                                        Text(
                                            text = BilingualCatalog.localizeCatalogText(product.name, lang),
                                            style = MaterialTheme.typography.labelLarge.copy(
                                                fontSize = 11.5.sp,
                                                lineHeight = 14.5.sp,
                                                fontWeight = FontWeight.Bold
                                            ),
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            color = SbbColors.InkPrimary
                                        )
                                        if (pricing.isApproxRange) {
                                            Text(
                                                text = FormatUtils.formatPriceWithUnit(
                                                    FormatUtils.formatPriceRange(pricing.rangeMinPrice, pricing.rangeMaxPrice),
                                                    sizeOpts?.packUnit,
                                                    lang
                                                ),
                                                style = MaterialTheme.typography.labelSmall.copy(fontFamily = SbbMonoFontFamily),
                                                color = SbbColors.BrandMaroon,
                                                fontWeight = FontWeight.Bold,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        } else if (pricing.sellingPrice > 0) {
                                            Text(
                                                text = FormatUtils.formatPriceWithUnit(
                                                    FormatUtils.formatINR(pricing.sellingPrice),
                                                    sizeOpts?.packUnit,
                                                    lang
                                                ),
                                                style = MaterialTheme.typography.labelMedium.copy(fontFamily = SbbMonoFontFamily),
                                                color = SbbColors.BrandMaroon,
                                                fontWeight = FontWeight.Bold,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        } else {
                                            Text(
                                                text = lang.pick("रेट पूछें", "Ask rate"),
                                                style = MaterialTheme.typography.labelSmall,
                                                color = SbbColors.Emerald700,
                                                fontWeight = FontWeight.SemiBold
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

        // Empty State or 2-Column Product Grid
        if (rows.isEmpty()) {
            item(key = "empty_catalog") {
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
                        if (state.loadingShop) {
                            CircularProgressIndicator(
                                color = SbbColors.BrandMaroon,
                                strokeWidth = 3.dp,
                                modifier = Modifier.size(36.dp)
                            )
                            Spacer(modifier = Modifier.height(14.dp))
                            Text(
                                text = lang.pick("कैटलॉग लोड हो रहा है...", "Loading catalog..."),
                                style = MaterialTheme.typography.bodyLarge,
                                color = SbbColors.Slate700,
                                textAlign = TextAlign.Center
                            )
                        } else if (allProducts.isEmpty()) {
                            Icon(
                                imageVector = Icons.Rounded.ShoppingBag,
                                contentDescription = null,
                                tint = SbbColors.Slate500,
                                modifier = Modifier.size(44.dp)
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = lang.pick(
                                    "कैटलॉग लोड नहीं हो सका। कृपया इंटरनेट जाँचें और पुनः प्रयास करें।",
                                    "Could not load catalog. Please check your internet connection and retry."
                                ),
                                style = MaterialTheme.typography.bodyLarge,
                                color = SbbColors.Slate700,
                                textAlign = TextAlign.Center
                            )
                            Spacer(modifier = Modifier.height(14.dp))
                            Button(
                                onClick = onRetryLoad,
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = SbbColors.BrandMaroon),
                                modifier = Modifier
                                    .heightIn(min = 48.dp)
                                    .testTag("catalog_empty_retry_btn")
                            ) {
                                Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(lang.pick("पुनः प्रयास करें", "Retry"))
                            }
                        } else {
                            Icon(
                                imageVector = if (state.favoritesOnly && activeFavoriteCount == 0) {
                                    Icons.Rounded.FavoriteBorder
                                } else {
                                    Icons.Rounded.ShoppingBag
                                },
                                contentDescription = null,
                                tint = if (state.favoritesOnly && activeFavoriteCount == 0) SbbColors.Rose600 else SbbColors.Slate500,
                                modifier = Modifier.size(44.dp)
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = if (state.favoritesOnly && activeFavoriteCount == 0) {
                                    lang.pick(
                                        "अभी कोई पसंदीदा बर्तन नहीं है। किसी भी बर्तन पर ❤️ दबाकर उसे यहाँ सहेजें।",
                                        "No favorites yet. Tap ❤️ on any utensil to save it here."
                                    )
                                } else {
                                    lang.pick("कोई उत्पाद नहीं मिला।", "No matching utensils found.")
                                },
                                style = MaterialTheme.typography.bodyLarge,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                textAlign = TextAlign.Center
                            )
                            if (hasActiveFilters) {
                                Spacer(modifier = Modifier.height(14.dp))
                                Button(
                                    onClick = onResetFilters,
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = SbbColors.BrandMaroon),
                                    modifier = Modifier
                                        .heightIn(min = 48.dp)
                                        .testTag("catalog_empty_reset_btn")
                                ) {
                                    Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        if (state.favoritesOnly && activeFavoriteCount == 0) {
                                            lang.pick("सभी बर्तन देखें", "View All Utensils")
                                        } else {
                                            lang.pick("सभी फ़िल्टर हटाएँ", "Reset All Filters")
                                        }
                                    )
                                }
                            }
                        }
                    }
                }
            }
        } else if (showCategoryShelves) {
            // Flipkart/Amazon-style Category Horizontal Shelves (full 1:1 square photos)
            items(
                items = categoryShelves,
                key = { "shelf_${it.key}" }
            ) { shelf ->
                CatalogCategoryShelf(
                    shelf = shelf,
                    lang = lang,
                    favoriteIds = state.favoriteIds,
                    onSelectProduct = onSelectProduct,
                    onToggleFavorite = onToggleFavorite,
                    onViewAllCategory = {
                        onSelectCategory(shelf.key)
                        coroutineScope.launch {
                            listState.animateScrollToItem(if (showHeaderBanner) 1 else 0)
                        }
                    }
                )
            }
        } else {
            // 3-Column Full-Square Product Grid (inside any selected category, metal, search, favorites, or sort)
            itemsIndexed(
                items = rows,
                key = { rowIndex, row -> "${rowIndex}_${row.joinToString("_") { it.id.toString() }}" }
            ) { _, rowProducts ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(7.dp)
                ) {
                    rowProducts.forEach { product ->
                        CatalogProductCard(
                            product = product,
                            lang = lang,
                            isFavorite = state.favoriteIds.contains(product.id),
                            onClick = { onSelectProduct(product) },
                            onToggleFavorite = { onToggleFavorite(product.id) },
                            isCompactGrid = true,
                            modifier = Modifier.weight(1f)
                        )
                    }
                    repeat((3 - rowProducts.size).coerceAtLeast(0)) {
                        Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }

            if (hasMoreProducts) {
                item(key = "catalog_paging_loader") {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 12.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(
                            color = SbbColors.BrandMaroon,
                            strokeWidth = 2.5.dp,
                            modifier = Modifier.size(26.dp)
                        )
                    }
                }
            }
        }
    }

    if (subCategorySheetOpen) {
        val activeMainItem = mainCategories.firstOrNull { it.key == selectedMetalCanonical }
        val activeMainLabel = if (selectedMetalCanonical == ALL_METAL_KEY || activeMainItem == null) {
            null
        } else if (activeMainItem.key == BilingualCatalog.OTHER_MAIN_CATEGORY_KEY) {
            lang.pick("अन्य", "Other")
        } else {
            BilingualCatalog.localizeCatalogText(activeMainItem.displayRaw, lang)
        }
        SubCategoryPickerSheet(
            categories = categories,
            selectedCategoryKey = selectedCatCanonical,
            mainCategoryLabel = activeMainLabel,
            lang = lang,
            onSelectCategory = onSelectCategory,
            onDismiss = { subCategorySheetOpen = false }
        )
    }
}
