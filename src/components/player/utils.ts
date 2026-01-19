/**
 * NativePlayer 工具函数
 */

/**
 * 格式化时间为 mm:ss 或 h:mm:ss 格式
 */
export function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '00:00';

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');

  if (h > 0) {
    return `${h}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

/**
 * 限制数值在指定范围内
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * 计算进度百分比
 */
export function calculateProgress(currentTime: number, duration: number): number {
  if (duration <= 0) return 0;
  return clamp(currentTime / duration, 0, 1);
}

/**
 * 根据进度百分比计算时间
 */
export function calculateTimeFromProgress(progress: number, duration: number): number {
  return clamp(progress * duration, 0, duration);
}

/**
 * 根据触摸位置计算进度
 */
export function calculateProgressFromPosition(
  x: number,
  containerWidth: number,
  padding: number = 24
): number {
  const effectiveWidth = containerWidth - padding * 2;
  const relativeX = x - padding;
  return clamp(relativeX / effectiveWidth, 0, 1);
}
