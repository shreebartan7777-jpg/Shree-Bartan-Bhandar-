package com.shreebartan.ranjhi.app.ui.components

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.sp

/**
 * Renders the shop brand name so that "श्री METALS" appears bold & prominent while
 * "& ENTERPRISES" appears slightly smaller — matching the official logo hierarchy.
 */
@Composable
fun BrandNameText(
    shopName: String,
    primaryFontSize: TextUnit,
    subFontSize: TextUnit,
    color: Color,
    modifier: Modifier = Modifier,
    subColor: Color = color.copy(alpha = 0.92f),
    stacked: Boolean = false,
    horizontalAlignment: Alignment.Horizontal = Alignment.Start,
    textAlign: TextAlign? = null,
    maxLines: Int = 2
) {
    val idx = shopName.indexOf("& ENTERPRISES", ignoreCase = true)
    if (idx > 0) {
        val mainPart = shopName.substring(0, idx).trim()
        val subPart = shopName.substring(idx).trim()
        if (stacked) {
            Column(
                horizontalAlignment = horizontalAlignment,
                modifier = modifier
            ) {
                Text(
                    text = mainPart,
                    style = MaterialTheme.typography.headlineSmall.copy(
                        fontSize = primaryFontSize,
                        lineHeight = (primaryFontSize.value + 4f).sp,
                        fontWeight = FontWeight.ExtraBold
                    ),
                    color = color,
                    textAlign = textAlign,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = subPart,
                    style = MaterialTheme.typography.labelMedium.copy(
                        fontSize = subFontSize,
                        lineHeight = (subFontSize.value + 3f).sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 0.9.sp
                    ),
                    color = subColor,
                    textAlign = textAlign,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            return
        }

        val styled = buildAnnotatedString {
            withStyle(
                SpanStyle(
                    color = color,
                    fontSize = primaryFontSize,
                    fontWeight = FontWeight.ExtraBold
                )
            ) {
                append(mainPart)
            }
            append(" ")
            withStyle(
                SpanStyle(
                    color = subColor,
                    fontSize = subFontSize,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.5.sp
                )
            ) {
                append(subPart)
            }
        }
        Text(
            text = styled,
            lineHeight = (primaryFontSize.value + 5f).sp,
            textAlign = textAlign,
            maxLines = maxLines,
            overflow = TextOverflow.Ellipsis,
            modifier = modifier
        )
        return
    }

    Text(
        text = shopName,
        style = MaterialTheme.typography.headlineSmall.copy(
            fontSize = primaryFontSize,
            lineHeight = (primaryFontSize.value + 5f).sp,
            fontWeight = FontWeight.ExtraBold
        ),
        color = color,
        textAlign = textAlign,
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
        modifier = modifier
    )
}
