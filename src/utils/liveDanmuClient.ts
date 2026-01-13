import pako from 'pako';

export type LiveDanmuHost = { host: string; port?: number; ws_port?: number; wss_port?: number };

export type LiveDanmuInfo = {
  token: string;
  hostList: LiveDanmuHost[];
};

export type LiveDanmuParsedEvent =
  | { type: 'danmu'; text: string; user?: string; raw?: any }
  | { type: 'gift'; text: string; user?: string; raw?: any }
  | { type: 'superchat'; text: string; user?: string; raw?: any }
  | { type: 'system'; text: string; raw?: any };

type ClientCallbacks = {
  onEvent?: (ev: LiveDanmuParsedEvent) => void;
  onPopularity?: (v: number) => void;
  onLog?: (msg: string, extra?: any) => void;
};

const textDecoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8') : null;

const textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

function encodeUtf8(str: string): Uint8Array {
  if (textEncoder) return textEncoder.encode(str);
  const s = String(str ?? '');
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let codePoint = s.charCodeAt(i);

    // surrogate pair
    if (codePoint >= 0xd800 && codePoint <= 0xdbff && i + 1 < s.length) {
      const next = s.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        codePoint = ((codePoint - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        i++;
      }
    }

    if (codePoint <= 0x7f) {
      out.push(codePoint);
    } else if (codePoint <= 0x7ff) {
      out.push(0xc0 | (codePoint >> 6));
      out.push(0x80 | (codePoint & 0x3f));
    } else if (codePoint <= 0xffff) {
      out.push(0xe0 | (codePoint >> 12));
      out.push(0x80 | ((codePoint >> 6) & 0x3f));
      out.push(0x80 | (codePoint & 0x3f));
    } else {
      out.push(0xf0 | (codePoint >> 18));
      out.push(0x80 | ((codePoint >> 12) & 0x3f));
      out.push(0x80 | ((codePoint >> 6) & 0x3f));
      out.push(0x80 | (codePoint & 0x3f));
    }
  }
  return new Uint8Array(out);
}

function decodeUtf8(bytes: Uint8Array): string {
  if (textDecoder) return textDecoder.decode(bytes);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
  try {
    return decodeURIComponent(escape(out));
  } catch {
    return out;
  }
}

function writePacket(body: Uint8Array, op: number, ver: number): ArrayBuffer {
  const headerLen = 16;
  const packetLen = headerLen + body.byteLength;
  const buf = new ArrayBuffer(packetLen);
  const dv = new DataView(buf);
  dv.setUint32(0, packetLen, false);
  dv.setUint16(4, headerLen, false);
  dv.setUint16(6, ver, false);
  dv.setUint32(8, op, false);
  dv.setUint32(12, 1, false);
  new Uint8Array(buf, headerLen).set(body);
  return buf;
}

function parsePackets(data: Uint8Array): Array<{ ver: number; op: number; body: Uint8Array }> {
  const out: Array<{ ver: number; op: number; body: Uint8Array }> = [];
  let offset = 0;
  while (offset + 16 <= data.length) {
    const dv = new DataView(data.buffer, data.byteOffset + offset, data.length - offset);
    const packetLen = dv.getUint32(0, false);
    const headerLen = dv.getUint16(4, false);
    const ver = dv.getUint16(6, false);
    const op = dv.getUint32(8, false);
    if (!packetLen || packetLen < headerLen || offset + packetLen > data.length) break;
    const body = data.subarray(offset + headerLen, offset + packetLen);
    out.push({ ver, op, body });
    offset += packetLen;
  }
  return out;
}

