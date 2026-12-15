package com.shreebartan.ranjhi.app.data.local

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.shreebartan.ranjhi.app.data.model.ActiveSession
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.AppNotification
import com.shreebartan.ranjhi.app.data.model.Customer
import com.shreebartan.ranjhi.app.data.model.Folder
import com.shreebartan.ranjhi.app.data.model.LedgerWindowMeta
import com.shreebartan.ranjhi.app.data.model.Product
import com.shreebartan.ranjhi.app.data.model.ShopProfile
import com.shreebartan.ranjhi.app.data.model.Transaction
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

private val Context.sbbDataStore by preferencesDataStore(name = "sbb_preferences_v1")

data class PersistedSnapshot(
    val language: AppLanguage = AppLanguage.HI,
    val guestMode: Boolean = false,
    val session: ActiveSession? = null,
    val customer: Customer? = null,
    val samePhoneAccounts: List<Customer> = emptyList(),
    val transactions: List<Transaction> = emptyList(),
    val ledgerMeta: LedgerWindowMeta? = null,
    val shopProfile: ShopProfile? = null,
    val products: List<Product> = emptyList(),
    val folders: List<Folder> = emptyList(),
    val favoriteIds: Set<Long> = emptySet(),
    val recentlyViewedIds: List<Long> = emptyList(),
    val biometricLockEnabled: Boolean = false,
    val ledgerHiddenEnabled: Boolean = false,
    val pushNotifications: List<AppNotification> = emptyList(),
    val readNotificationIds: Set<String> = emptySet(),
    val dismissedNotificationIds: Set<String> = emptySet()
)

class SbbPreferencesStore(private val context: Context) {

    private val json = Json {
        ignoreUnknownKeys = true
        coerceInputValues = true
    }

    private companion object {
        val KEY_LANG = stringPreferencesKey("language")
        val KEY_GUEST_MODE = booleanPreferencesKey("guest_mode")
        val KEY_SESSION = stringPreferencesKey("active_session")
        val KEY_CUSTOMER = stringPreferencesKey("cached_customer")
        val KEY_SAME_PHONE_ACCOUNTS = stringPreferencesKey("cached_same_phone_accounts")
        val KEY_TRANSACTIONS = stringPreferencesKey("cached_transactions")
        val KEY_LEDGER_META = stringPreferencesKey("cached_ledger_meta")
        val KEY_SHOP_PROFILE = stringPreferencesKey("cached_shop_profile")
        val KEY_PRODUCTS = stringPreferencesKey("cached_products")
        val KEY_FOLDERS = stringPreferencesKey("cached_folders")
        val KEY_FAVORITES = stringPreferencesKey("favorite_ids")
        val KEY_RECENTLY_VIEWED = stringPreferencesKey("recently_viewed_ids")
        val KEY_BIOMETRIC_ENABLED = booleanPreferencesKey("biometric_lock_enabled")
        val KEY_LEDGER_HIDDEN = booleanPreferencesKey("ledger_hidden_enabled")
        val KEY_PUSH_NOTIFICATIONS = stringPreferencesKey("push_notifications")
        val KEY_READ_NOTIFICATION_IDS = stringPreferencesKey("read_notification_ids")
        val KEY_DISMISSED_NOTIFICATION_IDS = stringPreferencesKey("dismissed_notification_ids")
    }

