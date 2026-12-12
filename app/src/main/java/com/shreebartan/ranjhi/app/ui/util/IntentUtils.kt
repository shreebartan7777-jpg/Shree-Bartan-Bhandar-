package com.shreebartan.ranjhi.app.ui.util

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import java.net.URLEncoder

object IntentUtils {

    fun dialPhone(context: Context, rawPhone: String) {
        val cleaned = rawPhone.replace(Regex("[^+0-9]"), "")
        if (cleaned.isEmpty()) return
        runCatching {
            val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$cleaned"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
        }
    }

    fun openExternalUrl(context: Context, url: String, lang: AppLanguage = AppLanguage.HI) {
        if (url.isBlank()) return
        runCatching {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
        }.onFailure {
            Toast.makeText(
                context,
                lang.pick("लिंक नहीं खुल सका। कृपया पुनः प्रयास करें।", "Unable to open link"),
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    fun openWhatsAppMessage(
        context: Context,
        rawPhone: String,
        message: String,
        lang: AppLanguage = AppLanguage.HI
    ) {
        val digits = rawPhone.filter { it.isDigit() }
        val normalized = when {
            digits.length == 10 -> "91$digits"
            digits.length > 10 && digits.startsWith("0") -> "91${digits.takeLast(10)}"
            digits.isNotEmpty() -> digits
            else -> "917879997777"
        }
        val encoded = runCatching { URLEncoder.encode(message, "UTF-8") }.getOrDefault("")
        val url = "https://wa.me/$normalized?text=$encoded"
        openExternalUrl(context, url, lang)
    }

    fun shareText(context: Context, subject: String, body: String) {
        runCatching {
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, subject)
                putExtra(Intent.EXTRA_TEXT, body)
            }
            context.startActivity(
                Intent.createChooser(intent, subject).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }
    }

    fun sendEmail(
        context: Context,
        to: String,
        subject: String,
        lang: AppLanguage = AppLanguage.HI
    ) {
        runCatching {
            val intent = Intent(Intent.ACTION_SENDTO).apply {
                data = Uri.parse("mailto:$to")
                putExtra(Intent.EXTRA_SUBJECT, subject)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }.onFailure {
            Toast.makeText(
                context,
                lang.pick("इस फ़ोन में कोई ईमेल ऐप उपलब्ध नहीं है।", "No email app available"),
                Toast.LENGTH_SHORT
            ).show()
        }
    }
}
