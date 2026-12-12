package com.shreebartan.ranjhi.app.ui.components

import android.content.Context
import android.os.Build
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil.Coil
import coil.ImageLoader
import coil.compose.AsyncImage
import coil.decode.GifDecoder
import coil.decode.ImageDecoderDecoder
import coil.disk.DiskCache
import coil.memory.MemoryCache
import coil.request.CachePolicy
import coil.request.ImageRequest
import coil.size.Size
import com.shreebartan.ranjhi.app.R
import com.shreebartan.ranjhi.app.data.util.FormatUtils
import com.shreebartan.ranjhi.app.ui.theme.SbbColors
import okhttp3.OkHttpClient
import java.io.File
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

object SbbImageLoaderConfig {
    private val initialized = AtomicBoolean(false)

    fun ensureInitialized(context: Context) {
        if (!initialized.compareAndSet(false, true)) return
        val appContext = context.applicationContext
        val okHttp = OkHttpClient.Builder()
            .connectTimeout(25, TimeUnit.SECONDS)
            .readTimeout(45, TimeUnit.SECONDS)
            .writeTimeout(25, TimeUnit.SECONDS)
            .retryOnConnectionFailure(true)
            .followRedirects(true)
            .followSslRedirects(true)
            .addInterceptor { chain ->
                val req = chain.request().newBuilder()
                    .header("Accept", "image/gif,image/webp,image/png,image/jpeg,image/*;q=0.8")
                    .header("User-Agent", "ShreeBartanBhandar-Android/2.0")
                    .build()
                chain.proceed(req)
            }
            .build()

        val imageLoader = ImageLoader.Builder(appContext)
            .okHttpClient(okHttp)
            .components {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    add(ImageDecoderDecoder.Factory())
                } else {
                    add(GifDecoder.Factory())
                }
            }
            .memoryCache {
                MemoryCache.Builder(appContext)
                    .maxSizePercent(0.25)
                    .build()
            }
            .diskCache {
                DiskCache.Builder()
                    .directory(File(appContext.cacheDir, "sbb_image_cache"))
                    .maxSizeBytes(120L * 1024L * 1024L)
                    .build()
            }
            .respectCacheHeaders(false)
            .crossfade(true)
            .build()

        Coil.setImageLoader(imageLoader)
    }
}

/**
 * Reliable product & banner image loader:
 * - Normalizes URLs (http -> https, relative paths).
 * - Full animated GIF support (ImageDecoder on Android 9+, GifDecoder on Android 7-8) with
 *   crossfade disabled on GIFs so animated drawables render smoothly without blanking.
 * - Optionally tries lightweight Cloudinary thumbnail first for static photos, then AUTOMATICALLY
 *   falls back to the untouched original URL if the thumbnail fails for any reason.
 * - Auto-retries once on transient network errors and shows a clean loading indicator / fallback.
 */
