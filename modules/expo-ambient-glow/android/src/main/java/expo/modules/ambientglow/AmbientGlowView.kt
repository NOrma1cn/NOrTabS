package expo.modules.ambientglow

import android.content.Context
import android.graphics.*
import android.util.Log
import android.view.View
import android.view.Choreographer
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/**
 * 原生辉光效果视图
 * 使用 Canvas + BlurMaskFilter 在 GPU 上渲染
 */
class AmbientGlowView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {

    companion object {
        private const val TAG = "AmbientGlow"
        private const val HEIGHT = 120f
        // 5秒采样间隔 = 300帧(60fps)，使用指数衰减插值
        // 0.99^300 ≈ 0.05，即5秒后剩余5%差距
        private const val LERP_SPEED = 0.01f
    }

    // 6个blob的配置（相对于容器宽度的比例）
    private data class BlobConfig(val cx: Float, val cy: Float, val r: Float)

    private val blobConfigs = listOf(
        BlobConfig(0.1f, 0.5f, 0.25f),   // 左侧
        BlobConfig(0.3f, 0.6f, 0.22f),   // 左中
        BlobConfig(0.5f, 0.5f, 0.25f),   // 中间
        BlobConfig(0.7f, 0.6f, 0.22f),   // 右中
        BlobConfig(0.9f, 0.5f, 0.25f),   // 右侧
        BlobConfig(0.5f, 0.7f, 0.2f),    // 底部中间
    )

    // 默认颜色
    private val defaultColor = floatArrayOf(30f, 30f, 50f)

    // 当前显示颜色（用于插值动画）
    private val currentColors = Array(6) { defaultColor.copyOf() }

    // 目标颜色
    private val targetColors = Array(6) { defaultColor.copyOf() }

    // 画笔
    private val blobPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
        // 使用软件层以支持 BlurMaskFilter
        setLayerType(LAYER_TYPE_SOFTWARE, this)
    }

    // 渐变遮罩画笔
    private val maskPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
    }

    // 渐变遮罩 Shader（延迟初始化）
    private var maskShader: Shader? = null
    private var lastWidth = 0
    private var lastHeight = 0

    // 动画相关
    private val choreographer = Choreographer.getInstance()
    private var isAnimating = false
    private var needsAnimation = false

    private val frameCallback = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
            if (!isAnimating) return

            var stillAnimating = false

            // 插值更新颜色
            for (i in 0 until 6) {
                for (j in 0 until 3) {
                    val current = currentColors[i][j]
                    val target = targetColors[i][j]
                    if (kotlin.math.abs(current - target) > 1f) {
                        currentColors[i][j] = current + (target - current) * LERP_SPEED
                        stillAnimating = true
                    } else {
                        currentColors[i][j] = target
                    }
                }
            }

            // 触发重绘
            invalidate()

            if (stillAnimating) {
                choreographer.postFrameCallback(this)
            } else {
                isAnimating = false
            }
        }
    }

    init {
        // 启用硬件加速的离屏缓冲
        setLayerType(LAYER_TYPE_HARDWARE, null)
        setWillNotDraw(false)
    }

    /**
     * 设置目标颜色
     * @param colors 6个颜色的数组，每个颜色是 [r, g, b]
     */
    fun setColors(colors: List<List<Int>>) {
        if (colors.size != 6) {
            Log.w(TAG, "setColors: expected 6 colors, got ${colors.size}")
            return
        }

        for (i in 0 until 6) {
            val color = colors[i]
            if (color.size >= 3) {
                targetColors[i][0] = color[0].toFloat()
                targetColors[i][1] = color[1].toFloat()
                targetColors[i][2] = color[2].toFloat()
            }
        }

        // 启动动画
        startAnimation()
    }

    private fun startAnimation() {
        if (!isAnimating) {
            isAnimating = true
            choreographer.postFrameCallback(frameCallback)
        }
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        updateMaskShader(w, h)
    }

    private fun updateMaskShader(w: Int, h: Int) {
        if (w == lastWidth && h == lastHeight) return
        lastWidth = w
        lastHeight = h

        // 创建从上到下的渐变遮罩
        maskShader = LinearGradient(
            0f, 0f, 0f, h.toFloat(),
            intArrayOf(
                Color.BLACK,
                Color.argb(153, 0, 0, 0), // 0.6 alpha
                Color.TRANSPARENT
            ),
            floatArrayOf(0f, 0.4f, 0.95f),
            Shader.TileMode.CLAMP
        )
        maskPaint.shader = maskShader
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)

        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0 || h <= 0) return

        // 计算模糊半径（基于宽度）
        val blurRadius = w * 0.15f

        // 保存图层用于遮罩混合
        val saveCount = canvas.saveLayer(0f, 0f, w, h, null)

        // 绘制6个发光圆形
        for (i in 0 until 6) {
            val config = blobConfigs[i]
            val color = currentColors[i]

            // 设置颜色（带透明度）
            blobPaint.color = Color.argb(
                153, // 0.6 * 255
                color[0].toInt().coerceIn(0, 255),
                color[1].toInt().coerceIn(0, 255),
                color[2].toInt().coerceIn(0, 255)
            )

            // 设置模糊效果
            blobPaint.maskFilter = BlurMaskFilter(blurRadius, BlurMaskFilter.Blur.NORMAL)

            // 绘制圆形
            val cx = config.cx * w
            val cy = config.cy * h
            val r = config.r * w

            canvas.drawCircle(cx, cy, r, blobPaint)
        }

        // 应用渐变遮罩
        if (maskShader != null) {
            canvas.drawRect(0f, 0f, w, h, maskPaint)
        }

        canvas.restoreToCount(saveCount)
    }

    override fun onDetachedFromWindow() {
        super.onDetachedFromWindow()
        isAnimating = false
        choreographer.removeFrameCallback(frameCallback)
    }
}
