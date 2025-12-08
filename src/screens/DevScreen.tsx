import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { WebView } from 'react-native-webview';
import { colors } from '../theme/colors';
import {
  fetchPopularVideos,
  fetchVideoDetail,
  fetchVideoPlayUrl,
  fetchDanmakuXml,
  sendDanmaku,
  fetchReplies,
  postReply,
  fetchHistory,
  clearHistory,
  searchAudio,
  fetchAudioInfo,
  fetchAudioPlayUrl,
  type AudioItem,
} from '../api/bilibili';

type ChecklistItem = { label: string; status: 'todo' | 'doing' | 'done' };
type ChecklistGroup = { title: string; items: ChecklistItem[] };

const CHECKLIST: ChecklistGroup[] = [
  {
    title: '鉴权 / 用户',
    items: [
      { label: '扫码登录', status: 'doing' },
      { label: '获取用户信息', status: 'todo' },
      { label: '历史记录列表 / 清除', status: 'doing' },
      { label: '退出登录', status: 'todo' },
    ],
  },
  {
    title: '视频',
    items: [
      { label: '热门列表', status: 'done' },
      { label: '视频详情', status: 'done' },
      { label: '播放地址解析', status: 'done' },
    ],
  },
  {
    title: '弹幕',
    items: [
      { label: '获取 XML 弹幕', status: 'done' },
      { label: '弹幕渲染试验（Dev 页）', status: 'doing' },
      { label: '发送弹幕', status: 'doing' },
    ],
  },
  {
    title: '评论 / 互动',
    items: [
      { label: '获取评论列表', status: 'doing' },
      { label: '发表评论', status: 'doing' },
      { label: '点赞 / 投币 / 收藏', status: 'todo' },
    ],
  },
  {
    title: '音频',
    items: [
      { label: '搜索音频', status: 'doing' },
      { label: '音频详情', status: 'doing' },
      { label: '音频播放（直链）', status: 'doing' },
    ],
  },
];

function StatusPill({ status }: { status: ChecklistItem['status'] }) {
  const text = status === 'done' ? '✅ 已完成' : status === 'doing' ? '🛠️ 进行中' : '⏳ 待做';
  const bg =
    status === 'done' ? colors.successSoft : status === 'doing' ? colors.accentSoft : colors.borderSoft;
  const fg = status === 'todo' ? colors.textSecondary : colors.textPrimary;
  return (
    <View style={[styles.statusPill, { backgroundColor: bg }]}>
      <Text style={[styles.statusText, { color: fg }]}>{text}</Text>
    </View>
  );
}

