export interface RecognizedTrack {
  title: string;
  artist: string;
  album?: string;
  cover?: string;
  link?: string;
  score?: number;
  firstSeenSec: number;
  lastSeenSec: number;
  hits: number;
}

export interface SegmentRecognitionResult {
  success: boolean;
  title?: string;
  artist?: string;
  album?: string;
  cover?: string;
  link?: string;
  message?: string;
  score?: number;
}

function normKey(title?: string, artist?: string) {
  const t = (title || '').trim().toLowerCase();
  const a = (artist || '').trim().toLowerCase();
  return `${t}__${a}`;
}

export async function scanTracksBySampling(params: {
  durationSec?: number;
  sampleDurationSec?: number;
  intervalSec?: number;
  maxSamples?: number;
  startOffsetSec?: number;
  recognizeSegment: (startTimeSec: number, sampleDurationSec: number) => Promise<SegmentRecognitionResult>;
}): Promise<{
  tracks: RecognizedTrack[];
  samples: Array<{ startTimeSec: number; result: SegmentRecognitionResult }>;
}> {
  const {
    durationSec,
    sampleDurationSec = 12,
    intervalSec = 30,
    maxSamples = 8,
    startOffsetSec = 10,
    recognizeSegment,
  } = params;

  const times: number[] = [];
  const dur = typeof durationSec === 'number' && Number.isFinite(durationSec) ? durationSec : undefined;
  const safeEnd = dur ? Math.max(0, dur - 2) : undefined;

  // Always try an early sample first (faster feedback).
  if (safeEnd == null) {
    times.push(startOffsetSec);
  } else {
    times.push(Math.min(startOffsetSec, safeEnd));
  }

  for (let i = 1; i < maxSamples; i++) {
    const t = startOffsetSec + i * intervalSec;
    if (safeEnd != null && t > safeEnd) break;
    times.push(t);
  }

  const samples: Array<{ startTimeSec: number; result: SegmentRecognitionResult }> = [];
  const map = new Map<string, RecognizedTrack>();

  for (const t of times) {
    // eslint-disable-next-line no-await-in-loop
    const result = await recognizeSegment(t, sampleDurationSec);
    samples.push({ startTimeSec: t, result });
    if (!result.success || !result.title || !result.artist) continue;

    const k = normKey(result.title, result.artist);
    const prev = map.get(k);
    if (!prev) {
      map.set(k, {
        title: result.title,
        artist: result.artist,
        album: result.album,
        cover: result.cover,
        link: result.link,
        score: result.score,
        firstSeenSec: t,
        lastSeenSec: t,
        hits: 1,
      });
    } else {
      prev.firstSeenSec = Math.min(prev.firstSeenSec, t);
      prev.lastSeenSec = Math.max(prev.lastSeenSec, t);
      prev.hits += 1;
      if ((prev.score ?? 0) < (result.score ?? 0)) prev.score = result.score;
      if (!prev.album && result.album) prev.album = result.album;
      if (!prev.cover && result.cover) prev.cover = result.cover;
      if (!prev.link && result.link) prev.link = result.link;
    }
  }

  const tracks = [...map.values()].sort((a, b) => a.firstSeenSec - b.firstSeenSec);
  return { tracks, samples };
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