    suspend fun loadSnapshot(): PersistedSnapshot {
        val prefs = context.sbbDataStore.data.first()
        val lang = if (prefs[KEY_LANG] == "en") AppLanguage.EN else AppLanguage.HI
        return PersistedSnapshot(
            language = lang,
            guestMode = prefs[KEY_GUEST_MODE] ?: false,
            session = decodeOrNull(prefs[KEY_SESSION]),
            customer = decodeOrNull(prefs[KEY_CUSTOMER]),
            samePhoneAccounts = decodeOrNull<List<Customer>>(prefs[KEY_SAME_PHONE_ACCOUNTS]) ?: emptyList(),
            transactions = decodeOrNull<List<Transaction>>(prefs[KEY_TRANSACTIONS]) ?: emptyList(),
            ledgerMeta = decodeOrNull(prefs[KEY_LEDGER_META]),
            shopProfile = decodeOrNull(prefs[KEY_SHOP_PROFILE]),
            products = decodeOrNull<List<Product>>(prefs[KEY_PRODUCTS]) ?: emptyList(),
            folders = decodeOrNull<List<Folder>>(prefs[KEY_FOLDERS]) ?: emptyList(),
            favoriteIds = (decodeOrNull<List<Long>>(prefs[KEY_FAVORITES]) ?: emptyList()).toSet(),
            recentlyViewedIds = decodeOrNull<List<Long>>(prefs[KEY_RECENTLY_VIEWED]) ?: emptyList(),
            biometricLockEnabled = prefs[KEY_BIOMETRIC_ENABLED] ?: false,
            ledgerHiddenEnabled = prefs[KEY_LEDGER_HIDDEN] ?: false,
            pushNotifications = decodeOrNull<List<AppNotification>>(prefs[KEY_PUSH_NOTIFICATIONS]) ?: emptyList(),
            readNotificationIds = (decodeOrNull<List<String>>(prefs[KEY_READ_NOTIFICATION_IDS]) ?: emptyList()).toSet(),
            dismissedNotificationIds = (decodeOrNull<List<String>>(prefs[KEY_DISMISSED_NOTIFICATION_IDS]) ?: emptyList()).toSet()
        )
    }

    fun observePushNotifications(): Flow<List<AppNotification>> {
        return context.sbbDataStore.data
            .map { prefs -> decodeOrNull<List<AppNotification>>(prefs[KEY_PUSH_NOTIFICATIONS]) ?: emptyList() }
            .distinctUntilChanged()
    }

    suspend fun loadPushNotifications(): List<AppNotification> {
        val prefs = context.sbbDataStore.data.first()
        return decodeOrNull<List<AppNotification>>(prefs[KEY_PUSH_NOTIFICATIONS]) ?: emptyList()
    }

    suspend fun appendPushNotification(notification: AppNotification) {
        context.sbbDataStore.edit { prefs ->
            val current = decodeOrNull<List<AppNotification>>(prefs[KEY_PUSH_NOTIFICATIONS]) ?: emptyList()
            val updated = (listOf(notification) + current.filter { it.id != notification.id }).take(30)
            prefs[KEY_PUSH_NOTIFICATIONS] = json.encodeToString(updated)
            val dismissed = (decodeOrNull<List<String>>(prefs[KEY_DISMISSED_NOTIFICATION_IDS]) ?: emptyList())
                .filterNot { it == notification.id }
            prefs[KEY_DISMISSED_NOTIFICATION_IDS] = json.encodeToString(dismissed)
        }
    }

    suspend fun removePushNotification(id: String) {
        context.sbbDataStore.edit { prefs ->
            val current = decodeOrNull<List<AppNotification>>(prefs[KEY_PUSH_NOTIFICATIONS]) ?: emptyList()
            val updated = current.filterNot { it.id == id }
            if (updated.isEmpty()) {
                prefs.remove(KEY_PUSH_NOTIFICATIONS)
            } else {
                prefs[KEY_PUSH_NOTIFICATIONS] = json.encodeToString(updated)
            }
            val dismissed = ((decodeOrNull<List<String>>(prefs[KEY_DISMISSED_NOTIFICATION_IDS]) ?: emptyList()) + id)
                .distinct()
                .takeLast(150)
            prefs[KEY_DISMISSED_NOTIFICATION_IDS] = json.encodeToString(dismissed)
        }
    }

    suspend fun clearAllPushNotifications() {
        context.sbbDataStore.edit { prefs ->
            prefs.remove(KEY_PUSH_NOTIFICATIONS)
        }
    }

    suspend fun saveReadNotificationIds(ids: Set<String>) {
        context.sbbDataStore.edit { prefs ->
            prefs[KEY_READ_NOTIFICATION_IDS] = json.encodeToString(ids.toList().takeLast(120))
        }
    }

