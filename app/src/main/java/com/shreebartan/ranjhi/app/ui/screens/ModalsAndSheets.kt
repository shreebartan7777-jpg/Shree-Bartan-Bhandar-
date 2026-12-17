package com.shreebartan.ranjhi.app.ui.screens

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.LocalOffer
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Login
import androidx.compose.material.icons.rounded.NotificationsNone
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Storefront
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.SwipeToDismissBox
import androidx.compose.material3.SwipeToDismissBoxValue
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberSwipeToDismissBoxState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.fragment.app.FragmentActivity
import coil.compose.AsyncImage
import coil.request.CachePolicy
import coil.request.ImageRequest
import com.shreebartan.ranjhi.app.BuildConfig
import com.shreebartan.ranjhi.app.R
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.Customer
import com.shreebartan.ranjhi.app.data.model.ShopProfile
import com.shreebartan.ranjhi.app.ui.components.BrandNameText
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import com.shreebartan.ranjhi.app.ui.theme.SbbColors
import com.shreebartan.ranjhi.app.ui.util.BiometricHelper
import com.shreebartan.ranjhi.app.ui.util.IntentUtils
import com.shreebartan.ranjhi.app.ui.viewmodel.AppUiState
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

@Composable
fun AccountSettingsDialog(
    state: AppUiState,
    activity: FragmentActivity?,
    onDismiss: () -> Unit,
    onLanguageChange: (AppLanguage) -> Unit,
    onToggleBiometricLock: (Boolean) -> Unit,
    onLockAppNow: () -> Unit,
    onToggleLedgerHidden: (Boolean) -> Unit,
    onUnlockHiddenLedger: () -> Unit,
    onSwitchCustomer: (Customer) -> Unit,
    onOpenShopContact: () -> Unit,
    onOpenAbout: () -> Unit,
    onLogout: () -> Unit
) {
    val context = LocalContext.current
    val lang = state.language
    val customer = state.customer
    var showLogoutConfirm by remember { mutableStateOf(false) }

    Dialog(onDismissRequest = onDismiss) {
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
            ) {
                // Header
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SbbColors.BrandMaroon)
                        .padding(16.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(42.dp)
                                    .clip(CircleShape)
                                    .background(SbbColors.BrandMaroonHover)
                                    .border(1.dp, SbbColors.RoyalGold, CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Person,
                                    contentDescription = null,
                                    tint = SbbColors.Amber300
                                )
                            }
                            Column {
                                Text(
                                    text = customer?.name ?: lang.pick("ग्राहक खाता", "Customer Account"),
                                    style = MaterialTheme.typography.titleMedium,
                                    color = SbbColors.PureWhite
                                )
                                val sub = listOfNotNull(
                                    customer?.phone?.let { FormatUtils.formatPhoneDisplay(it) },
                                    customer?.bookNumber?.takeIf { it.isNotBlank() }?.let {
                                        "${lang.pick("बुक", "Book")} $it"
                                    }
                                ).joinToString(" • ")
                                if (sub.isNotEmpty()) {
                                    Text(
                                        text = sub,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SbbColors.Amber100
                                    )
                                }
                            }
                        }
                        IconButton(onClick = onDismiss) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = lang.pick("बंद करें", "Close"),
                                tint = SbbColors.PureWhite
                            )
                        }
                    }
                }

                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // Language Switcher
                    LanguageSwitcherBlock(lang = lang, onLanguageChange = onLanguageChange)

                    HorizontalDivider(color = SbbColors.Slate200)

                    // Hide Ledger Privacy Mode
                    if (state.catalogEnabled) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.VisibilityOff,
                                    contentDescription = null,
                                    tint = SbbColors.BrandMaroon
                                )
                                Column {
                                    Text(
                                        text = lang.pick("खाता गोपनीय रखें", "Hide Ledger (Privacy Mode)"),
                                        style = MaterialTheme.typography.titleSmall,
                                        color = SbbColors.InkPrimary
                                    )
                                    Text(
                                        text = lang.pick(
                                            "ऐप सीधे कैटलॉग में खुलेगा, खाता फिंगरप्रिंट से खुलेगा",
                                            "Opens directly to Catalog; unlock ledger when needed"
                                        ),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SbbColors.Slate500
                                    )
                                }
                            }
                            Switch(
                                checked = state.ledgerHiddenEnabled,
                                onCheckedChange = { wantHidden ->
                                    if (activity != null && BiometricHelper.isAvailable(activity)) {
                                        BiometricHelper.authenticate(
                                            activity = activity,
                                            title = lang.pick("पहचान सत्यापित करें", "Verify Identity"),
                                            subtitle = lang.pick("खाता गोपनीयता सेटिंग बदलने के लिए", "Confirm to update ledger privacy mode"),
                                            lang = lang,
                                            onSuccess = { onToggleLedgerHidden(wantHidden) },
                                            onFailure = { msg ->
                                                Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                            }
                                        )
                                    } else {
                                        onToggleLedgerHidden(wantHidden)
                                    }
                                },
                                modifier = Modifier.testTag("switch_hide_ledger"),
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = SbbColors.PureWhite,
                                    checkedTrackColor = SbbColors.BrandMaroon
                                )
                            )
                        }

                        if (state.isLedgerConcealed) {
                            OutlinedButton(
                                onClick = onUnlockHiddenLedger,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("account_unlock_hidden_ledger"),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.outlinedButtonColors(contentColor = SbbColors.BrandMaroon)
                            ) {
                                Icon(Icons.Rounded.Fingerprint, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(lang.pick("अभी खाता खोलें", "Unlock & View Ledger Now"))
                            }
                        }
                    }

                    // Biometric App Lock
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Fingerprint,
                                contentDescription = null,
                                tint = SbbColors.BrandMaroon
                            )
                            Column {
                                Text(
                                    text = lang.pick("फिंगरप्रिंट / पिन ऐप लॉक", "Biometric / PIN App Lock"),
                                    style = MaterialTheme.typography.titleSmall,
                                    color = SbbColors.InkPrimary
                                )
                                Text(
                                    text = lang.pick(
                                        "ऐप खोलते समय फ़ोन लॉक से सुरक्षा",
                                        "Require device fingerprint or PIN when opening app"
                                    ),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SbbColors.Slate500
                                )
                            }
                        }
                        Switch(
                            checked = state.biometricLockEnabled,
                            onCheckedChange = { enable ->
                                if (activity == null || !BiometricHelper.isAvailable(activity)) {
                                    Toast.makeText(
                                        context,
                                        lang.pick(
                                            "कृपया पहले फ़ोन सेटिंग्स में फिंगरप्रिंट या स्क्रीन लॉक चालू करें।",
                                            "Please set up fingerprint or screen lock in device Settings first."
                                        ),
                                        Toast.LENGTH_LONG
                                    ).show()
                                } else {
                                    BiometricHelper.authenticate(
                                        activity = activity,
                                        title = lang.pick("ऐप लॉक सत्यापन", "App Lock Verification"),
                                        subtitle = lang.pick("फिंगरप्रिंट या पिन से पुष्टि करें", "Verify with fingerprint or screen lock"),
                                        lang = lang,
                                        onSuccess = { onToggleBiometricLock(enable) },
                                        onFailure = { msg ->
                                            Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                        }
                                    )
                                }
                            },
                            modifier = Modifier.testTag("switch_biometric_lock"),
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = SbbColors.PureWhite,
                                checkedTrackColor = SbbColors.BrandMaroon
                            )
                        )
                    }

                    if (state.biometricLockEnabled) {
                        OutlinedButton(
                            onClick = onLockAppNow,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("lock_app_now_btn"),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = SbbColors.BrandMaroon)
                        ) {
                            Icon(Icons.Rounded.Lock, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(lang.pick("अभी ऐप लॉक करें", "Lock App Now"))
                        }
                    }

                    // Linked Accounts Switcher
                    if (state.samePhoneAccounts.size > 1) {
                        HorizontalDivider(color = SbbColors.Slate200)
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.SwapHoriz,
                                    contentDescription = null,
                                    tint = SbbColors.RoyalGold,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = lang.pick("जुड़े हुए खाते बदलें", "Switch Linked Account"),
                                    style = MaterialTheme.typography.titleSmall,
                                    color = SbbColors.InkPrimary
                                )
                            }
                            state.samePhoneAccounts.forEach { acc ->
                                val isCurrent = acc.id == customer?.id
                                Surface(
                                    onClick = { if (!isCurrent) onSwitchCustomer(acc) },
                                    shape = RoundedCornerShape(12.dp),
                                    color = if (isCurrent) SbbColors.WarmCardBg else SbbColors.Slate50,
                                    border = BorderStroke(
                                        1.dp,
                                        if (isCurrent) SbbColors.BrandMaroon else SbbColors.Slate200
                                    ),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        modifier = Modifier.padding(10.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = acc.name,
                                                style = MaterialTheme.typography.titleSmall,
                                                color = SbbColors.InkPrimary
                                            )
                                            val bookDisplay = acc.bookNumber?.takeIf { it.isNotBlank() } ?: "—"
                                            val pageDisplay = acc.pageNumber?.takeIf { it.isNotBlank() } ?: "—"
                                            Text(
                                                text = "${lang.pick("बही नं.", "Book")}: $bookDisplay · ${lang.pick("पेज नं.", "Page")}: $pageDisplay",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = SbbColors.Slate500
                                            )
                                            if (!acc.address.isNullOrBlank()) {
                                                Text(
                                                    text = acc.address,
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = SbbColors.Slate500
                                                )
                                            }
                                        }
                                        if (isCurrent) {
                                            Icon(
                                                imageVector = Icons.Rounded.CheckCircle,
                                                contentDescription = null,
                                                tint = SbbColors.BrandMaroon,
                                                modifier = Modifier.size(20.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    HorizontalDivider(color = SbbColors.Slate200)

                    // Shop Contact (Direct 1-Tap WhatsApp) & About
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = onOpenShopContact,
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 46.dp)
                                .testTag("account_shop_contact_btn"),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, SbbColors.Emerald700),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = SbbColors.Emerald700)
                        ) {
                            Icon(
                                painter = painterResource(R.drawable.ic_whatsapp),
                                contentDescription = null,
                                modifier = Modifier.size(17.dp)
                            )
                            Spacer(modifier = Modifier.width(5.dp))
                            Text(
                                text = "WhatsApp",
                                maxLines = 1,
                                softWrap = false,
                                overflow = TextOverflow.Ellipsis,
                                style = MaterialTheme.typography.labelLarge.copy(fontSize = 13.5.sp)
                            )
                        }
                        OutlinedButton(
                            onClick = onOpenAbout,
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 46.dp)
                                .testTag("account_about_btn"),
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = SbbColors.InkPrimary)
                        ) {
                            Icon(Icons.Rounded.Info, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(5.dp))
                            Text(
                                text = lang.pick("ऐप के बारे में", "About"),
                                maxLines = 1,
                                softWrap = false,
                                overflow = TextOverflow.Ellipsis,
                                style = MaterialTheme.typography.labelLarge.copy(fontSize = 13.5.sp)
                            )
                        }
                    }

                    Button(
                        onClick = { showLogoutConfirm = true },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("account_logout_btn"),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = SbbColors.Crimson50,
                            contentColor = SbbColors.Crimson700
                        )
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.Logout,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = lang.pick("लॉगआउट करें", "Sign Out"),
                            style = MaterialTheme.typography.labelLarge
                        )
                    }
                }
            }
        }
    }

    if (showLogoutConfirm) {
        LogoutConfirmationDialog(
            lang = lang,
            onCancel = { showLogoutConfirm = false },
            onConfirm = {
                showLogoutConfirm = false
                onLogout()
            }
        )
    }
}

