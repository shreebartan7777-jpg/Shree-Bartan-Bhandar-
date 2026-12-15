package com.shreebartan.ranjhi.app.push

import android.Manifest
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.shreebartan.ranjhi.app.MainActivity
import com.shreebartan.ranjhi.app.R
import com.shreebartan.ranjhi.app.data.local.SbbPreferencesStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.TimeUnit

class SbbFirebaseMessagingService : FirebaseMessagingService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val imageClient = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        Log.d(TAG, "FCM token refreshed")
        FirebasePushManager.subscribeAllCustomersTopic(applicationContext)
        serviceScope.launch {
            runCatching {
                val snap = SbbPreferencesStore(applicationContext).loadSnapshot()
                val session = snap.session
                val customer = snap.customer
                if (session != null && customer != null) {
                    FirebasePushManager.syncCustomerPushRegistration(
                        context = applicationContext,
                        phone10 = session.phone10,
                        customerId = customer.id,
                        customerName = customer.name,
                        tokenOverride = token
                    )
                }
            }
        }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        FirebasePushManager.ensureNotificationChannel(applicationContext)

        val data = message.data
        val title = message.notification?.title?.takeIf { it.isNotBlank() }
            ?: data["title"]?.takeIf { it.isNotBlank() }
            ?: getString(R.string.app_name)
        val body = message.notification?.body?.takeIf { it.isNotBlank() }
            ?: data["body"]?.takeIf { it.isNotBlank() }
            ?: data["message"]?.takeIf { it.isNotBlank() }
            ?: ""

        val imageUrl = data["imageUrl"]?.takeIf { it.isNotBlank() }
            ?: data["image_url"]?.takeIf { it.isNotBlank() }
            ?: data["image"]?.takeIf { it.isNotBlank() }
            ?: message.notification?.imageUrl?.toString()?.takeIf { it.isNotBlank() }

        val deepLinkUrl = data["url"]?.takeIf { it.isNotBlank() }
            ?: data["link"]?.takeIf { it.isNotBlank() }
        val parsedUri = deepLinkUrl?.let { runCatching { Uri.parse(it) }.getOrNull() }

        val productId = data["productId"]?.toLongOrNull()
            ?: data["product_id"]?.toLongOrNull()
            ?: parsedUri?.getQueryParameter("productId")?.toLongOrNull()

        val transactionId = data["transactionId"]?.toLongOrNull()
            ?: data["transaction_id"]?.toLongOrNull()
            ?: parsedUri?.getQueryParameter("transactionId")?.toLongOrNull()

        val rawTarget = (data["tab"] ?: data["route"] ?: data["type"] ?: parsedUri?.getQueryParameter("tab")).orEmpty().lowercase()
        val targetTab = when {
            productId != null -> "catalog"
            rawTarget.contains("catalog") || rawTarget.contains("product") || rawTarget.contains("offer") -> "catalog"
            rawTarget.contains("ledger") || rawTarget.contains("payment") || rawTarget.contains("transaction") || rawTarget.contains("bill") || rawTarget.contains("due") -> "ledger"
            else -> "ledger"
        }

        // Persist received push notification for the in-app Bell Notification Center
        val notifId = message.messageId?.takeIf { it.isNotBlank() } ?: "push_${System.currentTimeMillis()}"
        serviceScope.launch {
            runCatching {
                SbbPreferencesStore(applicationContext).appendPushNotification(
                    com.shreebartan.ranjhi.app.data.model.AppNotification(
                        id = notifId,
                        title = title,
                        body = body,
                        timestampMs = System.currentTimeMillis(),
                        type = if (productId != null) "product" else targetTab,
                        productId = productId,
                        transactionId = transactionId,
                        tab = targetTab,
                        imageUrl = imageUrl
                    )
                )
            }
        }

        val tapIntent = Intent(applicationContext, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("google.message_id", notifId)
            putExtra("title", title)
            putExtra("body", body)
            if (!imageUrl.isNullOrBlank()) {
                putExtra("imageUrl", imageUrl)
            }
            if (productId != null) {
                putExtra(FirebasePushManager.EXTRA_DEEP_LINK_PRODUCT_ID, productId)
            }
            putExtra(FirebasePushManager.EXTRA_DEEP_LINK_TAB, targetTab)
            if (parsedUri != null) {
                setData(parsedUri)
            }
        }

        val notificationId = ((System.currentTimeMillis() and 0x7FFFFFFF).toInt()).coerceAtLeast(1001)
        val pendingIntent = PendingIntent.getActivity(
            applicationContext,
            notificationId,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(applicationContext, FirebasePushManager.NOTIFICATION_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(0xFF6B1426.toInt())
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        val bitmap = imageUrl?.let { downloadBitmap(it) }
        if (bitmap != null) {
            builder.setLargeIcon(bitmap)
            builder.setStyle(
                NotificationCompat.BigPictureStyle()
                    .bigPicture(bitmap)
                    .bigLargeIcon(null as Bitmap?)
                    .setSummaryText(body)
            )
        } else if (body.isNotBlank()) {
            builder.setStyle(NotificationCompat.BigTextStyle().bigText(body))
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                applicationContext,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        runCatching {
            NotificationManagerCompat.from(applicationContext).notify(notificationId, builder.build())
        }.onFailure { e ->
            Log.w(TAG, "Unable to show notification: ${e.message}")
        }
    }

    private fun downloadBitmap(url: String): Bitmap? {
        if (!url.startsWith("https://") && !url.startsWith("http://")) return null
        return runCatching {
            val req = Request.Builder().url(url).get().build()
            imageClient.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return@runCatching null
                val bytes = res.body?.bytes() ?: return@runCatching null
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            }
        }.getOrNull()
    }

    companion object {
        private const val TAG = "SbbFcmService"
    }
}
