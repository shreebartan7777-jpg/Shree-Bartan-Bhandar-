package com.shreebartan.ranjhi.app.ui.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.shreebartan.ranjhi.app.data.local.SbbPreferencesStore
import com.shreebartan.ranjhi.app.data.model.ActiveSession
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.AppNotification
import com.shreebartan.ranjhi.app.data.model.CatalogSortOption
import com.shreebartan.ranjhi.app.data.model.Customer
import com.shreebartan.ranjhi.app.data.model.DemoAuthConfigResponse
import com.shreebartan.ranjhi.app.data.model.Folder
import com.shreebartan.ranjhi.app.data.model.LedgerWindowMeta
import com.shreebartan.ranjhi.app.data.model.PaymentQrConfig
import com.shreebartan.ranjhi.app.data.model.Product
import com.shreebartan.ranjhi.app.data.model.ShopProfile
import com.shreebartan.ranjhi.app.data.model.Transaction
import com.shreebartan.ranjhi.app.data.model.WhatsAppStartResponse
import com.shreebartan.ranjhi.app.data.remote.LedgerFetchResult
import com.shreebartan.ranjhi.app.data.remote.SbbApiClient
import com.shreebartan.ranjhi.app.data.remote.SessionVerifyResult
import com.shreebartan.ranjhi.app.data.util.BilingualCatalog
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import com.shreebartan.ranjhi.app.push.FirebasePushManager
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.util.concurrent.atomic.AtomicBoolean

enum class ActiveTab {
    LEDGER,
    CATALOG
}

enum class ActiveModal {
    ACCOUNT,
    GUEST_MENU,
    SHOP_CONTACT,
    ABOUT,
    QR_PAYMENT,
    NOTIFICATIONS
}

enum class WhatsAppLoginStatus {
    IDLE,
    STARTING,
    PENDING,
    VERIFYING,
    EXPIRED,
    UNCONFIGURED,
    ERROR
}

data class WhatsAppLoginState(
    val open: Boolean = false,
    val status: WhatsAppLoginStatus = WhatsAppLoginStatus.IDLE,
    val session: WhatsAppStartResponse? = null,
    val secondsLeft: Int = 0,
    val errorMessage: String = ""
)

data class AppUiState(
    val hydrated: Boolean = false,
    val language: AppLanguage = AppLanguage.HI,
    val guestMode: Boolean = false,
    val session: ActiveSession? = null,
    val customer: Customer? = null,
    val samePhoneAccounts: List<Customer> = emptyList(),
    val transactions: List<Transaction> = emptyList(),
    val ledgerMeta: LedgerWindowMeta? = null,
    val shopProfile: ShopProfile? = null,
    val rawProducts: List<Product> = emptyList(),
    val folders: List<Folder> = emptyList(),
    val favoriteIds: Set<Long> = emptySet(),
    val recentlyViewedIds: List<Long> = emptyList(),
    val activeTab: ActiveTab = ActiveTab.LEDGER,
    val selectedProductId: Long? = null,
    val activeModal: ActiveModal? = null,
    val catalogSearch: String = "",
    val selectedCategory: String = ALL_CATEGORY_KEY,
    val selectedMetal: String = ALL_METAL_KEY,
    val catalogSort: CatalogSortOption = CatalogSortOption.FEATURED,
    val favoritesOnly: Boolean = false,
    val catalogSeed: Int = 101,
    val loadingShop: Boolean = false,
    val loadingLedger: Boolean = false,
    val isRefreshing: Boolean = false,
    val offlineBanner: Boolean = false,
    val statusBannerMessage: String? = null,
    val biometricLockEnabled: Boolean = false,
    val isAppLocked: Boolean = false,
    val ledgerHiddenEnabled: Boolean = false,
    val ledgerTempUnlocked: Boolean = false,
    val pendingAccountPicker: Pair<String, List<Customer>>? = null,
    val pendingSessionToken: String? = null,
    val whatsAppLogin: WhatsAppLoginState = WhatsAppLoginState(),
    val demoAuthConfig: DemoAuthConfigResponse = DemoAuthConfigResponse(),
    val demoLoading: Boolean = false,
    val demoError: String = "",
    val pushNotifications: List<AppNotification> = emptyList(),
    val readNotificationIds: Set<String> = emptySet(),
    val dismissedNotificationIds: Set<String> = emptySet(),
    val highlightedTransactionId: Long? = null,
    val highlightTriggerNonce: Long = 0L
) {
    val catalogProducts: List<Product>
        get() = rawProducts
            .filter { !FormatUtils.isPaymentQrProduct(it, shopProfile) }
            .distinctBy { it.id }

    val paymentQrConfig: PaymentQrConfig
        get() = FormatUtils.extractPaymentQrConfig(rawProducts, shopProfile)

    val catalogEnabled: Boolean
        get() = shopProfile?.showCatalog != false

    val isLoggedIn: Boolean
        get() = session != null && customer != null

    val isLedgerConcealed: Boolean
        get() = isLoggedIn && catalogEnabled && ledgerHiddenEnabled && !ledgerTempUnlocked

    val activeFolder: Folder?
        get() = folders.firstOrNull { it.id == customer?.folderId }

    val selectedProduct: Product?
        get() = selectedProductId?.let { id -> catalogProducts.firstOrNull { it.id == id } }

    val allNotifications: List<AppNotification>
        get() {
            val list = mutableListOf<AppNotification>()
            list.addAll(pushNotifications)

            val announcement = shopProfile?.announcement?.trim()?.takeIf { it.isNotEmpty() }
                ?: shopProfile?.announcementText?.trim()?.takeIf { it.isNotEmpty() }
                ?: shopProfile?.notice?.trim()?.takeIf { it.isNotEmpty() }
            if (announcement != null) {
                list.add(
                    AppNotification(
                        id = "shop_notice_${announcement.hashCode()}",
                        title = language.pick("दुकान की सूचना", "Shop Notice"),
                        body = announcement,
                        timestampMs = FormatUtils.parseDate(shopProfile?.updatedAt)?.time ?: System.currentTimeMillis(),
                        type = "notice",
                        tab = "ledger"
                    )
                )
            }

            if (isLoggedIn && customer != null) {
                val summary = ledgerMeta?.allTimeSummary ?: FormatUtils.computeLedgerSummary(transactions)
                val reminder = FormatUtils.computeBlockReminderStatus(transactions, summary.netBalance, customer.status, ledgerMeta)
                if (reminder != null) {
                    list.add(
                        AppNotification(
                            id = "payment_reminder_${reminder.daysSincePayment}",
                            title = language.pick("भुगतान अनुस्मारक", "Payment Reminder"),
                            body = language.pick(
                                "पिछले ${reminder.daysSincePayment} दिनों से भुगतान प्राप्त नहीं हुआ है। बकाया: ${FormatUtils.formatINR(summary.netBalance)}",
                                "No payment received for ${reminder.daysSincePayment} days. Net due: ${FormatUtils.formatINR(summary.netBalance)}"
                            ),
                            timestampMs = System.currentTimeMillis(),
                            type = "reminder",
                            tab = "ledger"
                        )
                    )
                }

                transactions.take(5).forEach { tx ->
                    val typeLabel = FormatUtils.getTransactionTypeLabel(tx.type, language)
                    val amt = FormatUtils.formatINR(tx.totalAmount)
                    val desc = tx.itemDescription?.takeIf { it.isNotBlank() } ?: typeLabel
                    list.add(
                        AppNotification(
                            id = "tx_notif_${tx.id}",
                            title = "$typeLabel · $amt",
                            body = "$desc (${FormatUtils.formatHindiDate(tx.date, language)})",
                            timestampMs = FormatUtils.parseDate(tx.date)?.time ?: 0L,
                            type = "ledger",
                            transactionId = tx.id,
                            tab = "ledger"
                        )
                    )
                }
            }
            return list
                .distinctBy { it.id }
                .filterNot { dismissedNotificationIds.contains(it.id) }
                .sortedByDescending { it.timestampMs }
        }

    val unreadNotificationCount: Int
        get() = allNotifications.count { !readNotificationIds.contains(it.id) }
}

