package expo.modules.media3player

import android.content.Context
import androidx.media3.common.util.UnstableApi
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor
import androidx.media3.datasource.cache.SimpleCache
import java.io.File

@UnstableApi
object Media3Cache {
  // Keep this conservative to avoid blowing up low-storage devices.
  private const val DEFAULT_CACHE_SIZE_MB = 256

  @Volatile
  private var cache: SimpleCache? = null

  private fun getOrCreate(context: Context): SimpleCache {
    val existing = cache
    if (existing != null) return existing

    synchronized(this) {
      val again = cache
      if (again != null) return again

      val cacheDir = File(context.cacheDir, "media3-cache")
      val evictor = LeastRecentlyUsedCacheEvictor(DEFAULT_CACHE_SIZE_MB.toLong() * 1024L * 1024L)
      val dbProvider = StandaloneDatabaseProvider(context)
      val created = SimpleCache(cacheDir, evictor, dbProvider)
      cache = created
      return created
    }
  }

  fun wrap(context: Context, upstream: DataSource.Factory): DataSource.Factory {
    val c = getOrCreate(context)
    return CacheDataSource.Factory()
      .setCache(c)
      .setUpstreamDataSourceFactory(upstream)
      .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)
  }
}

