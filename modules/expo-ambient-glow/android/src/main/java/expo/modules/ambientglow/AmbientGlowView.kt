package expo.modules.ambientglow

import android.content.Context
import android.graphics.*
import android.util.Log
import android.view.View
import android.view.Choreographer
import android.net.Uri
import com.facebook.common.references.CloseableReference
import com.facebook.datasource.BaseDataSubscriber
import com.facebook.datasource.DataSource
import com.facebook.drawee.backends.pipeline.Fresco
import com.facebook.imagepipeline.common.ImageDecodeOptions
import com.facebook.imagepipeline.image.CloseableImage
import com.facebook.imagepipeline.image.CloseableStaticBitmap
import com.facebook.imagepipeline.request.ImageRequestBuilder
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.Executors
import java.util.concurrent.ConcurrentHashMap

class AmbientGlowView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {

    companion object {
        private const val TAG = "AmbientGlow"
        private val EXECUTOR = Executors.newFixedThreadPool(2)
    }

    private data class BlobConfig(val cx: Float, val cy: Float, val r: Float)
    private val blobConfigs = listOf(
        BlobConfig(0.1f, 0.5f, 0.25f),
        BlobConfig(0.3f, 0.6f, 0.22f),
        BlobConfig(0.5f, 0.5f, 0.25f),
        BlobConfig(0.7f, 0.6f, 0.22f),
        BlobConfig(0.9f, 0.5f, 0.25f),
        BlobConfig(0.5f, 0.7f, 0.2f),
    )

    // 数据存储
    private var snapshotIndex: LongArray = longArrayOf()
    private var snapshotImages: List<String> = emptyList()
    private var imgXLen = 10
    private var imgYLen = 10
    private var predictSeconds = 5.0f

    // 状态
    private var currentTimeMs = 0L
    private val colorCache = ConcurrentHashMap<Int, Array<FloatArray>>()
    private val pendingRequests = ConcurrentHashMap.newKeySet<Int>()

    // 颜色系统 (初始化为全黑)
    private val displayColors = Array(6) { floatArrayOf(0f, 0f, 0f) }
    private val currentTargetColors = Array(6) { floatArrayOf(0f, 0f, 0f) }

