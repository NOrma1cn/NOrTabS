package expo.modules.musicplayer.ui

import android.graphics.RuntimeShader
import android.os.Build
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import coil.size.Size
import kotlinx.coroutines.isActive
import kotlin.math.cos
import kotlin.math.sin

// 针对 AGSL 优化的流体 Shader 代码
private const val FLUID_SHADER_SRC = """
    uniform float2 uResolution;
    uniform float uTime;
    uniform float uDistortion;
    uniform float3 uColor1;
    uniform float3 uColor2;
    uniform float3 uColor3;
    uniform float3 uColor4;

    float3 permute(float3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }

    float snoise(float2 v) {
        float4 C = float4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
        float2 i  = floor(v + dot(v, C.yy));
        float2 x0 = v - i + dot(i, C.xx);
        float2 i1 = (x0.x > x0.y) ? float2(1.0, 0.0) : float2(0.0, 1.0);
        float4 x12 = x0.xyxy + C.xxzz;
        x12.xy -= i1;
        i = mod(i, 289.0);
        float3 p = permute( permute( i.y + float3(0.0, i1.y, 1.0 )) + i.x + float3(0.0, i1.x, 1.0 ));
        float3 m = max(0.5 - float3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
        m *= m; m *= m;
        float3 x = 2.0 * fract(p * C.www) - 1.0;
        float3 h = abs(x) - 0.5;
        float3 ox = floor(x + 0.5);
        float3 a0 = x - ox;
        m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
        float3 g;
        g.x  = a0.x  * x0.x  + h.x  * x0.y;
        g.yz = a0.yz * x12.xz + h.yz * x12.yw;
        return 130.0 * dot(m, g);
    }

    half4 main(float2 fragCoord) {
        float2 uv = fragCoord / uResolution.xy;
        float aspect = uResolution.x / uResolution.y;
        float2 p = uv - 0.5;
        p.x *= aspect;

        // 1. 断崖式降速：倍率从 0.02 下调至 0.005
        float time = uTime * 0.005;

        // 2. 极慢速空间旋转
        float angle = time * 0.2;
        float s = sin(angle);
        float c = cos(angle);
        float2 p_rot = float2(p.x * c - p.y * s, p.x * s + p.y * c);

        // 3. 噪声采样
        float scale = 0.25;
        float n1 = snoise(p_rot * scale + time * 0.4);
        float n2 = snoise(p_rot * (scale * 1.2) - time * 0.3 + 15.0);
        
        float2 distort = float2(n1, n2) * (uDistortion * 2.8);
        float2 p_warped = p_rot + distort;

        // 4. 平滑混色
        float w1 = sin(p_warped.x * 1.2 + n1 + time) * 0.5 + 0.5;
        float w2 = cos(p_warped.y * 1.2 + n2 - time * 0.6) * 0.5 + 0.5;
        
        float3 cA = mix(uColor1, uColor2, w1);
        float3 cB = mix(uColor3, uColor4, 1.0 - w1);
        float3 finalColor = mix(cA, cB, w2);
        
        // 5. 全局柔化
        float n3 = snoise(p * 0.08 + time * 0.1);
        finalColor = mix(finalColor, uColor1 * 0.85, n3 * 0.12);

        finalColor += float3(0.02);
        
        float centerGlow = 1.0 - length(p * 0.9);
        finalColor += uColor2 * max(centerGlow, 0.0) * 0.07;

        return half4(finalColor, 1.0);
    }
"""

@Composable
fun MusicPlayerScreen(
    viewModel: MusicPlayerViewModel,
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsState()
    val currentTrack = state.playlist.getOrNull(state.currentIndex)
    val context = LocalContext.current

    LaunchedEffect(currentTrack?.coverUrl) {
        val url = currentTrack?.coverUrl
        if (!url.isNullOrEmpty()) {
            val request = ImageRequest.Builder(context)
                .data(url)
                .size(Size.ORIGINAL)
                .allowHardware(false)
                .build()
            val imageResult = coil.ImageLoader(context).execute(request)
            val drawable = imageResult.drawable
            if (drawable is android.graphics.drawable.BitmapDrawable) {
                viewModel.updateExtractedColors(drawable.bitmap)
            }
        }
    }

    Box(modifier = modifier.fillMaxSize()) {
        FluidShaderBackground(
            extractedColors = state.extractedColors
        )

        Box(modifier = Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.25f)))

        Column(
            modifier = Modifier.fillMaxSize().padding(horizontal = 32.dp, vertical = 40.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = "正在播放",
                style = MaterialTheme.typography.labelMedium,
                color = Color.White.copy(alpha = 0.6f),
                letterSpacing = 1.sp
            )

            Spacer(modifier = Modifier.weight(0.5f))

            Box(
                modifier = Modifier.fillMaxWidth().padding(vertical = 20.dp),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    shape = RoundedCornerShape(4.dp),
                    color = Color(0xFF1A1A1A),
                    shadowElevation = 25.dp,
                    modifier = Modifier.size(320.dp)
                ) {
                    AsyncImage(
                        model = currentTrack?.coverUrl?.ifEmpty { null },
                        contentDescription = null,
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop
                    )
                }
            }

            Spacer(modifier = Modifier.height(32.dp))

            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.Start) {
                Text(
                    text = currentTrack?.title ?: "未知标题",
                    style = MaterialTheme.typography.headlineMedium.copy(
                        fontWeight = FontWeight.Bold,
                        fontSize = 28.sp
                    ),
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = currentTrack?.artist ?: "未知艺术家",
                    style = MaterialTheme.typography.titleMedium,
                    color = Color.White.copy(alpha = 0.7f),
                    fontWeight = FontWeight.Medium
                )
            }

            Spacer(modifier = Modifier.weight(0.5f))

            ProgressSection(
                currentTime = state.currentTime,
                duration = state.duration,
                progress = state.progress,
                onSeek = { viewModel.seekTo(it) }
            )

            Spacer(modifier = Modifier.height(40.dp))

            ControlSection(
                isPlaying = state.isPlaying,
                onPlayPause = { viewModel.togglePlay() },
                onPrevious = { viewModel.previous() },
                onNext = { viewModel.next() }
            )

            Spacer(modifier = Modifier.weight(1f))
        }
    }
}

