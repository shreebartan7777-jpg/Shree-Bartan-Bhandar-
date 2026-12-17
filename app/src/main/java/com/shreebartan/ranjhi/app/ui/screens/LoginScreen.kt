package com.shreebartan.ranjhi.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.shreebartan.ranjhi.app.R
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.Customer
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import com.shreebartan.ranjhi.app.ui.components.BrandNameText
import com.shreebartan.ranjhi.app.ui.components.SbbProductImage
import com.shreebartan.ranjhi.app.ui.theme.SbbColors
import com.shreebartan.ranjhi.app.ui.theme.SbbMonoFontFamily
import com.shreebartan.ranjhi.app.ui.util.IntentUtils
import com.shreebartan.ranjhi.app.ui.viewmodel.AppUiState
import com.shreebartan.ranjhi.app.ui.viewmodel.WhatsAppLoginStatus
import java.util.Locale

@Composable
fun LoginScreen(
    state: AppUiState,
    onSetLanguage: (AppLanguage) -> Unit,
    onStartWhatsAppLogin: () -> Unit,
    onCloseWhatsAppModal: () -> Unit,
    onCheckWhatsAppNow: () -> Unit,
    onEnterGuestMode: () -> Unit,
    onPickPendingCustomer: (Customer) -> Unit,
    onDismissPendingPicker: () -> Unit,
    onDemoLogin: (String) -> Unit
) {
    val context = LocalContext.current
    val lang = state.language
    val shopProfile = state.shopProfile
    val shopName = FormatUtils.resolveShopDisplayName(shopProfile?.shopName, lang)
    val shopAddress = shopProfile?.address?.takeIf { it.isNotBlank() }
        ?: lang.pick(
            "बड़ा पत्थर, रांझी, JDA मार्केट के पास, जबलपुर (म.प्र.)",
            "Bada Patthar, Ranjhi, Near JDA Market, Jabalpur (M.P.)"
        )
    val shopPhone = shopProfile?.phone?.takeIf { it.isNotBlank() } ?: "+91 78799 97777"

    var demoPin by remember { mutableStateOf("") }
    var privacyOpen by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SbbColors.BrandSurface)
            .verticalScroll(rememberScrollState())
            .navigationBarsPadding()
    ) {
        // Translucent Dark Maroon Royal Hero Header over modern utensils showroom shelf backdrop
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF420814))
        ) {
            Image(
                painter = painterResource(id = R.drawable.img_utensils_shelf_1797327372342),
                contentDescription = shopName,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .matchParentSize()
                    .alpha(0.92f)
            )

            // Balanced Translucent Dark Maroon Glass Overlay — shelves shine through while text stays razor-sharp
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                Color(0xFF5E1021).copy(alpha = 0.68f),
                                Color(0xFF520C1C).copy(alpha = 0.72f),
                                Color(0xFF3E0713).copy(alpha = 0.80f)
                            )
                        )
                    )
            )

            // Subtle translucent glass sheen along the top edge
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.06f),
                                Color.Transparent,
                                Color.Black.copy(alpha = 0.10f)
                            )
                        )
                    )
            )

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 20.dp, vertical = 20.dp)
            ) {
                // Top Row: Elevated Shop Emblem + Golden Shop Name + Translucent Language Switcher
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.weight(1f)
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = Color(0xFF740215),
                            shadowElevation = 6.dp,
                            border = BorderStroke(2.dp, SbbColors.RoyalGold),
                            modifier = Modifier.size(58.dp)
                        ) {
                            Image(
                                painter = painterResource(id = R.drawable.sbb_emblem),
                                contentDescription = shopName,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            BrandNameText(
                                shopName = shopName,
                                primaryFontSize = 21.sp,
                                subFontSize = 11.sp,
                                color = Color(0xFFFCD34D),
                                subColor = Color(0xFFFDE68A),
                                stacked = true
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = lang.pick(
                                    "रांझी, जबलपुर · डिजिटल खाता बही एवं कैटलॉग",
                                    "Ranjhi, Jabalpur · Digital Ledger & Catalog"
                                ),
                                style = MaterialTheme.typography.bodySmall.copy(
                                    fontWeight = FontWeight.Medium
                                ),
                                color = Color(0xFFFFE4E6).copy(alpha = 0.90f)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.width(8.dp))

                    // Translucent Glass Language Toggle
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color.White.copy(alpha = 0.14f))
                            .border(1.dp, Color.White.copy(alpha = 0.28f), RoundedCornerShape(12.dp))
                            .padding(3.dp)
                    ) {
                        LanguageChip(
                            label = "हिंदी",
                            selected = lang == AppLanguage.HI,
                            onClick = { onSetLanguage(AppLanguage.HI) },
                            tag = "lang_hi_button"
                        )
                        LanguageChip(
                            label = "EN",
                            selected = lang == AppLanguage.EN,
                            onClick = { onSetLanguage(AppLanguage.EN) },
                            tag = "lang_en_button"
                        )
                    }
                }

                Spacer(modifier = Modifier.height(20.dp))

                Text(
                    text = lang.pick(
                        "आपकी बही-खाता जानकारी और बर्तन कैटलॉग, अब हर समय आपके साथ",
                        "Your Account Ledger & Utensils Catalog, Always With You"
                    ),
                    style = MaterialTheme.typography.headlineSmall.copy(
                        fontWeight = FontWeight.ExtraBold
                    ),
                    color = Color.White,
                    lineHeight = 30.sp
                )

                Spacer(modifier = Modifier.height(8.dp))

                Text(
                    text = lang.pick(
                        "अपना उधार व जमा हिसाब देखें, PDF स्टेटमेंट डाउनलोड करें और नए बर्तनों की कीमत व जानकारी देखकर सीधे WhatsApp पर पूछताछ करें।",
                        "Check your credit & deposits, download PDF statements, and browse utensils with prices to enquire directly on WhatsApp."
                    ),
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color(0xFFFFE4E6).copy(alpha = 0.92f)
                )

                Spacer(modifier = Modifier.height(14.dp))
                HorizontalDivider(color = Color.White.copy(alpha = 0.18f))
                Spacer(modifier = Modifier.height(12.dp))

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(
                        imageVector = Icons.Default.LocationOn,
                        contentDescription = null,
                        tint = Color(0xFFFCD34D),
                        modifier = Modifier.size(17.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = shopAddress,
                        style = MaterialTheme.typography.bodySmall.copy(
                            fontWeight = FontWeight.Medium
                        ),
                        color = Color(0xFFFFF1F2).copy(alpha = 0.92f),
                        modifier = Modifier.weight(1f)
                    )
                }

                Spacer(modifier = Modifier.height(8.dp))

                Surface(
                    onClick = {
                        IntentUtils.openWhatsAppMessage(
                            context,
                            shopPhone,
                            lang.pick("नमस्ते $shopName, मुझे जानकारी चाहिए।", "Hello $shopName, I have an inquiry."),
                            lang
                        )
                    },
                    shape = RoundedCornerShape(10.dp),
                    color = Color.White.copy(alpha = 0.10f),
                    border = BorderStroke(1.dp, Color(0xFFFCD34D).copy(alpha = 0.30f))
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                    ) {
                        Icon(
                            painter = painterResource(R.drawable.ic_whatsapp),
                            contentDescription = lang.pick("WhatsApp पर संपर्क करें", "Contact on WhatsApp"),
                            tint = Color(0xFF4ADE80),
                            modifier = Modifier.size(17.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = shopPhone,
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontFamily = SbbMonoFontFamily,
                                fontWeight = FontWeight.Bold
                            ),
                            color = Color(0xFFFCD34D)
                        )
                    }
                }
            }

            // Subtle royal gold accent divider separating hero header from login card surface
            HorizontalDivider(
                color = SbbColors.RoyalGold.copy(alpha = 0.55f),
                thickness = 1.5.dp,
                modifier = Modifier.align(Alignment.BottomCenter)
            )
        }

        // Login Card Container
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Card(
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
                border = BorderStroke(1.dp, SbbColors.Slate200),
                elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 520.dp)
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = lang.pick("ग्राहक लॉगिन", "Customer Login"),
                            style = MaterialTheme.typography.titleLarge,
                            color = SbbColors.InkPrimary
                        )
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = SbbColors.Emerald50,
                            border = BorderStroke(1.dp, SbbColors.Emerald600.copy(alpha = 0.3f))
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.VerifiedUser,
                                    contentDescription = null,
                                    tint = SbbColors.Emerald700,
                                    modifier = Modifier.size(14.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = lang.pick("WhatsApp सुरक्षित", "WhatsApp Verified"),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SbbColors.Emerald700,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(6.dp))

                    Text(
                        text = lang.pick(
                            "केवल अपने पंजीकृत WhatsApp नंबर से 1-टैप में सुरक्षित लॉगिन करें। किसी PIN या पासवर्ड की आवश्यकता नहीं।",
                            "Sign in securely in 1 tap using your registered WhatsApp number. No PIN or password required."
                        ),
                        style = MaterialTheme.typography.bodySmall,
                        color = SbbColors.Slate500
                    )

                    Spacer(modifier = Modifier.height(16.dp))

                    // 3-Step Visual Guide
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = SbbColors.Amber50,
                        border = BorderStroke(1.dp, SbbColors.RoyalGoldLight.copy(alpha = 0.45f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            StepGuideRow(
                                number = "1",
                                text = lang.pick(
                                    "नीचे \"WhatsApp से 1-टैप लॉगिन करें\" बटन पर टैप करें।",
                                    "Tap \"1-Tap Login with WhatsApp\" below."
                                )
                            )
                            StepGuideRow(
                                number = "2",
                                text = lang.pick(
                                    "WhatsApp में पहले से लिखा वेरिफिकेशन कोड Send करें।",
                                    "Send the pre-filled verification code in WhatsApp."
                                )
                            )
                            StepGuideRow(
                                number = "3",
                                text = lang.pick(
                                    "वापस ऐप पर आएं — आपका खाता अपने-आप खुल जाएगा।",
                                    "Return to this app — your ledger opens automatically."
                                )
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(18.dp))

                    // Primary WhatsApp 1-Tap Login Button
                    Button(
                        onClick = onStartWhatsAppLogin,
                        enabled = state.whatsAppLogin.status != WhatsAppLoginStatus.STARTING,
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = SbbColors.Emerald600,
                            contentColor = Color.White
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 54.dp)
                            .testTag("whatsapp_login_button")
                    ) {
                        if (state.whatsAppLogin.status == WhatsAppLoginStatus.STARTING) {
                            CircularProgressIndicator(
                                color = Color.White,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(20.dp)
                            )
                        } else {
                            Icon(
                                painter = painterResource(R.drawable.ic_whatsapp),
                                contentDescription = null,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = lang.pick(
                                "WhatsApp से 1-टैप लॉगिन करें",
                                "1-Tap Login with WhatsApp"
                            ),
                            style = MaterialTheme.typography.titleMedium,
                            color = Color.White
                        )
                    }

                    // Guest Mode Button (only when catalog is enabled)
                    if (state.catalogEnabled) {
                        Spacer(modifier = Modifier.height(12.dp))
                        OutlinedButton(
                            onClick = onEnterGuestMode,
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, SbbColors.RoyalGold.copy(alpha = 0.55f)),
                            colors = ButtonDefaults.outlinedButtonColors(
                                containerColor = SbbColors.BrandSurface,
                                contentColor = SbbColors.BrandMaroon
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 50.dp)
                                .testTag("guest_catalog_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.ShoppingBag,
                                contentDescription = null,
                                tint = SbbColors.RoyalGold,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = lang.pick(
                                    "गेस्ट मोड — बर्तन कैटलॉग देखें",
                                    "Continue as Guest — Browse Catalog"
                                ),
                                style = MaterialTheme.typography.labelLarge,
                                color = SbbColors.BrandMaroon
                            )
                        }
                    }

                    // Optional Demo Reviewer Login if server explicitly enables it
                    if (state.demoAuthConfig.enabled) {
                        Spacer(modifier = Modifier.height(14.dp))
                        HorizontalDivider(color = SbbColors.Slate200)
                        Spacer(modifier = Modifier.height(12.dp))
                        if (state.demoAuthConfig.pinRequired) {
                            OutlinedTextField(
                                value = demoPin,
                                onValueChange = { demoPin = it },
                                label = { Text(lang.pick("डेमो रिव्यू PIN", "Demo Review PIN")) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                        }
                        if (state.demoError.isNotBlank()) {
                            Text(
                                text = state.demoError,
                                style = MaterialTheme.typography.bodySmall,
                                color = SbbColors.Crimson700,
                                modifier = Modifier.padding(bottom = 6.dp)
                            )
                        }
                        OutlinedButton(
                            onClick = { onDemoLogin(demoPin) },
                            enabled = !state.demoLoading,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                                .testTag("demo_login_button")
                        ) {
                            if (state.demoLoading) {
                                CircularProgressIndicator(
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(18.dp)
                                )
                            } else {
                                Text(lang.pick("डेमो खाता खोलें", "Open Demo Account"))
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))
                    HorizontalDivider(color = SbbColors.Slate100)
                    Spacer(modifier = Modifier.height(12.dp))

                    Row(verticalAlignment = Alignment.Top) {
                        Icon(
                            imageVector = Icons.Default.VerifiedUser,
                            contentDescription = null,
                            tint = SbbColors.Emerald600,
                            modifier = Modifier
                                .size(16.dp)
                                .padding(top = 2.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = lang.pick(
                                "यह लॉगिन केवल आपके फोन के असली WhatsApp नंबर से सत्यापित होता है, इसलिए कोई अन्य व्यक्ति आपका खाता नहीं खोल सकता।",
                                "This login verifies directly from your real WhatsApp number, so nobody else can access your account."
                            ),
                            style = MaterialTheme.typography.bodySmall,
                            color = SbbColors.Slate500
                        )
                    }

                    Spacer(modifier = Modifier.height(6.dp))
                    TextButton(
                        onClick = { privacyOpen = true },
                        modifier = Modifier
                            .align(Alignment.CenterHorizontally)
                            .heightIn(min = 48.dp)
                            .testTag("login_privacy_policy_btn")
                    ) {
                        Icon(
                            imageVector = Icons.Default.VerifiedUser,
                            contentDescription = null,
                            tint = SbbColors.BrandMaroon,
                            modifier = Modifier.size(15.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = lang.pick("गोपनीयता नीति (Privacy Policy)", "Privacy Policy"),
                            style = MaterialTheme.typography.labelMedium,
                            color = SbbColors.BrandMaroon,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
        }
    }

    if (privacyOpen) {
        PrivacyPolicyDialog(
            shopProfile = shopProfile,
            lang = lang,
            onDismiss = { privacyOpen = false }
        )
    }

    // WhatsApp Verification Modal Dialog
    if (state.whatsAppLogin.open) {
        WhatsAppVerificationDialog(
            state = state,
            shopName = shopName,
            shopPhone = shopPhone,
            onDismiss = onCloseWhatsAppModal,
            onRetry = onStartWhatsAppLogin,
            onCheckNow = onCheckWhatsAppNow,
            onOpenWhatsApp = { url -> IntentUtils.openExternalUrl(context, url, lang) }
        )
    }

    // Multi-Account Picker Dialog
    state.pendingAccountPicker?.let { (_, customers) ->
        Dialog(onDismissRequest = onDismissPendingPicker) {
            Card(
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 560.dp)
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(
                        text = lang.pick("अपना खाता चुनें", "Select Your Account"),
                        style = MaterialTheme.typography.titleLarge,
                        color = SbbColors.InkPrimary
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = lang.pick(
                            "इस WhatsApp नंबर से ${customers.size} खाते जुड़े हैं।",
                            "${customers.size} accounts are linked to this WhatsApp number."
                        ),
                        style = MaterialTheme.typography.bodySmall,
                        color = SbbColors.Slate500
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f, fill = false)
                            .verticalScroll(rememberScrollState())
                    ) {
                        customers.forEach { cust ->
                            val bookDisplay = cust.bookNumber?.takeIf { it.isNotBlank() } ?: "—"
                            val pageDisplay = cust.pageNumber?.takeIf { it.isNotBlank() } ?: "—"
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = SbbColors.BrandSurface,
                                border = BorderStroke(1.dp, SbbColors.Slate200),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 8.dp)
                                    .clickable { onPickPendingCustomer(cust) }
                            ) {
                                Column(modifier = Modifier.padding(14.dp)) {
                                    Text(
                                        text = cust.name,
                                        style = MaterialTheme.typography.titleMedium,
                                        color = SbbColors.InkPrimary
                                    )
                                    Text(
                                        text = "${lang.pick("बही नं.", "Book")}: $bookDisplay · ${lang.pick("पेज नं.", "Page")}: $pageDisplay",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SbbColors.Slate500
                                    )
                                }
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    TextButton(
                        onClick = onDismissPendingPicker,
                        modifier = Modifier.align(Alignment.End)
                    ) {
                        Text(lang.pick("वापस जाएं", "Back"))
                    }
                }
            }
        }
    }
}

@Composable
private fun LanguageChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    tag: String
) {
    Box(
        contentAlignment = Alignment.Center,
        modifier = Modifier
            .clip(RoundedCornerShape(9.dp))
            .background(if (selected) SbbColors.RoyalGold else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 6.dp)
            .testTag(tag)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = if (selected) Color.White else Color.White.copy(alpha = 0.90f),
            fontWeight = FontWeight.Bold
        )
    }
}

@Composable
private fun StepGuideRow(number: String, text: String) {
    Row(verticalAlignment = Alignment.Top) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(22.dp)
                .clip(CircleShape)
                .background(SbbColors.BrandMaroon)
        ) {
            Text(
                text = number,
                style = MaterialTheme.typography.labelSmall,
                color = SbbColors.Amber300,
                fontWeight = FontWeight.Bold
            )
        }
        Spacer(modifier = Modifier.width(10.dp))
        Text(
            text = text,
            style = MaterialTheme.typography.bodySmall,
            color = SbbColors.Slate700,
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
private fun WhatsAppVerificationDialog(
    state: AppUiState,
    shopName: String,
    shopPhone: String,
    onDismiss: () -> Unit,
    onRetry: () -> Unit,
    onCheckNow: () -> Unit,
    onOpenWhatsApp: (String) -> Unit
) {
    val lang = state.language
    val wa = state.whatsAppLogin
    val isVerifying = wa.status == WhatsAppLoginStatus.VERIFYING

    Dialog(
        onDismissRequest = { if (!isVerifying) onDismiss() },
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            dismissOnBackPress = !isVerifying,
            dismissOnClickOutside = !isVerifying
        )
    ) {
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = SbbColors.PureWhite),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp)
                .widthIn(max = 440.dp)
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(SbbColors.Emerald50)
                        ) {
                            Icon(
                                painter = painterResource(R.drawable.ic_whatsapp),
                                contentDescription = null,
                                tint = SbbColors.Emerald700,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Text(
                                text = lang.pick("WhatsApp से 1-टैप लॉगिन", "1-Tap WhatsApp Login"),
                                style = MaterialTheme.typography.titleMedium,
                                color = SbbColors.InkPrimary
                            )
                            Text(
                                text = lang.pick(
                                    "आपका असली नंबर अपने-आप सत्यापित होगा",
                                    "Your real number is verified automatically"
                                ),
                                style = MaterialTheme.typography.bodySmall,
                                color = SbbColors.Slate500
                            )
                        }
                    }
                    if (!isVerifying) {
                        IconButton(onClick = onDismiss) {
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = lang.pick("बंद करें", "Close"),
                                tint = SbbColors.Slate500
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                when (wa.status) {
                    WhatsAppLoginStatus.STARTING -> {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 28.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            CircularProgressIndicator(color = SbbColors.Emerald600)
                            Spacer(modifier = Modifier.height(12.dp))
                            Text(
                                text = lang.pick(
                                    "सुरक्षित WhatsApp लॉगिन कोड तैयार किया जा रहा है...",
                                    "Preparing secure WhatsApp login code..."
                                ),
                                style = MaterialTheme.typography.bodySmall,
                                color = SbbColors.Slate500,
                                textAlign = TextAlign.Center
                            )
                        }
                    }

                    WhatsAppLoginStatus.UNCONFIGURED -> {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = SbbColors.Amber50,
                            border = BorderStroke(1.dp, SbbColors.RoyalGoldLight)
                        ) {
                            Text(
                                text = lang.pick(
                                    "लॉगिन सेवा अभी अस्थायी रूप से अनुपलब्ध है। कृपया थोड़ी देर बाद पुनः प्रयास करें या $shopName ($shopPhone) पर संपर्क करें।",
                                    "Login service is temporarily unavailable. Please try again shortly or contact $shopName ($shopPhone)."
                                ),
                                style = MaterialTheme.typography.bodySmall,
                                color = SbbColors.BrandMaroonDeep,
                                modifier = Modifier.padding(14.dp)
                            )
                        }
                        Spacer(modifier = Modifier.height(14.dp))
                        Button(
                            onClick = onDismiss,
                            colors = ButtonDefaults.buttonColors(containerColor = SbbColors.BrandMaroon),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(lang.pick("बंद करें", "Close"))
                        }
                    }

                    WhatsAppLoginStatus.VERIFYING -> {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 28.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Icon(
                                imageVector = Icons.Default.CheckCircle,
                                contentDescription = null,
                                tint = SbbColors.Emerald600,
                                modifier = Modifier.size(44.dp)
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = lang.pick("WhatsApp नंबर सत्यापित हो गया!", "WhatsApp number verified!"),
                                style = MaterialTheme.typography.titleMedium,
                                color = SbbColors.InkPrimary
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = lang.pick("आपका खाता खोला जा रहा है...", "Opening your ledger..."),
                                style = MaterialTheme.typography.bodySmall,
                                color = SbbColors.Slate500
                            )
                        }
                    }

                    WhatsAppLoginStatus.EXPIRED -> {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = SbbColors.Amber50,
                            border = BorderStroke(1.dp, SbbColors.RoyalGoldLight)
                        ) {
                            Text(
                                text = lang.pick(
                                    "इस लॉगिन कोड की समय-सीमा (5 मिनट) समाप्त हो गई है। कृपया नया कोड बनाएं।",
                                    "This login code expired (5 minutes). Please generate a fresh code."
                                ),
                                style = MaterialTheme.typography.bodySmall,
                                color = SbbColors.BrandMaroonDeep,
                                modifier = Modifier.padding(14.dp)
                            )
                        }
                        Spacer(modifier = Modifier.height(14.dp))
                        Button(
                            onClick = onRetry,
                            colors = ButtonDefaults.buttonColors(containerColor = SbbColors.Emerald600),
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                        ) {
                            Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(lang.pick("नया कोड बनाएं", "Generate New Code"))
                        }
                    }

                    WhatsAppLoginStatus.ERROR -> {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = SbbColors.Crimson50,
                            border = BorderStroke(1.dp, SbbColors.CrimsonBorder)
                        ) {
                            Text(
                                text = wa.errorMessage,
                                style = MaterialTheme.typography.bodySmall,
                                color = SbbColors.Crimson700,
                                modifier = Modifier.padding(14.dp)
                            )
                        }
                        Spacer(modifier = Modifier.height(14.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Button(
                                onClick = onRetry,
                                colors = ButtonDefaults.buttonColors(containerColor = SbbColors.Emerald600),
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 48.dp)
                            ) {
                                Text(lang.pick("पुनः प्रयास करें", "Try Again"))
                            }
                            OutlinedButton(
                                onClick = onDismiss,
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 48.dp)
                            ) {
                                Text(lang.pick("बंद करें", "Close"))
                            }
                        }
                    }

                    WhatsAppLoginStatus.PENDING, WhatsAppLoginStatus.IDLE -> {
                        val session = wa.session
                        val mins = wa.secondsLeft / 60
                        val secs = wa.secondsLeft % 60
                        val countdown = String.format(Locale.US, "%d:%02d", mins, secs)

                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = SbbColors.Emerald50,
                            border = BorderStroke(1.dp, SbbColors.Emerald600.copy(alpha = 0.35f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = lang.pick("1-टैप सत्यापन कोड", "One-Time Verification Code"),
                                        style = MaterialTheme.typography.labelMedium,
                                        color = SbbColors.Emerald700
                                    )
                                    Text(
                                        text = countdown,
                                        style = MaterialTheme.typography.labelLarge.copy(fontFamily = SbbMonoFontFamily),
                                        color = SbbColors.Emerald700
                                    )
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = SbbColors.PureWhite,
                                    border = BorderStroke(1.dp, SbbColors.Emerald600.copy(alpha = 0.25f)),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text(
                                        text = session?.code ?: "------",
                                        style = MaterialTheme.typography.titleLarge.copy(
                                            fontFamily = SbbMonoFontFamily,
                                            letterSpacing = 4.sp
                                        ),
                                        color = SbbColors.BrandMaroonDeep,
                                        textAlign = TextAlign.Center,
                                        modifier = Modifier.padding(vertical = 12.dp)
                                    )
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = lang.pick(
                                        "1) नीचे \"WhatsApp खोलें और संदेश भेजें\" दबाएं। 2) पहले से लिखा कोड Send करें और वापस ऐप पर आएं।",
                                        "1) Tap \"Open WhatsApp & Send\" below. 2) Send the pre-filled code in WhatsApp and return here."
                                    ),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SbbColors.Emerald700
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(14.dp))

                        Button(
                            onClick = { session?.whatsappUrl?.let(onOpenWhatsApp) },
                            enabled = !session?.whatsappUrl.isNullOrBlank(),
                            shape = RoundedCornerShape(14.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = SbbColors.Emerald600,
                                contentColor = Color.White
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 50.dp)
                                .testTag("open_whatsapp_send_button")
                        ) {
                            Icon(
                                painter = painterResource(R.drawable.ic_whatsapp),
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = lang.pick("WhatsApp खोलें और संदेश भेजें", "Open WhatsApp & Send"),
                                style = MaterialTheme.typography.labelLarge,
                                color = Color.White
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(Icons.AutoMirrored.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                        }

                        Spacer(modifier = Modifier.height(12.dp))

                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = SbbColors.Slate50,
                            border = BorderStroke(1.dp, SbbColors.Slate200),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.weight(1f)
                                ) {
                                    CircularProgressIndicator(
                                        color = SbbColors.Emerald600,
                                        strokeWidth = 2.dp,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = lang.pick(
                                            "WhatsApp संदेश की प्रतीक्षा हो रही है...",
                                            "Waiting for WhatsApp message..."
                                        ),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SbbColors.Slate700
                                    )
                                }
                                TextButton(onClick = onCheckNow) {
                                    Text(
                                        text = lang.pick("जांचें", "Check Now"),
                                        color = SbbColors.Emerald700,
                                        fontWeight = FontWeight.Bold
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
