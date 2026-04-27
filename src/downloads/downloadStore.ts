import { getObject, setObject, Keys } from '../config/storage';
import type { DownloadState, DownloadedVideoItem, DownloadTask } from './types';
import { fetchVideoDetail } from '../api/bilibili';

const DEFAULT_STATE: DownloadState = {
  tasks: [],
  downloaded: [],
  currentSpeed: 0,
};

/**
 * 补全下载项的分区信息（tid/tname）
 * 旧版本数据可能没有这些字段，需要从 API 获取
 */
async function backfillTidTname(items: (DownloadedVideoItem | DownloadTask)[]): Promise<void> {
  for (const item of items) {
    // 只补全没有 tid 的项
    if (item.tid === undefined || item.tid === 0) {
      try {
        const view = await fetchVideoDetail(item.bvid);
        if (view && typeof (view as any).tid === 'number') {
          item.tid = (view as any).tid;
          item.tname = (view as any).tname || (view as any).typename || '';
        }
      } catch {
        // 忽略错误，继续处理下一个
      }
    }
  }
}

export async function loadDownloadState(): Promise<DownloadState> {
  try {
    const stored = getObject<DownloadState>(Keys.downloads);
    if (stored && typeof stored === 'object') {
      const tasks: DownloadTask[] = Array.isArray(stored.tasks) ? stored.tasks : [];
      const downloaded: DownloadedVideoItem[] = Array.isArray(stored.downloaded) ? stored.downloaded : [];

      // 补全分区信息（异步，不阻塞加载）
      backfillTidTname([...tasks, ...downloaded]).catch(() => {});

      return {
        tasks,
        downloaded,
        currentSpeed: typeof (stored as any).currentSpeed === 'number' ? (stored as any).currentSpeed : 0,
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_STATE };
}

export function saveDownloadState(state: DownloadState): void {
  try {
    setObject(Keys.downloads, state);
  } catch {
    // ignore
  }
}