export default function DevScreen() {
  const [bvid, setBvid] = useState('');
  const [aid, setAid] = useState('');
  const [cid, setCid] = useState('');
  const [csrf, setCsrf] = useState('');
  const [output, setOutput] = useState('');
  const [danmakuXml, setDanmakuXml] = useState('');
  const [danmakuMsg, setDanmakuMsg] = useState('Hello 弹幕');
  const [danmakuColor, setDanmakuColor] = useState('#ffffff');
  const [danmakuFontsize, setDanmakuFontsize] = useState('25');
  const [danmakuMode, setDanmakuMode] = useState('1');
  const [loading, setLoading] = useState<string | null>(null);
  const [repliesOutput, setRepliesOutput] = useState('');
  const [replyMessage, setReplyMessage] = useState('DevScreen 测试评论');
  const [historyOutput, setHistoryOutput] = useState('');
  const [audioKeyword, setAudioKeyword] = useState('bilibili');
  const [audioResults, setAudioResults] = useState<AudioItem[]>([]);
  const [audioInfo, setAudioInfo] = useState<any>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [selectedAudio, setSelectedAudio] = useState<AudioItem | null>(null);
  const [localDanmakus, setLocalDanmakus] = useState<string[]>([]);

  const aidNum = useMemo(() => Number(aid.trim()) || 0, [aid]);
  const trimmedCid = useMemo(() => Number(cid.trim()) || 0, [cid]);
  const danmakuPreviewList = useMemo(
    () => [...localDanmakus, ...extractTextsFromXml(danmakuXml)].slice(0, 10),
    [danmakuXml, localDanmakus]
  );

  const runPopular = async () => {
    setLoading('popular');
    try {
      const list = await fetchPopularVideos(1, 5);
      setOutput(stringifyLimited(list));
    } catch (e: any) {
      setOutput(`热门列表错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const runDetail = async () => {
    if (!bvid.trim()) {
      setOutput('请输入 bvid');
      return;
    }
    setLoading('detail');
    try {
      const data = await fetchVideoDetail(bvid.trim());
      setOutput(stringifyLimited(data));
      if (data?.aid) setAid(String(data.aid));
      if (data?.pages?.[0]?.cid) {
        setCid(String(data.pages[0].cid));
      }
    } catch (e: any) {
      setOutput(`视频详情错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const runPlayUrl = async () => {
    if (!bvid.trim() || !trimmedCid) {
      setOutput('请输入 bvid 和 cid');
      return;
    }
    setLoading('playurl');
    try {
      const url = await fetchVideoPlayUrl({ bvid: bvid.trim(), cid: trimmedCid });
      setOutput(url ? `播放 URL: ${url}` : '未拿到播放 URL');
    } catch (e: any) {
      setOutput(`播放地址错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const runDanmaku = async () => {
    if (!trimmedCid) {
      setDanmakuXml('请输入 cid');
      return;
    }
    setLoading('danmaku');
    try {
      const xml = await fetchDanmakuXml(trimmedCid);
      setDanmakuXml(xml.slice(0, 2000)); // 预览前 2000 字符
      setLocalDanmakus([]); // 拉取新弹幕后清空本地模拟
    } catch (e: any) {
      setDanmakuXml(`弹幕获取错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const runSendDanmaku = async () => {
    if (!trimmedCid) {
      setOutput('请输入 cid');
      return;
    }
    const hasCsrf = Boolean(csrf.trim());
    if (!hasCsrf) {
      // 本地模拟，不发出请求
      setLocalDanmakus((prev) => [danmakuMsg || 'Hello 弹幕', ...prev].slice(0, 20));
      setOutput('本地模拟发送成功（未真正发出，未提供 csrf）');
      return;
    }
    setLoading('danmakuSend');
    try {
      await sendDanmaku({
        cid: trimmedCid,
        bvid: bvid.trim() || undefined,
        aid: aidNum || undefined,
        msg: danmakuMsg || 'Hello 弹幕',
        color: colorHexToDec(danmakuColor),
        fontsize: Number(danmakuFontsize) || 25,
        mode: Number(danmakuMode) || 1,
        csrf: csrf.trim(),
      });
      setOutput('弹幕发送成功');
    } catch (e: any) {
      setOutput(`弹幕发送错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const runReplies = async () => {
    if (!aidNum) {
      setRepliesOutput('请输入 aid（可先查详情自动带出）');
      return;
    }
    setLoading('replies');
    try {
      const data = await fetchReplies({ oid: aidNum, pn: 1, ps: 10 });
      setRepliesOutput(stringifyLimited(data?.replies ?? []));
    } catch (e: any) {
      setRepliesOutput(`获取评论错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const runPostReply = async () => {
    if (!aidNum) {
      setRepliesOutput('请输入 aid（可先查详情自动带出）');
      return;
    }
    if (!csrf.trim()) {
      setRepliesOutput('请输入 csrf (bili_jct)');
      return;
    }
    if (!replyMessage.trim()) {
      setRepliesOutput('请输入评论内容');
      return;
    }
    setLoading('postReply');
    try {
      await postReply({ oid: aidNum, message: replyMessage.trim(), csrf: csrf.trim() });
      setRepliesOutput('评论已发送');
    } catch (e: any) {
      setRepliesOutput(`发送评论错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const runHistory = async () => {
    setLoading('history');
    try {
      const list = await fetchHistory(1, 20);
      setHistoryOutput(stringifyLimited(list));
    } catch (e: any) {
      setHistoryOutput(`历史获取错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const runClearHistory = async () => {
    if (!csrf.trim()) {
      setHistoryOutput('请输入 csrf (bili_jct)');
      return;
    }
    setLoading('clearHistory');
    try {
      await clearHistory(csrf.trim());
      setHistoryOutput('历史已清空');
    } catch (e: any) {
      setHistoryOutput(`清空历史错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const runAudioSearch = async () => {
    if (!audioKeyword.trim()) {
      setAudioResults([]);
      return;
    }
    setLoading('audioSearch');
    try {
      const list = await searchAudio(audioKeyword.trim(), 1, 10);
      setAudioResults(list);
    } catch (e: any) {
      setAudioResults([]);
      setOutput(`音频搜索错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const runAudioPick = async (item: AudioItem) => {
    setSelectedAudio(item);
    setLoading('audioInfo');
    try {
      const info = await fetchAudioInfo(item.sid);
      setAudioInfo(info);
      const url = await fetchAudioPlayUrl(item.sid);
      setAudioUrl(url);
    } catch (e: any) {
      setAudioInfo(null);
      setAudioUrl(null);
      setOutput(`音频获取错误: ${e?.message || e}`);
    } finally {
      setLoading(null);
    }
  };

  const danmakuPreviewHtml = useMemo(() => {
    const spans = danmakuPreviewList
      .map(
        (t, i) =>
          `<div class="row" style="top:${i * 26}px; animation-delay:${i * 0.6}s;">${escapeHtml(t)}</div>`
      )
      .join('');
    return `
    <html>
      <head>
        <style>
          body,html{margin:0;padding:0;background:#000;overflow:hidden;}
          .row{position:absolute;white-space:nowrap;left:100%;color:#fff;font-size:16px;animation:fly 8s linear infinite;}
          @keyframes fly { from { transform: translateX(0);} to { transform: translateX(-150%);} }
        </style>
      </head>
      <body>
        <div style="position:relative;width:100%;height:200px;">${spans || '<div style="color:#666;padding:8px;">暂无弹幕</div>'}</div>
      </body>
    </html>
    `;
  }, [danmakuPreviewList]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Dev / API 测试页（仅开发调试）</Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>清单 Checklist</Text>
        {CHECKLIST.map((group) => (
          <View key={group.title} style={styles.checkGroup}>
            <Text style={styles.checkGroupTitle}>{group.title}</Text>
            {group.items.map((item) => (
              <View key={item.label} style={styles.checkRow}>
                <Text style={styles.checkLabel}>{item.label}</Text>
                <StatusPill status={item.status} />
              </View>
            ))}
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>鉴权 / CSRF</Text>
        <Text style={styles.note}>登录成功后，从 cookie 中抄出 bili_jct 填入此处，供发送弹幕/评论/清除历史。</Text>
        <View style={styles.inputRow}>
          <Text style={styles.label}>csrf</Text>
          <TextInput
            value={csrf}
            onChangeText={setCsrf}
            placeholder="bili_jct"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
          />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>视频接口（热门 / 详情 / 播放地址）</Text>
        <View style={styles.inputRow}>
          <Text style={styles.label}>bvid</Text>
          <TextInput
            value={bvid}
            onChangeText={setBvid}
            placeholder="BVxxxxxxxxx"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
          />
        </View>
        <View style={styles.inputRow}>
          <Text style={styles.label}>aid</Text>
          <TextInput
            value={aid}
            onChangeText={setAid}
            placeholder="数字 AID（详情后自动带出）"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            keyboardType="numeric"
          />
        </View>
        <View style={styles.inputRow}>
          <Text style={styles.label}>cid</Text>
          <TextInput
            value={cid}
            onChangeText={setCid}
            placeholder="数字 CID（可由详情自动带出）"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            keyboardType="numeric"
          />
        </View>
        <View style={styles.btnRow}>
          <Pressable style={styles.btn} onPress={runPopular} disabled={loading !== null}>
            <Text style={styles.btnText}>{loading === 'popular' ? '加载中…' : '热门(前5)'}</Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={runDetail} disabled={loading !== null}>
            <Text style={styles.btnText}>{loading === 'detail' ? '加载中…' : '视频详情'}</Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={runPlayUrl} disabled={loading !== null}>
            <Text style={styles.btnText}>{loading === 'playurl' ? '加载中…' : '播放地址'}</Text>
          </Pressable>
        </View>
        <Text style={styles.outputLabel}>结果预览</Text>
        <View style={styles.outputBox}>
          <ScrollView nestedScrollEnabled>
            <Text style={styles.outputText} selectable>
              {output || '（点击上方按钮查看结果）'}
            </Text>
          </ScrollView>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>弹幕获取（XML 预览）</Text>
        <View style={styles.inputRow}>
          <Text style={styles.label}>cid</Text>
          <TextInput
            value={cid}
            onChangeText={setCid}
            placeholder="数字 CID"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            keyboardType="numeric"
          />
        </View>
        <Pressable style={styles.btn} onPress={runDanmaku} disabled={loading !== null}>
          <Text style={styles.btnText}>{loading === 'danmaku' ? '加载中…' : '获取弹幕 XML'}</Text>
        </Pressable>
        <Text style={styles.outputLabel}>XML 预览（前 2000 字符）</Text>
        <View style={[styles.outputBox, styles.outputBoxTall]}>
          <ScrollView nestedScrollEnabled>
            <Text style={styles.outputText} selectable>
              {danmakuXml || '（点击按钮后预览）'}
            </Text>
          </ScrollView>
        </View>
        <Text style={styles.note}>下方提供简易弹幕渲染和发送测试（需登录 + csrf）。</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>弹幕渲染试验（仅显示获取到的前几条）</Text>
        <View style={styles.previewBox}>
          <WebView
            originWhitelist={['*']}
            source={{ html: danmakuPreviewHtml }}
            style={{ height: 200, backgroundColor: '#000', borderRadius: 8, overflow: 'hidden' }}
            scrollEnabled={false}
          />
        </View>
        <Text style={styles.note}>提示：此处为独立 WebView 渲染，不影响主播放器；仅取 XML 中前 10 条。</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>发送弹幕（需登录 + csrf）</Text>
        <View style={styles.inputRow}>
          <Text style={styles.label}>内容</Text>
          <TextInput
            value={danmakuMsg}
            onChangeText={setDanmakuMsg}
            placeholder="弹幕内容"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
          />
        </View>
        <View style={styles.inputRow}>
          <Text style={styles.label}>颜色</Text>
          <TextInput
            value={danmakuColor}
            onChangeText={setDanmakuColor}
            placeholder="#ffffff"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
          />
        </View>
        <View style={styles.inputRow}>
          <Text style={styles.label}>字体</Text>
          <TextInput
            value={danmakuFontsize}
            onChangeText={setDanmakuFontsize}
            placeholder="25"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            keyboardType="numeric"
          />
        </View>
        <View style={styles.inputRow}>
          <Text style={styles.label}>模式</Text>
          <TextInput
            value={danmakuMode}
            onChangeText={setDanmakuMode}
            placeholder="1 滚动"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            keyboardType="numeric"
          />
        </View>
        <Pressable style={styles.btn} onPress={runSendDanmaku} disabled={loading !== null}>
          <Text style={styles.btnText}>{loading === 'danmakuSend' ? '发送中…' : '发送弹幕'}</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>评论 / 回复</Text>
        <View style={styles.inputRow}>
          <Text style={styles.label}>aid</Text>
          <TextInput
            value={aid}
            onChangeText={setAid}
            placeholder="数字 AID"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            keyboardType="numeric"
          />
        </View>
        <View style={styles.btnRow}>
          <Pressable style={styles.btn} onPress={runReplies} disabled={loading !== null}>
            <Text style={styles.btnText}>{loading === 'replies' ? '加载中…' : '获取评论'}</Text>
          </Pressable>
        </View>
        <Text style={styles.outputLabel}>评论列表</Text>
        <View style={[styles.outputBox, styles.outputBoxTall]}>
          <ScrollView nestedScrollEnabled>
            <Text style={styles.outputText} selectable>
              {repliesOutput || '（点击获取评论）'}
            </Text>
          </ScrollView>
        </View>
        <Text style={[styles.sectionTitle, { marginTop: 12 }]}>发表评论（需登录 + csrf）</Text>
        <View style={styles.inputRow}>
          <Text style={styles.label}>内容</Text>
          <TextInput
            value={replyMessage}
            onChangeText={setReplyMessage}
            placeholder="评论内容"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
          />
        </View>
        <Pressable style={styles.btn} onPress={runPostReply} disabled={loading !== null}>
          <Text style={styles.btnText}>{loading === 'postReply' ? '发送中…' : '发送评论'}</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>历史记录</Text>
        <View style={styles.btnRow}>
          <Pressable style={styles.btn} onPress={runHistory} disabled={loading !== null}>
            <Text style={styles.btnText}>{loading === 'history' ? '加载中…' : '获取历史'}</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.btnDanger]} onPress={runClearHistory} disabled={loading !== null}>
            <Text style={styles.btnText}>{loading === 'clearHistory' ? '清理中…' : '清空历史'}</Text>
          </Pressable>
        </View>
        <View style={[styles.outputBox, styles.outputBoxTall]}>
          <ScrollView nestedScrollEnabled>
            <Text style={styles.outputText} selectable>
              {historyOutput || '（点击按钮查看历史）'}
            </Text>
          </ScrollView>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>音频搜索 / 详情 / 播放</Text>
        <View style={styles.inputRow}>
          <Text style={styles.label}>关键词</Text>
          <TextInput
            value={audioKeyword}
            onChangeText={setAudioKeyword}
            placeholder="例如：bilibili"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
          />
        </View>
        <Pressable style={styles.btn} onPress={runAudioSearch} disabled={loading !== null}>
          <Text style={styles.btnText}>{loading === 'audioSearch' ? '搜索中…' : '搜索音频'}</Text>
        </Pressable>
        <View style={{ marginTop: 10, gap: 8 }}>
          {audioResults.map((item) => (
            <Pressable
              key={item.sid}
              style={[styles.audioItem, selectedAudio?.sid === item.sid && styles.audioItemActive]}
              onPress={() => runAudioPick(item)}
            >
              <Text style={styles.audioTitle} numberOfLines={1}>
                {item.title} · {item.author}
              </Text>
              <Text style={styles.audioSub}>{item.sid}</Text>
            </Pressable>
          ))}
        </View>
        {audioInfo && (
          <View style={{ marginTop: 10 }}>
            <Text style={styles.outputLabel}>音频详情</Text>
            <View style={styles.outputBox}>
              <ScrollView nestedScrollEnabled>
                <Text style={styles.outputText} selectable>
                  {stringifyLimited(audioInfo)}
                </Text>
              </ScrollView>
            </View>
          </View>
        )}
        {audioUrl && (
          <View style={{ marginTop: 10 }}>
            <Text style={styles.outputLabel}>音频播放</Text>
            <WebView
              originWhitelist={['*']}
              source={{
                html: `<html><body style="margin:0;background:#000;color:#fff;"><audio controls autoplay style="width:100%;"><source src="${audioUrl}" /></audio></body></html>`,
              }}
              style={{ height: 60, backgroundColor: '#000' }}
            />
          </View>
        )}
        {!audioUrl && selectedAudio && (
          <Text style={styles.note}>未拿到可播放 URL，可能需要登录或接口受限。</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 40, gap: 16 },
  title: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSoft,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 10 },
  checkGroup: { marginBottom: 10 },
  checkGroupTitle: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
  },
  checkLabel: { fontSize: 14, color: colors.textPrimary },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: { fontSize: 12 },
  inputRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
  label: { width: 50, color: colors.textSecondary, fontSize: 14 },
  input: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSoft,
    color: colors.textPrimary,
  },
  btnRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  btn: {
    backgroundColor: colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    minWidth: 90,
  },
  btnDanger: { backgroundColor: colors.danger },
  btnText: { color: '#fff', fontWeight: '600' },
  outputLabel: { marginBottom: 6, color: colors.textSecondary, fontSize: 13 },
  outputBox: {
    minHeight: 120,
    borderRadius: 12,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSoft,
    padding: 10,
  },
  outputBoxTall: { minHeight: 200 },
  outputText: { fontSize: 12, color: colors.textPrimary },
  note: { marginTop: 8, color: colors.textSecondary, fontSize: 12, lineHeight: 16 },
  previewBox: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSoft,
  },
  audioItem: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSoft,
  },
  audioItemActive: { borderColor: colors.accent },
  audioTitle: { color: colors.textPrimary, fontWeight: '600' },
  audioSub: { color: colors.textSecondary, fontSize: 12 },
});

function extractTextsFromXml(xml: string): string[] {
  if (!xml) return [];
  const res: string[] = [];
  const regex = /<d[^>]*>([^<]+)<\/d>/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(xml)) && res.length < 50) {
    res.push(m[1]);
  }
  return res;
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function colorHexToDec(hex: string): number {
  if (!hex) return 0xffffff;
  const raw = hex.replace('#', '');
  const num = parseInt(raw, 16);
  if (Number.isNaN(num)) return 0xffffff;
  return num;
}

function stringifyLimited(data: any, maxLen = 3000): string {
  try {
    const str = JSON.stringify(data, null, 2);
    if (str.length > maxLen) {
      return str.slice(0, maxLen) + `\n... (已截断，长度 ${str.length} 字符)`;
    }
    return str;
  } catch (e: any) {
    return `序列化失败: ${e?.message || e}`;
  }
}
