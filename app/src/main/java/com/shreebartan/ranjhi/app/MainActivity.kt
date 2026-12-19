package com.shreebartan.ranjhi.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color as AndroidColor
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandHorizontally
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkHorizontally
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AccountCircle
import androidx.compose.material.icons.outlined.LocalMall
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.ReceiptLong
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import com.shreebartan.ranjhi.app.push.FirebasePushManager
import com.shreebartan.ranjhi.app.ui.components.BrandNameText
import com.shreebartan.ranjhi.app.ui.components.SbbImageLoaderConfig
import com.shreebartan.ranjhi.app.ui.screens.AboutAppDialog
import com.shreebartan.ranjhi.app.ui.screens.AccountSettingsDialog
import com.shreebartan.ranjhi.app.ui.screens.BiometricLockScreen
import com.shreebartan.ranjhi.app.ui.screens.CatalogTab
import com.shreebartan.ranjhi.app.ui.screens.GuestMenuDialog
import com.shreebartan.ranjhi.app.ui.screens.LedgerTab
import com.shreebartan.ranjhi.app.ui.screens.LoginScreen
import com.shreebartan.ranjhi.app.ui.screens.NotificationsFloatingDropdown
import com.shreebartan.ranjhi.app.ui.screens.ProductDetailScreen
import com.shreebartan.ranjhi.app.ui.screens.ShopContactDialog
import com.shreebartan.ranjhi.app.ui.theme.SbbColors
import com.shreebartan.ranjhi.app.ui.theme.ShreeBartanTheme
import com.shreebartan.ranjhi.app.ui.util.BiometricHelper
import com.shreebartan.ranjhi.app.ui.util.IntentUtils
import com.shreebartan.ranjhi.app.ui.viewmodel.ActiveModal
import com.shreebartan.ranjhi.app.ui.viewmodel.ActiveTab
import com.shreebartan.ranjhi.app.ui.viewmodel.AppUiState
import com.shreebartan.ranjhi.app.ui.viewmodel.AppViewModel
import com.shreebartan.ranjhi.app.ui.viewmodel.WhatsAppLoginStatus
import java.util.Locale

class MainActivity : FragmentActivity() {