const val ALL_CATEGORY_KEY = "__ALL__"
const val ALL_METAL_KEY = "__ALL_METAL__"

class AppViewModel(application: Application) : AndroidViewModel(application) {

    private val appContext = application.applicationContext
    private val store = SbbPreferencesStore(appContext)
    private val api = SbbApiClient()

    private val _uiState = MutableStateFlow(AppUiState())
    val uiState: StateFlow<AppUiState> = _uiState.asStateFlow()

    private var waPollJob: Job? = null
    private var waCountdownJob: Job? = null
    private var waConsumeJob: Job? = null
    private val waPollInFlight = AtomicBoolean(false)
    private var lastPublicRefreshAtMs: Long = 0L

    init {
        FirebasePushManager.ensureNotificationChannel(appContext)
        FirebasePushManager.subscribeAllCustomersTopic(appContext)

        viewModelScope.launch {
            val snap = store.loadSnapshot()
            val shouldLock = snap.session != null && snap.customer != null && snap.biometricLockEnabled
            val initialTab = when {
                snap.guestMode && snap.session == null -> ActiveTab.CATALOG
                snap.ledgerHiddenEnabled -> ActiveTab.CATALOG
                else -> ActiveTab.LEDGER
            }
            _uiState.update {
                it.copy(
                    hydrated = true,
                    language = snap.language,
                    guestMode = snap.guestMode,
                    session = snap.session,
                    customer = snap.customer,
                    samePhoneAccounts = snap.samePhoneAccounts,
                    transactions = snap.transactions,
                    ledgerMeta = snap.ledgerMeta,
                    shopProfile = snap.shopProfile,
                    rawProducts = snap.products,
                    folders = snap.folders,
                    favoriteIds = snap.favoriteIds,
                    recentlyViewedIds = snap.recentlyViewedIds,
                    biometricLockEnabled = snap.biometricLockEnabled,
                    isAppLocked = shouldLock,
                    ledgerHiddenEnabled = snap.ledgerHiddenEnabled,
                    activeTab = initialTab,
                    pushNotifications = snap.pushNotifications,
                    readNotificationIds = snap.readNotificationIds,
                    dismissedNotificationIds = snap.dismissedNotificationIds
                )
            }
            // Keep top-bar Bell badge synced in real time when push notifications arrive while app is open
            viewModelScope.launch {
                store.observePushNotifications().collect { latestPush ->
                    _uiState.update { current ->
                        val incomingIds = latestPush.map { it.id }.toSet()
                        current.copy(
                            pushNotifications = latestPush,
                            dismissedNotificationIds = current.dismissedNotificationIds - incomingIds
                        )
                    }
                }
            }
            refreshPublicData()
            loadDemoAuthConfig()
            if (snap.session != null) {
                snap.customer?.let { cust ->
                    FirebasePushManager.syncCustomerPushRegistration(
                        context = appContext,
                        phone10 = snap.session.phone10,
                        customerId = cust.id,
                        customerName = cust.name
                    )
                }
                verifyAndRestoreSession(snap.session, snap.customer)
            }
        }
    }

    private suspend fun verifyAndRestoreSession(savedSession: ActiveSession, savedCustomer: Customer?) {
        when (val verify = api.verifyCustomerSession(savedSession.nativeSessionToken)) {
            is SessionVerifyResult.Unauthorized -> {
                _uiState.update {
                    it.copy(
                        statusBannerMessage = it.language.pick(
                            "आपका लॉगिन सत्र समाप्त हो गया है। कृपया पुनः WhatsApp से लॉगिन करें।",
                            "Your session expired. Please sign in again via WhatsApp."
                        )
                    )
                }
                performLogout(callServer = false)
            }
            is SessionVerifyResult.Valid -> {
                if (verify.customers.isNotEmpty()) {
                    _uiState.update { it.copy(samePhoneAccounts = verify.customers) }
                }
                savedCustomer?.let { cust ->
                    FirebasePushManager.syncCustomerPushRegistration(
                        context = appContext,
                        phone10 = savedSession.phone10,
                        customerId = cust.id,
                        customerName = cust.name
                    )
                }
                refreshLedger(savedSession)
            }
            is SessionVerifyResult.NetworkError -> {
                // Keep cached session offline, attempt ledger fetch which also sets offlineBanner cleanly
                refreshLedger(savedSession)
            }
        }
    }

