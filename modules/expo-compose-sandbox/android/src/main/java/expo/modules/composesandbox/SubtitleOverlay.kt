package expo.modules.composesandbox

import android.content.Context
import android.view.ViewGroup
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.AbstractComposeView
import androidx.compose.ui.platform.AndroidUiDispatcher
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.savedstate.SavedStateRegistry
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * 字幕叠加层 Compose 组件
 *
 * 测试：使用 RN 传入的 subtitles 和 currentTimeMs
 */
@Composable
fun SubtitleOverlayEngine(
    subtitles: List<Map<String, Any>>,
    currentTimeMs: Long,
    showSubtitle: Boolean,
    scale: Float = 1.0f,
    maxWidthPercent: Int = 90,
    position: String = "bottom",
    fontWeight: Int = 500,
    isAnimating: Boolean = false
) {
    // 使用 RN 传入的时间
    val currentTimeSec = currentTimeMs / 1000f

    val configuration = LocalConfiguration.current
    val screenWidthDp = configuration.screenWidthDp.dp
    val maxWidth = (screenWidthDp * (maxWidthPercent / 100f)).coerceIn(200.dp, 360.dp)

    // Font weight mapping
    val composeFontWeight = when (fontWeight) {
        300 -> FontWeight.Light
        400 -> FontWeight.Normal
        600 -> FontWeight.SemiBold
        700 -> FontWeight.Bold
        else -> FontWeight.Medium // Default 500
    }

    // 根据时间查找当前字幕
    val currentSubtitleData = subtitles.find { sub ->
        val from = (sub["from"] as? Number)?.toFloat() ?: 0f
        val to = (sub["to"] as? Number)?.toFloat() ?: 0f
        currentTimeSec in from..to
    }
    val currentSubtitle = currentSubtitleData?.get("content") as? String ?: ""

    // 计算位置对齐
    val contentAlignment = when (position) {
        "top" -> Alignment.TopCenter
        "top-left" -> Alignment.TopStart
        "bottom-left" -> Alignment.BottomStart
        else -> Alignment.BottomCenter
    }
    val isTop = position.startsWith("top")
    val bottomPadding = if (isTop) 0.dp else 80.dp
    val topPadding = if (isTop) 80.dp else 0.dp

    // 透明度动画
    val bubbleAlpha by animateFloatAsState(
        targetValue = if (isAnimating || !showSubtitle) 0f else if (currentSubtitle.isNotBlank()) 1f else 0f,
        animationSpec = tween(durationMillis = 600, easing = LinearOutSlowInEasing),
        label = "bubbleAlpha"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Transparent),
        contentAlignment = contentAlignment
    ) {
        // 动画期间/关闭字幕时直接不渲染，避免不必要的 Compose 计算
        if (!isAnimating && showSubtitle && currentSubtitle.isNotBlank()) {
            Box(
                modifier = Modifier
                    .padding(bottom = bottomPadding, top = topPadding, start = 30.dp, end = 30.dp)
                    .graphicsLayer {
                        alpha = bubbleAlpha
                        scaleX = scale
                        scaleY = scale
                        transformOrigin = TransformOrigin(0.5f, if (isTop) 0f else 1f)
                    }
                    .background(Color(0xE6121212))  // 直角，深色透明感更强
                    .animateContentSize(
                        animationSpec = spring(
                            dampingRatio = 0.85f,
                            stiffness = Spring.StiffnessLow
                        )
                    ),
                contentAlignment = if (isTop) Alignment.TopCenter else Alignment.BottomCenter
            ) {
                AnimatedContent(
                    targetState = currentSubtitle,
                    transitionSpec = {
                        val slideDirection = if (isTop) -1 else 1
                        (fadeIn(tween(500)) + slideInVertically { it * slideDirection / 2 })
                            .togetherWith(fadeOut(tween(400)))
                            .using(SizeTransform(clip = false))
                    },
                    contentAlignment = if (isTop) Alignment.TopCenter else Alignment.BottomCenter,
                    label = "textContent"
                ) { targetText ->
                    if (targetText.isNotBlank()) {
                        Text(
                            text = targetText,
                            style = TextStyle(
                                color = Color.White,
                                fontSize = 18.sp,
                                fontWeight = composeFontWeight,
                                lineHeight = 26.sp,
                                textAlign = TextAlign.Center
                            ),
                            modifier = Modifier
                                .padding(horizontal = 20.dp, vertical = 12.dp)
                                .widthIn(max = maxWidth),
                            softWrap = true
                        )
                    } else {
                        Spacer(modifier = Modifier.size(0.dp))
                    }
                }
            }
        }
    }
}

/**
 * 管理字幕数据的 View
 */