function safeJsonParse(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function normalizeEvent(obj: any): LiveDanmuParsedEvent | null {
  const cmd = String(obj?.cmd || obj?.command || '').trim();
  if (!cmd) return null;

  if (cmd === 'DANMU_MSG') {
    const info = obj?.info;
    const msg = Array.isArray(info) ? String(info?.[1] ?? '').trim() : '';
    const user = Array.isArray(info?.[2]) ? String(info?.[2]?.[1] ?? '').trim() : '';
    if (!msg) return null;
    return { type: 'danmu', user, text: user ? `${user}: ${msg}` : msg, raw: obj };
  }

  if (cmd === 'SEND_GIFT') {
    const d = obj?.data || {};
    const user = String(d?.uname || '').trim();
    const giftName = String(d?.giftName || '').trim();
    const num = typeof d?.num === 'number' ? d.num : Number(d?.num);
    const text = `${user || '有人'} 送出 ${giftName || '礼物'} x${Number.isFinite(num) ? num : 1}`;
    return { type: 'gift', user, text, raw: obj };
  }

  if (cmd === 'SUPER_CHAT_MESSAGE') {
    const d = obj?.data || {};
    const user = String(d?.user_info?.uname || d?.user_info?.username || '').trim();
    const price = d?.price;
    const message = String(d?.message || '').trim();
    const text = `${user || 'SC'}(${price ?? ''}): ${message}`.trim();
    return { type: 'superchat', user, text, raw: obj };
  }

  if (cmd === 'INTERACT_WORD') {
    const d = obj?.data || {};
    const user = String(d?.uname || '').trim();
    const text = user ? `${user} 进入直播间` : '有人进入直播间';
    return { type: 'system', text, raw: obj };
  }

  return null;
}

export class LiveDanmuClient {
  private ws: WebSocket | null = null;
  private heartbeatTimer: any = null;
  private readonly roomId: number;
  private readonly uid: number;
  private readonly callbacks: ClientCallbacks;

  constructor(options: { roomId: number; uid?: number; callbacks?: ClientCallbacks }) {
    this.roomId = Number(options.roomId) || 0;
    this.uid = Number(options.uid) || 0;
    this.callbacks = options.callbacks || {};
  }

  start(info: LiveDanmuInfo) {
    this.stop();
    const host = info.hostList[0];
    const wssPort = host?.wss_port || host?.port || 443;
    const url = `wss://${host.host}:${wssPort}/sub`;

    try {
      this.callbacks.onLog?.('[LIVE_DANMU] connect', { url });
    } catch {}

    const ws = new WebSocket(url);
    try {
      (ws as any).binaryType = 'arraybuffer';
    } catch {}

    ws.onopen = () => {
      try {
        this.callbacks.onLog?.('[LIVE_DANMU] open');
      } catch {}

      const auth = {
        uid: this.uid,
        roomid: this.roomId,
        protover: 2,
        platform: 'web',
        type: 2,
        key: info.token,
      };
      const body = encodeUtf8(JSON.stringify(auth));
      ws.send(writePacket(body, 7, 1));

      this.heartbeatTimer = setInterval(() => {
        try {
          ws.send(writePacket(new Uint8Array(), 2, 1));
        } catch {}
      }, 30_000);
    };

    ws.onerror = (e) => {
      try {
        this.callbacks.onLog?.('[LIVE_DANMU] error', e);
      } catch {}
    };

    ws.onclose = () => {
      try {
        this.callbacks.onLog?.('[LIVE_DANMU] close');
      } catch {}
      this.stop();
    };

    ws.onmessage = (ev: any) => {
      try {
        const d = ev?.data;
        if (!d) return;
        if (typeof d === 'string') {
          const obj = safeJsonParse(d);
          if (obj) {
            const evt = normalizeEvent(obj);
            if (evt) this.callbacks.onEvent?.(evt);
          }
          return;
        }

        const buf: ArrayBuffer = d instanceof ArrayBuffer ? d : d?.buffer;
        if (!buf) return;

        const packets = parsePackets(new Uint8Array(buf));
        for (const p of packets) {
          this.handlePacket(p.ver, p.op, p.body);
        }
      } catch (e) {
        try {
          this.callbacks.onLog?.('[LIVE_DANMU] onmessage parse fail', e);
        } catch {}
      }
    };

    this.ws = ws;
  }

  private handlePacket(ver: number, op: number, body: Uint8Array) {
    if (op === 3) {
      if (body.byteLength >= 4) {
        const dv = new DataView(body.buffer, body.byteOffset, body.byteLength);
        const pop = dv.getUint32(0, false);
        this.callbacks.onPopularity?.(pop);
      }
      return;
    }

    if (op !== 5) return;

    if (ver === 2) {
      try {
        const inflated = pako.inflate(body) as Uint8Array;
        const inner = parsePackets(inflated);
        for (const p of inner) this.handlePacket(p.ver, p.op, p.body);
      } catch (e) {
        try {
          this.callbacks.onLog?.('[LIVE_DANMU] inflate fail', e);
        } catch {}
      }
      return;
    }

    const text = decodeUtf8(body);
    const obj = safeJsonParse(text);
    if (!obj) return;

    const evt = normalizeEvent(obj);
    if (evt) this.callbacks.onEvent?.(evt);
  }

  stop() {
    try {
      if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    } catch {}
    this.heartbeatTimer = null;

    try {
      this.ws?.close();
    } catch {}
    this.ws = null;
  }
}
