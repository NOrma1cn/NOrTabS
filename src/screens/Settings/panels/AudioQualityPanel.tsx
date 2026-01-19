import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { View, StyleSheet, Pressable, Dimensions } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import {
  Canvas,
  Circle,
  Line,
  Group,
} from "@shopify/react-native-skia"
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  useDerivedValue,
  useFrameCallback,
  SharedValue,
} from "react-native-reanimated"
import { Audio } from "expo-av"
import { OptionCard } from "../components"
import type { PanelProps } from "../types"
import { useSettingsPanel } from "../context"

// Bilibili DASH 音频质量代码：30216 / 30232 / 30280
const AUDIO_OPTIONS: Array<{ q: number; title: string; desc: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { q: 30216, title: "64K", desc: "低码率，省流量", icon: "leaf-outline" },
  { q: 30232, title: "132K", desc: "标准音质", icon: "musical-note-outline" },
  { q: 30280, title: "192K", desc: "高音质（默认推荐）", icon: "musical-notes" },
]

const BASE_SOURCES = [
  require("../../../../assets/audio/preview.mp3"),
  require("../../../../assets/audio/preview2.mp3"),
]

const QUALITY_SOURCES: Record<number, number[]> = {
  30216: [
    require("../../../../assets/audio/preview_64k.mp3"),
    require("../../../../assets/audio/preview2_64k.mp3"),
  ],
  30232: [
    require("../../../../assets/audio/preview_132k.mp3"),
    require("../../../../assets/audio/preview2_132k.mp3"),
  ],
  30280: [
    require("../../../../assets/audio/preview_192k.mp3"),
    require("../../../../assets/audio/preview2_192k.mp3"),
  ],
}

interface Props extends PanelProps {
  audioQuality: number
  onAudioQualityChange: (q: number) => void
}

const { width: screenWidth } = Dimensions.get("window")
const HELIX_POINT_COUNT = 36

// 单个螺旋柱组件 - 把 hooks 放在组件顶层
const HelixColumn = React.memo(function HelixColumn({
  index,
  spacing,
  centerY,
  cycles,
  dotRadius,
  progress,
  amplitude,
  accentColor,
  textColor,
}: {
  index: number
  spacing: number
  centerY: number
  cycles: number
  dotRadius: number
  progress: SharedValue<number>
  amplitude: SharedValue<number>
  accentColor: string
  textColor: string
}) {
  const pointCount = HELIX_POINT_COUNT
  const centerX = index * spacing + spacing / 2
  const offset = (index / pointCount) * Math.PI * 2 * cycles

  // Top dot
  const topY = useDerivedValue(() => {
    const theta = progress.value + offset
    return centerY + Math.sin(theta) * amplitude.value
  })
  const topR = useDerivedValue(() => {
    const theta = progress.value + offset
    const depth = Math.cos(theta)
    return dotRadius * (0.5 + (depth + 1) * 0.45)
  })
  const topOpacity = useDerivedValue(() => {
    const theta = progress.value + offset
    const depth = Math.cos(theta)
    return 0.15 + (depth + 1) * 0.425
  })

  // Bottom dot
  const bottomY = useDerivedValue(() => {
    const theta = progress.value + offset + Math.PI
    return centerY + Math.sin(theta) * amplitude.value
  })
  const bottomR = useDerivedValue(() => {
    const theta = progress.value + offset + Math.PI
    const depth = Math.cos(theta)
    return dotRadius * (0.5 + (depth + 1) * 0.45)
  })
  const bottomOpacity = useDerivedValue(() => {
    const theta = progress.value + offset + Math.PI
    const depth = Math.cos(theta)
    return 0.15 + (depth + 1) * 0.425
  })

  // Line
  const lineOpacity = useDerivedValue(() => {
    const theta = progress.value + offset
    const depth = Math.cos(theta)
    const depthAlpha = 0.1 + (depth + 1) * 0.25
    const ampNormalized = Math.min(Math.max((amplitude.value - 10) / 40, 0), 1)
    const activeAlpha = 0.2 + ampNormalized * 0.8
    return depthAlpha * activeAlpha
  })
  const p1 = useDerivedValue(() => ({ x: centerX, y: topY.value }))
  const p2 = useDerivedValue(() => ({ x: centerX, y: bottomY.value }))

  return (
    <Group>
      <Line p1={p1} p2={p2} color={accentColor} strokeWidth={1} opacity={lineOpacity} />
      <Circle cx={centerX} cy={topY} r={topR} color={accentColor} opacity={topOpacity} />
      <Circle cx={centerX} cy={bottomY} r={bottomR} color={textColor} opacity={bottomOpacity} />
    </Group>
  )
})