    private val blobPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
        setLayerType(LAYER_TYPE_SOFTWARE, this)
    }
    private val maskPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
    }
    private var maskShader: Shader? = null
    private val choreographer = Choreographer.getInstance()
    private var isAnimating = false

    private val frameCallback = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
            if (!isAnimating) return

            // 1. 计算当前的插值目标
            updateTargetColors()

            // 2. 向插值目标进行二次平滑（显示层）
            var stillMoving = false
            for (i in 0 until 6) {
                for (j in 0 until 3) {
                    val current = displayColors[i][j]
                    val target = currentTargetColors[i][j]
                    val diff = target - current
                    if (kotlin.math.abs(diff) > 0.5f) {
                        displayColors[i][j] = current + diff * 0.1f // 0.1f 的平滑度
                        stillMoving = true
                    } else {
                        displayColors[i][j] = target
                    }
                }
            }

            invalidate()
            if (isAnimating) {
                choreographer.postFrameCallback(this)
            }
        }
    }

    init {
        setLayerType(LAYER_TYPE_HARDWARE, null)
        setWillNotDraw(false)
    }

    // JS Prop: 设置全量快照数据
    fun setSnapshotData(index: LongArray, images: List<String>, xLen: Int, yLen: Int) {
        this.snapshotIndex = index
        this.snapshotImages = images
        this.imgXLen = xLen
        this.imgYLen = yLen
        colorCache.clear()
        pendingRequests.clear()
        Log.d(TAG, "Snapshot data set: ${index.size} frames, ${images.size} sheets")
    }

    // JS Prop: 更新当前时间 (秒)
    fun setCurrentTime(seconds: Float) {
        this.currentTimeMs = (seconds * 1000).toLong()
        if (!isAnimating) {
            isAnimating = true
            choreographer.postFrameCallback(frameCallback)
        }
    }

    fun setPredictSeconds(seconds: Float) {
        this.predictSeconds = seconds
    }

    private fun updateTargetColors() {
        if (snapshotIndex.isEmpty()) return

        val targetTimeMs = currentTimeMs + (predictSeconds * 1000).toLong()
        
        // 1. 二分查找当前时刻对应的索引 A
        var low = 0
        var high = snapshotIndex.size - 1
        var idxA = 0
        while (low <= high) {
            val mid = (low + high) / 2
            if (snapshotIndex[mid] <= targetTimeMs) {
                idxA = mid
                low = mid + 1
            } else {
                high = mid - 1
            }
        }

        // 2. 计算索引 B 和比例
        val idxB = if (idxA < snapshotIndex.size - 1) idxA + 1 else idxA
        val timeA = snapshotIndex[idxA]
        val timeB = snapshotIndex[idxB]
        
        val ratio = if (timeB > timeA) {
            (targetTimeMs - timeA).toFloat() / (timeB - timeA).toFloat()
        } else 0f

        // 3. 获取或触发颜色加载
        val colorsA = getColorForIndex(idxA)
        val colorsB = getColorForIndex(idxB)

        // 4. 计算线性混合后的 currentTargetColors
        if (colorsA != null && colorsB != null) {
            for (i in 0 until 6) {
                for (j in 0 until 3) {
                    currentTargetColors[i][j] = colorsA[i][j] * (1f - ratio) + colorsB[i][j] * ratio
                }
            }
        } else if (colorsA != null) {
            for (i in 0 until 6) {
                System.arraycopy(colorsA[i], 0, currentTargetColors[i], 0, 3)
            }
        }
    }

    private fun getColorForIndex(idx: Int): Array<FloatArray>? {
        val cached = colorCache[idx]
        if (cached != null) return cached

        if (!pendingRequests.contains(idx)) {
            pendingRequests.add(idx)
            fetchAndCacheColor(idx)
        }
        return null
    }

    private fun fetchAndCacheColor(idx: Int) {
        if (idx >= snapshotIndex.size) return
        
        val perSheet = imgXLen * imgYLen
        val sheetIdx = idx / perSheet
        if (sheetIdx >= snapshotImages.size) return
        
        val url = snapshotImages[sheetIdx]
        val idxInSheet = idx % perSheet
        val rx = (idxInSheet % imgXLen).toFloat() / imgXLen
        val ry = (idxInSheet / imgXLen).toFloat() / imgYLen
        val rw = 1f / imgXLen
        val rh = 1f / imgYLen

        val finalUrl = if (url.startsWith("//")) "https:$url" else url
        
        val imageRequest = ImageRequestBuilder.newBuilderWithSource(Uri.parse(finalUrl))
            .setImageDecodeOptions(ImageDecodeOptions.newBuilder().setBitmapConfig(Bitmap.Config.ARGB_8888).build())
            .build()

        Fresco.getImagePipeline().fetchDecodedImage(imageRequest, context).subscribe(
            object : BaseDataSubscriber<CloseableReference<CloseableImage>>() {
                override fun onNewResultImpl(dataSource: DataSource<CloseableReference<CloseableImage>>) {
                    if (!dataSource.isFinished) return
                    val ref = dataSource.result
                    try {
                        val image = ref?.get()
                        if (image is CloseableStaticBitmap) {
                            val bitmap = image.underlyingBitmap
                            val extracted = performExtraction(bitmap, rx, ry, rw, rh)
                            colorCache[idx] = extracted
                        }
                    } finally {
                        CloseableReference.closeSafely(ref)
                        dataSource.close()
                        pendingRequests.remove(idx)
                    }
                }
                override fun onFailureImpl(dataSource: DataSource<CloseableReference<CloseableImage>>) {
                    dataSource.close()
                    pendingRequests.remove(idx)
                }
            }, EXECUTOR
        )
    }

    private fun performExtraction(bitmap: Bitmap, rx: Float, ry: Float, rw: Float, rh: Float): Array<FloatArray> {
        val result = Array(6) { floatArrayOf(0f, 0f, 0f) }
        val bw = bitmap.width; val bh = bitmap.height
        val tx = (rx * bw).toInt(); val ty = (ry * bh).toInt()
        val tw = (rw * bw).toInt(); val th = (rh * bh).toInt()

        for (i in 0 until 6) {
            val config = blobConfigs[i]
            val sx = (tx + config.cx * tw).toInt().coerceIn(0, bw - 1)
            val sy = (ty + config.cy * th).toInt().coerceIn(0, bh - 1)
            
            var rSum = 0L; var gSum = 0L; var bSum = 0L; var count = 0
            for (dy in -1..1) {
                for (dx in -1..1) {
                    val px = (sx + dx).coerceIn(0, bw - 1)
                    val py = (sy + dy).coerceIn(0, bh - 1)
                    val pixel = bitmap.getPixel(px, py)
                    rSum += Color.red(pixel); gSum += Color.green(pixel); bSum += Color.blue(pixel)
                    count++
                }
            }
            result[i][0] = (rSum / count).toFloat()
            result[i][1] = (gSum / count).toFloat()
            result[i][2] = (bSum / count).toFloat()
        }
        return result
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat(); val h = height.toFloat()
        if (w <= 0 || h <= 0) return

        val blurRadius = w * 0.15f
        val saveCount = canvas.saveLayer(0f, 0f, w, h, null)

        for (i in 0 until 6) {
            val color = displayColors[i]
            blobPaint.color = Color.argb(153, color[0].toInt().coerceIn(0, 255), color[1].toInt().coerceIn(0, 255), color[2].toInt().coerceIn(0, 255))
            blobPaint.maskFilter = BlurMaskFilter(blurRadius, BlurMaskFilter.Blur.NORMAL)
            canvas.drawCircle(blobConfigs[i].cx * w, blobConfigs[i].cy * h, blobConfigs[i].r * w, blobPaint)
        }

        if (maskShader != null) canvas.drawRect(0f, 0f, w, h, maskPaint)
        canvas.restoreToCount(saveCount)
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w > 0 && h > 0) {
            maskShader = LinearGradient(0f, 0f, 0f, h.toFloat(), intArrayOf(Color.BLACK, Color.argb(153, 0, 0, 0), Color.TRANSPARENT), floatArrayOf(0f, 0.4f, 0.95f), Shader.TileMode.CLAMP)
            maskPaint.shader = maskShader
        }
    }

    fun setColors(colors: List<List<Int>>) {
        for (i in 0 until 6.coerceAtMost(colors.size)) {
            val c = colors[i]
            for (j in 0 until 3) {
                currentTargetColors[i][j] = c[j].toFloat()
                displayColors[i][j] = c[j].toFloat()
            }
        }
        if (!isAnimating) { isAnimating = true; choreographer.postFrameCallback(frameCallback) }
    }
}