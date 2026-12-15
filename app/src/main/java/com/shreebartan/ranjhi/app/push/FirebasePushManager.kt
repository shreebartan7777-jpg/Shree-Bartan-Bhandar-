package com.shreebartan.ranjhi.app.push

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import android.util.Log
import com.google.firebase.FirebaseApp
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import com.google.firebase.messaging.FirebaseMessaging
import com.shreebartan.ranjhi.app.data.util.FormatUtils

object FirebasePushManager {

    private const val TAG = "SbbPushManager"

    const val NOTIFICATION_CHANNEL_ID = "shree_bartan_alerts"
    const val NOTIFICATION_CHANNEL_NAME = "श्री बर्तन भंडार सूचनाएँ (Shree Bartan Bhandar Alerts)"
    const val TOPIC_ALL_CUSTOMERS = "all_customers"

    const val EXTRA_DEEP_LINK_PRODUCT_ID = "deep_link_product_id"
    const val EXTRA_DEEP_LINK_TAB = "deep_link_tab"

    fun ensureNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val existing = manager.getNotificationChannel(NOTIFICATION_CHANNEL_ID)
        if (existing != null) return

        val channel = NotificationChannel(
            NOTIFICATION_CHANNEL_ID,
            NOTIFICATION_CHANNEL_NAME,
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "खाता लेन-देन, भुगतान अनुस्मारक एवं नए बर्तन ऑफर अलर्ट"
            enableVibration(true)
            enableLights(true)
        }
        manager.createNotificationChannel(channel)
    }

    fun isFirebaseConfigured(context: Context): Boolean {
        return runCatching {
            if (FirebaseApp.getApps(context).isNotEmpty()) {
                true
            } else {
                FirebaseApp.initializeApp(context) != null
            }
        }.getOrDefault(false)
    }

    fun subscribeAllCustomersTopic(context: Context) {
        if (!isFirebaseConfigured(context)) return
        runCatching {
            FirebaseMessaging.getInstance()
                .subscribeToTopic(TOPIC_ALL_CUSTOMERS)
                .addOnFailureListener { e ->
                    Log.w(TAG, "Failed to subscribe to $TOPIC_ALL_CUSTOMERS: ${e.message}")
                }
        }
    }

    fun syncCustomerPushRegistration(
        context: Context,
        phone10: String,
        customerId: Long,
        customerName: String,
        tokenOverride: String? = null
    ) {
        if (!isFirebaseConfigured(context)) return
        val cleanPhone = FormatUtils.normalizePhone10(phone10)
        subscribeAllCustomersTopic(context)

        if (cleanPhone.length != 10) return

        runCatching {
            FirebaseMessaging.getInstance()
                .subscribeToTopic("customer_$cleanPhone")
                .addOnFailureListener { e ->
                    Log.w(TAG, "Failed to subscribe to customer_$cleanPhone: ${e.message}")
                }
        }

        if (!tokenOverride.isNullOrBlank()) {
            persistTokenToFirestore(
                fcmToken = tokenOverride.trim(),
                phone10 = cleanPhone,
                customerId = customerId,
                customerName = customerName
            )
            return
        }

        runCatching {
            FirebaseMessaging.getInstance().token
                .addOnSuccessListener { token ->
                    if (!token.isNullOrBlank()) {
                        persistTokenToFirestore(
                            fcmToken = token.trim(),
                            phone10 = cleanPhone,
                            customerId = customerId,
                            customerName = customerName
                        )
                    }
                }
                .addOnFailureListener { e ->
                    Log.w(TAG, "Failed to fetch FCM token: ${e.message}")
                }
        }
    }

    fun unsubscribeCustomerTopic(context: Context, phone10: String) {
        if (!isFirebaseConfigured(context)) return
        val cleanPhone = FormatUtils.normalizePhone10(phone10)
        if (cleanPhone.length != 10) return
        runCatching {
            FirebaseMessaging.getInstance()
                .unsubscribeFromTopic("customer_$cleanPhone")
                .addOnFailureListener { e ->
                    Log.w(TAG, "Failed to unsubscribe customer_$cleanPhone: ${e.message}")
                }
        }
    }

    private fun persistTokenToFirestore(
        fcmToken: String,
        phone10: String,
        customerId: Long,
        customerName: String
    ) {
        runCatching {
            val db = FirebaseFirestore.getInstance()
            val payload = hashMapOf<String, Any>(
                "fcmToken" to fcmToken,
                "token" to fcmToken,
                "phone" to phone10,
                "customerId" to customerId,
                "customerName" to customerName,
                "platform" to "android",
                "updatedAt" to System.currentTimeMillis()
            )
            val merge = SetOptions.merge()
            db.collection("customer_tokens").document(phone10).set(payload, merge)
                .addOnFailureListener { e -> Log.w(TAG, "Firestore customer_tokens/$phone10 failed: ${e.message}") }
            db.collection("customer_tokens").document("+91$phone10").set(payload, merge)
                .addOnFailureListener { e -> Log.w(TAG, "Firestore customer_tokens/+91$phone10 failed: ${e.message}") }
            db.collection("users").document(phone10).set(payload, merge)
                .addOnFailureListener { e -> Log.w(TAG, "Firestore users/$phone10 failed: ${e.message}") }
        }.onFailure { e ->
            Log.w(TAG, "Firestore token write skipped: ${e.message}")
        }
    }
}