    suspend fun saveDismissedNotificationIds(ids: Set<String>) {
        context.sbbDataStore.edit { prefs ->
            prefs[KEY_DISMISSED_NOTIFICATION_IDS] = json.encodeToString(ids.toList().takeLast(150))
        }
    }

    suspend fun saveLanguage(lang: AppLanguage) {
        context.sbbDataStore.edit { it[KEY_LANG] = lang.code }
    }

    suspend fun saveGuestMode(enabled: Boolean) {
        context.sbbDataStore.edit { it[KEY_GUEST_MODE] = enabled }
    }

    suspend fun saveSession(session: ActiveSession?) {
        context.sbbDataStore.edit { prefs ->
            if (session == null) prefs.remove(KEY_SESSION)
            else prefs[KEY_SESSION] = json.encodeToString(session)
        }
    }

    suspend fun saveCustomerData(
        customer: Customer?,
        samePhoneAccounts: List<Customer>,
        transactions: List<Transaction>,
        ledgerMeta: LedgerWindowMeta?
    ) {
        context.sbbDataStore.edit { prefs ->
            if (customer == null) prefs.remove(KEY_CUSTOMER)
            else prefs[KEY_CUSTOMER] = json.encodeToString(customer)

            prefs[KEY_SAME_PHONE_ACCOUNTS] = json.encodeToString(samePhoneAccounts)
            prefs[KEY_TRANSACTIONS] = json.encodeToString(transactions)

            if (ledgerMeta == null) prefs.remove(KEY_LEDGER_META)
            else prefs[KEY_LEDGER_META] = json.encodeToString(ledgerMeta)
        }
    }

    suspend fun saveShopCatalogCache(
        shopProfile: ShopProfile?,
        products: List<Product>,
        folders: List<Folder>
    ) {
        context.sbbDataStore.edit { prefs ->
            if (shopProfile != null) prefs[KEY_SHOP_PROFILE] = json.encodeToString(shopProfile)
            prefs[KEY_PRODUCTS] = json.encodeToString(products)
            prefs[KEY_FOLDERS] = json.encodeToString(folders)
        }
    }

    suspend fun saveFavorites(ids: Set<Long>) {
        context.sbbDataStore.edit { it[KEY_FAVORITES] = json.encodeToString(ids.toList()) }
    }

    suspend fun saveRecentlyViewed(ids: List<Long>) {
        context.sbbDataStore.edit { it[KEY_RECENTLY_VIEWED] = json.encodeToString(ids) }
    }

    suspend fun saveBiometricLockEnabled(enabled: Boolean) {
        context.sbbDataStore.edit { it[KEY_BIOMETRIC_ENABLED] = enabled }
    }

    suspend fun saveLedgerHiddenEnabled(enabled: Boolean) {
        context.sbbDataStore.edit { it[KEY_LEDGER_HIDDEN] = enabled }
    }

    suspend fun clearSessionAndCustomer() {
        context.sbbDataStore.edit { prefs ->
            prefs.remove(KEY_SESSION)
            prefs.remove(KEY_CUSTOMER)
            prefs.remove(KEY_SAME_PHONE_ACCOUNTS)
            prefs.remove(KEY_TRANSACTIONS)
            prefs.remove(KEY_LEDGER_META)
            prefs.remove(KEY_PUSH_NOTIFICATIONS)
            prefs.remove(KEY_READ_NOTIFICATION_IDS)
            prefs.remove(KEY_DISMISSED_NOTIFICATION_IDS)
            prefs.remove(KEY_RECENTLY_VIEWED)
            prefs[KEY_BIOMETRIC_ENABLED] = false
            prefs[KEY_LEDGER_HIDDEN] = false
        }
    }

    private inline fun <reified T> decodeOrNull(raw: String?): T? {
        if (raw.isNullOrBlank()) return null
        return runCatching { json.decodeFromString<T>(raw) }.getOrNull()
    }
}