@Composable
fun SbbProductImage(
    url: String?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    fallbackUrls: List<String> = emptyList(),
    contentScale: ContentScale = ContentScale.Crop,
    useThumbnail: Boolean = true,
    thumbnailWidthPx: Int = 440,
    darkSurface: Boolean = false,
    showRetryOnError: Boolean = false,
    placeholderIconSize: Dp = 48.dp,
    retryLabel: String = "पुनः प्रयास करें"
) {
    val context = LocalContext.current
    val normalizedList = remember(url, fallbackUrls) {
        buildList {
            FormatUtils.normalizeImageUrl(url)?.let { add(it) }
            fallbackUrls.forEach { fb ->
                FormatUtils.normalizeImageUrl(fb)?.let { if (!contains(it)) add(it) }
            }
        }
    }

    var urlIndex by remember(normalizedList) { mutableIntStateOf(0) }
    val normalizedOriginal = normalizedList.getOrNull(urlIndex)
    val isAnimated = remember(normalizedOriginal) { FormatUtils.isAnimatedImageUrl(normalizedOriginal) }
    val thumbnailCandidate = remember(normalizedOriginal, useThumbnail, thumbnailWidthPx, isAnimated) {
        if (useThumbnail && !isAnimated && normalizedOriginal != null) {
            FormatUtils.getCatalogThumbnailUrl(normalizedOriginal, widthPx = thumbnailWidthPx)
        } else {
            normalizedOriginal
        }
    }

    var fallbackToOriginal by remember(normalizedOriginal) { mutableStateOf(false) }
    var retryCount by remember(normalizedOriginal) { mutableIntStateOf(0) }
    var isLoading by remember(normalizedOriginal) { mutableStateOf(normalizedOriginal != null) }
    var hasError by remember(normalizedOriginal) { mutableStateOf(false) }

    val activeUrl = if (fallbackToOriginal) normalizedOriginal else thumbnailCandidate

    val request = remember(activeUrl, retryCount, useThumbnail, thumbnailWidthPx, isAnimated) {
        activeUrl?.let { target ->
            ImageRequest.Builder(context)
                .data(target)
                .apply {
                    if (useThumbnail && !isAnimated) {
                        size(thumbnailWidthPx)
                    } else {
                        size(Size.ORIGINAL)
                    }
                    if (isAnimated) {
                        crossfade(false)
                    } else {
                        crossfade(true)
                    }
                    if (retryCount > 0) {
                        setParameter("sbb_retry", retryCount, memoryCacheKey = null)
                    }
                }
                .diskCachePolicy(CachePolicy.ENABLED)
                .memoryCachePolicy(CachePolicy.ENABLED)
                .build()
        }
    }

    Box(
        modifier = modifier.background(if (darkSurface) Color.Transparent else SbbColors.WarmCardBg),
        contentAlignment = Alignment.Center
    ) {
        if (request != null) {
            AsyncImage(
                model = request,
                contentDescription = contentDescription,
                contentScale = contentScale,
                onLoading = {
                    isLoading = true
                    hasError = false
                },
                onSuccess = {
                    isLoading = false
                    hasError = false
                },
                onError = {
                    if (!fallbackToOriginal && thumbnailCandidate != normalizedOriginal) {
                        // Transformed thumbnail failed -> seamlessly load exact original URL
                        fallbackToOriginal = true
                        isLoading = true
                        hasError = false
                    } else if (retryCount == 0) {
                        // Auto-retry once on transient connection drop
                        retryCount = 1
                        isLoading = true
                        hasError = false
                    } else if (urlIndex + 1 < normalizedList.size) {
                        // Try next available product photo if primary URL is broken
                        urlIndex += 1
                        isLoading = true
                        hasError = false
                    } else {
                        isLoading = false
                        hasError = true
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }

        if (isLoading && request != null) {
            CircularProgressIndicator(
                color = if (darkSurface) Color.White.copy(alpha = 0.85f) else SbbColors.BrandMaroon.copy(alpha = 0.55f),
                strokeWidth = 2.2.dp,
                modifier = Modifier.size(24.dp)
            )
        } else if (request == null || hasError) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
                modifier = Modifier.padding(8.dp)
            ) {
                Image(
                    painter = painterResource(R.drawable.sbb_emblem),
                    contentDescription = null,
                    alpha = if (darkSurface) 0.5f else 0.45f,
                    modifier = Modifier.size(placeholderIconSize)
                )
                if (hasError && showRetryOnError) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = if (darkSurface) Color.White.copy(alpha = 0.16f) else SbbColors.PureWhite,
                        modifier = Modifier.clickable {
                            retryCount += 1
                            isLoading = true
                            hasError = false
                        }
                    ) {
                        androidx.compose.foundation.layout.Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = null,
                                tint = if (darkSurface) Color.White else SbbColors.BrandMaroon,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = retryLabel,
                                style = MaterialTheme.typography.labelSmall,
                                color = if (darkSurface) Color.White else SbbColors.BrandMaroon
                            )
                        }
                    }
                }
            }
        }
    }
}
