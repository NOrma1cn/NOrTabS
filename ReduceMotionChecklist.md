# Reduce Motion rollout checklist

## 已完成（本次）
- RootNavigator：根据设置切换导航动画（fade→none，时长0）。
- FloatingSidebar：菜单切换插值、头像切换动画尊重 reduceMotion / 系统偏好。
- AnimatedSearchBar：聚焦宽度/边框动画可立即生效。
- SearchScreen：筛选面板淡入与高度动画在降低动效时改为瞬时；相关缓存逻辑保留。
- VideoCardRow：按压缩放动画在降低动效时跳过。
- Search UserCard：直播呼吸圈动画在降低动效时跳过。
- DynamicCard（用户动态卡片）：按压缩放动画在降低动效时跳过。
- DynamicDetail（动态详情侧栏）：初始弹入与关闭动画在降低动效时直接完成。
- BangumiDetailScreen：加载完成的淡入动画在降低动效时直接完成。
- 新增 `src/utils/motion.ts`：合并应用设置与系统“减弱动态效果”偏好；提供辅助函数。

## 待处理/待评估
- VideoDetail 及 InfoCards 内的多处点赞/弹幕/硬币动画。
- LiveRoom、Home/Bangumi 列表滚动/卡片按压动画。
- Settings 内已有动效（OptionCard/SettingItem）已带 reduceMotion 但需再次验证。
- 其他使用 `Animated.spring/timing` 或 Reanimated 动画的组件全面梳理。

## 备注
- 开关来源：设置 → 外观 → “减少动效”（已存在）；同时尊重系统级减少动效偏好。
- 执行策略：核心交互优先停用补间/弹簧动画，保持布局和可达性。