    private fun loadDemoAuthConfig() {
        viewModelScope.launch {
            val cfg = api.fetchDemoAuthConfig()
            _uiState.update { it.copy(demoAuthConfig = cfg) }
        }
    }

    fun refreshAll() {
        viewModelScope.launch {
            _uiState.update { it.copy(isRefreshing = true) }
            refreshPublicData()
            loadDemoAuthConfig()
            _uiState.value.session?.let { refreshLedger(it) }
            _uiState.update { it.copy(isRefreshing = false) }
        }
    }

    private suspend fun refreshPublicData() {
        lastPublicRefreshAtMs = System.currentTimeMillis()
        _uiState.update { it.copy(loadingShop = it.rawProducts.isEmpty()) }
        val profileDef = viewModelScope.async { api.fetchShopProfile() }
        val productsDef = viewModelScope.async { api.fetchInStockProducts() }
        val foldersDef = viewModelScope.async { api.fetchFolders() }

        val profileRes = profileDef.await()
        val productsRes = productsDef.await()
        val foldersRes = foldersDef.await()

        val anySuccess = profileRes.isSuccess || productsRes.isSuccess || foldersRes.isSuccess
        _uiState.update { cur ->
            val nextProfile = profileRes.getOrNull() ?: cur.shopProfile
            val nextProducts = productsRes.getOrNull() ?: cur.rawProducts
            val nextFolders = foldersRes.getOrNull() ?: cur.folders
            cur.copy(
                shopProfile = nextProfile,
                rawProducts = nextProducts,
                folders = nextFolders,
                loadingShop = false,
                offlineBanner = !anySuccess
            )
        }
        if (anySuccess) {
            val st = _uiState.value
            store.saveShopCatalogCache(st.shopProfile, st.rawProducts, st.folders)
        }
    }

    private suspend fun refreshLedger(session: ActiveSession) {
        _uiState.update { it.copy(loadingLedger = it.transactions.isEmpty()) }
        when (val res = api.fetchCustomerLedger(session.customerId, session.phone10, session.nativeSessionToken)) {
            is LedgerFetchResult.Valid -> {
                val accounts = res.samePhoneAccounts.ifEmpty { listOf(res.customer) }
                _uiState.update {
                    it.copy(
                        customer = res.customer,
                        transactions = res.transactions,
                        ledgerMeta = res.ledgerMeta,
                        samePhoneAccounts = accounts,
                        loadingLedger = false,
                        offlineBanner = false
                    )
                }
                store.saveCustomerData(res.customer, accounts, res.transactions, res.ledgerMeta)
                FirebasePushManager.syncCustomerPushRegistration(
                    context = appContext,
                    phone10 = session.phone10,
                    customerId = res.customer.id,
                    customerName = res.customer.name
                )
            }
            is LedgerFetchResult.Unauthorized -> {
                _uiState.update {
                    it.copy(
                        loadingLedger = false,
                        statusBannerMessage = it.language.pick(
                            "आपका लॉगिन सत्र समाप्त हो गया है। कृपया पुनः WhatsApp से लॉगिन करें।",
                            "Your session expired. Please sign in again via WhatsApp."
                        )
                    )
                }
                performLogout(callServer = false)
            }
            is LedgerFetchResult.Mismatch -> {
                _uiState.update {
                    it.copy(
                        loadingLedger = false,
                        statusBannerMessage = it.language.pick(
                            "खाते से जुड़ा नंबर बदल गया है। कृपया पुनः लॉगिन करें।",
                            "The linked mobile number changed. Please sign in again."
                        )
                    )
                }
                performLogout(callServer = false)
            }
            is LedgerFetchResult.NetworkError -> {
                _uiState.update { it.copy(loadingLedger = false, offlineBanner = true) }
            }
        }
    }

    fun setLanguage(lang: AppLanguage) {
        _uiState.update { it.copy(language = lang) }
        viewModelScope.launch { store.saveLanguage(lang) }
    }

    fun enterGuestMode() {
        if (!_uiState.value.catalogEnabled) return
        _uiState.update {
            it.copy(
                guestMode = true,
                activeTab = ActiveTab.CATALOG,
                selectedProductId = null,
                activeModal = null,
                statusBannerMessage = null
            )
        }
        viewModelScope.launch { store.saveGuestMode(true) }
    }

    fun exitGuestModeToLogin() {
        _uiState.update {
            it.copy(
                guestMode = false,
                activeModal = null,
                selectedProductId = null
            )
        }
        viewModelScope.launch { store.saveGuestMode(false) }
    }

    fun setActiveTab(tab: ActiveTab) {
        _uiState.update {
            it.copy(
                activeTab = tab,
                selectedProductId = null
            )
        }
    }

    fun openModal(modal: ActiveModal?) {
        _uiState.update { it.copy(activeModal = modal) }
        if (modal == ActiveModal.NOTIFICATIONS) {
            reloadPushNotifications()
        }
    }

    fun reloadPushNotifications() {
        viewModelScope.launch {
            val latest = store.loadPushNotifications()
            _uiState.update { it.copy(pushNotifications = latest) }
        }
    }

    fun markNotificationRead(id: String) {
        val next = _uiState.value.readNotificationIds + id
        _uiState.update { it.copy(readNotificationIds = next) }
        viewModelScope.launch { store.saveReadNotificationIds(next) }
    }

