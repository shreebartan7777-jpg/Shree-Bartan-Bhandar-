package com.shreebartan.ranjhi.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.shreebartan.ranjhi.app.R

object SbbColors {
    val BrandMaroon = Color(0xFF6B1426)
    val BrandMaroonDeep = Color(0xFF520D1B)
    val BrandMaroonHover = Color(0xFF7E192E)
    val BrandMaroonBorder = Color(0xFF8A2036)
    val BrandSurface = Color(0xFFFAF7F2)
    val WarmCardBg = Color(0xFFF4EFE6)
    val RoyalGold = Color(0xFFD97706)
    val RoyalGoldLight = Color(0xFFF59E0B)
    val Amber300 = Color(0xFFFCD34D)
    val Amber100 = Color(0xFFFEF3C7)
    val Amber50 = Color(0xFFFFFBEB)
    val Emerald700 = Color(0xFF047857)
    val Emerald600 = Color(0xFF059669)
    val Emerald50 = Color(0xFFECFDF5)
    val Crimson700 = Color(0xFFB91C1C)
    val Crimson50 = Color(0xFFFEF2F2)
    val CrimsonBorder = Color(0xFFFCA5A5)
    val Rose600 = Color(0xFFE11D48)
    val InkPrimary = Color(0xFF1E1B24)
    val Slate700 = Color(0xFF334155)
    val Slate500 = Color(0xFF64748B)
    val Slate200 = Color(0xFFE2E8F0)
    val Slate100 = Color(0xFFF1F5F9)
    val Slate50 = Color(0xFFF8FAFC)
    val PureWhite = Color(0xFFFFFFFF)
}

val SbbSansFontFamily = FontFamily(
    Font(R.font.plus_jakarta_sans, FontWeight.Normal),
    Font(R.font.noto_sans_devanagari, FontWeight.Medium)
)

val SbbDevanagariFontFamily = FontFamily(
    Font(R.font.noto_sans_devanagari, FontWeight.Normal),
    Font(R.font.plus_jakarta_sans, FontWeight.Medium)
)

val SbbMonoFontFamily = FontFamily(
    Font(R.font.jetbrains_mono, FontWeight.SemiBold)
)

private val SbbLightColorScheme = lightColorScheme(
    primary = SbbColors.BrandMaroon,
    onPrimary = SbbColors.PureWhite,
    primaryContainer = SbbColors.Amber100,
    onPrimaryContainer = SbbColors.BrandMaroonDeep,
    secondary = SbbColors.RoyalGold,
    onSecondary = SbbColors.PureWhite,
    secondaryContainer = SbbColors.Amber50,
    onSecondaryContainer = SbbColors.BrandMaroon,
    tertiary = SbbColors.Emerald700,
    onTertiary = SbbColors.PureWhite,
    tertiaryContainer = SbbColors.Emerald50,
    onTertiaryContainer = SbbColors.Emerald700,
    background = SbbColors.BrandSurface,
    onBackground = SbbColors.InkPrimary,
    surface = SbbColors.PureWhite,
    onSurface = SbbColors.InkPrimary,
    surfaceVariant = SbbColors.WarmCardBg,
    onSurfaceVariant = SbbColors.Slate700,
    outline = SbbColors.Slate200,
    error = SbbColors.Crimson700,
    onError = SbbColors.PureWhite,
    errorContainer = SbbColors.Crimson50,
    onErrorContainer = SbbColors.Crimson700
)

val SbbTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
        lineHeight = 36.sp
    ),
    headlineSmall = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        lineHeight = 28.sp
    ),
    titleLarge = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp,
        lineHeight = 24.sp
    ),
    titleMedium = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 15.sp,
        lineHeight = 21.sp
    ),
    titleSmall = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 13.sp,
        lineHeight = 18.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 22.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 19.sp
    ),
    bodySmall = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 11.sp,
        lineHeight = 16.sp
    ),
    labelLarge = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 13.sp,
        lineHeight = 18.sp
    ),
    labelMedium = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 11.sp,
        lineHeight = 15.sp
    ),
    labelSmall = TextStyle(
        fontFamily = SbbDevanagariFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 10.sp,
        lineHeight = 14.sp
    )
)

@Composable
fun ShreeBartanTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SbbLightColorScheme,
        typography = SbbTypography,
        content = content
    )
}
