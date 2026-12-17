package com.shreebartan.ranjhi.app.data.remote

import android.os.Build
import com.shreebartan.ranjhi.app.BuildConfig
import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.Customer
import com.shreebartan.ranjhi.app.data.model.CustomerAccountsResponse
import com.shreebartan.ranjhi.app.data.model.CustomerLedgerApiResponse
import com.shreebartan.ranjhi.app.data.model.CustomerSessionResponse
import com.shreebartan.ranjhi.app.data.model.DemoAuthConfigResponse
import com.shreebartan.ranjhi.app.data.model.Folder
import com.shreebartan.ranjhi.app.data.model.FoldersResponse
import com.shreebartan.ranjhi.app.data.model.LedgerWindowMeta
import com.shreebartan.ranjhi.app.data.model.Product
import com.shreebartan.ranjhi.app.data.model.ProductDetailResponse
import com.shreebartan.ranjhi.app.data.model.ProductsResponse
import com.shreebartan.ranjhi.app.data.model.ShopProfile
import com.shreebartan.ranjhi.app.data.model.ShopProfileResponse
import com.shreebartan.ranjhi.app.data.model.Transaction
import com.shreebartan.ranjhi.app.data.model.WhatsAppConsumeResponse
import com.shreebartan.ranjhi.app.data.model.WhatsAppStartResponse
import com.shreebartan.ranjhi.app.data.model.WhatsAppStatusResponse
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.URLDecoder
import java.net.URLEncoder
import java.net.UnknownHostException
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.TimeUnit

sealed class LedgerFetchResult {
    data class Valid(
        val customer: Customer,
        val transactions: List<Transaction>,
        val ledgerMeta: LedgerWindowMeta?,
        val samePhoneAccounts: List<Customer>
    ) : LedgerFetchResult()

    data class Mismatch(val reason: String) : LedgerFetchResult()
    data object Unauthorized : LedgerFetchResult()
    data object NetworkError : LedgerFetchResult()
}

sealed class SessionVerifyResult {
    data class Valid(val phone10: String, val customers: List<Customer>) : SessionVerifyResult()
    data object Unauthorized : SessionVerifyResult()
    data object NetworkError : SessionVerifyResult()
}