@Composable
private fun LogoutConfirmationDialog(
    lang: AppLanguage,
    onCancel: () -> Unit,
    onConfirm: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onCancel,
        containerColor = SbbColors.PureWhite,
        title = {
            Text(
                text = lang.pick("लॉगआउट की पुष्टि करें", "Confirm Sign Out"),
                style = MaterialTheme.typography.titleLarge,
                color = SbbColors.BrandMaroon
            )
        },
        text = {
            Text(
                text = lang.pick(
                    "क्या आप वाकई अपने खाते से लॉगआउट करना चाहते हैं? दोबारा खाता देखने के लिए WhatsApp से लॉगिन करना होगा।",
                    "Are you sure you want to sign out? You will need to verify via WhatsApp to view your ledger again."
                ),
                style = MaterialTheme.typography.bodyMedium,
                color = SbbColors.Slate700
            )
        },
        dismissButton = {
            TextButton(
                onClick = onCancel,
                modifier = Modifier.testTag("logout_confirm_cancel_btn")
            ) {
                Text(
                    text = lang.pick("रद्द करें", "Cancel"),
                    color = SbbColors.Slate700,
                    fontWeight = FontWeight.SemiBold
                )
            }
        },
        confirmButton = {
            Button(
                onClick = onConfirm,
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = SbbColors.Crimson700,
                    contentColor = SbbColors.PureWhite
                ),
                modifier = Modifier.testTag("logout_confirm_ok_btn")
            ) {
                Text(
                    text = lang.pick("हाँ, लॉगआउट करें", "Yes, Sign Out"),
                    fontWeight = FontWeight.Bold
                )
            }
        }
    )
}