@Composable
fun FluidShaderBackground(extractedColors: List<Int>) {
    // 1. 使用 manual 累加计时器实现真正的无上限增长
    var timeState by remember { mutableStateOf(0f) }
    
    LaunchedEffect(Unit) {
        val startTime = withFrameMillis { it }
        while (isActive) {
            withFrameMillis { frameTime ->
                // 将毫秒差值转换为 Shader 的 time 步进，实现无限累加
                timeState = (frameTime - startTime).toFloat()
            }
        }
    }
    
    val time = timeState / 1000f // 转换为秒

    val colorList = remember(extractedColors) {
        if (extractedColors.isNotEmpty()) {
            val base = extractedColors.map { Color(it) }
            (base + listOf(Color(0xFF121212), Color(0xFF000000), Color(0xFF1A1A2E))).take(4)
        } else {
            listOf(Color(0xFFFB7299), Color(0xFF673AB7), Color(0xFFFF8A80), Color(0xFF1A1A2E))
        }
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val shader = remember { RuntimeShader(FLUID_SHADER_SRC) }
        
        Box(
            modifier = Modifier
                .fillMaxSize()
                .drawWithCache {
                    shader.setFloatUniform("uResolution", size.width, size.height)
                    shader.setFloatUniform("uTime", time)
                    shader.setFloatUniform("uDistortion", 0.18f)
                    
                    shader.setFloatUniform("uColor1", colorList[0].red, colorList[0].green, colorList[0].blue)
                    shader.setFloatUniform("uColor2", colorList[1].red, colorList[1].green, colorList[1].blue)
                    shader.setFloatUniform("uColor3", colorList[2].red, colorList[2].green, colorList[2].blue)
                    shader.setFloatUniform("uColor4", colorList[3].red, colorList[3].green, colorList[3].blue)
                    
                    val brush = ShaderBrush(shader)
                    onDrawBehind {
                        drawRect(brush)
                    }
                }
        )
    } else {
        Box(modifier = Modifier.fillMaxSize().background(colorList[3])) {
            Box(modifier = Modifier.fillMaxSize().blur(100.dp)) {
                colorList.forEachIndexed { index, color ->
                    val radius = 200f + (index * 40f)
                    Box(
                        modifier = Modifier
                            .offset(x = (sin(time * 0.5f + index) * radius).dp, y = (cos(time * 0.4f + index) * radius).dp)
                            .size((450 + index * 100).dp)
                            .background(Brush.radialGradient(listOf(color.copy(alpha = 0.45f), Color.Transparent)), CircleShape)
                    )
                }
            }
        }
    }
}

@Composable
private fun ProgressSection(
    currentTime: Long,
    duration: Long,
    progress: Float,
    onSeek: (Long) -> Unit
) {
    var sliderPosition by remember { mutableFloatStateOf(0f) }
    var isDragging by remember { mutableStateOf(false) }

    Column(modifier = Modifier.fillMaxWidth()) {
        Slider(
            value = if (isDragging) sliderPosition else progress,
            onValueChange = { value ->
                sliderPosition = value
                isDragging = true
            },
            onValueChangeFinished = {
                onSeek((sliderPosition * duration).toLong())
                isDragging = false
            },
            modifier = Modifier.fillMaxWidth(),
            colors = SliderDefaults.colors(
                thumbColor = Color.White,
                activeTrackColor = Color.White,
                inactiveTrackColor = Color.White.copy(alpha = 0.15f)
            )
        )

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(text = formatTime(currentTime), color = Color.White.copy(alpha = 0.5f), fontSize = 12.sp, fontWeight = FontWeight.Bold)
            Text(text = formatTime(duration), color = Color.White.copy(alpha = 0.5f), fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun ControlSection(
    isPlaying: Boolean,
    onPlayPause: () -> Unit,
    onPrevious: () -> Unit,
    onNext: () -> Unit
) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = {}) { Icon(Icons.Rounded.Repeat, null, tint = Color.White.copy(alpha = 0.6f), modifier = Modifier.size(28.dp)) }
        IconButton(onClick = onPrevious) { Icon(Icons.Filled.SkipPrevious, null, tint = Color.White, modifier = Modifier.size(42.dp)) }
        Surface(onClick = onPlayPause, shape = CircleShape, color = Color.White, modifier = Modifier.size(76.dp)) {
            Box(contentAlignment = Alignment.Center) {
                Icon(imageVector = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, contentDescription = null, tint = Color.Black, modifier = Modifier.size(40.dp))
            }
        }
        IconButton(onClick = onNext) { Icon(Icons.Filled.SkipNext, null, tint = Color.White, modifier = Modifier.size(42.dp)) }
        IconButton(onClick = {}) { Icon(Icons.Rounded.QueueMusic, null, tint = Color.White.copy(alpha = 0.6f), modifier = Modifier.size(28.dp)) }
    }
}

private fun formatTime(ms: Long): String {
    val totalSeconds = (ms / 1000).coerceAtLeast(0)
    val minutes = totalSeconds / 60
    val seconds = totalSeconds % 60
    return String.format("%d:%02d", minutes, seconds)
}
