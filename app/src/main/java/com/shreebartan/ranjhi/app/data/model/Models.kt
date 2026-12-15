package com.shreebartan.ranjhi.app.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

enum class AppLanguage(val code: String) {
    HI("hi"),
    EN("en");

    fun pick(hi: String, en: String): String = if (this == EN) en else hi
}

enum class CatalogSortOption {
    FEATURED,
    PRICE_ASC,
    PRICE_DESC,
    DISCOUNT_DESC,
    NEWEST
}

enum class LedgerFilterType {
    ALL,
    GOODS_PROVIDED,
    PAYMENT_DEPOSIT,
    GOODS_RETURNED
}

@Serializable
data class ShopProfile(
    val id: String = "",
    @SerialName("shop_name") val shopName: String? = null,
    @SerialName("owner_name") val ownerName: String? = null,
    val phone: String? = null,
    val address: String? = null,
    @SerialName("upi_id") val upiId: String? = null,
    @SerialName("qr_code_url") val qrCodeUrl: String? = null,
    @SerialName("banner_url") val bannerUrl: String? = null,
    @SerialName("updated_at") val updatedAt: String? = null,
    @SerialName("header_image_url") val headerImageUrl: String? = null,
    @SerialName("header_animation_url") val headerAnimationUrl: String? = null,
    @SerialName("logo_url") val logoUrl: String? = null,
    @SerialName("show_header_image") val showHeaderImage: Boolean? = null,
    @SerialName("show_logo") val showLogo: Boolean? = null,
    @SerialName("promo_banner_url") val promoBannerUrl: String? = null,
    @SerialName("show_promo_banner") val showPromoBanner: Boolean? = null,
    @SerialName("show_catalog") val showCatalog: Boolean? = null,
    @SerialName("promo_linked_product_id") val promoLinkedProductId: JsonElement? = null,
    @SerialName("promo_target_search") val promoTargetSearch: String? = null,
    val announcement: String? = null,
    @SerialName("announcement_text") val announcementText: String? = null,
    val notice: String? = null
)

