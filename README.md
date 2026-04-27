# NOrTabS

NOrTabS 是一个为横屏平板和大屏设备设计的内容浏览客户端。它注重流畅的浏览体验、舒适的沉浸式播放、清晰的设置入口，以及适合触控操作的界面布局。

本项目主要面向中文使用者，界面文案、说明和默认交互习惯均以中文使用场景为主。

## 主要特性

- 横屏优先的平板界面，适合大屏设备长期使用。
- 首页、搜索、详情、直播、个人空间、收藏、历史和设置等常用页面。
- 内置播放器体验，支持进度控制、全屏操作、字幕、画面设置和互动信息展示。
- 支持账号相关功能，登录后可使用更多个性化能力。
- 支持主题、画质、音质、字幕、弹幕和下载等偏好设置。
- 针对移动设备做了手势、安全区域和性能优化。

## 运行环境

建议使用以下环境：

- Node.js 20 或更新版本。
- npm 10 或更新版本。
- Expo SDK 54 对应的开发环境。
- Android Studio，用于运行 Android 开发构建。
- Xcode，仅在需要调试 iOS 时使用。

## 快速开始

安装依赖：

```bash
npm install
```

启动开发服务：

```bash
npm start
```

运行 Android：

```bash
npm run android
```

运行 iOS：

```bash
npm run ios
```

运行 Web 预览：

```bash
npm run web
```

如果依赖安装时遇到 peer dependency 冲突，可以尝试：

```bash
npm install --legacy-peer-deps
```

## 常用命令

- `npm start`：启动 Expo 开发服务。
- `npm run android`：启动 Android 开发构建。
- `npm run ios`：启动 iOS 开发构建。
- `npm run web`：启动 Web 预览。
- `node test-api.js`：执行接口连通性检查，需要可用网络环境。
- `npx expo start --clear`：清理 Metro 缓存后重新启动。

## 项目结构

```text
.
├── App.tsx                         # 应用入口
├── index.ts                        # Expo 启动入口
├── app.json                        # Expo 应用配置
├── assets/                         # 图标、启动图和内置静态资源
├── modules/                        # 本地原生模块
├── patches/                        # patch-package 补丁
├── src/
│   ├── api/                        # 远程接口封装
│   ├── auth/                       # 账号状态管理
│   ├── components/                 # 通用组件
│   ├── config/                     # 设置项和持久化配置
│   ├── context/                    # 全局上下文
│   ├── navigation/                 # 页面路由
│   ├── screens/                    # 业务页面
│   ├── theme/                      # 主题颜色与样式能力
│   ├── types/                      # TypeScript 类型
│   └── utils/                      # 工具函数
└── wiki/                           # 补充文档
```

## 使用说明

首次打开应用后，可以先从首页浏览内容，或进入搜索页查找感兴趣的条目。打开详情页后，可进行播放、查看简介、评论、推荐内容等操作。

如果需要账号相关能力，请在账号入口完成登录。未登录时，部分个性化功能可能不可用，应用会保留基础浏览能力，并在需要权限的位置给出提示。

设置页中可以调整播放、显示、字幕、互动信息、下载和其他偏好。建议在平板或大屏设备上优先使用横屏，以获得完整布局。

## 隐私与安全

- 请不要把个人账号信息、Cookie、Token 或其他敏感凭据提交到代码仓库。
- `.env`、本地日志、崩溃转储、临时截图和构建产物已通过 `.gitignore` 忽略。
- 本项目仅保存运行所需的本地设置和缓存；清理应用数据会移除本地偏好和登录状态。
- 使用任何在线服务时，请遵守对应服务的用户协议和当地法律法规。

## 开发说明

项目使用 TypeScript、React Native 和 Expo。新增页面时，请先在 `src/navigation/RootNavigator.tsx` 注册路由，再在 `src/screens` 下放置页面实现。

新增设置项时，需要同步更新 `src/config/settings.yaml`、`src/config/settingsManager.ts` 和相关类型定义，确保默认值、持久化键和界面行为一致。

修改播放器、下载或本地原生模块时，请同时检查 `modules/` 下对应实现，并在真机或模拟器上验证基础播放、全屏、返回、横竖屏和异常状态。

## 故障排查

如果开发服务启动异常，可以先清理缓存：

```bash
npx expo start --clear
```

如果 Android 构建失败，请检查 Android Studio、JDK、Gradle 缓存和本地原生模块是否配置完整。

如果页面显示异常，请确认设备处于推荐的横屏模式，并查看终端或开发者控制台中的错误信息。

## 说明

NOrTabS 仍在持续开发中，部分功能可能随版本调整。欢迎在保持代码简洁、说明清晰、尊重用户隐私的前提下继续改进。