class SbbApiClient(
    private val baseUrl: String = BuildConfig.API_BASE_URL.trimEnd('/')
) {
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()
    private val sessionCookieRegex = Regex("(?:^|;\\s*)sbb_session=([^;\\s]+)")

    private val json = Json {
        ignoreUnknownKeys = true
        coerceInputValues = true
        isLenient = true
    }

    /**
     * Mandatory OkHttp interceptor attaching CSRF & platform headers on EVERY request
     * to https://shreebartanranjhi.cloud.run so the backend accepts native Android calls
     * and returns `nativeSessionToken` in JSON payloads.
     */
    private val requiredHeadersInterceptor = Interceptor { chain ->
        val original = chain.request()
        val builder = original.newBuilder()
            .header("Origin", "https://localhost")
            .header("X-SBB-Platform", "capacitor-android")
            .header("X-Requested-With", "sbb-app")
            .header("Accept", "application/json")

        if (original.method.equals("POST", ignoreCase = true) && original.header("Content-Type") == null) {
            builder.header("Content-Type", "application/json")
        }
        chain.proceed(builder.build())
    }

    private val client = OkHttpClient.Builder()
        .addInterceptor(requiredHeadersInterceptor)
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(15, TimeUnit.SECONDS)
        .build()

    private fun buildRequest(
        path: String,
        customerSessionToken: String? = null,
        bearerOverride: String? = null,
        existingSessionForCustomHeader: String? = null
    ): Request.Builder {
        val builder = Request.Builder().url("$baseUrl$path")

        if (!bearerOverride.isNullOrBlank()) {
            builder.header("Authorization", "Bearer ${bearerOverride.trim()}")
            if (!existingSessionForCustomHeader.isNullOrBlank()) {
                builder.header("X-SBB-Session", existingSessionForCustomHeader.trim())
            }
        } else if (!customerSessionToken.isNullOrBlank()) {
            builder.header("Authorization", "Bearer ${customerSessionToken.trim()}")
        }
        return builder
    }

    private fun extractSessionToken(response: Response, jsonToken: String?): String? {
        val fromJson = jsonToken?.trim()?.takeIf { it.isNotEmpty() }
        if (fromJson != null) return fromJson
        for (cookie in response.headers("Set-Cookie")) {
            val match = sessionCookieRegex.find(cookie)?.groupValues?.getOrNull(1)?.trim()
            if (!match.isNullOrEmpty()) {
                return runCatching { URLDecoder.decode(match, "UTF-8") }.getOrDefault(match)
            }
        }
        return null
    }

    private fun extractServerError(body: String): String? {
        if (body.isBlank()) return null
        return runCatching {
            val obj = json.parseToJsonElement(body).jsonObject
            obj["error"]?.jsonPrimitive?.content?.takeIf { it.isNotBlank() }
                ?: obj["message"]?.jsonPrimitive?.content?.takeIf { it.isNotBlank() }
        }.getOrNull()
    }

    private fun mapNetworkErrorMessage(err: Throwable, lang: AppLanguage, fallbackHi: String, fallbackEn: String): String = when (err) {
        is UnknownHostException -> lang.pick(
            "इंटरनेट कनेक्शन नहीं मिल रहा है। कृपया अपना नेटवर्क जाँचें और पुनः प्रयास करें।",
            "No internet connection. Please check your network and try again."
        )
        is SocketTimeoutException -> lang.pick(
            "सर्वर से जवाब आने में समय लग रहा है। कृपया कुछ सेकंड बाद पुनः प्रयास करें।",
            "Server is taking too long to respond. Please try again in a few seconds."
        )
        is IOException -> lang.pick(
            "नेटवर्क में समस्या आई। कृपया इंटरनेट कनेक्शन जाँचकर पुनः प्रयास करें।",
            "Network error occurred. Please check your connection and try again."
        )
        else -> err.message?.takeIf { it.isNotBlank() } ?: lang.pick(fallbackHi, fallbackEn)
    }

    // --- Public Shop & Catalog Endpoints (No Auth Header) ---

    suspend fun fetchShopProfile(): Result<ShopProfile?> = withContext(Dispatchers.IO) {
        runCatching {
            val req = buildRequest("/api/shop/profile")
                .header("Cache-Control", "no-cache")
                .get()
                .build()
            client.newCall(req).execute().use { res ->
                if (!res.isSuccessful) error("HTTP ${res.code}")
                val body = res.body?.string().orEmpty()
                json.decodeFromString<ShopProfileResponse>(body).profile
            }
        }
    }

    suspend fun fetchFolders(): Result<List<Folder>> = withContext(Dispatchers.IO) {
        runCatching {
            val req = buildRequest("/api/shop/folders").get().build()
            client.newCall(req).execute().use { res ->
                if (!res.isSuccessful) error("HTTP ${res.code}")
                val body = res.body?.string().orEmpty()
                json.decodeFromString<FoldersResponse>(body).folders
            }
        }
    }

    suspend fun fetchInStockProducts(): Result<List<Product>> = withContext(Dispatchers.IO) {
        runCatching {
            val req = buildRequest("/api/shop/products")
                .header("Cache-Control", "no-cache")
                .get()
                .build()
            client.newCall(req).execute().use { res ->
                if (!res.isSuccessful) error("HTTP ${res.code}")
                val body = res.body?.string().orEmpty()
                json.decodeFromString<ProductsResponse>(body).products
            }
        }
    }

    suspend fun fetchProductById(productId: Long): Result<Product?> = withContext(Dispatchers.IO) {
        runCatching {
            val req = buildRequest("/api/shop/products/$productId")
                .header("Cache-Control", "no-cache")
                .get()
                .build()
            client.newCall(req).execute().use { res ->
                if (!res.isSuccessful) error("HTTP ${res.code}")
                val body = res.body?.string().orEmpty()
                json.decodeFromString<ProductDetailResponse>(body).product
            }
        }
    }

    // --- Demo Login Endpoints (No Customer Bearer Token) ---

    suspend fun fetchDemoAuthConfig(): DemoAuthConfigResponse = withContext(Dispatchers.IO) {
        runCatching {
            val req = buildRequest("/api/demo-auth/config").get().build()
            client.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return@runCatching DemoAuthConfigResponse()
                json.decodeFromString<DemoAuthConfigResponse>(res.body?.string().orEmpty())
            }
        }.getOrDefault(DemoAuthConfigResponse())
    }

    suspend fun loginAsDemoReviewer(
        pin: String = "",
        lang: AppLanguage = AppLanguage.HI
    ): Result<WhatsAppConsumeResponse> =
        withContext(Dispatchers.IO) {
            try {
                val payload = buildJsonObject { put("pin", pin.trim()) }.toString()
                val req = buildRequest("/api/demo-auth/login")
                    .post(payload.toRequestBody(jsonMediaType))
                    .build()
                client.newCall(req).execute().use { res ->
                    val body = res.body?.string().orEmpty()
                    val parsed = runCatching {
                        json.decodeFromString<WhatsAppConsumeResponse>(body)
                    }.getOrNull()
                    if (!res.isSuccessful || parsed == null || !parsed.ok) {
                        val serverMsg = parsed?.error ?: extractServerError(body)
                        val msg = when {
                            !serverMsg.isNullOrBlank() -> serverMsg
                            res.code == 401 || res.code == 403 -> lang.pick(
                                "डेमो PIN गलत है या अनुमति नहीं है। कृपया सही PIN दर्ज करें।",
                                "Invalid demo PIN or access denied. Please enter the correct PIN."
                            )
                            res.code == 404 -> lang.pick(
                                "डेमो लॉगिन अभी सर्वर पर चालू नहीं है।",
                                "Demo login is currently disabled on the server."
                            )
                            else -> lang.pick(
                                "डेमो लॉगिन विफल रहा (त्रुटि ${res.code})। कृपया पुनः प्रयास करें।",
                                "Demo login failed (error ${res.code}). Please try again."
                            )
                        }
                        return@withContext Result.failure(IllegalStateException(msg))
                    }
                    val resolvedToken = extractSessionToken(res, parsed.nativeSessionToken)
                    if (resolvedToken.isNullOrBlank()) {
                        return@withContext Result.failure(
                            IllegalStateException(
                                lang.pick(
                                    "डेमो सत्र टोकन प्राप्त नहीं हुआ। कृपया पुनः प्रयास करें।",
                                    "Demo session token was not received. Please try again."
                                )
                            )
                        )
                    }
                    Result.success(parsed.copy(nativeSessionToken = resolvedToken))
                }
            } catch (e: Exception) {
                Result.failure(
                    IllegalStateException(
                        mapNetworkErrorMessage(
                            e,
                            lang,
                            "डेमो लॉगिन शुरू नहीं हो सका। कृपया इंटरनेट जाँचकर पुनः प्रयास करें।",
                            "Could not start demo login. Please check your connection and try again."
                        )
                    )
                )
            }
        }

    // --- WhatsApp 1-Tap Login Endpoints ---

    suspend fun startWhatsAppLogin(lang: AppLanguage = AppLanguage.HI): Result<WhatsAppStartResponse> = withContext(Dispatchers.IO) {
        try {
            val req = buildRequest("/api/whatsapp-auth/start")
                .post("{}".toRequestBody(jsonMediaType))
                .build()
            client.newCall(req).execute().use { res ->
                val body = res.body?.string().orEmpty()
                if (res.code == 429) {
                    val serverMsg = extractServerError(body)
                    return@withContext Result.failure(
                        IllegalStateException(
                            serverMsg ?: lang.pick(
                                "बहुत अधिक प्रयास किए गए हैं। कृपया 1 मिनट बाद पुनः प्रयास करें।",
                                "Too many attempts. Please try again after 1 minute."
                            )
                        )
                    )
                }
                if (!res.isSuccessful) {
                    val serverMsg = extractServerError(body)
                    return@withContext Result.failure(
                        IllegalStateException(
                            serverMsg ?: lang.pick(
                                "WhatsApp लॉगिन शुरू नहीं हो सका (त्रुटि ${res.code})। कृपया पुनः प्रयास करें।",
                                "Could not start WhatsApp login (error ${res.code}). Please try again."
                            )
                        )
                    )
                }
                val parsed = json.decodeFromString<WhatsAppStartResponse>(body)
                Result.success(parsed)
            }
        } catch (e: Exception) {
            Result.failure(
                IllegalStateException(
                    mapNetworkErrorMessage(
                        e,
                        lang,
                        "WhatsApp लॉगिन सत्र शुरू नहीं हो सका। कृपया पुनः प्रयास करें।",
                        "Could not start WhatsApp login session. Please try again."
                    )
                )
            )
        }
    }

    suspend fun checkWhatsAppLoginStatus(
        sessionId: String,
        pollToken: String
    ): WhatsAppStatusResponse = withContext(Dispatchers.IO) {
        runCatching {
            val encoded = URLEncoder.encode(sessionId, "UTF-8")
            val req = buildRequest(
                path = "/api/whatsapp-auth/status/$encoded",
                bearerOverride = pollToken
            ).get().build()
            client.newCall(req).execute().use { res ->
                if (res.code == 404 || res.code == 410 || res.code == 401) {
                    return@runCatching WhatsAppStatusResponse(status = "expired")
                }
                if (!res.isSuccessful) return@runCatching WhatsAppStatusResponse(status = "pending")
                json.decodeFromString<WhatsAppStatusResponse>(res.body?.string().orEmpty())
            }
        }.getOrDefault(WhatsAppStatusResponse(status = "pending"))
    }

    suspend fun consumeWhatsAppLogin(
        sessionId: String,
        pollToken: String,
        existingSessionToken: String? = null,
        lang: AppLanguage = AppLanguage.HI
    ): Result<WhatsAppConsumeResponse> = withContext(Dispatchers.IO) {
        try {
            val payload = buildJsonObject { put("sessionId", sessionId) }.toString()
            val req = buildRequest(
                path = "/api/whatsapp-auth/consume",
                bearerOverride = pollToken,
                existingSessionForCustomHeader = existingSessionToken
            ).post(payload.toRequestBody(jsonMediaType)).build()

            client.newCall(req).execute().use { res ->
                val body = res.body?.string().orEmpty()
                val parsed = runCatching {
                    json.decodeFromString<WhatsAppConsumeResponse>(body)
                }.getOrNull()
                if (!res.isSuccessful || parsed == null || !parsed.ok) {
                    val serverMsg = parsed?.error ?: extractServerError(body)
                    return@withContext Result.failure(
                        IllegalStateException(
                            serverMsg ?: lang.pick(
                                "WhatsApp सत्यापन पूरा नहीं हो सका (त्रुटि ${res.code})। कृपया पुनः प्रयास करें।",
                                "Could not complete WhatsApp verification (error ${res.code}). Please try again."
                            )
                        )
                    )
                }
                val resolvedToken = extractSessionToken(res, parsed.nativeSessionToken)
                Result.success(parsed.copy(nativeSessionToken = resolvedToken))
            }
        } catch (e: Exception) {
            Result.failure(
                IllegalStateException(
                    mapNetworkErrorMessage(
                        e,
                        lang,
                        "WhatsApp सत्यापन पूरा नहीं हो सका। कृपया इंटरनेट जाँचें।",
                        "Could not complete WhatsApp verification. Please check your connection."
                    )
                )
            )
        }
    }

    // --- Authenticated Customer Endpoints (/api/customer/* with Bearer nativeSessionToken) ---

    suspend fun verifyCustomerSession(sessionToken: String): SessionVerifyResult = withContext(Dispatchers.IO) {
        if (sessionToken.isBlank()) return@withContext SessionVerifyResult.Unauthorized
        try {
            val req = buildRequest("/api/customer/session", customerSessionToken = sessionToken)
                .get()
                .build()
            client.newCall(req).execute().use { res ->
                if (res.code == 401 || res.code == 403) return@withContext SessionVerifyResult.Unauthorized
                if (!res.isSuccessful) return@withContext SessionVerifyResult.NetworkError
                val body = res.body?.string().orEmpty()
                val parsed = runCatching { json.decodeFromString<CustomerSessionResponse>(body) }.getOrNull()
                    ?: return@withContext SessionVerifyResult.NetworkError
                val valid = parsed.authenticated || parsed.ok || !parsed.phone10.isNullOrBlank() || !parsed.phone.isNullOrBlank()
                if (!valid) {
                    SessionVerifyResult.Unauthorized
                } else {
                    val phone10 = FormatUtils.normalizePhone10(parsed.phone10 ?: parsed.phone)
                    SessionVerifyResult.Valid(phone10, parsed.customers)
                }
            }
        } catch (_: Exception) {
            SessionVerifyResult.NetworkError
        }
    }

    suspend fun fetchCustomerAccounts(
        phone10: String,
        sessionToken: String
    ): Result<List<Customer>> = withContext(Dispatchers.IO) {
        runCatching {
            val clean = FormatUtils.normalizePhone10(phone10)
            val qs = if (clean.isNotEmpty()) "?phone=${URLEncoder.encode(clean, "UTF-8")}" else ""
            val req = buildRequest("/api/customer/accounts$qs", customerSessionToken = sessionToken)
                .get()
                .build()
            client.newCall(req).execute().use { res ->
                if (!res.isSuccessful) error("HTTP ${res.code}")
                val body = res.body?.string().orEmpty()
                val parsed = json.decodeFromString<CustomerAccountsResponse>(body)
                parsed.customers.ifEmpty { parsed.accounts }
            }
        }
    }

    suspend fun fetchCustomerLedger(
        customerId: Long,
        expectedPhone10: String,
        sessionToken: String
    ): LedgerFetchResult = withContext(Dispatchers.IO) {
        try {
            val clean = FormatUtils.normalizePhone10(expectedPhone10)
            val qs = if (clean.isNotEmpty()) "?expectedPhone=${URLEncoder.encode(clean, "UTF-8")}" else ""
            val req = buildRequest(
                path = "/api/customer/ledger/$customerId$qs",
                customerSessionToken = sessionToken
            ).get().build()
            client.newCall(req).execute().use { res ->
                if (res.code == 401 || res.code == 403) return@withContext LedgerFetchResult.Unauthorized
                if (!res.isSuccessful) return@withContext LedgerFetchResult.NetworkError
                val parsed = json.decodeFromString<CustomerLedgerApiResponse>(res.body?.string().orEmpty())
                when {
                    parsed.status == "mismatch" -> LedgerFetchResult.Mismatch(parsed.reason ?: "phone_changed")
                    parsed.status == "valid" && parsed.customer != null -> LedgerFetchResult.Valid(
                        customer = parsed.customer,
                        transactions = parsed.transactions,
                        ledgerMeta = parsed.ledgerMeta,
                        samePhoneAccounts = parsed.samePhoneAccounts
                    )
                    else -> LedgerFetchResult.NetworkError
                }
            }
        } catch (_: Exception) {
            LedgerFetchResult.NetworkError
        }
    }

    suspend fun recordCustomerLogin(
        customerName: String,
        phone10: String,
        address: String,
        sessionToken: String
    ) = withContext(Dispatchers.IO) {
        runCatching {
            val deviceModel = "${Build.MANUFACTURER} ${Build.MODEL} (Android ${Build.VERSION.RELEASE})".trim()
            val isoNow = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
            }.format(Date())
            val payload = buildJsonObject {
                put("customer_name", customerName)
                put("phone", phone10)
                put("address", address)
                put("device_model", deviceModel)
                put("device_info", "$deviceModel · Android App")
                put("logged_in_at", isoNow)
                put("location_source", "none")
            }.toString()
            val req = buildRequest("/api/customer/login-log", customerSessionToken = sessionToken)
                .post(payload.toRequestBody(jsonMediaType))
                .build()
            client.newCall(req).execute().close()
        }
    }

    suspend fun logoutCustomerSession(sessionToken: String?) = withContext(Dispatchers.IO) {
        runCatching {
            val req = buildRequest("/api/customer/logout", customerSessionToken = sessionToken)
                .post("{}".toRequestBody(jsonMediaType))
                .build()
            client.newCall(req).execute().close()
        }
    }
}