@Composable
fun GuestMenuDialog(
    lang: AppLanguage,
    onDismiss: () -> Unit,
    onLanguageChange: (AppLanguage) -> Unit,
    onExitGuestToLogin: () -> Unit,
    onOpenShopContact: () -> Unit,
    onOpenAbout: () -> Unit
) {
    Dialog(onDismissRequest = onDismiss) {
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = lang.pick("अतिथि मेन्यू", "Guest Menu"),
                        style = MaterialTheme.typography.titleLarge,
                        color = SbbColors.BrandMaroon
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Rounded.Close, contentDescription = lang.pick("बंद करें", "Close"))
                    }
                }

                LanguageSwitcherBlock(lang = lang, onLanguageChange = onLanguageChange)

                Button(
                    onClick = onExitGuestToLogin,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("guest_login_cta"),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = SbbColors.BrandMaroon,
                        contentColor = SbbColors.PureWhite
                    )
                ) {
                    Icon(Icons.Rounded.Login, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(lang.pick("खाता देखने के लिए लॉगिन करें", "Sign In to View Ledger"))
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = onOpenShopContact,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 46.dp),
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, SbbColors.Emerald700),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = SbbColors.Emerald700)
                    ) {
                        Icon(
                            painter = painterResource(R.drawable.ic_whatsapp),
                            contentDescription = null,
                            modifier = Modifier.size(17.dp)
                        )
                        Spacer(modifier = Modifier.width(5.dp))
                        Text(
                            text = "WhatsApp",
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis,
                            style = MaterialTheme.typography.labelLarge.copy(fontSize = 13.5.sp)
                        )
                    }
                    OutlinedButton(
                        onClick = onOpenAbout,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 46.dp),
                        shape = RoundedCornerShape(12.dp),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp)
                    ) {
                        Icon(Icons.Rounded.Info, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(5.dp))
                        Text(
                            text = lang.pick("ऐप के बारे में", "About"),
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis,
                            style = MaterialTheme.typography.labelLarge.copy(fontSize = 13.5.sp)
                        )
                    }
                }

                var guestPrivacyOpen by remember { mutableStateOf(false) }
                TextButton(
                    onClick = { guestPrivacyOpen = true },
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .heightIn(min = 48.dp)
                        .testTag("guest_privacy_policy_btn")
                ) {
                    Icon(
                        imageVector = Icons.Rounded.VerifiedUser,
                        contentDescription = null,
                        tint = SbbColors.BrandMaroon,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = lang.pick("गोपनीयता नीति (Privacy Policy)", "Privacy Policy"),
                        style = MaterialTheme.typography.labelMedium,
                        color = SbbColors.BrandMaroon,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                if (guestPrivacyOpen) {
                    PrivacyPolicyDialog(
                        shopProfile = null,
                        lang = lang,
                        onDismiss = { guestPrivacyOpen = false }
                    )
                }
            }
        }
    }
}

@Composable
fun ShopContactDialog(
    shopProfile: ShopProfile?,
    lang: AppLanguage,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val shopName = FormatUtils.resolveShopDisplayName(shopProfile?.shopName, lang)
    val phone = shopProfile?.phone?.takeIf { it.isNotBlank() } ?: "+91 78799 97777"
    val address = shopProfile?.address?.takeIf { it.isNotBlank() }
        ?: lang.pick("बड़ा पत्थर, रांझी, JDA मार्केट के पास, जबलपुर (म.प्र.)", "Bada Patthar, Ranjhi, Near JDA Market, Jabalpur (M.P.)")
    val ownerSubtitle = shopProfile?.ownerName?.trim()
        ?.takeIf { it.isNotBlank() && !FormatUtils.isLegacyShopName(it) }

    Dialog(onDismissRequest = onDismiss) {
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.verticalGradient(
                                listOf(SbbColors.BrandMaroon, SbbColors.BrandMaroonDeep)
                            )
                        )
                        .padding(20.dp)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Image(
                            painter = painterResource(R.drawable.sbb_emblem),
                            contentDescription = shopName,
                            modifier = Modifier
                                .size(64.dp)
                                .clip(CircleShape)
                                .border(2.dp, SbbColors.RoyalGold, CircleShape)
                        )
                        BrandNameText(
                            shopName = shopName,
                            primaryFontSize = 21.sp,
                            subFontSize = 12.sp,
                            color = SbbColors.PureWhite,
                            subColor = SbbColors.Amber300,
                            stacked = true,
                            horizontalAlignment = Alignment.CenterHorizontally,
                            textAlign = TextAlign.Center
                        )
                        if (ownerSubtitle != null) {
                            Text(
                                text = ownerSubtitle,
                                style = MaterialTheme.typography.bodySmall,
                                color = SbbColors.Amber300
                            )
                        }
                    }
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier.align(Alignment.TopEnd)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = lang.pick("बंद करें", "Close"),
                            tint = SbbColors.PureWhite
                        )
                    }
                }

                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(Icons.Rounded.LocationOn, contentDescription = null, tint = SbbColors.BrandMaroon)
                        Text(
                            text = address,
                            style = MaterialTheme.typography.bodyMedium,
                            color = SbbColors.Slate700
                        )
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            painter = painterResource(R.drawable.ic_whatsapp),
                            contentDescription = null,
                            tint = SbbColors.Emerald700,
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = phone,
                            style = MaterialTheme.typography.titleMedium,
                            color = SbbColors.InkPrimary
                        )
                    }

                    Button(
                        onClick = {
                            IntentUtils.openWhatsAppMessage(
                                context,
                                phone,
                                lang.pick("नमस्ते $shopName, मुझे जानकारी चाहिए।", "Hello $shopName, I have an inquiry."),
                                lang
                            )
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp)
                            .testTag("shop_contact_whatsapp_btn"),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = SbbColors.Emerald700)
                    ) {
                        Icon(
                            painter = painterResource(R.drawable.ic_whatsapp),
                            contentDescription = null,
                            modifier = Modifier.size(22.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = lang.pick("WhatsApp पर मैसेज करें", "Chat on WhatsApp"),
                            style = MaterialTheme.typography.titleSmall.copy(
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold
                            )
                        )
                    }

                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = SbbColors.Amber50,
                        border = BorderStroke(1.dp, SbbColors.RoyalGoldLight),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("shop_contact_urgent_call_note")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Info,
                                contentDescription = null,
                                tint = SbbColors.BrandMaroon,
                                modifier = Modifier
                                    .padding(top = 2.dp)
                                    .size(18.dp)
                            )
                            Text(
                                text = lang.pick(
                                    "कृपया सामान्य जानकारी, बर्तन के रेट या खाते के लिए WhatsApp पर ही मैसेज करें। बहुत अधिक ज़रूरी होने पर ही कॉल करें।",
                                    "Please message on WhatsApp for general inquiries, utensil rates, or ledger details. Please call only if it is very urgent."
                                ),
                                style = MaterialTheme.typography.bodyMedium.copy(
                                    fontSize = 13.5.sp,
                                    lineHeight = 20.sp,
                                    fontWeight = FontWeight.Medium
                                ),
                                color = SbbColors.BrandMaroonDeep
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AboutAppDialog(
    shopProfile: ShopProfile?,
    lang: AppLanguage,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val shopName = FormatUtils.resolveShopDisplayName(shopProfile?.shopName, lang)
    val phone = shopProfile?.phone?.takeIf { it.isNotBlank() } ?: "+91 78799 97777"
    val address = shopProfile?.address?.takeIf { it.isNotBlank() }
        ?: lang.pick("बड़ा पत्थर, रांझी, JDA मार्केट के पास, जबलपुर (म.प्र.)", "Bada Patthar, Ranjhi, Near JDA Market, Jabalpur (M.P.)")
    val supportEmail = "shreebartan7777@gmail.com"
    var showPrivacyPolicy by remember { mutableStateOf(false) }

    Dialog(onDismissRequest = onDismiss) {
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .padding(20.dp)
                    .verticalScroll(rememberScrollState()),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = lang.pick("ऐप के बारे में", "About App"),
                        style = MaterialTheme.typography.titleLarge,
                        color = SbbColors.BrandMaroon
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Rounded.Close, contentDescription = lang.pick("बंद करें", "Close"))
                    }
                }

                Image(
                    painter = painterResource(R.drawable.sbb_emblem),
                    contentDescription = shopName,
                    modifier = Modifier
                        .size(72.dp)
                        .clip(CircleShape)
                        .border(2.dp, SbbColors.RoyalGold, CircleShape)
                )

                BrandNameText(
                    shopName = shopName,
                    primaryFontSize = 21.sp,
                    subFontSize = 12.sp,
                    color = SbbColors.InkPrimary,
                    subColor = SbbColors.BrandMaroon,
                    stacked = true,
                    horizontalAlignment = Alignment.CenterHorizontally,
                    textAlign = TextAlign.Center
                )

                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SbbColors.WarmCardBg
                ) {
                    Text(
                        text = "v${BuildConfig.APP_VERSION_DISPLAY}",
                        style = MaterialTheme.typography.labelMedium,
                        color = SbbColors.BrandMaroon,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                    )
                }

                Text(
                    text = address,
                    style = MaterialTheme.typography.bodySmall,
                    color = SbbColors.Slate500,
                    textAlign = TextAlign.Center
                )

                HorizontalDivider(color = SbbColors.Slate200)

                Text(
                    text = lang.pick(
                        "यह $shopName का आधिकारिक डिजिटल खाता बही, PDF स्टेटमेंट एवं बर्तन कैटलॉग Android ऐप है। सभी लेन-देन और खरीदारी सीधे दुकान पर ही होती है (ऐप में कोई ऑनलाइन पेमेंट नहीं है)।",
                        "Official digital ledger, PDF statement & utensils showcase Android app for $shopName. All purchases and settlements take place directly at the shop (no in-app payments)."
                    ),
                    style = MaterialTheme.typography.bodyMedium,
                    color = SbbColors.Slate700,
                    textAlign = TextAlign.Center
                )

                OutlinedButton(
                    onClick = { showPrivacyPolicy = true },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp)
                        .testTag("about_privacy_policy_btn"),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, SbbColors.BrandMaroon.copy(alpha = 0.4f))
                ) {
                    Icon(
                        imageVector = Icons.Rounded.VerifiedUser,
                        contentDescription = null,
                        tint = SbbColors.BrandMaroon,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = lang.pick("गोपनीयता नीति (Privacy Policy)", "Privacy Policy"),
                        color = SbbColors.BrandMaroon,
                        fontWeight = FontWeight.SemiBold
                    )
                }

                OutlinedButton(
                    onClick = {
                        IntentUtils.sendEmail(
                            context = context,
                            to = supportEmail,
                            subject = lang.pick("$shopName ऐप सहायता", "$shopName App Support"),
                            lang = lang
                        )
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Icon(Icons.Rounded.Email, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(supportEmail)
                }

                Button(
                    onClick = {
                        IntentUtils.openWhatsAppMessage(
                            context = context,
                            rawPhone = phone,
                            message = lang.pick("नमस्ते, मुझे ऐप सहायता चाहिए।", "Hello, I need app support."),
                            lang = lang
                        )
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = SbbColors.Emerald700)
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_whatsapp),
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(lang.pick("WhatsApp पर संपर्क करें", "Chat on WhatsApp"))
                }
            }
        }
    }

    if (showPrivacyPolicy) {
        PrivacyPolicyDialog(
            shopProfile = shopProfile,
            lang = lang,
            onDismiss = { showPrivacyPolicy = false }
        )
    }
}

