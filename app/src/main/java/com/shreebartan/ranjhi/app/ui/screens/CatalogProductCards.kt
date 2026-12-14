package com.shreebartan.ranjhi.app.ui.screens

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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Collections
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.Product
import com.shreebartan.ranjhi.app.data.util.BilingualCatalog
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import com.shreebartan.ranjhi.app.ui.components.SbbProductImage
import com.shreebartan.ranjhi.app.ui.theme.SbbColors
import com.shreebartan.ranjhi.app.ui.theme.SbbMonoFontFamily

internal data class CatalogCategoryShelfData(
    val key: String,
    val displayRaw: String,
    val products: List<Product>,
    val isUncategorized: Boolean = false
)

/**
 * Flipkart/Amazon-style horizontal category shelf displaying full 1:1 square
 * utensil cards with a "View All ->" action to drill into the full 3-column grid.
 */
@Composable
internal fun CatalogCategoryShelf(
    shelf: CatalogCategoryShelfData,
    lang: AppLanguage,
    favoriteIds: Set<Long>,
    onSelectProduct: (Product) -> Unit,
    onToggleFavorite: (Long) -> Unit,
    onViewAllCategory: () -> Unit,
    modifier: Modifier = Modifier
) {
    val shelfTitle = if (shelf.isUncategorized) {
        lang.pick("अन्य उत्पाद", "Other Utensils")
    } else {
        BilingualCatalog.localizeCatalogText(shelf.displayRaw, lang)
    }
    val shelfPreviewItems = remember(shelf.products) { shelf.products.take(10) }

    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = modifier
            .fillMaxWidth()
            .padding(top = 4.dp)
            .testTag("catalog_shelf_${shelf.key}")
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(7.dp),
                modifier = Modifier.weight(1f)
            ) {
                Box(
                    modifier = Modifier
                        .width(4.dp)
                        .height(18.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(SbbColors.BrandMaroon)
                )
                Text(
                    text = shelfTitle,
                    style = MaterialTheme.typography.titleMedium.copy(
                        fontSize = 15.5.sp,
                        fontWeight = FontWeight.ExtraBold
                    ),
                    color = SbbColors.InkPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false)
                )
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SbbColors.Amber50,
                    border = BorderStroke(0.8.dp, SbbColors.RoyalGoldLight)
                ) {
                    Text(
                        text = "${shelf.products.size}",
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        ),
                        color = SbbColors.BrandMaroon,
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                    )
                }
            }

            if (!shelf.isUncategorized) {
                Surface(
                    onClick = onViewAllCategory,
                    shape = RoundedCornerShape(999.dp),
                    color = SbbColors.PureWhite,
                    border = BorderStroke(1.dp, SbbColors.BrandMaroon.copy(alpha = 0.25f)),
                    modifier = Modifier
                        .heightIn(min = 34.dp)
                        .testTag("catalog_shelf_view_all_${shelf.key}")
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                    ) {
                        Text(
                            text = lang.pick("सभी देखें", "View All"),
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = SbbColors.BrandMaroon
                        )
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                            contentDescription = lang.pick("सभी देखें", "View All"),
                            tint = SbbColors.BrandMaroon,
                            modifier = Modifier.size(14.dp)
                        )
                    }
                }
            }
        }

        LazyRow(
            horizontalArrangement = Arrangement.spacedBy(9.dp),
            contentPadding = PaddingValues(end = 4.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            items(
                items = shelfPreviewItems,
                key = { "shelf_${shelf.key}_${it.id}" }
            ) { product ->
                CatalogProductCard(
                    product = product,
                    lang = lang,
                    isFavorite = favoriteIds.contains(product.id),
                    onClick = { onSelectProduct(product) },
                    onToggleFavorite = { onToggleFavorite(product.id) },
                    isCompactGrid = false,
                    modifier = Modifier.width(126.dp)
                )
            }

            if (!shelf.isUncategorized && shelf.products.size > 3) {
                item(key = "shelf_more_${shelf.key}") {
                    Card(
                        shape = RoundedCornerShape(13.dp),
                        colors = CardDefaults.cardColors(containerColor = SbbColors.Amber50),
                        border = BorderStroke(1.dp, SbbColors.RoyalGoldLight),
                        modifier = Modifier
                            .width(106.dp)
                            .height(186.dp)
                            .clickable(onClick = onViewAllCategory)
                            .testTag("catalog_shelf_more_card_${shelf.key}")
                    ) {
                        Column(
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(horizontal = 8.dp, vertical = 12.dp)
                        ) {
                            Surface(
                                shape = CircleShape,
                                color = SbbColors.BrandMaroon,
                                modifier = Modifier.size(38.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                                        contentDescription = null,
                                        tint = SbbColors.Amber300,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = lang.pick("सभी ${shelf.products.size} देखें", "View all ${shelf.products.size}"),
                                style = MaterialTheme.typography.labelMedium.copy(
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.ExtraBold
                                ),
                                color = SbbColors.BrandMaroon,
                                textAlign = TextAlign.Center,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = shelfTitle,
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                color = SbbColors.Slate700,
                                textAlign = TextAlign.Center,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Full 1:1 square product card used in both horizontal category shelves and the
 * 3-column vertical grid. Uses ContentScale.Fit on a crisp white square frame so
 * utensil photos are never cropped or stretched.
 */
@Composable
fun CatalogProductCard(
    product: Product,
    lang: AppLanguage,
    isFavorite: Boolean,
    onClick: () -> Unit,
    onToggleFavorite: () -> Unit,
    modifier: Modifier = Modifier,
    isCompactGrid: Boolean = true
) {
    val images = remember(product) { FormatUtils.parseProductImages(product) }
    val pricing = remember(product) { FormatUtils.getProductPricing(product) }
    val sizeOptions = remember(product, lang) { FormatUtils.parseProductSizes(product, lang) }
    val sellingUnitLabel = remember(sizeOptions, lang) {
        FormatUtils.formatSellingUnitDisplay(sizeOptions?.packUnit, lang)
    }
    val isCashOnly = remember(product) { FormatUtils.isProductCashOnly(product) }
    val localizedName = remember(product, lang) { BilingualCatalog.localizeCatalogText(product.name, lang) }
    val mainCatLabel = remember(product.metalType, lang) {
        val raw = product.metalType?.trim().orEmpty()
        if (raw.isEmpty()) lang.pick("अन्य", "Other")
        else BilingualCatalog.localizeCatalogText(raw, lang)
    }
    val subCatLabel = remember(product.category, lang) {
        val raw = product.category?.trim().orEmpty()
        if (raw.isEmpty()) "" else BilingualCatalog.localizeCatalogText(raw, lang)
    }
    val typeSummaryLine = remember(mainCatLabel, subCatLabel) {
        listOf(mainCatLabel, subCatLabel).filter { it.isNotBlank() }.distinct().joinToString(" · ")
    }

    val cardCorner = if (isCompactGrid) 12.dp else 13.dp
    val titleFontSize = if (isCompactGrid) 11.5.sp else 12.sp
    val titleLineHeight = if (isCompactGrid) 14.5.sp else 15.5.sp
    val metaFontSize = if (isCompactGrid) 9.5.sp else 10.sp
    val priceFontSize = if (isCompactGrid) 12.5.sp else 13.5.sp
    val rangeFontSize = if (isCompactGrid) 10.8.sp else 11.5.sp
    val mrpFontSize = if (isCompactGrid) 9.5.sp else 10.sp
    val favBadgeSize = if (isCompactGrid) 25.dp else 27.dp
    val favIconSize = if (isCompactGrid) 14.dp else 15.dp

    Card(
        shape = RoundedCornerShape(cardCorner),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
        modifier = modifier
            .clickable(onClick = onClick)
            .testTag("catalog_product_${product.id}")
    ) {
        Column {
            // 1:1 Perfect Square Full-Image Container (zero stretching or clipping)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(1f)
                    .background(SbbColors.PureWhite)
            ) {
                SbbProductImage(
                    url = images.firstOrNull(),
                    fallbackUrls = images.drop(1),
                    contentDescription = localizedName,
                    contentScale = ContentScale.Fit,
                    useThumbnail = true,
                    thumbnailWidthPx = 320,
                    placeholderIconSize = 34.dp,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(3.dp)
                )

                if (pricing.hasDiscount && pricing.savingsPercent > 0) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = SbbColors.Emerald700,
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(4.dp)
                    ) {
                        Text(
                            text = "${pricing.savingsPercent}%",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = if (isCompactGrid) 8.5.sp else 9.sp,
                                fontWeight = FontWeight.ExtraBold
                            ),
                            color = Color.White,
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.5.dp)
                        )
                    }
                }

                val cardSizeBadge = sizeOptions?.shortBadgeText.orEmpty()
                if (cardSizeBadge.isNotEmpty()) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = SbbColors.InkPrimary.copy(alpha = 0.72f),
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(
                                start = 4.dp,
                                bottom = 4.dp,
                                end = if (images.size > 1) 34.dp else 4.dp
                            )
                    ) {
                        Text(
                            text = cardSizeBadge,
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = if (isCompactGrid) 8.sp else 8.5.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = SbbColors.Amber300,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(horizontal = 4.5.dp, vertical = 1.5.dp)
                        )
                    }
                }

                if (images.size > 1) {
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = Color.Black.copy(alpha = 0.56f),
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(4.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp),
                            modifier = Modifier.padding(horizontal = 4.5.dp, vertical = 1.5.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Collections,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(9.dp)
                            )
                            Text(
                                text = "${images.size}",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontSize = 8.5.sp,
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
                    color = MaterialTheme.colorScheme.surface.copy(alpha = 0.92f),
                    border = BorderStroke(0.6.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(4.dp)
                        .size(favBadgeSize)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = if (isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                            contentDescription = lang.pick("पसंदीदा", "Favorite"),
                            tint = if (isFavorite) SbbColors.Rose600 else MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(favIconSize)
                        )
                    }
                }
            }

            // Subtle divider between photo & details
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(0.8.dp)
                    .background(MaterialTheme.colorScheme.outline.copy(alpha = 0.6f))
            )

            // Compact, scannable product info
            Column(
                modifier = Modifier.padding(
                    horizontal = if (isCompactGrid) 6.dp else 7.dp,
                    vertical = if (isCompactGrid) 5.dp else 6.dp
                ),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = localizedName,
                    style = MaterialTheme.typography.labelLarge.copy(
                        fontSize = titleFontSize,
                        lineHeight = titleLineHeight,
                        fontWeight = FontWeight.Bold
                    ),
                    color = MaterialTheme.colorScheme.onSurface,
                    minLines = 2,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                if (typeSummaryLine.isNotEmpty()) {
                    Text(
                        text = typeSummaryLine,
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = metaFontSize,
                            lineHeight = 13.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (pricing.isApproxRange) {
                    Text(
                        text = buildAnnotatedString {
                            withStyle(
                                SpanStyle(
                                    fontFamily = SbbMonoFontFamily,
                                    fontSize = rangeFontSize,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = SbbColors.BrandMaroon
                                )
                            ) {
                                append(FormatUtils.formatPriceRange(pricing.rangeMinPrice, pricing.rangeMaxPrice))
                            }
                            if (!sellingUnitLabel.isNullOrBlank()) {
                                withStyle(
                                    SpanStyle(
                                        fontSize = if (isCompactGrid) 8.8.sp else 9.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = SbbColors.Slate700
                                    )
                                ) {
                                    append(" / $sellingUnitLabel")
                                }
                            }
                        },
                        lineHeight = if (isCompactGrid) 13.5.sp else 14.5.sp,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                } else if (pricing.sellingPrice > 0) {
                    Text(
                        text = buildAnnotatedString {
                            withStyle(
                                SpanStyle(
                                    fontFamily = SbbMonoFontFamily,
                                    fontSize = priceFontSize,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = SbbColors.BrandMaroon
                                )
                            ) {
                                append(FormatUtils.formatINR(pricing.sellingPrice))
                            }
                            if (!sellingUnitLabel.isNullOrBlank()) {
                                withStyle(
                                    SpanStyle(
                                        fontSize = if (isCompactGrid) 9.sp else 9.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = SbbColors.Slate700
                                    )
                                ) {
                                    append(" / $sellingUnitLabel")
                                }
                            }
                            if (pricing.hasDiscount) {
                                append(" ")
                                withStyle(
                                    SpanStyle(
                                        fontFamily = SbbMonoFontFamily,
                                        fontSize = mrpFontSize,
                                        color = SbbColors.Slate500,
                                        textDecoration = TextDecoration.LineThrough
                                    )
                                ) {
                                    append(FormatUtils.formatINR(pricing.mrp))
                                }
                            }
                        },
                        lineHeight = if (isCompactGrid) 14.5.sp else 15.5.sp,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                } else {
                    Text(
                        text = lang.pick("रेट पूछें", "Ask rate"),
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = if (isCompactGrid) 10.sp else 11.sp,
                            fontWeight = FontWeight.Bold
                        ),
                        color = SbbColors.Emerald700,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (isCashOnly) {
                    Surface(
                        shape = RoundedCornerShape(5.dp),
                        color = SbbColors.Crimson50,
                        border = BorderStroke(0.6.dp, Color(0xFFEA580C))
                    ) {
                        Text(
                            text = lang.pick("💵 केवल नकद", "💵 Cash Only"),
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = if (isCompactGrid) 8.5.sp else 9.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = Color(0xFFC2410C),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp)
                        )
                    }
                }
            }
        }
    }
}
