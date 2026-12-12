package com.shreebartan.ranjhi.app.ui.screens

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Collections
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.LockOpen
import androidx.compose.material.icons.rounded.Refresh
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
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

private data class CatalogFilterChipItem(
    val key: String,
    val displayRaw: String,
    val count: Int
)

private fun metalDotColor(canonicalKey: String): Color {
    return when {
        canonicalKey.contains("brass") || canonicalKey.contains("पीतल") -> Color(0xFFD97706)
        canonicalKey.contains("copper") || canonicalKey.contains("तांब") || canonicalKey.contains("ताँब") -> Color(0xFFC2410C)
        canonicalKey.contains("bronze") || canonicalKey.contains("kansa") || canonicalKey.contains("कांस") -> Color(0xFF92400E)
        canonicalKey.contains("steel") || canonicalKey.contains("स्टील") -> Color(0xFF94A3B8)
        canonicalKey.contains("alumin") || canonicalKey.contains("एल्यु") -> Color(0xFF64748B)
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
    val coroutineScope = rememberCoroutineScope()
    var sortMenuOpen by remember { mutableStateOf(false) }
    var shuffleClicks by remember { mutableIntStateOf(0) }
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
    val selectedCatCanonical = remember(state.selectedCategory) {
        if (state.selectedCategory == ALL_CATEGORY_KEY) ALL_CATEGORY_KEY
        else BilingualCatalog.canonicalFilterKey(state.selectedCategory)
    }
    val selectedMetalCanonical = remember(state.selectedMetal) {
        if (state.selectedMetal == ALL_METAL_KEY) ALL_METAL_KEY
        else BilingualCatalog.canonicalFilterKey(state.selectedMetal)
    }

    // Deduplicated Category Chips across case & Hindi/English variants with live counts
    val categories = remember(allProducts, lang) {
        val grouped = LinkedHashMap<String, Pair<String, Int>>()
        allProducts.forEach { product ->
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
        val dynamicChips = grouped.entries
            .map { (key, pair) -> CatalogFilterChipItem(key = key, displayRaw = pair.first, count = pair.second) }
            .sortedWith(
                compareByDescending<CatalogFilterChipItem> { it.count }
                    .thenBy { BilingualCatalog.localizeCatalogText(it.displayRaw, lang).lowercase(Locale.ROOT) }
            )
        listOf(CatalogFilterChipItem(ALL_CATEGORY_KEY, "", allProducts.size)) + dynamicChips
    }

    // Scope metals dynamically to the currently selected category so zero-item dead-end chips never appear
    val categoryScopedProducts = remember(allProducts, selectedCatCanonical) {
        if (selectedCatCanonical == ALL_CATEGORY_KEY) {
            allProducts
        } else {
            allProducts.filter { BilingualCatalog.canonicalFilterKey(it.category) == selectedCatCanonical }
        }
    }

    val metals = remember(categoryScopedProducts, lang) {
        val grouped = LinkedHashMap<String, Pair<String, Int>>()
        categoryScopedProducts.forEach { product ->
            val raw = product.metalType?.trim().orEmpty()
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
        val dynamicChips = grouped.entries
            .map { (key, pair) -> CatalogFilterChipItem(key = key, displayRaw = pair.first, count = pair.second) }
            .sortedWith(
                compareByDescending<CatalogFilterChipItem> { it.count }
                    .thenBy { BilingualCatalog.localizeCatalogText(it.displayRaw, lang).lowercase(Locale.ROOT) }
            )
        listOf(CatalogFilterChipItem(ALL_METAL_KEY, "", categoryScopedProducts.size)) + dynamicChips
    }

    val hasActiveFilters = state.selectedCategory != ALL_CATEGORY_KEY ||
        state.selectedMetal != ALL_METAL_KEY ||
        state.favoritesOnly ||
        state.catalogSearch.isNotBlank()

    val filteredProducts = remember(
        categoryScopedProducts,
        state.catalogSearch,
        selectedMetalCanonical,
        state.favoritesOnly,
        state.favoriteIds,
        state.catalogSort,
        state.catalogSeed
    ) {
        val q = state.catalogSearch.trim().lowercase(Locale.ROOT)
        val filtered = categoryScopedProducts.filter { p ->
            val matchMetal = selectedMetalCanonical == ALL_METAL_KEY ||
                BilingualCatalog.canonicalFilterKey(p.metalType) == selectedMetalCanonical
            val matchFav = !state.favoritesOnly || state.favoriteIds.contains(p.id)
            val matchSearch = if (q.isEmpty()) true else {
                val hay = listOfNotNull(
                    p.name,
                    p.category,
                    p.metalType,
                    p.sizeSpec,
                    p.description,
                    BilingualCatalog.localizeCatalogText(p.name, AppLanguage.EN),
                    BilingualCatalog.localizeCatalogText(p.name, AppLanguage.HI),
                    p.category?.let { BilingualCatalog.localizeCatalogText(it, AppLanguage.EN) },
                    p.category?.let { BilingualCatalog.localizeCatalogText(it, AppLanguage.HI) },
                    p.metalType?.let { BilingualCatalog.localizeCatalogText(it, AppLanguage.EN) },
                    p.metalType?.let { BilingualCatalog.localizeCatalogText(it, AppLanguage.HI) }
                ).joinToString(" ").lowercase(Locale.ROOT)
                hay.contains(q)
            }
            matchMetal && matchFav && matchSearch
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

    val pageSize = 24
    val listState = rememberLazyListState()
    var visibleCount by remember(
        state.catalogSearch,
        state.selectedCategory,
        state.selectedMetal,
        state.favoritesOnly,
        state.catalogSort,
        state.catalogSeed
    ) { mutableIntStateOf(pageSize) }

    val pagedProducts = remember(filteredProducts, visibleCount) {
        filteredProducts.take(visibleCount.coerceAtMost(filteredProducts.size))
    }
    val hasMoreProducts = pagedProducts.size < filteredProducts.size
    val rows = remember(pagedProducts) { pagedProducts.chunked(2) }

    // Smooth infinite-scroll paging: automatically reveal next 24 items as user nears the bottom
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
                        contentDescription = state.shopProfile?.shopName ?: lang.pick("दुकान बैनर", "Shop Banner"),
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
                        if (state.catalogSearch.isNotEmpty()) {
                            IconButton(onClick = { onSearchChange("") }) {
                                Icon(Icons.Rounded.Close, contentDescription = lang.pick("साफ करें", "Clear"))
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

                // Category Chips (Deduplicated with live item count)
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState())
                ) {
                    categories.forEach { item ->
                        val selected = selectedCatCanonical == item.key
                        val baseLabel = if (item.key == ALL_CATEGORY_KEY) {
                            lang.pick("सभी श्रेणी", "All Categories")
                        } else {
                            BilingualCatalog.localizeCatalogText(item.displayRaw, lang)
                        }
                        Surface(
                            onClick = { onSelectCategory(item.key) },
                            shape = RoundedCornerShape(14.dp),
                            color = if (selected) SbbColors.BrandMaroon else SbbColors.PureWhite,
                            border = BorderStroke(1.dp, if (selected) SbbColors.BrandMaroon else SbbColors.Slate200),
                            modifier = Modifier.heightIn(min = 42.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                modifier = Modifier.padding(horizontal = 13.dp, vertical = 8.dp)
                            ) {
                                Text(
                                    text = baseLabel,
                                    style = MaterialTheme.typography.labelLarge.copy(fontSize = 14.sp),
                                    color = if (selected) SbbColors.Amber300 else SbbColors.InkPrimary
                                )
                                if (item.count > 0) {
                                    Surface(
                                        shape = RoundedCornerShape(999.dp),
                                        color = if (selected) Color.White.copy(alpha = 0.18f) else SbbColors.WarmCardBg
                                    ) {
                                        Text(
                                            text = "${item.count}",
                                            style = MaterialTheme.typography.labelSmall.copy(
                                                fontSize = 11.5.sp,
                                                fontWeight = FontWeight.Bold
                                            ),
                                            color = if (selected) SbbColors.PureWhite else SbbColors.Slate700,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Smart Category-Scoped Metal Chips (with metallic color indicator dot + live count)
                if (metals.size > 1) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState())
                    ) {
                        metals.forEach { item ->
                            val selected = selectedMetalCanonical == item.key
                            val baseLabel = if (item.key == ALL_METAL_KEY) {
                                lang.pick("सभी धातु", "All Metals")
                            } else {
                                BilingualCatalog.localizeCatalogText(item.displayRaw, lang)
                            }
                            Surface(
                                onClick = { onSelectMetal(item.key) },
                                shape = RoundedCornerShape(12.dp),
                                color = if (selected) SbbColors.Amber100 else SbbColors.WarmCardBg,
                                border = BorderStroke(1.dp, if (selected) SbbColors.RoyalGold else SbbColors.Slate200),
                                modifier = Modifier.heightIn(min = 38.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp)
                                ) {
                                    if (item.key != ALL_METAL_KEY) {
                                        Box(
                                            modifier = Modifier
                                                .size(8.dp)
                                                .clip(CircleShape)
                                                .background(metalDotColor(item.key))
                                        )
                                    }
                                    Text(
                                        text = baseLabel,
                                        style = MaterialTheme.typography.labelMedium.copy(
                                            fontSize = 13.sp,
                                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                                        ),
                                        color = if (selected) SbbColors.BrandMaroon else SbbColors.Slate700
                                    )
                                    if (item.count > 0) {
                                        Text(
                                            text = "(${item.count})",
                                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 11.5.sp),
                                            color = if (selected) SbbColors.BrandMaroon.copy(alpha = 0.85f) else SbbColors.Slate500
                                        )
                                    }
                                }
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
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(recentlyViewed, key = { "recent_${it.id}" }) { product ->
                            val imgs = remember(product) { FormatUtils.parseProductImages(product) }
                            val pricing = FormatUtils.getProductPricing(product)
                            Card(
                                shape = RoundedCornerShape(14.dp),
                                colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
                                border = BorderStroke(1.dp, SbbColors.Slate200),
                                modifier = Modifier
                                    .width(136.dp)
                                    .clickable { onSelectProduct(product) }
                            ) {
                                Column {
                                    SbbProductImage(
                                        url = imgs.firstOrNull(),
                                        fallbackUrls = imgs.drop(1),
                                        contentDescription = product.name,
                                        contentScale = ContentScale.Crop,
                                        useThumbnail = true,
                                        thumbnailWidthPx = 300,
                                        placeholderIconSize = 40.dp,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(92.dp)
                                    )
                                    Column(modifier = Modifier.padding(8.dp)) {
                                        Text(
                                            text = BilingualCatalog.localizeCatalogText(product.name, lang),
                                            style = MaterialTheme.typography.labelLarge,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            color = SbbColors.InkPrimary
                                        )
                                        if (pricing.isApproxRange) {
                                            Text(
                                                text = FormatUtils.formatPriceRange(pricing.rangeMinPrice, pricing.rangeMaxPrice),
                                                style = MaterialTheme.typography.labelSmall.copy(fontFamily = SbbMonoFontFamily),
                                                color = SbbColors.BrandMaroon,
                                                fontWeight = FontWeight.Bold,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        } else if (pricing.sellingPrice > 0) {
                                            Text(
                                                text = FormatUtils.formatINR(pricing.sellingPrice),
                                                style = MaterialTheme.typography.labelMedium.copy(fontFamily = SbbMonoFontFamily),
                                                color = SbbColors.BrandMaroon,
                                                fontWeight = FontWeight.Bold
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
                                color = SbbColors.Slate700,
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
        } else {
            itemsIndexed(
                items = rows,
                key = { rowIndex, row -> "${rowIndex}_${row.joinToString("_") { it.id.toString() }}" }
            ) { _, pair ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    pair.forEach { product ->
                        CatalogProductCard(
                            product = product,
                            lang = lang,
                            isFavorite = state.favoriteIds.contains(product.id),
                            onClick = { onSelectProduct(product) },
                            onToggleFavorite = { onToggleFavorite(product.id) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    if (pair.size == 1) {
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
}

@Composable
fun CatalogProductCard(
    product: Product,
    lang: AppLanguage,
    isFavorite: Boolean,
    onClick: () -> Unit,
    onToggleFavorite: () -> Unit,
    modifier: Modifier = Modifier
) {
    val images = remember(product) { FormatUtils.parseProductImages(product) }
    val pricing = remember(product) { FormatUtils.getProductPricing(product) }
    val sizeOptions = remember(product, lang) { FormatUtils.parseProductSizes(product, lang) }
    val isCashOnly = remember(product) { FormatUtils.isProductCashOnly(product) }
    val localizedName = remember(product, lang) { BilingualCatalog.localizeCatalogText(product.name, lang) }

    Card(
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
        border = BorderStroke(1.dp, SbbColors.Slate200),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
        modifier = modifier
            .clickable(onClick = onClick)
            .testTag("catalog_product_${product.id}")
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(110.dp)
                    .background(SbbColors.WarmCardBg)
            ) {
                SbbProductImage(
                    url = images.firstOrNull(),
                    fallbackUrls = images.drop(1),
                    contentDescription = localizedName,
                    contentScale = ContentScale.Crop,
                    useThumbnail = true,
                    thumbnailWidthPx = 360,
                    placeholderIconSize = 42.dp,
                    modifier = Modifier.fillMaxSize()
                )

                if (pricing.hasDiscount && pricing.savingsPercent > 0) {
                    Surface(
                        shape = RoundedCornerShape(7.dp),
                        color = SbbColors.Emerald700,
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(6.dp)
                    ) {
                        Text(
                            text = "${pricing.savingsPercent}% OFF",
                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 2.dp)
                        )
                    }
                }

                if (sizeOptions?.isMultiSize == true && sizeOptions.badgeText.isNotBlank()) {
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = Color.Black.copy(alpha = 0.68f),
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(start = 5.dp, bottom = 5.dp, end = if (images.size > 1) 40.dp else 5.dp)
                    ) {
                        Text(
                            text = sizeOptions.badgeText,
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                }

                if (images.size > 1) {
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = Color.Black.copy(alpha = 0.62f),
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(5.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp),
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Collections,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(11.dp)
                            )
                            Text(
                                text = "${images.size}",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold
                                ),
                                color = Color.White
                            )
                        }
                    }
                }

                Surface(
                    onClick = onToggleFavorite,
                    shape = CircleShape,
                    color = SbbColors.PureWhite.copy(alpha = 0.92f),
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(5.dp)
                        .size(32.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = if (isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                            contentDescription = lang.pick("पसंदीदा", "Favorite"),
                            tint = if (isFavorite) SbbColors.Rose600 else SbbColors.Slate500,
                            modifier = Modifier.size(17.dp)
                        )
                    }
                }
            }

            Column(
                modifier = Modifier.padding(horizontal = 9.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(
                    text = localizedName,
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontSize = 13.5.sp,
                        lineHeight = 17.sp,
                        fontWeight = FontWeight.Bold
                    ),
                    color = SbbColors.InkPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                val metaParts = listOfNotNull(
                    product.metalType?.takeIf { it.isNotBlank() }?.let { BilingualCatalog.localizeCatalogText(it, lang) },
                    sizeOptions?.packUnit?.takeIf { it.isNotBlank() },
                    if (sizeOptions?.isMultiSize == true) null else sizeOptions?.rawSizePart?.takeIf { it.isNotBlank() }
                )
                if (metaParts.isNotEmpty()) {
                    Text(
                        text = metaParts.joinToString(" · "),
                        style = MaterialTheme.typography.bodySmall.copy(fontSize = 11.sp),
                        color = SbbColors.Slate500,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (pricing.isApproxRange) {
                    Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
                        Text(
                            text = "${FormatUtils.formatPriceRange(pricing.rangeMinPrice, pricing.rangeMaxPrice)} ${lang.pick("(लगभग)", "(Approx.)")}",
                            style = MaterialTheme.typography.titleSmall.copy(
                                fontFamily = SbbMonoFontFamily,
                                fontSize = 12.5.sp,
                                lineHeight = 16.sp,
                                fontWeight = FontWeight.ExtraBold
                            ),
                            color = SbbColors.BrandMaroon,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = lang.pick("अनुमानित रेट — सही रेट हेतु संपर्क करें", "Approx. rate — contact to confirm"),
                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.5.sp),
                            color = SbbColors.Slate500,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                } else if (pricing.sellingPrice > 0) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Text(
                            text = FormatUtils.formatINR(pricing.sellingPrice),
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontFamily = SbbMonoFontFamily,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.ExtraBold
                            ),
                            color = SbbColors.BrandMaroon
                        )
                        if (pricing.hasDiscount) {
                            Text(
                                text = FormatUtils.formatINR(pricing.mrp),
                                style = MaterialTheme.typography.bodySmall.copy(
                                    fontFamily = SbbMonoFontFamily,
                                    fontSize = 11.sp,
                                    textDecoration = TextDecoration.LineThrough
                                ),
                                color = SbbColors.Slate500
                            )
                        }
                    }
                } else {
                    Surface(
                        shape = RoundedCornerShape(7.dp),
                        color = SbbColors.Emerald50,
                        border = BorderStroke(0.8.dp, SbbColors.Emerald700.copy(alpha = 0.35f))
                    ) {
                        Text(
                            text = lang.pick("आज के रेट के लिए WhatsApp करें", "WhatsApp for latest rate"),
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = SbbColors.Emerald700,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp)
                        )
                    }
                }

                if (isCashOnly) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = SbbColors.Crimson50,
                        border = BorderStroke(0.8.dp, Color(0xFFEA580C)),
                        modifier = Modifier.padding(top = 1.dp)
                    ) {
                        Text(
                            text = lang.pick("💵 केवल नकद (उधार उपलब्ध नहीं)", "💵 Cash Only (No Credit)"),
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = Color(0xFFC2410C),
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 2.dp)
                        )
                    }
                }
            }
        }
    }
}