@Composable
fun PrivacyPolicyDialog(
    shopProfile: ShopProfile?,
    lang: AppLanguage,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val shopName = FormatUtils.resolveShopDisplayName(shopProfile?.shopName, lang)
    val phone = shopProfile?.phone?.takeIf { it.isNotBlank() } ?: "+91 78799 97777"
    val address = shopProfile?.address?.takeIf { it.isNotBlank() }
        ?: lang.pick(
            "बड़ा पत्थर, रांझी, JDA मार्केट के पास, जबलपुर (म.प्र.)",
            "Bada Patthar, Ranjhi, Near JDA Market, Jabalpur (M.P.)"
        )
    val supportEmail = "shreebartan7777@gmail.com"

    Dialog(onDismissRequest = onDismiss) {
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 640.dp)
                .testTag("privacy_policy_dialog")
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.horizontalGradient(
                                listOf(SbbColors.BrandMaroon, SbbColors.BrandMaroonDeep)
                            )
                        )
                        .padding(start = 18.dp, end = 8.dp, top = 12.dp, bottom = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.VerifiedUser,
                            contentDescription = null,
                            tint = SbbColors.Amber300,
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = lang.pick("गोपनीयता नीति", "Privacy Policy"),
                            style = MaterialTheme.typography.titleLarge,
                            color = SbbColors.PureWhite
                        )
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = lang.pick("बंद करें", "Close"),
                            tint = SbbColors.PureWhite
                        )
                    }
                }

                Column(
                    modifier = Modifier
                        .weight(1f, fill = false)
                        .verticalScroll(rememberScrollState())
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = "$shopName — $address",
                        style = MaterialTheme.typography.labelMedium,
                        color = SbbColors.BrandMaroon,
                        fontWeight = FontWeight.Bold
                    )

                    PrivacySectionBlock(
                        title = lang.pick("1. ऐप का उद्देश्य (कोई ऑनलाइन पेमेंट नहीं)", "1. App Purpose (No In-App Payments)"),
                        body = lang.pick(
                            "यह ऐप $shopName के ग्राहकों को अपनी दुकान का उधारी व जमा खाता देखने, PDF स्टेटमेंट डाउनलोड करने और दुकान में उपलब्ध नए बर्तनों का कैटलॉग देखने के लिए बनाया गया है। ऐप के अंदर कोई भी ऑनलाइन खरीदारी, कार्ट, चेकआउट या पेमेंट प्रोसेसिंग नहीं होती — सभी लेन-देन केवल दुकान पर ही होते हैं।",
                            "This app allows customers of $shopName to view their shop credit/deposit ledger, download PDF statements, and browse utensils available at the store. No online purchases, checkout, or in-app payment processing take place in this app; all transactions happen directly at the physical store."
                        )
                    )

                    PrivacySectionBlock(
                        title = lang.pick("2. उपयोग की जाने वाली जानकारी", "2. Information We Use"),
                        body = lang.pick(
                            "खाता खोलने के लिए केवल आपका पंजीकृत WhatsApp मोबाइल नंबर, ग्राहक का नाम व दुकान खाता विवरण, और खाता/नए स्टॉक अलर्ट भेजने के लिए Firebase Notification टोकन उपयोग किया जाता है। यह ऐप आपकी बैकग्राउंड लोकेशन, कॉन्टैक्ट्स, कॉल लॉग या फ़ोन की फ़ाइलें एकत्र नहीं करता।",
                            "For account access, we only use your registered WhatsApp mobile number, customer name/ledger records managed by the shop, and a Firebase Cloud Messaging token for ledger & catalog alerts. This app does not collect background location, contacts, call logs, or personal device files."
                        )
                    )

                    PrivacySectionBlock(
                        title = lang.pick("3. डेटा सुरक्षा व अनुमतियाँ", "3. Data Security & Permissions"),
                        body = lang.pick(
                            "सभी डेटा सुरक्षित HTTPS के माध्यम से भेजा जाता है और केवल आपका खाता दिखाने व दुकान से सहायता देने के लिए उपयोग किया जाता है। हम आपका डेटा किसी तीसरे पक्ष या विज्ञापन कंपनी को न तो बेचते हैं और न ही साझा करते हैं। वैकल्पिक सुरक्षा हेतु फ़िंगरप्रिंट/पिन ऐप लॉक की सुविधा दी गई है।",
                            "All communication uses encrypted HTTPS and is used strictly to show your ledger and assist with shop inquiries. We never sell or share user data with third-party advertisers. Optional device Biometric/PIN app lock is available for local privacy."
                        )
                    )

                    PrivacySectionBlock(
                        title = lang.pick("4. डेटा हटाना एवं संपर्क", "4. Data Deletion & Support"),
                        body = lang.pick(
                            "अपना खाता डेटा अपडेट कराने, सुधार कराने या हटवाने के लिए आप सीधे $supportEmail पर ईमेल कर सकते हैं या दुकान के नंबर $phone पर संपर्क कर सकते हैं।",
                            "To update, correct, or request deletion of your account data, please email us at $supportEmail or contact the store at $phone."
                        )
                    )
                }

                HorizontalDivider(color = SbbColors.Slate200)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedButton(
                        onClick = {
                            IntentUtils.sendEmail(
                                context = context,
                                to = supportEmail,
                                subject = lang.pick("$shopName गोपनीयता अनुरोध", "$shopName Privacy Request"),
                                lang = lang
                            )
                        },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(Icons.Rounded.Email, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(lang.pick("ईमेल करें", "Email Us"), maxLines = 1)
                    }
                    Button(
                        onClick = onDismiss,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = SbbColors.BrandMaroon)
                    ) {
                        Text(lang.pick("ठीक है", "Got It"), color = SbbColors.PureWhite)
                    }
                }
            }
        }
    }
}

