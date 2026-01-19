/**
 * VideoDetail Hooks 导出
 */

export { useVideoDetail } from './useVideoDetail';
export type {
  DetailState,
  PageInfo,
  CollectionItem,
  CommentItem,
  BgmTag,
  SubtitleInfo,
} from './useVideoDetail';
export { mapReplyToCommentItem } from './useVideoDetail';

export { useComments } from './useComments';

export { useDanmaku } from './useDanmaku';
export type { DanmakuItem, DanmakuConfig } from './useDanmaku';

export { useHeartbeat } from './useHeartbeat';

export { useSubtitle } from './useSubtitle';
export type { SubtitleLine } from './useSubtitle';

export { useFlyAnimation } from './useFlyAnimation';

export { useDashPlayer, mapQualityOption } from './useDashPlayer';

export { useFullscreen } from '../useFullscreen';