@Serializable
data class Folder(
    val id: Long = 0L,
    val name: String = "",
    val description: String? = null,
    @SerialName("area_tag") val areaTag: String? = null,
    @SerialName("color_hex") val colorHex: String? = null,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class Customer(
    val id: Long = 0L,
    @SerialName("folder_id") val folderId: Long? = null,
    val name: String = "",
    val phone: String? = null,
    @SerialName("book_number") val bookNumber: String? = null,
    @SerialName("page_number") val pageNumber: String? = null,
    val email: String? = null,
    val address: String? = null,
    val notes: String? = null,
    val status: String? = null,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class Transaction(
    val id: Long = 0L,
    @SerialName("customer_id") val customerId: Long = 0L,
    @SerialName("folder_id") val folderId: Long? = null,
    val type: String = "",
    @SerialName("item_description") val itemDescription: String? = null,
    val quantity: Double? = null,
    @SerialName("unit_type") val unitType: String? = null,
    @SerialName("quantity_double") val quantityDouble: Double? = null,
    @SerialName("unit_price") val unitPrice: Double? = null,
    @SerialName("total_amount") val totalAmount: Double = 0.0,
    val date: String = "",
    val notes: String? = null
)

@Serializable
data class Product(
    val id: Long = 0L,
    val name: String = "",
    val description: String? = null,
    val category: String? = null,
    val price: Double = 0.0,
    @SerialName("cost_price") val costPrice: Double? = null,
    @SerialName("stock_quantity") val stockQuantity: Double? = null,
    val unit: String? = null,
    val barcode: String? = null,
    @SerialName("image_uri") val imageUri: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("metal_type") val metalType: String? = null,
    @SerialName("size_spec") val sizeSpec: String? = null,
    val mrp: Double? = null,
    @SerialName("selling_price") val sellingPrice: Double? = null,
    @SerialName("in_stock") val inStock: Boolean = true,
    @SerialName("image_uris") val imageUris: JsonElement? = null,
    val images: JsonElement? = null,
    @SerialName("image_urls") val imageUrls: JsonElement? = null,
    @SerialName("image_url") val imageUrl: String? = null,
    val warranty: String? = null,
    @SerialName("warranty_period") val warrantyPeriod: String? = null,
    @SerialName("warranty_info") val warrantyInfo: String? = null,
    @SerialName("cash_only") val cashOnly: Boolean? = null,
    @SerialName("only_cash") val onlyCash: Boolean? = null
)

@Serializable
data class LedgerSummary(
    val totalGoods: Double = 0.0,
    val totalDeposit: Double = 0.0,
    val totalReturned: Double = 0.0,
    val netBalance: Double = 0.0
)

@Serializable
data class LedgerWindowMeta(
    val windowMonths: Int = 7,
    val cutoffDate: String = "",
    val allTimeSummary: LedgerSummary? = null,
    val openingBalance: Double = 0.0,
    val olderTransactionsCount: Int = 0,
    val latestPaymentDate: String? = null,
    val oldestGoodsDate: String? = null
)

@Serializable
data class ShopProfileResponse(
    val profile: ShopProfile? = null
)

@Serializable
data class FoldersResponse(
    val folders: List<Folder> = emptyList()
)

@Serializable
data class ProductsResponse(
    val products: List<Product> = emptyList()
)

@Serializable
data class ProductDetailResponse(
    val product: Product? = null
)

@Serializable
data class CustomerAccountsResponse(
    val customers: List<Customer> = emptyList(),
    val accounts: List<Customer> = emptyList()
)

@Serializable
data class CustomerSessionResponse(
    val authenticated: Boolean = false,
    val ok: Boolean = false,
    val phone10: String? = null,
    val phone: String? = null,
    val customers: List<Customer> = emptyList(),
    val error: String? = null
)

@Serializable
data class CustomerLedgerApiResponse(
    val status: String = "",
    val reason: String? = null,
    val customer: Customer? = null,
    val transactions: List<Transaction> = emptyList(),
    val ledgerMeta: LedgerWindowMeta? = null,
    val samePhoneAccounts: List<Customer> = emptyList()
)

@Serializable
data class WhatsAppStartResponse(
    val configured: Boolean = false,
    val sessionId: String? = null,
    val pollToken: String? = null,
    val code: String? = null,
    val expiresAt: Long? = null,
    val whatsappUrl: String? = null,
    val error: String? = null
)

@Serializable
data class WhatsAppStatusResponse(
    val status: String = "expired",
    val expiresAt: Long? = null
)

@Serializable
data class WhatsAppConsumeResponse(
    val ok: Boolean = false,
    val phone10: String = "",
    val customers: List<Customer> = emptyList(),
    val nativeSessionToken: String? = null,
    val error: String? = null
)

@Serializable
data class DemoAuthConfigResponse(
    val enabled: Boolean = false,
    val pinRequired: Boolean = false
)

@Serializable
data class ActiveSession(
    val customerId: Long,
    val phone10: String,
    val nativeSessionToken: String
)

data class LedgerBillGroup(
    val id: String,
    val type: String,
    val customerId: Long,
    val date: String,
    val totalAmount: Double,
    val items: List<Transaction>,
    val isMultiItem: Boolean
)

data class BlockReminderStatus(
    val isUrgent: Boolean,
    val daysSincePayment: Int,
    val daysRemaining: Int,
    val lastReferenceDate: String,
    val hasPreviousPayment: Boolean
)

data class ProductPricing(
    val sellingPrice: Double,
    val mrp: Double,
    val hasDiscount: Boolean,
    val savingsAmount: Double,
    val savingsPercent: Int,
    val isApproxRange: Boolean = false,
    val rangeMinPrice: Double = 0.0,
    val rangeMaxPrice: Double = 0.0,
    val hasSizeRates: Boolean = false
) {
    val sortPrice: Double
        get() = when {
            isApproxRange && rangeMinPrice > 0.0 -> rangeMinPrice
            sellingPrice > 0.0 -> sellingPrice
            else -> 0.0
        }

    val isContactForPrice: Boolean
        get() = !isApproxRange && sellingPrice <= 0.0
}

data class SizeRateEntry(
    val rawLabel: String,
    val canonicalKey: String,
    val numericKey: String?,
    val price: Double
)

data class ProductSizeRates(
    val entries: List<SizeRateEntry> = emptyList()
) {
    val isEmpty: Boolean
        get() = entries.isEmpty()

    val isNotEmpty: Boolean
        get() = entries.isNotEmpty()

    val minPrice: Double
        get() = entries.minOfOrNull { it.price } ?: 0.0

    val maxPrice: Double
        get() = entries.maxOfOrNull { it.price } ?: 0.0
}

data class ProductSizeOptions(
    val rawLabel: String,
    val rawSizePart: String,
    val packUnit: String? = null,
    val badgeText: String,
    val options: List<String>,
    val shortBadgeText: String = ""
) {
    val isMultiSize: Boolean
        get() = options.size > 1
}

enum class HighlightType {
    WARRANTY,
    INDUCTION,
    HEAVY_GAUGE,
    FOOD_GRADE,
    ISI_MARK,
    GAS_AND_INDUCTION,
    COPPER_MOTOR,
    AUTO_CUTOFF,
    SHOCK_PROOF,
    LOW_POWER,
    THREE_LAYER_COATING,
    PFOA_FREE,
    SCRATCH_RESISTANT,
    RUST_FREE_STEEL,
    STRONG_GRIP,
    DISHWASHER_SAFE,
    PURE_METAL,
    DURABLE_POLISH,
    TRADITIONAL_DESIGN
}

data class ProductHighlight(
    val type: HighlightType,
    val label: String
)

data class PaymentQrConfig(
    val images: List<String>,
    val upiId: String?
)

@Serializable
data class AppNotification(
    val id: String,
    val title: String,
    val body: String,
    val timestampMs: Long = 0L,
    val type: String = "general",
    val productId: Long? = null,
    val transactionId: Long? = null,
    val tab: String? = null,
    val imageUrl: String? = null
)