// Skia DNA Helix - 使用子组件避免 hooks 规则问题
const SkiaDNAHelix = React.memo(function SkiaDNAHelix({
  width,
  height,
  progress,
  amplitude,
  accentColor,
  textColor,
  onReady,
}: {
  width: number
  height: number
  progress: SharedValue<number>
  amplitude: SharedValue<number>
  accentColor: string
  textColor: string
  onReady?: () => void
}) {
  const pointCount = HELIX_POINT_COUNT
  const spacing = width / pointCount
  const cycles = 2.5
  const dotRadius = 2.5
  const centerY = height / 2

  const indices = useMemo(() => Array.from({ length: pointCount }, (_, i) => i), [pointCount])

  // 监听首帧渲染完成
  const readyFired = useRef(false)
  useEffect(() => {
    if (!readyFired.current && onReady) {
      // 使用 requestAnimationFrame 确保在下一帧（Canvas 已渲染）后触发
      const frame = requestAnimationFrame(() => {
        readyFired.current = true
        onReady()
      })
      return () => cancelAnimationFrame(frame)
    }
  }, [onReady])

  return (
    <Canvas style={{ width, height }}>
      <Group>
        {indices.map((i) => (
          <HelixColumn
            key={i}
            index={i}
            spacing={spacing}
            centerY={centerY}
            cycles={cycles}
            dotRadius={dotRadius}
            progress={progress}
            amplitude={amplitude}
            accentColor={accentColor}
            textColor={textColor}
          />
        ))}
      </Group>
    </Canvas>
  )
})

const DNAVisualizerCard = React.memo(function DNAVisualizerCard({
  colors,
  reduceMotion,
  styles,
  pushOffset,
  audioQuality,
}: {
  colors: any
  reduceMotion: boolean
  styles: ReturnType<typeof createStyles>
  pushOffset: SharedValue<number>
  audioQuality: number
}) {
  const [isPlaying, setIsPlaying] = useState(false)
  const cooldownRef = useRef(false)
  const baseTrackIndexRef = useRef<number>(Math.floor(Math.random() * BASE_SOURCES.length))
  const progress = useSharedValue(0)
  const amplitude = useSharedValue(12)
  const playing = useSharedValue(isPlaying ? 1 : 0)
  const intro = useSharedValue(0)
  const soundRef = useRef<Audio.Sound | null>(null)
  const currentSourceRef = useRef<number | null>(null)
  const fadeToken = useRef(0)
  const transitionRef = useRef<Promise<void> | null>(null)
  const transitionState = useRef<'idle' | 'starting' | 'stopping'>('idle')

  const TWO_PI = Math.PI * 2

  const visualizerWidth = Math.min(screenWidth * 0.9, 520)
  const visualizerHeight = 126

  const sourcePool = QUALITY_SOURCES[audioQuality] ?? BASE_SOURCES
  const selectedSource = sourcePool[baseTrackIndexRef.current % sourcePool.length]

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  // 首次进入做渐显，等待 Skia Canvas 加载完成后触发
  const handleDNAReady = useCallback(() => {
    if (reduceMotion) {
      intro.value = 1
      return
    }
    intro.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })
  }, [reduceMotion, intro])

  useEffect(() => {
    intro.value = 0
  }, [])

  const fadeVolume = async (sound: Audio.Sound, target: number, duration = 320) => {
    const currentToken = ++fadeToken.current
    const status = await sound.getStatusAsync()
    if (!status.isLoaded) return
    const start = status.volume ?? 1
    const steps = 8
    const stepDuration = duration / steps
    for (let i = 1; i <= steps; i += 1) {
      if (fadeToken.current !== currentToken) return
      const vol = start + ((target - start) * i) / steps
      await sound.setVolumeAsync(Math.min(Math.max(vol, 0), 1)).catch(() => {})
      await sleep(stepDuration)
    }
  }

  // 使用 useFrameCallback 手动驱动动画，避免长时间 withTiming
  useEffect(() => {
    playing.value = isPlaying ? 1 : 0
  }, [isPlaying, playing])

  useFrameCallback(() => {
    if (reduceMotion) return

    const speed = playing.value ? 0.02 : 0.006 // 降速：播放/空闲
    progress.value = (progress.value + speed) % TWO_PI
  }, true)

  const dnaIntroStyle = useAnimatedStyle(() => ({
    opacity: intro.value,
  }))

  const dnaOverlayStyle = useAnimatedStyle(() => ({
    opacity: 1 - intro.value,
  }))

  useEffect(() => {
    if (reduceMotion) {
      progress.value = 0
      amplitude.value = 8
      pushOffset.value = 0
      return
    }
    if (isPlaying) {
      amplitude.value = withTiming(55, { duration: 400, easing: Easing.out(Easing.quad) })
      pushOffset.value = withTiming(32, { duration: 240, easing: Easing.out(Easing.quad) })
    } else {
      amplitude.value = withTiming(12, { duration: 800, easing: Easing.out(Easing.exp) })
      pushOffset.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) })
    }
  }, [isPlaying, reduceMotion])

  useEffect(() => {
    let cancelled = false
    const handleAudio = async () => {
      if (transitionRef.current) {
        await transitionRef.current.catch(() => {})
      }

      const transition = (async () => {
        transitionState.current = isPlaying ? 'starting' : 'stopping'
        try {
          if (isPlaying) {
            if (!soundRef.current || currentSourceRef.current !== selectedSource) {
              if (soundRef.current) {
                await soundRef.current.stopAsync().catch(() => {})
                await soundRef.current.unloadAsync().catch(() => {})
              }
              const sound = new Audio.Sound()
              soundRef.current = sound
              await sound.loadAsync(selectedSource, { shouldPlay: false, isLooping: true, volume: 0 })
              currentSourceRef.current = selectedSource
            }
            const sound = soundRef.current
            await sleep(120)
            await sound.playAsync().catch(() => {})
            await fadeVolume(sound, 1, 360)
          } else if (soundRef.current) {
            const currentSound = soundRef.current
            await fadeVolume(currentSound, 0, 280)
            await currentSound.pauseAsync().catch(() => {})
            await currentSound.stopAsync().catch(() => {})
          }
        } catch {
          if (soundRef.current) {
            soundRef.current.unloadAsync().catch(() => {})
            soundRef.current = null
            currentSourceRef.current = null
          }
        }
        if (cancelled && soundRef.current) {
          soundRef.current.unloadAsync().catch(() => {})
          soundRef.current = null
          currentSourceRef.current = null
        }
        transitionState.current = 'idle'
      })()

      transitionRef.current = transition
      await transition
    }

    handleAudio()
    return () => {
      cancelled = true
    }
  }, [isPlaying, selectedSource])

  useEffect(() => {
    return () => {
      fadeToken.current += 1
      if (soundRef.current) {
        fadeVolume(soundRef.current, 0, 200).catch(() => {})
        soundRef.current.stopAsync().catch(() => {})
        soundRef.current.unloadAsync().catch(() => {})
        soundRef.current = null
      }
    }
  }, [])

  return (
    <Pressable
      onPress={() => {
        if (cooldownRef.current) return
        if (transitionState.current !== 'idle') return
        cooldownRef.current = true
        setTimeout(() => {
          cooldownRef.current = false
        }, 420)
        setIsPlaying((v) => !v)
      }}
      style={styles.dnaCard}
    >
      <View
        style={[
          styles.dnaIndicator,
          {
            backgroundColor: isPlaying ? colors.accent : colors.textSecondary,
            opacity: isPlaying ? 1 : 0.4,
          },
        ]}
      />

      <Animated.View style={[styles.dnaSvgContainer, dnaIntroStyle]}>
        <SkiaDNAHelix
          width={visualizerWidth}
          height={visualizerHeight}
          progress={progress}
          amplitude={amplitude}
          accentColor={colors.accent}
          textColor={colors.textPrimary}
          onReady={handleDNAReady}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.dnaOverlay,
            { backgroundColor: colors.background },
            dnaOverlayStyle,
          ]}
        />
      </Animated.View>
    </Pressable>
  )
})

