package expo.modules.media3player

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.util.Log
import android.view.Choreographer
import android.view.View

/**
 * 原生弹幕渲染 View
 * 使用 Android Canvas 绘制弹幕，性能优于 Skia Canvas
 * 使用 Choreographer 同步 VSync 信号，自动适配设备刷新率
 */
class DanmakuView(context: Context) : View(context) {

    companion object {
        private const val TAG = "DanmakuView"
        private const val SCROLL_DURATION = 5000L // 滚动弹幕 5 秒飞完一屏
        private const val FIXED_DURATION = 4000L // 固定弹幕持续 4 秒
        private const val MAX_ACTIVE = 100 // 最大同时显示弹幕数
    }

    // 弹幕数据类
    data class Danmaku(
        val id: Int,
        val text: String,
        val time: Float, // 视频时间（秒）
        val color: Int,
        val mode: Int, // 1=滚动, 4=底部, 5=顶部
        val size: Float
    )

    // 活跃弹幕（正在显示的）
    private data class ActiveDanmaku(
        val danmaku: Danmaku,
        var x: Float, // 当前 x 位置
        val y: Float, // y 位置
        val speed: Float, // 速度（像素/纳秒）
        val width: Float, // 文字宽度
        val startTimeNanos: Long, // 开始时间（纳秒）
        val endTime: Long, // 结束时间（视频时间，仅固定弹幕）
        val lane: Int // 轨道
    )