    private lateinit var viewModel: AppViewModel
    private var lastBackgroundedAtMs: Long = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
        )
        SbbImageLoaderConfig.ensureInitialized(applicationContext)
        FirebasePushManager.ensureNotificationChannel(applicationContext)
        viewModel = ViewModelProvider(this)[AppViewModel::class.java]
        dispatchDeepLinkIntent(intent)

        setContent {
            ShreeBartanTheme {
                val state by viewModel.uiState.collectAsStateWithLifecycle()
                SbbRootApp(
                    state = state,
                    activity = this@MainActivity,
                    viewModel = viewModel
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        dispatchDeepLinkIntent(intent)
    }

    private fun dispatchDeepLinkIntent(intent: Intent?) {
        if (intent == null || !::viewModel.isInitialized) return
        val extraUrl = intent.extras?.getString("url")?.takeIf { it.isNotBlank() }
            ?: intent.extras?.getString("link")?.takeIf { it.isNotBlank() }
        val extraUri = extraUrl?.let { runCatching { android.net.Uri.parse(it) }.getOrNull() }

        val extraProductId = intent.getLongExtra(FirebasePushManager.EXTRA_DEEP_LINK_PRODUCT_ID, -1L)
            .takeIf { it > 0L }
            ?: intent.extras?.getString("productId")?.toLongOrNull()
            ?: intent.extras?.getString("product_id")?.toLongOrNull()
            ?: extraUri?.getQueryParameter("productId")?.toLongOrNull()
        val uriProductId = intent.data?.getQueryParameter("productId")?.toLongOrNull()
            ?: intent.data?.getQueryParameter("product_id")?.toLongOrNull()
        val productId = extraProductId ?: uriProductId

        val rawTab = intent.getStringExtra(FirebasePushManager.EXTRA_DEEP_LINK_TAB)
            ?: intent.data?.getQueryParameter("tab")
            ?: extraUri?.getQueryParameter("tab")
            ?: intent.extras?.getString("tab")
            ?: intent.extras?.getString("route")
            ?: intent.extras?.getString("type")
        val normalizedTab = rawTab?.trim()?.lowercase()?.let { t ->
            when {
                t.contains("catalog") || t.contains("product") || t.contains("offer") -> "catalog"
                t.contains("ledger") || t.contains("payment") || t.contains("transaction") || t.contains("bill") || t.contains("due") -> "ledger"
                else -> t
            }
        }

        // Save tapped push notification into Bell Center even if it arrived while app was in background/closed
        val extras = intent.extras
        if (extras != null) {
            val pushTitle = extras.getString("title")?.takeIf { it.isNotBlank() }
                ?: extras.getString("gcm.notification.title")?.takeIf { it.isNotBlank() }
                .orEmpty()
            val pushBody = extras.getString("body")?.takeIf { it.isNotBlank() }
                ?: extras.getString("message")?.takeIf { it.isNotBlank() }
                ?: extras.getString("gcm.notification.body")?.takeIf { it.isNotBlank() }
                .orEmpty()
            val pushImage = extras.getString("imageUrl")?.takeIf { it.isNotBlank() }
                ?: extras.getString("image_url")?.takeIf { it.isNotBlank() }
                ?: extras.getString("image")?.takeIf { it.isNotBlank() }
                ?: extras.getString("gcm.notification.image")?.takeIf { it.isNotBlank() }
            val msgId = extras.getString("google.message_id")?.takeIf { it.isNotBlank() }
                ?: extras.getString("gcm.message_id")?.takeIf { it.isNotBlank() }
                ?: "push_tap_${(pushTitle + pushBody).hashCode()}"
            if (pushTitle.isNotBlank() || pushBody.isNotBlank()) {
                viewModel.recordTappedPushNotification(
                    id = msgId,
                    title = pushTitle,
                    body = pushBody,
                    imageUrl = pushImage,
                    productId = productId,
                    tab = normalizedTab
                )
            }
        }

        if (productId != null || !normalizedTab.isNullOrBlank()) {
            viewModel.handleDeepLink(productId = productId, tab = normalizedTab)
        }
    }

    override fun onStart() {
        super.onStart()
        if (lastBackgroundedAtMs > 0L && ::viewModel.isInitialized) {
            val awayMs = System.currentTimeMillis() - lastBackgroundedAtMs
            lastBackgroundedAtMs = 0L
            if (awayMs >= 1_500L) {
                viewModel.handleReturnedFromBackground()
            }
        }
    }

    override fun onStop() {
        super.onStop()
        if (!isChangingConfigurations) {
            lastBackgroundedAtMs = System.currentTimeMillis()
        }
    }

    override fun onResume() {
        super.onResume()
        if (::viewModel.isInitialized) {
            viewModel.reloadPushNotifications()
            if (viewModel.uiState.value.whatsAppLogin.status == WhatsAppLoginStatus.PENDING) {
                viewModel.checkWhatsAppStatusNow()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SbbRootApp(
    state: AppUiState,
    activity: FragmentActivity,
    viewModel: AppViewModel
) {
    val context = LocalContext.current
    val lang = state.language

    // Request POST_NOTIFICATIONS runtime permission on Android 13+ once authenticated or in guest catalog
    var askedNotificationPermission by remember { mutableStateOf(false) }
    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            FirebasePushManager.ensureNotificationChannel(context)
            FirebasePushManager.subscribeAllCustomersTopic(context)
            val sess = state.session
            val cust = state.customer
            if (sess != null && cust != null) {
                FirebasePushManager.syncCustomerPushRegistration(
                    context = context,
                    phone10 = sess.phone10,
                    customerId = cust.id,
                    customerName = cust.name
                )
            }
        }
    }

    LaunchedEffect(state.hydrated, state.isLoggedIn, state.guestMode) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            state.hydrated &&
            (state.isLoggedIn || state.guestMode) &&
            !askedNotificationPermission
        ) {
            val alreadyGranted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            askedNotificationPermission = true
            if (!alreadyGranted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    val resolvedShopName = FormatUtils.resolveShopDisplayName(state.shopProfile?.shopName, lang)
    val selectedProduct = state.selectedProduct
    val showBottomNav = state.isLoggedIn && state.catalogEnabled && !state.isLedgerConcealed
    val activeTab = when {
        !state.isLoggedIn -> ActiveTab.CATALOG
        state.isLedgerConcealed -> ActiveTab.CATALOG
        !state.catalogEnabled -> ActiveTab.LEDGER
        else -> state.activeTab
    }

    var lastBackPressMs by remember { mutableLongStateOf(0L) }
    var exitToast by remember { mutableStateOf<Toast?>(null) }

    LaunchedEffect(activeTab, selectedProduct, state.isLoggedIn, state.guestMode, state.isAppLocked) {
        lastBackPressMs = 0L
    }

    val shouldConfirmExit = state.hydrated &&
        state.activeModal == null &&
        selectedProduct == null &&
        !(state.isLoggedIn && !state.isAppLocked && showBottomNav && activeTab == ActiveTab.CATALOG)

    BackHandler(enabled = shouldConfirmExit) {
        val now = System.currentTimeMillis()
        if (now - lastBackPressMs <= 2_000L) {
            exitToast?.cancel()
            exitToast = null
            activity.finish()
        } else {
            lastBackPressMs = now
            exitToast?.cancel()
            exitToast = Toast.makeText(
                context,
                lang.pick("बाहर जाने के लिए फिर बैक करें", "Press back again to exit"),
                Toast.LENGTH_SHORT
            ).also { it.show() }
        }
    }

    // 1. Hydration Splash
    if (!state.hydrated) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        listOf(SbbColors.BrandMaroon, SbbColors.BrandMaroonDeep)
                    )
                ),
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Image(
                    painter = painterResource(R.drawable.sbb_emblem),
                    contentDescription = resolvedShopName,
                    modifier = Modifier
                        .size(84.dp)
                        .clip(CircleShape)
                        .border(2.dp, SbbColors.RoyalGold, CircleShape)
                )
                BrandNameText(
                    shopName = resolvedShopName,
                    primaryFontSize = 24.sp,
                    subFontSize = 13.sp,
                    color = SbbColors.PureWhite,
                    subColor = SbbColors.Amber300,
                    stacked = true,
                    horizontalAlignment = Alignment.CenterHorizontally,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center
                )
                CircularProgressIndicator(
                    color = SbbColors.Amber300,
                    modifier = Modifier.size(28.dp),
                    strokeWidth = 2.5.dp
                )
            }
        }
        return
    }

    // 2. Biometric Lock Gate
    if (state.isAppLocked && state.isLoggedIn) {
        BiometricLockScreen(
            customerName = state.customer?.name.orEmpty(),
            shopName = resolvedShopName,
            lang = lang,
            activity = activity,
            onUnlocked = { viewModel.unlockApp() },
            onBiometricUnavailable = {
                viewModel.setBiometricLockEnabled(false)
                viewModel.unlockApp()
            },
            onLogout = { viewModel.performLogout() }
        )
        return
    }

    // 3. Login Screen (Unauthenticated & not Guest)
    if (!state.isLoggedIn && !state.guestMode) {
        Box(modifier = Modifier.fillMaxSize()) {
            LoginScreen(
                state = state,
                onSetLanguage = { viewModel.setLanguage(it) },
                onStartWhatsAppLogin = { viewModel.startWhatsAppLogin() },
                onCloseWhatsAppModal = { viewModel.closeWhatsAppModal() },
                onCheckWhatsAppNow = { viewModel.checkWhatsAppStatusNow() },
                onEnterGuestMode = { viewModel.enterGuestMode() },
                onPickPendingCustomer = { viewModel.pickPendingCustomer(it) },
                onDismissPendingPicker = { viewModel.dismissPendingCustomerPicker() },
                onDemoLogin = { pin -> viewModel.loginWithDemoAccount(pin) }
            )
            state.statusBannerMessage?.takeIf { it.isNotBlank() }?.let { msg ->
                Surface(
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .statusBarsPadding()
                        .padding(16.dp),
                    shape = RoundedCornerShape(14.dp),
                    color = SbbColors.Crimson700,
                    shadowElevation = 6.dp
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = msg,
                            style = MaterialTheme.typography.bodySmall,
                            color = SbbColors.PureWhite,
                            modifier = Modifier.weight(1f)
                        )
                        IconButton(
                            onClick = { viewModel.dismissStatusBanner() },
                            modifier = Modifier.size(28.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = lang.pick("बंद करें", "Dismiss"),
                                tint = SbbColors.PureWhite,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                }
            }
        }
        return
    }

    // 4. Main Shell (Ledger + Catalog) with keyed Product Detail Overlay to preserve catalog scroll & paging state
    BackHandler(enabled = selectedProduct == null && showBottomNav && activeTab == ActiveTab.CATALOG) {
        viewModel.setActiveTab(ActiveTab.LEDGER)
    }

    val unlockHiddenLedger: () -> Unit = {
        if (BiometricHelper.isAvailable(activity)) {
            BiometricHelper.authenticate(
                activity = activity,
                title = lang.pick("खाता खोलें", "Unlock Ledger"),
                subtitle = lang.pick("अपना गोपनीय खाता देखने के लिए सत्यापन करें", "Verify to view your private ledger"),
                lang = lang,
                onSuccess = { viewModel.unlockHiddenLedgerAndOpen() },
                onFailure = { msg -> Toast.makeText(context, msg, Toast.LENGTH_SHORT).show() }
            )
        } else {
            viewModel.unlockHiddenLedgerAndOpen()
        }
    }

    val shopName = FormatUtils.resolveShopDisplayName(state.shopProfile?.shopName, lang)
    val shopPhone = state.shopProfile?.phone?.takeIf { it.isNotBlank() } ?: "+91 78799 97777"
    val openShopWhatsApp: () -> Unit = {
        val greeting = if (state.customer != null) {
            lang.pick(
                "नमस्ते $shopName, मैं ${state.customer.name} बोल रहा हूँ। मुझे जानकारी चाहिए।",
                "Hello $shopName, this is ${state.customer.name}. I have an inquiry."
            )
        } else {
            lang.pick(
                "नमस्ते $shopName, मुझे जानकारी चाहिए।",
                "Hello $shopName, I have an inquiry."
            )
        }
        IntentUtils.openWhatsAppMessage(context, shopPhone, greeting, lang)
    }
    val customerFirstName = remember(state.customer?.name) {
        state.customer?.name
            ?.trim()
            ?.split(Regex("\\s+"))
            ?.firstOrNull()
            ?.takeIf { it.isNotBlank() }
            ?.uppercase(Locale.getDefault())
            ?.take(10)
            .orEmpty()
    }
    val unreadCount = state.unreadNotificationCount
    val isNotificationsOpen = state.activeModal == ActiveModal.NOTIFICATIONS
    var bellCenterXPx by remember { mutableFloatStateOf(0f) }

    Box(modifier = Modifier.fillMaxSize()) {
        Scaffold(
            containerColor = SbbColors.BrandSurface,
            contentWindowInsets = WindowInsets(0, 0, 0, 0),
        topBar = {
            Column {
                Surface(
                    color = SbbColors.BrandMaroon,
                    shadowElevation = 4.dp
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .statusBarsPadding()
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        // Left: Large Golden Shop Name + Shop Contact Number underneath
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .clickable { viewModel.openModal(ActiveModal.SHOP_CONTACT) }
                                .padding(end = 8.dp, top = 2.dp, bottom = 2.dp)
                                .testTag("topbar_shop_profile_btn")
                        ) {
                            BrandNameText(
                                shopName = shopName,
                                primaryFontSize = 20.sp,
                                subFontSize = 11.sp,
                                color = Color(0xFFFCD34D),
                                subColor = Color(0xFFFDE68A),
                                stacked = true
                            )
                            Spacer(modifier = Modifier.height(3.dp))
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Icon(
                                    painter = painterResource(R.drawable.ic_whatsapp),
                                    contentDescription = lang.pick("WhatsApp पर संपर्क करें", "Contact on WhatsApp"),
                                    tint = Color(0xFF4ADE80),
                                    modifier = Modifier.size(16.dp)
                                )
                                Text(
                                    text = shopPhone,
                                    style = MaterialTheme.typography.bodyMedium.copy(
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.SemiBold
                                    ),
                                    color = SbbColors.PureWhite,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        // Right: Bell Notification Button (with yellow count badge) + Orange-Gold Customer Pill
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .padding(top = 4.dp)
                                    .onGloballyPositioned { coords ->
                                        bellCenterXPx = coords.positionInRoot().x + coords.size.width / 2f
                                    }
                            ) {
                                Surface(
                                    onClick = {
                                        if (isNotificationsOpen) {
                                            viewModel.openModal(null)
                                        } else {
                                            viewModel.reloadPushNotifications()
                                            viewModel.openModal(ActiveModal.NOTIFICATIONS)
                                        }
                                    },
                                    shape = RoundedCornerShape(14.dp),
                                    color = if (isNotificationsOpen) Color(0xFF942E43) else Color(0xFF7D2234),
                                    border = BorderStroke(
                                        width = if (isNotificationsOpen) 1.8.dp else 1.dp,
                                        color = if (isNotificationsOpen) Color(0xFFFACC15) else Color(0xFF942E43)
                                    ),
                                    modifier = Modifier
                                        .size(48.dp)
                                        .testTag("topbar_notifications_btn")
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(
                                            imageVector = Icons.Outlined.Notifications,
                                            contentDescription = lang.pick("सूचनाएँ", "Notifications"),
                                            tint = if (isNotificationsOpen) Color(0xFFFCD34D) else SbbColors.PureWhite,
                                            modifier = Modifier.size(25.dp)
                                        )
                                    }
                                }

                                if (unreadCount > 0) {
                                    Box(
                                        contentAlignment = Alignment.Center,
                                        modifier = Modifier
                                            .align(Alignment.TopEnd)
                                            .offset(x = 5.dp, y = (-6).dp)
                                            .sizeIn(minWidth = 22.dp, minHeight = 22.dp)
                                            .clip(CircleShape)
                                            .background(Color(0xFFFACC15))
                                            .padding(horizontal = 5.dp)
                                    ) {
                                        Text(
                                            text = if (unreadCount > 9) "9+" else unreadCount.toString(),
                                            style = MaterialTheme.typography.labelSmall.copy(
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.ExtraBold
                                            ),
                                            color = SbbColors.BrandMaroonDeep
                                        )
                                    }
                                }
                            }

                            if (state.isLoggedIn) {
                                Surface(
                                    onClick = { viewModel.openModal(ActiveModal.ACCOUNT) },
                                    shape = RoundedCornerShape(14.dp),
                                    color = SbbColors.RoyalGold,
                                    modifier = Modifier
                                        .heightIn(min = 48.dp)
                                        .testTag("topbar_account_menu_btn")
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Outlined.AccountCircle,
                                            contentDescription = lang.pick("खाता व सेटिंग्स", "Account and settings"),
                                            tint = SbbColors.PureWhite,
                                            modifier = Modifier.size(22.dp)
                                        )
                                        Text(
                                            text = customerFirstName.ifBlank { lang.pick("खाता", "USER") },
                                            style = MaterialTheme.typography.titleSmall.copy(
                                                fontSize = 15.sp,
                                                fontWeight = FontWeight.ExtraBold
                                            ),
                                            color = SbbColors.PureWhite,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                            } else {
                                Surface(
                                    onClick = { viewModel.openModal(ActiveModal.GUEST_MENU) },
                                    shape = RoundedCornerShape(14.dp),
                                    color = SbbColors.RoyalGold,
                                    modifier = Modifier
                                        .heightIn(min = 48.dp)
                                        .testTag("topbar_account_menu_btn")
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Menu,
                                            contentDescription = lang.pick("मेनू और लॉगिन", "Menu and Sign In"),
                                            tint = SbbColors.PureWhite,
                                            modifier = Modifier.size(21.dp)
                                        )
                                        Text(
                                            text = lang.pick("लॉगिन", "Sign In"),
                                            style = MaterialTheme.typography.titleSmall.copy(
                                                fontSize = 15.sp,
                                                fontWeight = FontWeight.ExtraBold
                                            ),
                                            color = SbbColors.PureWhite
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Offline indicator
                AnimatedVisibility(visible = state.offlineBanner) {
                    Surface(
                        color = SbbColors.Amber100,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CloudOff,
                                contentDescription = null,
                                tint = SbbColors.BrandMaroon,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = lang.pick(
                                    "ऑफ़लाइन मोड — सहेजा गया डेटा दिखाया जा रहा है।",
                                    "Offline mode — showing cached data."
                                ),
                                style = MaterialTheme.typography.bodyMedium.copy(
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Medium
                                ),
                                color = SbbColors.BrandMaroon,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
        },
        bottomBar = {
            if (showBottomNav) {
                Column {
                    HorizontalDivider(color = SbbColors.Slate200, thickness = 1.dp)
                    NavigationBar(
                        containerColor = SbbColors.PureWhite,
                        tonalElevation = 0.dp,
                        windowInsets = WindowInsets.navigationBars
                    ) {
                        NavigationBarItem(
                            selected = activeTab == ActiveTab.LEDGER,
                            onClick = { viewModel.setActiveTab(ActiveTab.LEDGER) },
                            modifier = Modifier.testTag("nav_tab_ledger"),
                            icon = {
                                Icon(
                                    imageVector = Icons.Outlined.ReceiptLong,
                                    contentDescription = lang.pick("खाता", "Ledger"),
                                    modifier = Modifier.size(26.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = lang.pick("खाता", "Ledger"),
                                    style = MaterialTheme.typography.labelLarge.copy(
                                        fontSize = 14.sp,
                                        fontWeight = if (activeTab == ActiveTab.LEDGER) FontWeight.Bold else FontWeight.Medium
                                    )
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = SbbColors.RoyalGold,
                                selectedTextColor = SbbColors.BrandMaroon,
                                indicatorColor = Color.Transparent,
                                unselectedIconColor = SbbColors.Slate500,
                                unselectedTextColor = SbbColors.Slate500
                            )
                        )
                        NavigationBarItem(
                            selected = activeTab == ActiveTab.CATALOG,
                            onClick = { viewModel.setActiveTab(ActiveTab.CATALOG) },
                            modifier = Modifier.testTag("nav_tab_catalog"),
                            icon = {
                                Icon(
                                    imageVector = Icons.Outlined.LocalMall,
                                    contentDescription = lang.pick("कैटलॉग", "Catalog"),
                                    modifier = Modifier.size(26.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = lang.pick("कैटलॉग", "Catalog"),
                                    style = MaterialTheme.typography.labelLarge.copy(
                                        fontSize = 14.sp,
                                        fontWeight = if (activeTab == ActiveTab.CATALOG) FontWeight.Bold else FontWeight.Medium
                                    )
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = SbbColors.RoyalGold,
                                selectedTextColor = SbbColors.BrandMaroon,
                                indicatorColor = Color.Transparent,
                                unselectedIconColor = SbbColors.Slate500,
                                unselectedTextColor = SbbColors.Slate500
                            )
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            PullToRefreshBox(
                isRefreshing = state.isRefreshing,
                onRefresh = { viewModel.refreshAll() },
                modifier = Modifier.fillMaxSize()
            ) {
                when (activeTab) {
                    ActiveTab.LEDGER -> LedgerTab(
                        state = state,
                        onPromoClick = { viewModel.handlePromoBannerClick() },
                        onHighlightConsumed = { viewModel.clearHighlightedTransaction() }
                    )
                    ActiveTab.CATALOG -> CatalogTab(
                        state = state,
                        onSearchChange = { viewModel.setCatalogSearch(it) },
                        onSelectCategory = { viewModel.setSelectedCategory(it) },
                        onSelectMetal = { viewModel.setSelectedMetal(it) },
                        onSelectSort = { viewModel.setCatalogSort(it) },
                        onToggleFavoritesOnly = { viewModel.setFavoritesOnly(it) },
                        onShuffle = { viewModel.shuffleCatalog() },
                        onResetFilters = { viewModel.resetCatalogFilters() },
                        onRetryLoad = { viewModel.refreshAll() },
                        onSelectProduct = { viewModel.selectProduct(it) },
                        onToggleFavorite = { viewModel.toggleFavorite(it) },
                        onClearRecentlyViewed = { viewModel.clearRecentlyViewed() },
                        onPromoBannerClick = { viewModel.handlePromoBannerClick() },
                        onUnlockHiddenLedger = unlockHiddenLedger
                    )
                }
            }

            // Floating Dropdown Notification Card anchored right beneath the Top Bar Bell Icon
            NotificationsFloatingDropdown(
                visible = isNotificationsOpen,
                state = state,
                bellCenterXPx = bellCenterXPx,
                onDismiss = { viewModel.openModal(null) },
                onDismissNotification = { viewModel.dismissNotification(it) },
                onMarkAllRead = { viewModel.markAllNotificationsRead() },
                onClearAll = { viewModel.clearAllNotifications() },
                onSelectNotification = { item ->
                    viewModel.openNotification(item)
                }
            )
        }
        }

        // Keyed full-screen Product Detail overlay so CatalogTab keeps exact scroll & loaded page state
        if (selectedProduct != null) {
            key(selectedProduct.id) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = SbbColors.BrandSurface
                ) {
                    ProductDetailScreen(
                        product = selectedProduct,
                        allProducts = state.catalogProducts,
                        customer = state.customer,
                        shopProfile = state.shopProfile,
                        lang = lang,
                        isFavorite = state.favoriteIds.contains(selectedProduct.id),
                        favoriteIds = state.favoriteIds,
                        onBack = { viewModel.closeProductDetail() },
                        onToggleFavorite = { viewModel.toggleFavorite(it) },
                        onSelectProduct = { viewModel.selectProduct(it) }
                    )
                }
            }
        }
    }

    // Active Modal Dialogs
    when (state.activeModal) {
        ActiveModal.ACCOUNT -> AccountSettingsDialog(
            state = state,
            activity = activity,
            onDismiss = { viewModel.openModal(null) },
            onLanguageChange = { viewModel.setLanguage(it) },
            onToggleBiometricLock = { viewModel.setBiometricLockEnabled(it) },
            onLockAppNow = { viewModel.lockAppNow() },
            onToggleLedgerHidden = { viewModel.setLedgerHiddenEnabled(it) },
            onUnlockHiddenLedger = unlockHiddenLedger,
            onSwitchCustomer = { viewModel.switchLinkedCustomer(it) },
            onOpenShopContact = {
                viewModel.openModal(null)
                openShopWhatsApp()
            },
            onOpenAbout = { viewModel.openModal(ActiveModal.ABOUT) },
            onLogout = { viewModel.performLogout() }
        )
        ActiveModal.GUEST_MENU -> GuestMenuDialog(
            lang = lang,
            onDismiss = { viewModel.openModal(null) },
            onLanguageChange = { viewModel.setLanguage(it) },
            onExitGuestToLogin = { viewModel.exitGuestModeToLogin() },
            onOpenShopContact = {
                viewModel.openModal(null)
                openShopWhatsApp()
            },
            onOpenAbout = { viewModel.openModal(ActiveModal.ABOUT) }
        )
        ActiveModal.SHOP_CONTACT -> ShopContactDialog(
            shopProfile = state.shopProfile,
            lang = lang,
            onDismiss = { viewModel.openModal(null) }
        )
        ActiveModal.ABOUT -> AboutAppDialog(
            shopProfile = state.shopProfile,
            lang = lang,
            onDismiss = { viewModel.openModal(null) }
        )
        ActiveModal.NOTIFICATIONS -> Unit // Rendered inline as top floating dropdown below bell icon
        null -> Unit
    }
}