export function AudioQualityPanel({ colors, audioQuality, onAudioQualityChange }: Props) {
  const { reduceMotion } = useSettingsPanel()
  const styles = createStyles(colors)
  const optionsOffset = useSharedValue(0)

  const optionWrapperStyle = useAnimatedStyle(() => ({
    marginTop: optionsOffset.value,
  }))

  return (
    <>
      <DNAVisualizerCard
        colors={colors}
        reduceMotion={reduceMotion}
        styles={styles}
        pushOffset={optionsOffset}
        audioQuality={audioQuality}
      />

      <Animated.View style={optionWrapperStyle}>
        {AUDIO_OPTIONS.map((opt) => (
          <OptionCard
            key={opt.q}
            icon={<Ionicons name={opt.icon} size={22} color={colors.textPrimary} />}
            iconBg={colors.surfaceMuted}
            title={opt.title}
            description={`${opt.desc} · 代码 ${opt.q}`}
            selected={audioQuality === opt.q}
            onPress={() => onAudioQualityChange(opt.q)}
            colors={colors}
            reduceMotion={reduceMotion}
          />
        ))}
      </Animated.View>
    </>
  )
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    dnaCard: {
      alignItems: "center",
      paddingVertical: 6,
      paddingHorizontal: 0,
      marginBottom: 6,
      position: "relative",
    },
    dnaIndicator: {
      width: 8,
      height: 8,
      borderRadius: 4,
      position: "absolute",
      top: 2,
      right: 4,
    },
    dnaSvgContainer: {
      alignItems: "center",
      marginVertical: 4,
      overflow: "hidden",
    },
    dnaOverlay: {
      ...StyleSheet.absoluteFillObject,
    },
    dnaPlaceholder: {
      height: 152,
      width: "100%",
      justifyContent: "center",
      alignItems: "center",
    },
  })