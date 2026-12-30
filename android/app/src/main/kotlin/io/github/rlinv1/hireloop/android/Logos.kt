package io.github.rlinv1.hireloop.android

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import io.github.rlinv1.hireloop.core.FailedLoads
import io.github.rlinv1.hireloop.core.HireLoopApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException

/**
 * Company logos for the deck's cards, from the user's own server
 * ([HireLoopApi.logo]), decoded small and kept in memory for the session.
 * A company with no logo is kept as "none", so the card shows its letter
 * without asking again. A load that failed is asked again after a minute.
 */
class Logos(private val api: () -> HireLoopApi?) {
    private object None

    private val cache = LruCache<String, Any>(200)
    private val failed = FailedLoads()

    suspend fun get(domain: String?): ImageBitmap? {
        val key = domain?.lowercase() ?: return null
        cache.get(key)?.let { return it as? ImageBitmap }
        val client = api() ?: return null
        if (failed.resting(key)) return null
        val bytes = try {
            client.logo(key)
        } catch (_: IOException) {
            failed.add(key)
            return null
        }
        val image = bytes?.let { withContext(Dispatchers.Default) { decode(it) } }
        cache.put(key, image ?: None)
        return image
    }

    fun clear() {
        cache.evictAll()
        failed.clear()
    }

    private companion object {
        /** Drawn at 48dp: twice that on a dense screen is plenty. */
        const val SIDE = 192

        /** A picture claiming more pixels than this isn't a logo; it isn't decoded. */
        const val MAX_PIXELS = 4096L * 4096L

        fun decode(bytes: ByteArray): ImageBitmap? {
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
            val w = bounds.outWidth
            val h = bounds.outHeight
            if (w <= 0 || h <= 0 || w.toLong() * h > MAX_PIXELS) return null
            var sample = 1
            while (w / (sample * 2) >= SIDE && h / (sample * 2) >= SIDE) sample *= 2
            val options = BitmapFactory.Options().apply { inSampleSize = sample }
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)?.asImageBitmap()
        }
    }
}