    fun markAllNotificationsRead() {
        val allIds = _uiState.value.allNotifications.map { it.id }.toSet()
        val next = _uiState.value.readNotificationIds + allIds
        _uiState.update { it.copy(readNotificationIds = next) }
        viewModelScope.launch { store.saveReadNotificationIds(next) }
    }

    fun dismissNotification(id: String) {
        val nextRead = _uiState.value.readNotificationIds + id
        val nextDismissed = _uiState.value.dismissedNotificationIds + id
        _uiState.update {
            it.copy(
                pushNotifications = it.pushNotifications.filterNot { notif -> notif.id == id },
                readNotificationIds = nextRead,
                dismissedNotificationIds = nextDismissed
            )
        }
        viewModelScope.launch {
            store.removePushNotification(id)
            store.saveReadNotificationIds(nextRead)
        }
    }

    fun clearHighlightedTransaction() {
        _uiState.update { it.copy(highlightedTransactionId = null) }
    }

    fun openNotification(item: AppNotification) {
        markNotificationRead(item.id)
        _uiState.update { it.copy(activeModal = null) }

        if (item.productId != null && item.productId > 0L) {
            handleDeepLink(productId = item.productId, tab = "catalog")
            return
        }

        val isProductNotif = item.type.equals("product", ignoreCase = true) ||
            item.tab.equals("catalog", ignoreCase = true)
        if (isProductNotif) {
            val cur = _uiState.value
            val combinedText = "${item.title} ${item.body}".lowercase()
            val matchedProduct = cur.catalogProducts
                .filter { it.name.trim().length >= 3 && combinedText.contains(it.name.trim().lowercase()) }
                .maxByOrNull { it.name.trim().length }
            if (matchedProduct != null && cur.catalogEnabled) {
                viewModelScope.launch {
                    if (!cur.isLoggedIn && !cur.guestMode) {
                        _uiState.update { it.copy(guestMode = true) }
                        store.saveGuestMode(true)
                    }
                    _uiState.update { it.copy(activeTab = ActiveTab.CATALOG, activeModal = null) }
                    selectProduct(matchedProduct)
                }
            } else {
                handleDeepLink(productId = null, tab = "catalog")
            }
            return
        }

        val cur = _uiState.value
        if (!cur.isLoggedIn || cur.isLedgerConcealed) {
            return
        }

        val isNotice = item.type.equals("notice", ignoreCase = true)
        val resolvedTxId: Long? = if (isNotice) {
            null
        } else {
            item.transactionId
                ?: item.id.removePrefix("tx_notif_").takeIf { it != item.id }?.toLongOrNull()
                ?: resolveMatchingTransactionId(item, cur.transactions)
        }

        _uiState.update {
            it.copy(
                activeTab = ActiveTab.LEDGER,
                selectedProductId = null,
                activeModal = null,
                highlightedTransactionId = resolvedTxId,
                highlightTriggerNonce = if (resolvedTxId != null) System.currentTimeMillis() else it.highlightTriggerNonce
            )
        }
        if (cur.transactions.isEmpty()) {
            refreshAll()
        }
    }

    private fun resolveMatchingTransactionId(
        item: AppNotification,
        transactions: List<Transaction>
    ): Long? {
        if (transactions.isEmpty()) return null
        val text = "${item.title} ${item.body}".lowercase()
        val desiredType = when {
            text.contains("जमा") || text.contains("भुगतान") || text.contains("deposit") ||
                text.contains("payment") || text.contains("received") || text.contains("प्राप्त") -> "PAYMENT_DEPOSIT"
            text.contains("वापसी") || text.contains("return") -> "GOODS_RETURNED"
            text.contains("सामान") || text.contains("उधार") || text.contains("बिल") ||
                text.contains("goods") || text.contains("purchase") || text.contains("bill") -> "GOODS_PROVIDED"
            else -> null
        }

        val amountRegex = Regex("(?:₹|rs\\.?|inr)\\s*([0-9,]+(?:\\.[0-9]+)?)", RegexOption.IGNORE_CASE)
        val parsedAmount = amountRegex.find(text)
            ?.groupValues
            ?.getOrNull(1)
            ?.replace(",", "")
            ?.toDoubleOrNull()

        if (desiredType != null && parsedAmount != null) {
            transactions.firstOrNull { tx ->
                FormatUtils.normalizeTransactionType(tx.type) == desiredType &&
                    kotlin.math.abs(tx.totalAmount - parsedAmount) < 0.02
            }?.let { return it.id }
        }
        if (parsedAmount != null) {
            transactions.firstOrNull { tx ->
                kotlin.math.abs(tx.totalAmount - parsedAmount) < 0.02
            }?.let { return it.id }
        }
        if (desiredType != null) {
            transactions.firstOrNull { tx ->
                FormatUtils.normalizeTransactionType(tx.type) == desiredType
            }?.let { return it.id }
        }
        return transactions.firstOrNull()?.id
    }

    fun clearAllNotifications() {
        val allIds = _uiState.value.allNotifications.map { it.id }.toSet()
        val nextRead = _uiState.value.readNotificationIds + allIds
        val nextDismissed = _uiState.value.dismissedNotificationIds + allIds
        _uiState.update {
            it.copy(
                pushNotifications = emptyList(),
                readNotificationIds = nextRead,
                dismissedNotificationIds = nextDismissed
            )
        }
        viewModelScope.launch {
            store.clearAllPushNotifications()
            store.saveReadNotificationIds(nextRead)
            store.saveDismissedNotificationIds(nextDismissed)
        }
    }

    fun recordTappedPushNotification(
        id: String,
        title: String,
        body: String,
        imageUrl: String?,
        productId: Long?,
        tab: String?
    ) {
        if (title.isBlank() && body.isBlank()) return
        val notif = AppNotification(
            id = id,
            title = title.ifBlank { _uiState.value.language.pick("${FormatUtils.DEFAULT_BRAND_NAME} सूचना", "${FormatUtils.DEFAULT_BRAND_NAME} Alert") },
            body = body,
            timestampMs = System.currentTimeMillis(),
            type = if (productId != null) "product" else (tab ?: "ledger"),
            productId = productId,
            tab = tab,
            imageUrl = imageUrl
        )
        viewModelScope.launch {
            store.appendPushNotification(notif)
        }
    }