@Composable
private fun PrivacySectionBlock(title: String, body: String) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = SbbColors.WarmCardBg,
        border = BorderStroke(1.dp, SbbColors.Slate200),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                color = SbbColors.BrandMaroon
            )
            Text(
                text = body,
                style = MaterialTheme.typography.bodySmall,
                color = SbbColors.Slate700
            )
        }
    }
}

@Composable
fun BiometricLockScreen(
    customerName: String,
    shopName: String,
    lang: AppLanguage,
    activity: FragmentActivity?,
    onUnlocked: () -> Unit,
    onBiometricUnavailable: () -> Unit,
    onLogout: () -> Unit
) {
    var errorMessage by remember { mutableStateOf("") }
    var showLogoutConfirm by remember { mutableStateOf(false) }

    fun triggerAuth() {
        if (activity == null) {
            onUnlocked()
            return
        }
        if (!BiometricHelper.isAvailable(activity)) {
            onBiometricUnavailable()
            return
        }
        errorMessage = ""
        BiometricHelper.authenticate(
            activity = activity,
            title = lang.pick("$shopName अनलॉक करें", "Unlock $shopName"),
            subtitle = lang.pick("अपने खाते की सुरक्षा के लिए फिंगरप्रिंट या पिन दर्ज करें", "Verify with fingerprint or screen lock to access your ledger"),
            lang = lang,
            onSuccess = onUnlocked,
            onFailure = { err -> errorMessage = err }
        )
    }

    LaunchedEffect(Unit) {
        triggerAuth()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(SbbColors.BrandMaroon, SbbColors.BrandMaroonDeep)
                )
            )
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 440.dp)
                .verticalScroll(rememberScrollState())
        ) {
            Image(
                painter = painterResource(R.drawable.sbb_emblem),
                contentDescription = shopName,
                modifier = Modifier
                    .size(88.dp)
                    .clip(CircleShape)
                    .border(2.dp, SbbColors.RoyalGold, CircleShape)
            )
            BrandNameText(
                shopName = shopName,
                primaryFontSize = 23.sp,
                subFontSize = 12.5.sp,
                color = SbbColors.PureWhite,
                subColor = SbbColors.Amber300,
                stacked = true,
                horizontalAlignment = Alignment.CenterHorizontally,
                textAlign = TextAlign.Center
            )
            if (customerName.isNotBlank()) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SbbColors.BrandMaroonHover
                ) {
                    Text(
                        text = customerName,
                        style = MaterialTheme.typography.labelLarge,
                        color = SbbColors.Amber300,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
                    )
                }
            }
            Text(
                text = lang.pick(
                    "आपका खाता फिंगरप्रिंट / पिन लॉक से सुरक्षित है",
                    "Your ledger is protected with Fingerprint / Device Lock"
                ),
                style = MaterialTheme.typography.bodyMedium,
                color = SbbColors.Amber100,
                textAlign = TextAlign.Center
            )

            if (errorMessage.isNotBlank()) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = SbbColors.Crimson50.copy(alpha = 0.95f)
                ) {
                    Text(
                        text = errorMessage,
                        style = MaterialTheme.typography.bodySmall,
                        color = SbbColors.Crimson700,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            Button(
                onClick = { triggerAuth() },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp)
                    .testTag("biometric_unlock_button"),
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = SbbColors.RoyalGold,
                    contentColor = SbbColors.PureWhite
                )
            ) {
                Icon(Icons.Rounded.Fingerprint, contentDescription = null, modifier = Modifier.size(22.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = lang.pick("फिंगरप्रिंट / पिन से अनलॉक करें", "Unlock with Fingerprint / PIN"),
                    style = MaterialTheme.typography.titleMedium
                )
            }

            TextButton(
                onClick = { showLogoutConfirm = true },
                modifier = Modifier.testTag("biometric_logout_fallback")
            ) {
                Text(
                    text = lang.pick("खाते से लॉगआउट करें", "Sign out of account"),
                    color = SbbColors.Amber100
                )
            }
        }
    }

    if (showLogoutConfirm) {
        LogoutConfirmationDialog(
            lang = lang,
            onCancel = { showLogoutConfirm = false },
            onConfirm = {
                showLogoutConfirm = false
                onLogout()
            }
        )
    }
}

@Composable
private fun LanguageSwitcherBlock(
    lang: AppLanguage,
    onLanguageChange: (AppLanguage) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(
                imageVector = Icons.Rounded.Language,
                contentDescription = null,
                tint = SbbColors.BrandMaroon,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = lang.pick("भाषा चुनें (Language)", "Choose Language"),
                style = MaterialTheme.typography.titleSmall,
                color = SbbColors.InkPrimary
            )
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Surface(
                onClick = { onLanguageChange(AppLanguage.HI) },
                modifier = Modifier
                    .weight(1f)
                    .height(44.dp)
                    .testTag("lang_hi_btn"),
                shape = RoundedCornerShape(12.dp),
                color = if (lang == AppLanguage.HI) SbbColors.BrandMaroon else SbbColors.Slate50,
                border = BorderStroke(1.dp, if (lang == AppLanguage.HI) SbbColors.BrandMaroon else SbbColors.Slate200)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Text(
                        text = "हिंदी",
                        style = MaterialTheme.typography.labelLarge,
                        color = if (lang == AppLanguage.HI) SbbColors.PureWhite else SbbColors.InkPrimary
                    )
                }
            }
            Surface(
                onClick = { onLanguageChange(AppLanguage.EN) },
                modifier = Modifier
                    .weight(1f)
                    .height(44.dp)
                    .testTag("lang_en_btn"),
                shape = RoundedCornerShape(12.dp),
                color = if (lang == AppLanguage.EN) SbbColors.BrandMaroon else SbbColors.Slate50,
                border = BorderStroke(1.dp, if (lang == AppLanguage.EN) SbbColors.BrandMaroon else SbbColors.Slate200)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Text(
                        text = "English",
                        style = MaterialTheme.typography.labelLarge,
                        color = if (lang == AppLanguage.EN) SbbColors.PureWhite else SbbColors.InkPrimary
                    )
                }
            }
        }
    }
}

