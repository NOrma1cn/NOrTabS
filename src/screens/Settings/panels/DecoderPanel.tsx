import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { OptionCard } from '../components'
import type { PanelProps } from '../types'
import { useSettingsPanel } from '../context'

type CodecPref = 'auto' | 'avc' | 'hevc' | 'av1'

interface DecoderPanelProps extends PanelProps {
  codecPreference: CodecPref
  onCodecChange: (codec: CodecPref) => void
}

export function DecoderPanel({ colors, codecPreference, onCodecChange }: DecoderPanelProps) {
  const { reduceMotion } = useSettingsPanel()
  const styles = createStyles(colors)

  return (
    <>
      <View style={styles.infoCard}>
        <Ionicons name="information-circle-outline" size={20} color={colors.textSecondary} />
        <Text style={styles.infoText}>
          选择视频编码优先级（对应编码代码：AVC=7，HEVC=12，AV1=13），后续取流可按偏好选择 DASH 轨道。
        </Text>
      </View>

      <OptionCard
        icon={<Ionicons name="aperture" size={22} color={colors.accent} />}
        iconBg={colors.accentSoft}
        title="自动"
        description="根据设备与清晰度自动选择编码（AVC/HEVC/AV1）"
        selected={codecPreference === 'auto'}
        onPress={() => onCodecChange('auto')}
        colors={colors}
        reduceMotion={reduceMotion}
      />
      <OptionCard
        icon={<Ionicons name="videocam" size={22} color="#4bc0c8" />}
        iconBg="rgba(75,192,200,0.15)"
        title="AVC / H.264"
        description="兼容性最佳，码率较高"
        selected={codecPreference === 'avc'}
        onPress={() => onCodecChange('avc')}
        colors={colors}
        reduceMotion={reduceMotion}
      />
      <OptionCard
        icon={<Ionicons name="color-filter" size={22} color="#7d5fff" />}
        iconBg="rgba(125,95,255,0.15)"
        title="HEVC / H.265"
        description="同画质更省带宽，旧设备可能不支持"
        selected={codecPreference === 'hevc'}
        onPress={() => onCodecChange('hevc')}
        colors={colors}
        reduceMotion={reduceMotion}
      />
      <OptionCard
        icon={<Ionicons name="planet" size={22} color="#ff9f43" />}
        iconBg="rgba(255,159,67,0.15)"
        title="AV1"
        description="压缩率高，需新硬件或软解"
        selected={codecPreference === 'av1'}
        onPress={() => onCodecChange('av1')}
        colors={colors}
        reduceMotion={reduceMotion}
      />
    </>
  )
}

const createStyles = (colors: any) => StyleSheet.create({
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surfaceMuted,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    gap: 10,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
})