    fun dismissStatusBanner() {
        _uiState.update { it.copy(statusBannerMessage = null) }
    }

    fun selectProduct(product: Product) {
        val updatedRecent = (listOf(product.id) + _uiState.value.recentlyViewedIds.filter { it != product.id }).take(10)
        _uiState.update {
            it.copy(
                selectedProductId = product.id,
                recentlyViewedIds = updatedRecent
            )
        }
        viewModelScope.launch {
            store.saveRecentlyViewed(updatedRecent)
            val detailed = api.fetchProductById(product.id).getOrNull()
            if (detailed != null && detailed.id == product.id) {
                _uiState.update { st ->
                    var changed = false
                    val updatedList = st.rawProducts.map { item ->
                        if (item.id == detailed.id) {
                            val existingImgs = FormatUtils.parseProductImages(item)
                            val freshImgs = FormatUtils.parseProductImages(detailed)
                            val keepExistingImages = freshImgs.isEmpty() || existingImgs.size > freshImgs.size
                            val merged = detailed.copy(
                                name = detailed.name.ifBlank { item.name },
                                imageUri = if (keepExistingImages) item.imageUri else (detailed.imageUri?.takeIf { it.isNotBlank() } ?: item.imageUri),
                                imageUrl = if (keepExistingImages) item.imageUrl else (detailed.imageUrl?.takeIf { it.isNotBlank() } ?: item.imageUrl),
                                imageUris = if (keepExistingImages) item.imageUris else (detailed.imageUris ?: item.imageUris),
                                images = if (keepExistingImages) item.images else (detailed.images ?: item.images),
                                imageUrls = if (keepExistingImages) item.imageUrls else (detailed.imageUrls ?: item.imageUrls)
                            )
                            if (merged != item) {
                                changed = true
                            }
                            merged
                        } else item
                    }
                    if (changed) st.copy(rawProducts = updatedList) else st
                }
            }
        }
    }

    fun closeProductDetail() {
        _uiState.update { it.copy(selectedProductId = null) }
    }

    fun handlePromoBannerClick() {
        val profile = _uiState.value.shopProfile ?: return
        val linkedId = profile.promoLinkedProductId?.toString()?.trim('"')?.toLongOrNull()
        val search = profile.promoTargetSearch?.trim().orEmpty()
        if (linkedId != null) {
            val match = _uiState.value.catalogProducts.firstOrNull { it.id == linkedId }
            if (match != null) {
                _uiState.update { it.copy(activeTab = ActiveTab.CATALOG) }
                selectProduct(match)
                return
            }
        }
        if (search.isNotEmpty()) {
            _uiState.update {
                it.copy(
                    activeTab = ActiveTab.CATALOG,
                    selectedProductId = null,
                    catalogSearch = search,
                    selectedCategory = ALL_CATEGORY_KEY,
                    selectedMetal = ALL_METAL_KEY
                )
            }
        }
    }

    fun setCatalogSearch(q: String) {
        _uiState.update { it.copy(catalogSearch = q) }
    }

    fun setSelectedCategory(cat: String) {
        _uiState.update { it.copy(selectedCategory = cat) }
    }

    fun setSelectedMetal(metal: String) {
        _uiState.update { current ->
            val nextCategory = if (current.selectedCategory == ALL_CATEGORY_KEY) {
                ALL_CATEGORY_KEY
            } else {
                val targetMetalKey = if (metal == ALL_METAL_KEY) {
                    ALL_METAL_KEY
                } else {
                    BilingualCatalog.canonicalMainCategoryKey(metal)
                }
                val currentCatKey = BilingualCatalog.canonicalFilterKey(current.selectedCategory)
                val catStillExists = current.catalogProducts.any { product ->
                    val matchesMetal = targetMetalKey == ALL_METAL_KEY ||
                        BilingualCatalog.canonicalMainCategoryKey(product.metalType) == targetMetalKey
                    matchesMetal && BilingualCatalog.canonicalFilterKey(product.category) == currentCatKey
                }
                if (catStillExists) current.selectedCategory else ALL_CATEGORY_KEY
            }
            current.copy(selectedMetal = metal, selectedCategory = nextCategory)
        }
    }

    fun setCatalogSort(sort: CatalogSortOption) {
        _uiState.update { it.copy(catalogSort = sort) }
    }

    fun setFavoritesOnly(only: Boolean) {
        _uiState.update { it.copy(favoritesOnly = only) }
    }

    fun shuffleCatalog() {
        _uiState.update {
            it.copy(
                catalogSort = CatalogSortOption.FEATURED,
                catalogSeed = it.catalogSeed + 137
            )
        }
    }

    fun resetCatalogFilters() {
        _uiState.update {
            it.copy(
                catalogSearch = "",
                selectedCategory = ALL_CATEGORY_KEY,
                selectedMetal = ALL_METAL_KEY,
                favoritesOnly = false
            )
        }
    }

    fun toggleFavorite(productId: Long) {
        val next = _uiState.value.favoriteIds.toMutableSet()
        if (!next.add(productId)) next.remove(productId)
        _uiState.update { it.copy(favoriteIds = next) }
        viewModelScope.launch { store.saveFavorites(next) }
    }

    fun clearRecentlyViewed() {
        _uiState.update { it.copy(recentlyViewedIds = emptyList()) }
        viewModelScope.launch { store.saveRecentlyViewed(emptyList()) }
    }

    // --- WhatsApp 1-Tap Auth ---