private enum class NotificationFilterTab {
    ALL,
    UNREAD,
    LEDGER,
    OFFERS
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NotificationsFloatingDropdown(
    visible: Boolean,
    state: AppUiState,
    bellCenterXPx: Float,
    onDismiss: () -> Unit,
    onDismissNotification: (String) -> Unit,
    onMarkAllRead: () -> Unit,
    onClearAll: () -> Unit,
    onSelectNotification: (com.shreebartan.ranjhi.app.data.model.AppNotification) -> Unit
) {
    val lang = state.language
    val context = LocalContext.current
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()

    var selectedFilter by remember { mutableStateOf(NotificationFilterTab.ALL) }
    var isClearing by remember { mutableStateOf(false) }
    val hiddenIds = remember { mutableStateListOf<String>() }

    // Reset local filter/animation state cleanly each time dropdown opens
    LaunchedEffect(visible) {
        if (visible) {
            selectedFilter = NotificationFilterTab.ALL
            hiddenIds.clear()
            isClearing = false
        }
    }

    BackHandler(enabled = visible) {
        if (!isClearing) onDismiss()
    }

    val allItems = state.allNotifications
    val unreadIds = remember(allItems, state.readNotificationIds) {
        allItems.filter { !state.readNotificationIds.contains(it.id) }.map { it.id }.toSet()
    }
    val filteredItems = remember(allItems, selectedFilter, unreadIds) {
        when (selectedFilter) {
            NotificationFilterTab.ALL -> allItems
            NotificationFilterTab.UNREAD -> allItems.filter { unreadIds.contains(it.id) }
            NotificationFilterTab.LEDGER -> allItems.filter {
                it.type.equals("ledger", ignoreCase = true) ||
                    it.type.equals("reminder", ignoreCase = true) ||
                    it.tab.equals("ledger", ignoreCase = true)
            }
            NotificationFilterTab.OFFERS -> allItems.filter {
                it.type.equals("product", ignoreCase = true) ||
                    it.type.equals("notice", ignoreCase = true) ||
                    it.tab.equals("catalog", ignoreCase = true)
            }
        }
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val containerWidthPx = constraints.maxWidth.toFloat().coerceAtLeast(1f)
        val fallbackBellX = containerWidthPx - with(density) { 142.dp.toPx() }
        val resolvedBellX = if (bellCenterXPx > 0f) bellCenterXPx else fallbackBellX
        val pivotFractionX = (resolvedBellX / containerWidthPx).coerceIn(0.15f, 0.90f)

        // Subtle dark scrim behind dropdown — tap outside to smoothly pop shut
        AnimatedVisibility(
            visible = visible,
            enter = fadeIn(animationSpec = tween(180)),
            exit = fadeOut(animationSpec = tween(160))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.28f))
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null
                    ) {
                        if (!isClearing) onDismiss()
                    }
            )
        }

        // Top Floating Dropdown Card popping directly out from beneath the Bell icon
        AnimatedVisibility(
            visible = visible,
            enter = scaleIn(
                initialScale = 0.88f,
                transformOrigin = TransformOrigin(pivotFractionX, 0f),
                animationSpec = spring(
                    dampingRatio = 0.84f,
                    stiffness = Spring.StiffnessMediumLow
                )
            ) + fadeIn(animationSpec = tween(160)) + expandVertically(
                expandFrom = Alignment.Top,
                animationSpec = tween(200)
            ),
            exit = scaleOut(
                targetScale = 0.90f,
                transformOrigin = TransformOrigin(pivotFractionX, 0f),
                animationSpec = tween(170)
            ) + fadeOut(animationSpec = tween(150)) + shrinkVertically(
                shrinkTowards = Alignment.Top,
                animationSpec = tween(180)
            ),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth()
                .widthIn(max = 520.dp)
                .padding(horizontal = 14.dp)
        ) {
            val horizontalPadPx = with(density) { 14.dp.toPx() }
            val cardWidthPx = (containerWidthPx - horizontalPadPx * 2f).coerceAtLeast(1f)
            val caretTipX = (resolvedBellX - horizontalPadPx).coerceIn(
                with(density) { 36.dp.toPx() },
                cardWidthPx - with(density) { 36.dp.toPx() }
            )

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 2.dp)
            ) {
                // Upward pointer triangle pointing straight to the Top Bar Bell icon
                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(10.dp)
                ) {
                    val halfBase = 10.dp.toPx()
                    val tipX = caretTipX.coerceIn(halfBase + 16.dp.toPx(), size.width - halfBase - 16.dp.toPx())
                    val path = Path().apply {
                        moveTo(tipX, 0f)
                        lineTo(tipX - halfBase, size.height + 1f)
                        lineTo(tipX + halfBase, size.height + 1f)
                        close()
                    }
                    drawPath(path = path, color = SbbColors.PureWhite)
                }

                // Clean White Floating Dropdown Card
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = SbbColors.PureWhite,
                    shadowElevation = 14.dp,
                    border = BorderStroke(1.dp, SbbColors.Slate200),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("notifications_floating_card")
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        // Header: Notifications + Mark all read + Clear All
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(start = 16.dp, end = 10.dp, top = 12.dp, bottom = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = lang.pick("सूचनाएँ", "Notifications"),
                                style = MaterialTheme.typography.titleLarge.copy(
                                    fontSize = 19.sp,
                                    fontWeight = FontWeight.ExtraBold
                                ),
                                color = SbbColors.InkPrimary
                            )

                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                if (unreadIds.isNotEmpty()) {
                                    TextButton(
                                        enabled = !isClearing,
                                        onClick = onMarkAllRead,
                                        modifier = Modifier.testTag("notifications_mark_all_read")
                                    ) {
                                        Text(
                                            text = lang.pick("सभी पढ़ें", "Mark read"),
                                            style = MaterialTheme.typography.labelLarge.copy(
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.Bold
                                            ),
                                            color = SbbColors.BrandMaroon
                                        )
                                    }
                                }
                                if (allItems.isNotEmpty()) {
                                    TextButton(
                                        enabled = !isClearing,
                                        onClick = {
                                            if (isClearing || allItems.isEmpty()) return@TextButton
                                            isClearing = true
                                            val idsToSlide = filteredItems.map { it.id }.ifEmpty { allItems.map { it.id } }
                                            scope.launch {
                                                // Smooth, ultra-light staggered slide-out to right, then auto-close dropdown
                                                val stepMs = if (idsToSlide.size <= 5) 60L else (300L / idsToSlide.size).coerceAtLeast(24L)
                                                idsToSlide.forEach { id ->
                                                    hiddenIds.add(id)
                                                    delay(stepMs)
                                                }
                                                delay(210L)
                                                onClearAll()
                                                delay(110L)
                                                onDismiss()
                                                hiddenIds.clear()
                                                isClearing = false
                                            }
                                        },
                                        modifier = Modifier.testTag("notifications_clear_all")
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.DeleteSweep,
                                            contentDescription = null,
                                            tint = SbbColors.Rose600,
                                            modifier = Modifier.size(17.dp)
                                        )
                                        Spacer(modifier = Modifier.width(3.dp))
                                        Text(
                                            text = lang.pick("सभी हटाएँ", "Clear All"),
                                            style = MaterialTheme.typography.labelLarge.copy(
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.Bold
                                            ),
                                            color = SbbColors.Rose600
                                        )
                                    }
                                }
                            }
                        }

                        HorizontalDivider(color = SbbColors.Slate200, thickness = 1.dp)

                        // Filter Chips Row (All / Unread / Ledger / Offers)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                                .padding(horizontal = 14.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            val tabs = listOf(
                                NotificationFilterTab.ALL to lang.pick("सभी", "All"),
                                NotificationFilterTab.UNREAD to lang.pick("नई", "Unread"),
                                NotificationFilterTab.LEDGER to lang.pick("खाता", "Ledger"),
                                NotificationFilterTab.OFFERS to lang.pick("ऑफ़र", "Offers")
                            )
                            tabs.forEach { (tab, label) ->
                                val isSelected = selectedFilter == tab
                                Surface(
                                    onClick = { if (!isClearing) selectedFilter = tab },
                                    shape = RoundedCornerShape(999.dp),
                                    color = if (isSelected) SbbColors.BrandMaroon else SbbColors.PureWhite,
                                    border = BorderStroke(
                                        width = 1.dp,
                                        color = if (isSelected) SbbColors.BrandMaroon else SbbColors.Slate200
                                    ),
                                    modifier = Modifier.testTag("notif_filter_${tab.name.lowercase()}")
                                ) {
                                    Text(
                                        text = if (tab == NotificationFilterTab.UNREAD && unreadIds.isNotEmpty()) {
                                            "$label (${unreadIds.size})"
                                        } else {
                                            label
                                        },
                                        style = MaterialTheme.typography.labelLarge.copy(
                                            fontSize = 13.sp,
                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                        ),
                                        color = if (isSelected) SbbColors.PureWhite else SbbColors.Slate700,
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp)
                                    )
                                }
                            }
                        }

                        // Scrollable Notification Cards List
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(max = 390.dp)
                                .verticalScroll(rememberScrollState())
                                .padding(start = 12.dp, end = 12.dp, bottom = 12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            if (filteredItems.isEmpty()) {
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 26.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Box(
                                        contentAlignment = Alignment.Center,
                                        modifier = Modifier
                                            .size(52.dp)
                                            .clip(CircleShape)
                                            .background(SbbColors.Amber50)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.NotificationsNone,
                                            contentDescription = null,
                                            tint = SbbColors.BrandMaroon,
                                            modifier = Modifier.size(28.dp)
                                        )
                                    }
                                    Text(
                                        text = lang.pick("अभी कोई सूचना नहीं है", "No notifications yet"),
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                        color = SbbColors.InkPrimary
                                    )
                                    Text(
                                        text = lang.pick(
                                            "नई सूचना या ऑफर आते ही यहाँ दिखेंगे",
                                            "New ledger alerts and offers will appear here"
                                        ),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SbbColors.Slate500,
                                        textAlign = TextAlign.Center
                                    )
                                }
                            } else {
                                filteredItems.forEach { item ->
                                    key(item.id) {
                                        val isCardVisible = !hiddenIds.contains(item.id)
                                        val isUnread = unreadIds.contains(item.id)
                                        val timeLabel = remember(item.timestampMs, lang) {
                                            formatNotificationTime(item.timestampMs, lang)
                                        }

                                        val (pillText, pillBg, pillIcon) = when {
                                            item.type.equals("reminder", ignoreCase = true) -> Triple(
                                                lang.pick("भुगतान", "Payment"),
                                                SbbColors.RoyalGold,
                                                Icons.Rounded.ReceiptLong
                                            )
                                            item.type.equals("product", ignoreCase = true) ||
                                                item.tab.equals("catalog", ignoreCase = true) -> Triple(
                                                lang.pick("ऑफ़र", "Offer"),
                                                SbbColors.BrandMaroon,
                                                Icons.Rounded.LocalOffer
                                            )
                                            item.type.equals("notice", ignoreCase = true) -> Triple(
                                                lang.pick("दुकान सूचना", "Shop Notice"),
                                                Color(0xFF2563EB),
                                                Icons.Rounded.Campaign
                                            )
                                            else -> Triple(
                                                lang.pick("खाता", "Transaction"),
                                                SbbColors.Emerald700,
                                                Icons.Rounded.ReceiptLong
                                            )
                                        }

                                        val dismissState = rememberSwipeToDismissBoxState(
                                            confirmValueChange = { value ->
                                                if (!isClearing && (
                                                        value == SwipeToDismissBoxValue.StartToEnd ||
                                                            value == SwipeToDismissBoxValue.EndToStart
                                                        )
                                                ) {
                                                    onDismissNotification(item.id)
                                                    true
                                                } else {
                                                    false
                                                }
                                            }
                                        )

                                        AnimatedVisibility(
                                            visible = isCardVisible,
                                            exit = slideOutHorizontally(
                                                targetOffsetX = { fullWidth -> fullWidth },
                                                animationSpec = tween(durationMillis = 200)
                                            ) + fadeOut(
                                                animationSpec = tween(durationMillis = 170)
                                            ) + shrinkVertically(
                                                animationSpec = tween(durationMillis = 190)
                                            )
                                        ) {
                                            SwipeToDismissBox(
                                                state = dismissState,
                                                enableDismissFromStartToEnd = !isClearing,
                                                enableDismissFromEndToStart = !isClearing,
                                                backgroundContent = {
                                                    val dir = dismissState.dismissDirection
                                                    val isSwiping = dir == SwipeToDismissBoxValue.StartToEnd ||
                                                        dir == SwipeToDismissBoxValue.EndToStart
                                                    val bgColor = if (isSwiping) Color(0xFFFEE2E2) else Color.Transparent
                                                    val alignment = if (dir == SwipeToDismissBoxValue.StartToEnd) {
                                                        Alignment.CenterStart
                                                    } else {
                                                        Alignment.CenterEnd
                                                    }
                                                    Box(
                                                        contentAlignment = alignment,
                                                        modifier = Modifier
                                                            .fillMaxSize()
                                                            .clip(RoundedCornerShape(14.dp))
                                                            .background(bgColor)
                                                            .padding(horizontal = 16.dp)
                                                    ) {
                                                        if (isSwiping) {
                                                            Row(
                                                                verticalAlignment = Alignment.CenterVertically,
                                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                                            ) {
                                                                Icon(
                                                                    imageVector = Icons.Rounded.DeleteOutline,
                                                                    contentDescription = lang.pick("हटाएँ", "Dismiss"),
                                                                    tint = SbbColors.Rose600,
                                                                    modifier = Modifier.size(19.dp)
                                                                )
                                                                Text(
                                                                    text = lang.pick("हटाएँ", "Remove"),
                                                                    style = MaterialTheme.typography.labelMedium.copy(
                                                                        fontSize = 12.5.sp,
                                                                        fontWeight = FontWeight.Bold
                                                                    ),
                                                                    color = SbbColors.Rose600
                                                                )
                                                            }
                                                        }
                                                    }
                                                },
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .testTag("notif_swipe_${item.id}")
                                            ) {
                                                Surface(
                                                    onClick = { if (!isClearing) onSelectNotification(item) },
                                                    shape = RoundedCornerShape(14.dp),
                                                    color = if (isUnread) Color(0xFFFFFBF2) else SbbColors.PureWhite,
                                                    border = BorderStroke(
                                                        width = if (isUnread) 1.2.dp else 1.dp,
                                                        color = if (isUnread) SbbColors.RoyalGoldLight else SbbColors.Slate200
                                                    ),
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .testTag("notif_card_${item.id}")
                                                ) {
                                                    Row(
                                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 9.dp),
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                                    ) {
                                                        // Left: Compact Thumbnail photo or clean icon circle
                                                        if (!item.imageUrl.isNullOrBlank()) {
                                                            val thumbReq = remember(item.imageUrl) {
                                                                ImageRequest.Builder(context)
                                                                    .data(FormatUtils.getCatalogThumbnailUrl(item.imageUrl, widthPx = 140))
                                                                    .size(140)
                                                                    .crossfade(true)
                                                                    .diskCachePolicy(CachePolicy.ENABLED)
                                                                    .memoryCachePolicy(CachePolicy.ENABLED)
                                                                    .build()
                                                            }
                                                            AsyncImage(
                                                                model = thumbReq,
                                                                contentDescription = item.title,
                                                                contentScale = ContentScale.Crop,
                                                                modifier = Modifier
                                                                    .size(38.dp)
                                                                    .clip(CircleShape)
                                                                    .border(1.dp, SbbColors.Slate200, CircleShape)
                                                            )
                                                        } else {
                                                            Box(
                                                                contentAlignment = Alignment.Center,
                                                                modifier = Modifier
                                                                    .size(36.dp)
                                                                    .clip(CircleShape)
                                                                    .background(pillBg.copy(alpha = 0.12f))
                                                            ) {
                                                                Icon(
                                                                    imageVector = pillIcon,
                                                                    contentDescription = null,
                                                                    tint = pillBg,
                                                                    modifier = Modifier.size(19.dp)
                                                                )
                                                            }
                                                        }

                                                        // Middle: Compact Pill + Time + Title + Body
                                                        Column(
                                                            modifier = Modifier.weight(1f),
                                                            verticalArrangement = Arrangement.spacedBy(2.5.dp)
                                                        ) {
                                                            Row(
                                                                modifier = Modifier.fillMaxWidth(),
                                                                verticalAlignment = Alignment.CenterVertically,
                                                                horizontalArrangement = Arrangement.SpaceBetween
                                                            ) {
                                                                Surface(
                                                                    shape = RoundedCornerShape(999.dp),
                                                                    color = pillBg
                                                                ) {
                                                                    Text(
                                                                        text = pillText,
                                                                        style = MaterialTheme.typography.labelSmall.copy(
                                                                            fontSize = 10.sp,
                                                                            fontWeight = FontWeight.Bold
                                                                        ),
                                                                        color = SbbColors.PureWhite,
                                                                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                                                                    )
                                                                }
                                                                Row(
                                                                    verticalAlignment = Alignment.CenterVertically,
                                                                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                                                                ) {
                                                                    if (timeLabel.isNotBlank()) {
                                                                        Text(
                                                                            text = timeLabel,
                                                                            style = MaterialTheme.typography.labelSmall.copy(
                                                                                fontSize = 10.5.sp
                                                                            ),
                                                                            color = SbbColors.Slate500
                                                                        )
                                                                    }
                                                                    if (isUnread) {
                                                                        Box(
                                                                            modifier = Modifier
                                                                                .size(7.dp)
                                                                                .clip(CircleShape)
                                                                                .background(SbbColors.BrandMaroon)
                                                                        )
                                                                    }
                                                                }
                                                            }

                                                            Text(
                                                                text = item.title,
                                                                style = MaterialTheme.typography.titleSmall.copy(
                                                                    fontSize = 14.sp,
                                                                    lineHeight = 18.sp,
                                                                    fontWeight = FontWeight.Bold
                                                                ),
                                                                color = SbbColors.InkPrimary,
                                                                maxLines = 1,
                                                                overflow = TextOverflow.Ellipsis
                                                            )

                                                            if (item.body.isNotBlank()) {
                                                                Text(
                                                                    text = item.body,
                                                                    style = MaterialTheme.typography.bodySmall.copy(
                                                                        fontSize = 12.sp,
                                                                        lineHeight = 16.sp
                                                                    ),
                                                                    color = SbbColors.Slate700,
                                                                    maxLines = 2,
                                                                    overflow = TextOverflow.Ellipsis
                                                                )
                                                            }
                                                        }

                                                        // Right: Subtle chevron cue for direct tap-to-open
                                                        Icon(
                                                            imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                                                            contentDescription = null,
                                                            tint = SbbColors.Slate500,
                                                            modifier = Modifier.size(18.dp)
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }

                                // Subtle compact hint for tap-to-open & swipe-to-dismiss
                                Text(
                                    text = lang.pick(
                                        "खोलने के लिए टैप करें · हटाने के लिए दाएँ या बाएँ स्वाइप करें",
                                        "Tap to open · Swipe left or right to dismiss"
                                    ),
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontSize = 11.sp
                                    ),
                                    color = SbbColors.Slate500,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(top = 2.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun formatNotificationTime(timestampMs: Long, lang: AppLanguage): String {
    if (timestampMs <= 0L) return ""
    return runCatching {
        val diffMs = (System.currentTimeMillis() - timestampMs).coerceAtLeast(0L)
        val diffMin = diffMs / 60_000L
        if (diffMin < 1L) return lang.pick("अभी", "Just now")
        if (diffMin < 60L) return lang.pick("${diffMin} मि. पहले", "${diffMin}m ago")
        val now = Calendar.getInstance()
        val cal = Calendar.getInstance().apply { timeInMillis = timestampMs }
        val sameDay = now.get(Calendar.YEAR) == cal.get(Calendar.YEAR) &&
            now.get(Calendar.DAY_OF_YEAR) == cal.get(Calendar.DAY_OF_YEAR)
        val timeFmt = SimpleDateFormat("hh:mm a", Locale.ENGLISH)
        val timePart = timeFmt.format(Date(timestampMs))
        if (sameDay) {
            "${lang.pick("आज", "Today")} · $timePart"
        } else {
            val dateFmt = SimpleDateFormat("dd MMM", Locale.ENGLISH)
            "${dateFmt.format(Date(timestampMs))} · $timePart"
        }
    }.getOrDefault("")
}