    // 画笔 - 预设配置，避免每帧重复设置
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
        typeface = Typeface.DEFAULT_BOLD
        textSize = 40f
        color = Color.WHITE
        setShadowLayer(2f, 1f, 1f, Color.BLACK)
    }

    // 缓存的字体大小，避免频繁设置
    private var cachedFontSize = 0f

    // 弹幕池（所有弹幕，按时间排序）
    private var danmakuPool: List<Danmaku> = emptyList()
    private var poolPointer = 0

    // 活跃弹幕列表
    private val activeDanmakus = mutableListOf<ActiveDanmaku>()

    // 轨道管理
    private var trackHeight = 50f
    private var totalTracks = 10
    private val scrollTracks = mutableMapOf<Int, ActiveDanmaku?>()

    // 状态
    private var currentVideoTime = 0f // 当前视频时间（秒）
    private var isPlaying = false
    private var idCounter = 0
    private var pauseTimeNanos = 0L // 暂停时的时间戳，用于恢复时补偿

    // 配置
    var opacity = 1.0f
    var scale = 1.0f
    var area = 1.0f // 显示区域比例
    var speedFactor = 1.0f

    // 动画状态 - 动画期间隐藏弹幕
    private var isAnimating = false
    private var oldWidth = 0
    private var oldHeight = 0

    // 使用 Choreographer 同步 VSync
    private val choreographer = Choreographer.getInstance()
    private var lastFrameNanos = 0L
    private val frameCallback = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
            if (isPlaying) {
                lastFrameNanos = frameTimeNanos
                invalidate()
                choreographer.postFrameCallback(this)
            }
        }
    }

    init {
        // 设置透明背景
        setBackgroundColor(Color.TRANSPARENT)
    }

    /**
     * 设置弹幕列表
     */
    fun setDanmakus(danmakus: List<Map<String, Any>>) {
        Log.d(TAG, "setDanmakus called with ${danmakus.size} items")
        if (danmakus.isNotEmpty()) {
            Log.d(TAG, "First danmaku: ${danmakus[0]}")
        }

        danmakuPool = danmakus.mapIndexed { index, map ->
            Danmaku(
                id = index,
                text = (map["text"] as? String) ?: "",
                time = ((map["time"] as? Number)?.toFloat()) ?: 0f,
                color = parseColor((map["color"] as? String) ?: "#ffffff"),
                mode = ((map["mode"] as? Number)?.toInt()) ?: 1,
                size = ((map["size"] as? Number)?.toFloat()) ?: 25f
            )
        }.filter { it.text.isNotEmpty() }.sortedBy { it.time }

        poolPointer = 0
        activeDanmakus.clear()
        scrollTracks.clear()

        Log.d(TAG, "Loaded ${danmakuPool.size} danmakus after filtering")
        if (danmakuPool.isNotEmpty()) {
            Log.d(TAG, "First parsed danmaku: time=${danmakuPool[0].time}, text=${danmakuPool[0].text}")
        }
    }

    /**
     * 更新视频时间
     */
    fun updateTime(timeSec: Float) {
        val oldTime = currentVideoTime
        currentVideoTime = timeSec

        // 每 5 秒打印一次日志
        if ((timeSec.toInt() % 5 == 0) && (timeSec.toInt() != oldTime.toInt())) {
            Log.d(TAG, "updateTime: $timeSec, poolPointer=$poolPointer, poolSize=${danmakuPool.size}, active=${activeDanmakus.size}, isPlaying=$isPlaying")
        }

        // 检测 seek
        if (kotlin.math.abs(timeSec - oldTime) > 1.5f) {
            handleSeek(timeSec)
        }
    }

    /**
     * 设置播放状态
     */
    fun setPlaying(playing: Boolean) {
        Log.d(TAG, "setPlaying: $playing (was $isPlaying)")
        if (isPlaying == playing) return

        val now = System.nanoTime()

        if (playing) {
            // 恢复播放：补偿暂停期间的时间
            if (pauseTimeNanos > 0) {
                val pausedDuration = now - pauseTimeNanos
                // 将所有活跃弹幕的 startTimeNanos 向后推移，抵消暂停时间
                for (i in activeDanmakus.indices) {
                    val active = activeDanmakus[i]
                    activeDanmakus[i] = active.copy(startTimeNanos = active.startTimeNanos + pausedDuration)
                }
                Log.d(TAG, "Compensated pause duration: ${pausedDuration / 1_000_000}ms for ${activeDanmakus.size} danmakus")
            }
            lastFrameNanos = now
            choreographer.postFrameCallback(frameCallback)
        } else {
            // 暂停：记录暂停时间
            pauseTimeNanos = now
            choreographer.removeFrameCallback(frameCallback)
        }

        isPlaying = playing
    }

    /**
     * 处理 seek
     */
    private fun handleSeek(newTime: Float) {
        // 清空活跃弹幕
        activeDanmakus.clear()
        scrollTracks.clear()

        // 重置指针到新时间
        poolPointer = 0
        while (poolPointer < danmakuPool.size && danmakuPool[poolPointer].time < newTime) {
            poolPointer++
        }
    }

    /**
     * 清空弹幕
     */
    fun clear() {
        activeDanmakus.clear()
        scrollTracks.clear()
        invalidate()
    }

    /**
     * 设置动画状态
     * 动画期间隐藏弹幕，动画结束后重新计算位置
     */
    fun setAnimating(animating: Boolean) {
        if (isAnimating == animating) return

        Log.d(TAG, "setAnimating: $animating, size=${width}x${height}, old=${oldWidth}x${oldHeight}")

        if (animating) {
            // 动画开始：保存当前尺寸
            isAnimating = true
            if (width > 0 && height > 0) {
                oldWidth = width
                oldHeight = height
            }
        } else {
            // 动画结束：重新计算所有弹幕位置
            isAnimating = false
            if (oldWidth > 0 && oldHeight > 0 && width > 0 && height > 0) {
                recalculateDanmakuPositions()
            }
        }
        invalidate()
    }

    /**
     * 重新计算所有活跃弹幕的位置（全屏切换后调用）
     */
    private fun recalculateDanmakuPositions() {
        if (oldWidth == 0 || oldHeight == 0) return

        val widthRatio = width.toFloat() / oldWidth
        val heightRatio = height.toFloat() / oldHeight
        val frameTimeNanos = if (lastFrameNanos > 0) lastFrameNanos else System.nanoTime()

        Log.d(TAG, "recalculateDanmakuPositions: oldSize=${oldWidth}x${oldHeight}, newSize=${width}x${height}, ratio=${widthRatio}x${heightRatio}, active=${activeDanmakus.size}")

        for (i in activeDanmakus.indices) {
            val active = activeDanmakus[i]

            // 重新测量文字宽度（因为字体大小可能变化）
            val fontSize = active.danmaku.size * scale
            textPaint.textSize = fontSize
            val newTextWidth = textPaint.measureText(active.danmaku.text)

            when (active.danmaku.mode) {
                1, 2, 3 -> {
                    // 滚动弹幕：重新计算位置和速度
                    // 计算当前进度比例（0~1，0=刚进入，1=即将离开）
                    val elapsedNanos = frameTimeNanos - active.startTimeNanos
                    val oldTotalDistance = oldWidth + active.width
                    val oldProgress = (active.speed * elapsedNanos) / oldTotalDistance

                    // 基于新宽度和新文字宽度重新计算
                    val newTotalDistance = width + newTextWidth
                    val newSpeed = newTotalDistance / (SCROLL_DURATION * 1_000_000f) * speedFactor

                    // 根据进度计算新位置
                    val newX = width - oldProgress * newTotalDistance
                    val newY = active.lane * trackHeight + trackHeight / 2 + fontSize / 3

                    Log.d(TAG, "Scroll danmaku[${i}]: oldWidth=${active.width}, newWidth=$newTextWidth, oldX=${active.x}, newX=$newX, progress=$oldProgress")

                    val newActive = active.copy(
                        x = newX,
                        y = newY,
                        speed = newSpeed,
                        width = newTextWidth
                    )

                    activeDanmakus[i] = newActive
                    if (scrollTracks[active.lane] == active) {
                        scrollTracks[active.lane] = newActive
                    }
                }
                4 -> {
                    // 底部弹幕：重新计算居中位置和 y
                    val newX = (width - newTextWidth) / 2
                    val newY = height - (active.lane + 1) * trackHeight + trackHeight / 2 + fontSize / 3

                    val newActive = active.copy(x = newX, y = newY, width = newTextWidth)
                    activeDanmakus[i] = newActive
                }
                5 -> {
                    // 顶部弹幕：重新计算居中位置
                    val newX = (width - newTextWidth) / 2
                    val newY = active.lane * trackHeight + trackHeight / 2 + fontSize / 3

                    val newActive = active.copy(x = newX, y = newY, width = newTextWidth)
                    activeDanmakus[i] = newActive
                }
            }
        }

        // 重置旧尺寸
        oldWidth = 0
        oldHeight = 0
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        Log.d(TAG, "onSizeChanged: ${oldw}x${oldh} -> ${w}x${h}, isAnimating=$isAnimating")

        // 保存旧尺寸用于动画结束后重算
        if (oldw > 0 && oldh > 0 && !isAnimating) {
            oldWidth = oldw
            oldHeight = oldh
        }

        updateTrackInfo()
    }

    private fun updateTrackInfo() {
        val fontSize = 25f * scale
        trackHeight = fontSize * 1.2f
        totalTracks = maxOf(1, (height / trackHeight).toInt())
        scrollTracks.clear()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)

        if (width == 0 || height == 0) return

        // 动画期间不绘制弹幕
        if (isAnimating) return

        // 使用 Choreographer 提供的精确帧时间（纳秒）
        val frameTimeNanos = if (lastFrameNanos > 0) lastFrameNanos else System.nanoTime()

        // 调度新弹幕
        scheduleDanmakus(frameTimeNanos)

        // 更新和绘制弹幕
        val iterator = activeDanmakus.iterator()
        while (iterator.hasNext()) {
            val active = iterator.next()

            // 更新位置
            if (active.danmaku.mode == 1) {
                // 滚动弹幕 - 使用纳秒精度计算位置
                val elapsedNanos = frameTimeNanos - active.startTimeNanos
                active.x = width - active.speed * elapsedNanos

                // 检查是否飞出屏幕
                if (active.x + active.width < 0) {
                    if (scrollTracks[active.lane] == active) {
                        scrollTracks[active.lane] = null
                    }
                    iterator.remove()
                    continue
                }
            } else {
                // 固定弹幕：检查是否超时
                if (currentVideoTime > active.endTime / 1000f) {
                    iterator.remove()
                    continue
                }
            }

            // 绘制弹幕
            drawDanmaku(canvas, active)
        }
    }

    private fun scheduleDanmakus(frameTimeNanos: Long) {
        if (activeDanmakus.size >= MAX_ACTIVE) return

        val windowAhead = 0.3f

        while (poolPointer < danmakuPool.size && activeDanmakus.size < MAX_ACTIVE) {
            val d = danmakuPool[poolPointer]
            if (d.time > currentVideoTime + windowAhead) break

            // 发射弹幕
            when (d.mode) {
                1, 2, 3 -> spawnScrollDanmaku(d, frameTimeNanos)
                4 -> spawnBottomDanmaku(d, frameTimeNanos)
                5 -> spawnTopDanmaku(d, frameTimeNanos)
            }

            poolPointer++
        }
    }

    private fun spawnScrollDanmaku(d: Danmaku, frameTimeNanos: Long): Boolean {
        val fontSize = d.size * scale
        textPaint.textSize = fontSize
        val textWidth = textPaint.measureText(d.text)

        // 找空闲轨道
        val maxTrack = maxOf(1, (totalTracks * area).toInt())
        var lane = -1

        for (i in 0 until maxTrack) {
            val last = scrollTracks[i]
            if (last == null) {
                lane = i
                break
            }

            // 检查上一条弹幕是否已经进入屏幕足够远
            val elapsedNanos = frameTimeNanos - last.startTimeNanos
            val lastX = width - last.speed * elapsedNanos
            if (lastX + last.width + 20 < width) {
                lane = i
                break
            }
        }

        if (lane == -1) return false

        // 速度：像素/纳秒（5秒飞完一屏）
        val speed = (width + textWidth) / (SCROLL_DURATION * 1_000_000f) * speedFactor
        val y = lane * trackHeight + trackHeight / 2 + fontSize / 3

        val active = ActiveDanmaku(
            danmaku = d,
            x = width.toFloat(),
            y = y,
            speed = speed,
            width = textWidth,
            startTimeNanos = frameTimeNanos,
            endTime = 0,
            lane = lane
        )

        activeDanmakus.add(active)
        scrollTracks[lane] = active

        return true
    }

    private fun spawnTopDanmaku(d: Danmaku, frameTimeNanos: Long): Boolean {
        val fontSize = d.size * scale
        textPaint.textSize = fontSize
        val textWidth = textPaint.measureText(d.text)

        // 找空闲轨道（从上往下）
        var lane = -1
        for (i in 0 until totalTracks) {
            val y = i * trackHeight + trackHeight / 2
            if (!hasFixedDanmakuAt(y)) {
                lane = i
                break
            }
        }

        if (lane == -1) return false

        val y = lane * trackHeight + trackHeight / 2 + fontSize / 3
        val x = (width - textWidth) / 2

        val active = ActiveDanmaku(
            danmaku = d,
            x = x,
            y = y,
            speed = 0f,
            width = textWidth,
            startTimeNanos = frameTimeNanos,
            endTime = (currentVideoTime * 1000 + FIXED_DURATION).toLong(),
            lane = lane
        )

        activeDanmakus.add(active)
        return true
    }

    private fun spawnBottomDanmaku(d: Danmaku, frameTimeNanos: Long): Boolean {
        val fontSize = d.size * scale
        textPaint.textSize = fontSize
        val textWidth = textPaint.measureText(d.text)

        // 找空闲轨道（从下往上）
        var lane = -1
        for (i in 0 until totalTracks) {
            val y = height - (i + 1) * trackHeight + trackHeight / 2
            if (!hasFixedDanmakuAt(y)) {
                lane = i
                break
            }
        }

        if (lane == -1) return false

        val y = height - (lane + 1) * trackHeight + trackHeight / 2 + fontSize / 3
        val x = (width - textWidth) / 2

        val active = ActiveDanmaku(
            danmaku = d,
            x = x,
            y = y,
            speed = 0f,
            width = textWidth,
            startTimeNanos = frameTimeNanos,
            endTime = (currentVideoTime * 1000 + FIXED_DURATION).toLong(),
            lane = lane
        )

        activeDanmakus.add(active)
        return true
    }

    private fun hasFixedDanmakuAt(y: Float): Boolean {
        return activeDanmakus.any {
            (it.danmaku.mode == 4 || it.danmaku.mode == 5) &&
            kotlin.math.abs(it.y - y) < 10
        }
    }

    private fun drawDanmaku(canvas: Canvas, active: ActiveDanmaku) {
        val fontSize = active.danmaku.size * scale
        // 只在字体大小变化时才设置，减少 Paint 状态变更
        if (cachedFontSize != fontSize) {
            textPaint.textSize = fontSize
            cachedFontSize = fontSize
        }
        textPaint.color = active.danmaku.color
        textPaint.alpha = (255 * opacity).toInt()

        canvas.drawText(active.danmaku.text, active.x, active.y, textPaint)
    }

    private fun parseColor(colorStr: String): Int {
        return try {
            Color.parseColor(colorStr)
        } catch (e: Exception) {
            Color.WHITE
        }
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        Log.d(TAG, "onAttachedToWindow: isPlaying=$isPlaying, size=${width}x${height}")
        // 强制更新轨道信息
        updateTrackInfo()
        // 如果之前在播放状态，重新启动动画循环
        if (isPlaying) {
            lastFrameNanos = System.nanoTime()
            choreographer.postFrameCallback(frameCallback)
        }
    }

    override fun onDetachedFromWindow() {
        super.onDetachedFromWindow()
        Log.d(TAG, "onDetachedFromWindow: isPlaying=$isPlaying")
        // 暂停动画循环，但保持 isPlaying 状态
        choreographer.removeFrameCallback(frameCallback)
    }
}