    fun startWhatsAppLogin() {
        cancelWhatsAppJobs()
        _uiState.update {
            it.copy(
                whatsAppLogin = WhatsAppLoginState(
                    open = true,
                    status = WhatsAppLoginStatus.STARTING
                )
            )
        }
        viewModelScope.launch {
            val res = api.startWhatsAppLogin(_uiState.value.language)
            res.onSuccess { start ->
                if (!start.configured || start.sessionId.isNullOrBlank() || start.pollToken.isNullOrBlank()) {
                    _uiState.update {
                        it.copy(
                            whatsAppLogin = WhatsAppLoginState(
                                open = true,
                                status = WhatsAppLoginStatus.UNCONFIGURED
                            )
                        )
                    }
                    return@onSuccess
                }
                val secs = (((start.expiresAt ?: (System.currentTimeMillis() + 300_000L)) - System.currentTimeMillis()) / 1000L)
                    .toInt().coerceAtLeast(0)
                _uiState.update {
                    it.copy(
                        whatsAppLogin = WhatsAppLoginState(
                            open = true,
                            status = WhatsAppLoginStatus.PENDING,
                            session = start,
                            secondsLeft = secs
                        )
                    )
                }
                startWhatsAppPolling(start)
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        whatsAppLogin = WhatsAppLoginState(
                            open = true,
                            status = WhatsAppLoginStatus.ERROR,
                            errorMessage = err.message ?: it.language.pick(
                                "WhatsApp लॉगिन शुरू करने में समस्या आई। कृपया पुनः प्रयास करें।",
                                "Could not start WhatsApp login. Please try again."
                            )
                        )
                    )
                }
            }
        }
    }

    private fun startWhatsAppPolling(start: WhatsAppStartResponse) {
        val sessionId = start.sessionId ?: return
        val pollToken = start.pollToken ?: return
        val expiresAt = start.expiresAt ?: (System.currentTimeMillis() + 300_000L)

        waCountdownJob = viewModelScope.launch {
            while (isActive) {
                val secs = ((expiresAt - System.currentTimeMillis()) / 1000L).toInt().coerceAtLeast(0)
                _uiState.update { st ->
                    if (st.whatsAppLogin.status != WhatsAppLoginStatus.PENDING) st
                    else if (secs <= 0) st.copy(whatsAppLogin = st.whatsAppLogin.copy(status = WhatsAppLoginStatus.EXPIRED, secondsLeft = 0))
                    else st.copy(whatsAppLogin = st.whatsAppLogin.copy(secondsLeft = secs))
                }
                if (secs <= 0) {
                    waPollJob?.cancel()
                    break
                }
                delay(1000L)
            }
        }

        waPollJob = viewModelScope.launch {
            while (isActive) {
                delay(2000L)
                pollWhatsAppOnce(sessionId, pollToken)
            }
        }
    }

    fun checkWhatsAppStatusNow() {
        val start = _uiState.value.whatsAppLogin.session ?: return
        val sessionId = start.sessionId ?: return
        val pollToken = start.pollToken ?: return
        viewModelScope.launch { pollWhatsAppOnce(sessionId, pollToken) }
    }

    private suspend fun pollWhatsAppOnce(sessionId: String, pollToken: String) {
        val currentWa = _uiState.value.whatsAppLogin
        if (currentWa.status != WhatsAppLoginStatus.PENDING || currentWa.session?.sessionId != sessionId) return
        if (!waPollInFlight.compareAndSet(false, true)) return
        try {
            val statusRes = api.checkWhatsAppLoginStatus(sessionId, pollToken)
            val afterWa = _uiState.value.whatsAppLogin
            if (afterWa.status != WhatsAppLoginStatus.PENDING || afterWa.session?.sessionId != sessionId) return
            when (statusRes.status) {
                "expired" -> {
                    cancelWhatsAppPollingJobs()
                    _uiState.update {
                        it.copy(whatsAppLogin = it.whatsAppLogin.copy(status = WhatsAppLoginStatus.EXPIRED, secondsLeft = 0))
                    }
                }
                "verified" -> {
                    _uiState.update {
                        it.copy(whatsAppLogin = it.whatsAppLogin.copy(status = WhatsAppLoginStatus.VERIFYING))
                    }
                    cancelWhatsAppPollingJobs()
                    waConsumeJob?.cancel()
                    waConsumeJob = viewModelScope.launch {
                        consumeVerifiedWhatsApp(sessionId, pollToken)
                    }
                }
            }
        } finally {
            waPollInFlight.set(false)
        }
    }

    private suspend fun consumeVerifiedWhatsApp(sessionId: String, pollToken: String) {
        val res = api.consumeWhatsAppLogin(
            sessionId = sessionId,
            pollToken = pollToken,
            existingSessionToken = _uiState.value.session?.nativeSessionToken,
            lang = _uiState.value.language
        )
        res.onSuccess { consumed ->
            handleLoginConsumeSuccess(
                phone10 = FormatUtils.normalizePhone10(consumed.phone10),
                customers = consumed.customers,
                token = consumed.nativeSessionToken.orEmpty()
            )
        }.onFailure { err ->
            _uiState.update {
                it.copy(
                    whatsAppLogin = it.whatsAppLogin.copy(
                        status = WhatsAppLoginStatus.ERROR,
                        errorMessage = err.message ?: it.language.pick(
                            "WhatsApp सत्यापन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।",
                            "Could not complete WhatsApp verification. Please try again."
                        )
                    )
                )
            }
        }
    }

    fun loginWithDemoAccount(pin: String = "") {
        viewModelScope.launch {
            _uiState.update { it.copy(demoLoading = true, demoError = "") }
            try {
                val res = api.loginAsDemoReviewer(pin, _uiState.value.language)
                res.onSuccess { consumed ->
                    val token = consumed.nativeSessionToken.orEmpty()
                    val phone10 = FormatUtils.normalizePhone10(consumed.phone10).ifEmpty { "0000000000" }
                    val customers = consumed.customers
                    _uiState.update { it.copy(demoLoading = false) }
                    if (token.isBlank() || customers.isEmpty()) {
                        _uiState.update {
                            it.copy(
                                demoError = it.language.pick(
                                    "डेमो खाते की जानकारी सर्वर से प्राप्त नहीं हुई। कृपया पुनः प्रयास करें।",
                                    "Demo account data was not returned by server. Please try again."
                                )
                            )
                        }
                        return@onSuccess
                    }
                    completeCustomerLogin(
                        customer = customers.first(),
                        allMatches = customers,
                        phone10 = phone10,
                        sessionToken = token
                    )
                }.onFailure { err ->
                    _uiState.update {
                        it.copy(
                            demoLoading = false,
                            demoError = err.message ?: it.language.pick(
                                "डेमो लॉगिन विफल रहा। कृपया इंटरनेट जाँचकर पुनः प्रयास करें।",
                                "Demo login failed. Please check your connection and try again."
                            )
                        )
                    }
                }
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(
                        demoLoading = false,
                        demoError = e.message ?: it.language.pick(
                            "डेमो लॉगिन में तकनीकी त्रुटि आई। कृपया पुनः प्रयास करें।",
                            "An unexpected error occurred during demo login."
                        )
                    )
                }
            }
        }
    }

    private fun handleLoginConsumeSuccess(
        phone10: String,
        customers: List<Customer>,
        token: String
    ) {
        val lang = _uiState.value.language
        val shopPhone = _uiState.value.shopProfile?.phone ?: "+91 78799 97777"
        if (customers.isEmpty()) {
            _uiState.update {
                it.copy(
                    whatsAppLogin = it.whatsAppLogin.copy(
                        open = true,
                        status = WhatsAppLoginStatus.ERROR,
                        errorMessage = lang.pick(
                            "आपका नंबर (${FormatUtils.formatPhoneDisplay(phone10)}) किसी खाते से जुड़ा नहीं है। कृपया दुकानदार ($shopPhone) से संपर्क करें।",
                            "Your number (${FormatUtils.formatPhoneDisplay(phone10)}) is not linked to any account. Please contact the shop ($shopPhone)."
                        )
                    )
                )
            }
            return
        }
        if (token.isBlank()) {
            _uiState.update {
                it.copy(
                    whatsAppLogin = it.whatsAppLogin.copy(
                        open = true,
                        status = WhatsAppLoginStatus.ERROR,
                        errorMessage = lang.pick(
                            "सुरक्षित सत्र टोकन सर्वर से प्राप्त नहीं हुआ। कृपया पुनः प्रयास करें।",
                            "Session token was not returned by server. Please try again."
                        )
                    )
                )
            }
            return
        }

        closeWhatsAppModal()
        if (customers.size > 1) {
            _uiState.update {
                it.copy(
                    pendingAccountPicker = phone10 to customers,
                    pendingSessionToken = token
                )
            }
        } else {
            completeCustomerLogin(customers.first(), customers, phone10, token)
        }
    }

    fun pickPendingCustomer(customer: Customer) {
        val picker = _uiState.value.pendingAccountPicker ?: return
        val token = _uiState.value.pendingSessionToken.orEmpty()
        _uiState.update { it.copy(pendingAccountPicker = null, pendingSessionToken = null) }
        completeCustomerLogin(customer, picker.second, picker.first, token)
    }

    fun dismissPendingCustomerPicker() {
        _uiState.update { it.copy(pendingAccountPicker = null, pendingSessionToken = null) }
    }

    private fun completeCustomerLogin(
        customer: Customer,
        allMatches: List<Customer>,
        phone10: String,
        sessionToken: String
    ) {
        val newSession = ActiveSession(
            customerId = customer.id,
            phone10 = phone10,
            nativeSessionToken = sessionToken
        )
        _uiState.update {
            it.copy(
                guestMode = false,
                session = newSession,
                customer = customer,
                samePhoneAccounts = allMatches,
                activeTab = ActiveTab.LEDGER,
                selectedProductId = null,
                activeModal = null,
                statusBannerMessage = null,
                demoError = ""
            )
        }
        FirebasePushManager.syncCustomerPushRegistration(
            context = appContext,
            phone10 = phone10,
            customerId = customer.id,
            customerName = customer.name
        )
        viewModelScope.launch {
            store.saveGuestMode(false)
            store.saveSession(newSession)
            store.saveCustomerData(customer, allMatches, emptyList(), null)
            api.recordCustomerLogin(
                customerName = customer.name,
                phone10 = phone10,
                address = customer.address.orEmpty(),
                sessionToken = sessionToken
            )
            // Refresh accounts list on same phone in parallel with ledger fetch
            val accountsDef = async { api.fetchCustomerAccounts(phone10, sessionToken) }
            refreshLedger(newSession)
            val fetchedAccounts = accountsDef.await().getOrNull().orEmpty()
            if (fetchedAccounts.size > _uiState.value.samePhoneAccounts.size) {
                _uiState.update { it.copy(samePhoneAccounts = fetchedAccounts) }
            }
        }
    }

    fun switchLinkedCustomer(customer: Customer) {
        val currentSession = _uiState.value.session ?: return
        val updated = currentSession.copy(customerId = customer.id)
        val sameAccounts = _uiState.value.samePhoneAccounts
        _uiState.update {
            it.copy(
                session = updated,
                customer = customer,
                transactions = emptyList(),
                ledgerMeta = null,
                loadingLedger = true,
                activeModal = null
            )
        }
        FirebasePushManager.syncCustomerPushRegistration(
            context = appContext,
            phone10 = updated.phone10,
            customerId = customer.id,
            customerName = customer.name
        )
        viewModelScope.launch {
            store.saveSession(updated)
            store.saveCustomerData(customer, sameAccounts, emptyList(), null)
            refreshLedger(updated)
        }
    }

    fun handleDeepLink(productId: Long?, tab: String?) {
        if (productId != null && productId > 0L) {
            viewModelScope.launch {
                val cur = _uiState.value
                if (!cur.catalogEnabled) return@launch
                if (!cur.isLoggedIn && !cur.guestMode) {
                    _uiState.update { it.copy(guestMode = true) }
                    store.saveGuestMode(true)
                }
                _uiState.update { it.copy(activeTab = ActiveTab.CATALOG, activeModal = null) }

                val existing = _uiState.value.catalogProducts.firstOrNull { it.id == productId }
                if (existing != null) {
                    selectProduct(existing)
                    return@launch
                }

                val fetched = api.fetchProductById(productId).getOrNull()
                if (fetched != null && !FormatUtils.isPaymentQrProduct(fetched, _uiState.value.shopProfile)) {
                    _uiState.update { st ->
                        val merged = if (st.rawProducts.any { it.id == fetched.id }) {
                            st.rawProducts
                        } else {
                            listOf(fetched) + st.rawProducts
                        }
                        st.copy(rawProducts = merged)
                    }
                    selectProduct(fetched)
                }
            }
            return
        }

        when (tab?.trim()?.lowercase()) {
            "ledger" -> {
                val cur = _uiState.value
                if (cur.isLoggedIn && !cur.isLedgerConcealed) {
                    _uiState.update {
                        it.copy(
                            activeTab = ActiveTab.LEDGER,
                            selectedProductId = null,
                            activeModal = null
                        )
                    }
                    refreshAll()
                }
            }
            "catalog" -> {
                viewModelScope.launch {
                    val cur = _uiState.value
                    if (!cur.catalogEnabled) return@launch
                    if (!cur.isLoggedIn && !cur.guestMode) {
                        _uiState.update { it.copy(guestMode = true) }
                        store.saveGuestMode(true)
                    }
                    _uiState.update {
                        it.copy(
                            activeTab = ActiveTab.CATALOG,
                            selectedProductId = null,
                            activeModal = null
                        )
                    }
                }
            }
        }
    }

    fun closeWhatsAppModal() {
        cancelWhatsAppJobs()
        _uiState.update { it.copy(whatsAppLogin = WhatsAppLoginState()) }
    }

    private fun cancelWhatsAppPollingJobs() {
        waPollJob?.cancel()
        waCountdownJob?.cancel()
        waPollJob = null
        waCountdownJob = null
    }

    private fun cancelWhatsAppJobs() {
        cancelWhatsAppPollingJobs()
        waConsumeJob?.cancel()
        waConsumeJob = null
    }

    // --- Security & Privacy Controls ---

    fun setBiometricLockEnabled(enabled: Boolean) {
        _uiState.update { it.copy(biometricLockEnabled = enabled) }
        viewModelScope.launch { store.saveBiometricLockEnabled(enabled) }
    }

    fun lockAppNow() {
        if (_uiState.value.biometricLockEnabled && _uiState.value.isLoggedIn) {
            _uiState.update { it.copy(isAppLocked = true, activeModal = null) }
        }
    }

    fun unlockApp() {
        _uiState.update { it.copy(isAppLocked = false) }
    }

    fun setLedgerHiddenEnabled(hidden: Boolean) {
        _uiState.update {
            it.copy(
                ledgerHiddenEnabled = hidden,
                ledgerTempUnlocked = false,
                activeTab = if (hidden) ActiveTab.CATALOG else it.activeTab
            )
        }
        viewModelScope.launch { store.saveLedgerHiddenEnabled(hidden) }
    }

    fun unlockHiddenLedgerAndOpen() {
        _uiState.update {
            it.copy(
                ledgerTempUnlocked = true,
                activeTab = ActiveTab.LEDGER,
                selectedProductId = null,
                activeModal = null
            )
        }
    }

    fun handleReturnedFromBackground() {
        _uiState.update { cur ->
            if (!cur.isLoggedIn) return@update cur
            val shouldLock = cur.biometricLockEnabled
            val shouldRehideLedger = cur.ledgerHiddenEnabled && cur.ledgerTempUnlocked
            if (!shouldLock && !shouldRehideLedger) return@update cur
            cur.copy(
                isAppLocked = if (shouldLock) true else cur.isAppLocked,
                ledgerTempUnlocked = if (shouldRehideLedger) false else cur.ledgerTempUnlocked,
                activeTab = if (shouldRehideLedger && cur.catalogEnabled) ActiveTab.CATALOG else cur.activeTab,
                activeModal = null
            )
        }
        val now = System.currentTimeMillis()
        if (now - lastPublicRefreshAtMs >= 5_000L) {
            viewModelScope.launch {
                refreshPublicData()
            }
        }
    }

    fun performLogout(callServer: Boolean = true) {
        cancelWhatsAppJobs()
        val currentSession = _uiState.value.session
        val token = currentSession?.nativeSessionToken
        val phone10 = currentSession?.phone10.orEmpty()
        if (phone10.isNotBlank()) {
            FirebasePushManager.unsubscribeCustomerTopic(appContext, phone10)
        }
        _uiState.update {
            it.copy(
                session = null,
                customer = null,
                samePhoneAccounts = emptyList(),
                transactions = emptyList(),
                ledgerMeta = null,
                guestMode = false,
                activeModal = null,
                selectedProductId = null,
                biometricLockEnabled = false,
                isAppLocked = false,
                ledgerHiddenEnabled = false,
                ledgerTempUnlocked = false,
                pendingAccountPicker = null,
                pendingSessionToken = null,
                whatsAppLogin = WhatsAppLoginState(),
                demoLoading = false,
                demoError = "",
                statusBannerMessage = if (callServer) null else it.statusBannerMessage,
                pushNotifications = emptyList(),
                readNotificationIds = emptySet(),
                dismissedNotificationIds = emptySet(),
                recentlyViewedIds = emptyList()
            )
        }
        viewModelScope.launch {
            if (callServer) api.logoutCustomerSession(token)
            store.clearSessionAndCustomer()
            store.saveGuestMode(false)
        }
    }

    override fun onCleared() {
        cancelWhatsAppJobs()
        super.onCleared()
    }
}