class SubtitleOverlayView @JvmOverloads constructor(
    context: Context,
    attrs: android.util.AttributeSet? = null,
    defStyleAttr: Int = 0
) : AbstractComposeView(context, attrs, defStyleAttr), LifecycleOwner, SavedStateRegistryOwner {

    private val lifecycleRegistry = LifecycleRegistry(this)
    private val savedStateRegistryController = SavedStateRegistryController.create(this)

    override val lifecycle: Lifecycle
        get() = lifecycleRegistry

    override val savedStateRegistry: SavedStateRegistry
        get() = savedStateRegistryController.savedStateRegistry

    private var _currentContent: String = ""
    private var _currentShowSubtitle: Boolean = true

    private var _subtitles: List<Map<String, Any>> = emptyList()
    private var _currentTimeMs: Long = 0
    private var _showSubtitle: Boolean = true
    private var _scale: Float = 1.0f
    private var _maxWidthPercent: Int = 90
    private var _position: String = "bottom"
    private var _fontWeight: Int = 500
    private var _isAnimating: Boolean = false
    private var isInitialized = false

    private val recomposerScope = CoroutineScope(SupervisorJob() + AndroidUiDispatcher.Main)
    private var recomposer: Recomposer? = null
    private var recomposerJob: Job? = null

    fun setSubtitles(subtitles: List<Map<String, Any>>) {
        _subtitles = subtitles
        checkAndRecompose()
    }

    fun setCurrentTime(timeMs: Long) {
        _currentTimeMs = timeMs
        checkAndRecompose()
    }

    fun setShowSubtitle(show: Boolean) {
        _showSubtitle = show
        if (_currentShowSubtitle != show) {
            _currentShowSubtitle = show
            triggerRecompose()
        }
    }

    fun setScale(scale: Float) {
        _scale = scale.coerceIn(0.5f, 2f)
        triggerRecompose()
    }

    fun setMaxWidth(maxWidthPercent: Int) {
        _maxWidthPercent = maxWidthPercent.coerceIn(50, 100)
        triggerRecompose()
    }

    fun setPosition(position: String) {
        _position = position
        triggerRecompose()
    }

    fun setFontWeight(weight: Int) {
        _fontWeight = weight
        triggerRecompose()
    }

    fun setAnimating(animating: Boolean) {
        _isAnimating = animating
        triggerRecompose()
    }

    private fun checkAndRecompose() {
        if (!isInitialized) return

        val currentTimeSec = _currentTimeMs / 1000f
        val currentSubtitle = _subtitles.find { sub ->
            val from = (sub["from"] as? Number)?.toFloat() ?: 0f
            val to = (sub["to"] as? Number)?.toFloat() ?: 0f
            currentTimeSec in from..to
        }
        // 动画期间/关闭字幕时隐藏字幕
        val newContent = if (_isAnimating || !_showSubtitle) "" else (currentSubtitle?.get("content") as? String ?: "")
        val newShowSubtitle = _showSubtitle

        if (newContent != _currentContent || newShowSubtitle != _currentShowSubtitle) {
            _currentContent = newContent
            _currentShowSubtitle = newShowSubtitle
            triggerRecompose()
        }
    }

    private fun triggerRecompose() {
        if (isInitialized) {
            recomposeTrigger.value = recomposeTrigger.value + 1
        }
    }

    private var recomposeTrigger = mutableStateOf(0)

    private fun initializeIfNeeded() {
        if (isInitialized) return

        savedStateRegistryController.performAttach()
        savedStateRegistryController.performRestore(null)
        lifecycleRegistry.currentState = Lifecycle.State.CREATED
        
        setViewTreeLifecycleOwner(this)
        setViewTreeSavedStateRegistryOwner(this)

        isInitialized = true
    }

    private fun ensureRecomposer() {
        if (recomposer != null) return

        val newRecomposer = Recomposer(AndroidUiDispatcher.Main)
        recomposer = newRecomposer
        setParentCompositionContext(newRecomposer)
        recomposerJob = recomposerScope.launch {
            newRecomposer.runRecomposeAndApplyChanges()
        }
    }

    @Composable
    override fun Content() {
        initializeIfNeeded()
        
        remember(recomposeTrigger.value) {
            Unit
        }

        SubtitleOverlayEngine(
            subtitles = _subtitles,
            currentTimeMs = _currentTimeMs,
            showSubtitle = _showSubtitle,
            scale = _scale,
            maxWidthPercent = _maxWidthPercent,
            position = _position,
            fontWeight = _fontWeight,
            isAnimating = _isAnimating
        )
    }

    override fun onAttachedToWindow() {
        ensureRecomposer()
        initializeIfNeeded()
        super.onAttachedToWindow()
        lifecycleRegistry.currentState = Lifecycle.State.STARTED
        createComposition()
    }

    override fun onDetachedFromWindow() {
        lifecycleRegistry.currentState = Lifecycle.State.DESTROYED
        isInitialized = false
        super.onDetachedFromWindow()
    }

    init {
        ensureRecomposer()
        setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnDetachedFromWindow)
        layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
    }
}
