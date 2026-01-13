# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**重要: 全程使用中文回复!**

## 项目概述

NOrTabS 是一个基于 React Native + Expo 的 B站(哔哩哔哩)第三方平板客户端，专为横屏模式设计。项目基于 [bilibili-API-collect](https://socialsisteryi.github.io/bilibili-API-collect/) 文档实现 API 调用。

## 常用命令

```bash
npm start          # 启动 Expo 开发服务器
npm run android    # Android 真机/模拟器运行
npm run ios        # iOS 模拟器运行
npm run web        # Web 浏览器运行
```

## 核心架构

### 技术栈
- **React Native 0.81** + **Expo 54** (新架构启用)
- **TypeScript** (严格模式)
- **React Navigation** (原生栈导航)
- **Reanimated 4** (动画)

### 应用结构层级
```
GestureHandlerRootView → SafeAreaProvider → ThemeProvider → GlobalErrorBoundary → RootNavigator
```

### 目录结构
```
src/
├── api/bilibili.ts        # 所有 B站 API 封装 (WBI签名、MD5)
├── auth/session.ts        # 会话管理 (cookie存储)
├── components/            # 可复用组件
│   ├── FloatingSidebar    # 主导航侧边栏
│   └── search/            # 搜索结果组件
├── config/                # 设置管理
├── navigation/            # 路由配置
├── screens/               # 页面组件
│   ├── VideoDetail/       # 视频详情模块 (播放器、评论、音乐)
│   ├── LiveRoom/          # 直播间模块
│   └── user/              # 用户相关页面
├── theme/                 # 主题系统 (light/dark/amoled)
├── types/                 # TS类型定义
└── utils/                 # 工具函数 (弹幕客户端等)
```

### 导航路由 (RootStackParamList)
- `Home` - 首页热门视频
- `Search` - 搜索页
- `VideoDetail` - 视频详情 `{video, sourceLayout}`
- `LiveRoom` - 直播间 `{roomid}`
- `Article` - 专栏 `{cvId}`
- `UserSpace` - 用户空间 `{mid}`
- `BangumiDetail` - 番剧 `{season_id, ep_id}`

### 主题系统
三种主题: `light` / `dark` / `amoled`，主色调为 B站蓝 `#4e9cff`。通过 `ThemeContext` 管理。

## API 开发规范

所有 B站 API 调用集中在 `src/api/bilibili.ts`:

- 需要 WBI 签名的接口使用 `requestWbi(params)`
- 基础 URL: `https://api.bilibili.com`
- 直播 URL: `https://api.live.bilibili.com`
- Cookie 通过 `getSession()` 获取并附加到请求头

```typescript
// 示例: 添加新 API
export async function fetchNewApi(params: SomeType) {
  const session = await getSession();
  // 需要签名的接口
  const signedParams = await requestWbi({ ...params });
  const res = await fetch(`${BASE_URL}/x/web-interface/xxx?${signedParams}`, {
    headers: { Cookie: session.cookie || '' }
  });
  return res.json();
}
```

## 组件开发规范

- 使用 `StyleSheet.create` 定义样式
- 组件命名 PascalCase，文件同名
- 使用 `useTheme()` 获取当前主题颜色
- 动画使用 `react-native-reanimated` 的 `useAnimatedStyle` / `useSharedValue`

## 关键特性

1. **横屏优先**: app.json 配置 `"orientation": "landscape"`
2. **浮动侧边栏**: `FloatingSidebar` 组件提供主导航
3. **直播弹幕**: `liveDanmuClient.ts` 实现 WebSocket 连接
4. **视频详情模块化**: `VideoDetail/` 包含播放器、评论面板、音乐面板等子组件

## 参考资源

- API 文档: https://socialsisteryi.github.io/bilibili-API-collect/
- 功能规划: 查看 `FEATURE_ROADMAP.md`
