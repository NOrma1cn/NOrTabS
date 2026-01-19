# SearchScreen 重构实施计划（方案 A：模块化拆分）

## 目标
将 SearchScreen.tsx（2628 行）重构为模块化架构，主文件缩减至 ~150 行。

## 目录结构（最终）

```
src/screens/SearchScreen/
├── index.tsx               # 主入口 ~150 行（实验性）
├── hooks/
│   ├── useSearchData.ts    # 搜索逻辑和数据管理 ✅
│   └── useFilterState.ts   # 筛选器状态管理 ✅
├── components/
│   ├── SearchHeader.tsx    # 搜索栏 ✅
│   ├── FilterPanel.tsx     # 筛选面板 ✅
│   └── renderers/          # 各种结果渲染器
│       ├── video.tsx       # ✅
│       ├── bangumi.tsx     # ✅
│       ├── movie.tsx       # ✅
│       ├── article.tsx     # ✅
│       ├── user.tsx        # ✅
│       ├── live.tsx        # ✅
│       └── types.ts        # ✅
└── utils/
    ├── stripHtml.ts        # ✅
    ├── normalizeUrl.ts      # ✅
    ├── extractYear.ts       # ✅
    ├── formatDuration.ts   # ✅
    └── index.ts            # ✅
```

**注意**: 原始 SearchScreen.tsx (2628 行) 已备份为 SearchScreen.tsx.backup。当前仍使用原始版本。

---

## Stage 1: 创建目录结构和工具函数
**目标**: 建立目录结构，抽离可复用的工具函数

**成功标准**:
- [x] 创建完整目录结构
- [x] 工具函数文件创建完成并导出

**文件**:
- [x] `src/screens/SearchScreen/utils/stripHtml.ts`
- [x] `src/screens/SearchScreen/utils/normalizeUrl.ts`
- [x] `src/screens/SearchScreen/utils/extractYear.ts`
- [x] `src/screens/SearchScreen/utils/formatDuration.ts`
- [x] `src/screens/SearchScreen/utils/index.ts`

**状态**: ✅ Complete

---

## Stage 2: 创建 Hooks
**目标**: 将搜索逻辑和状态管理抽离到 hooks

**成功标准**:
- [x] `useSearchData` hook 处理所有搜索请求和数据管理
- [x] `useFilterState` hook 管理筛选器状态

**文件**:
- [x] `src/screens/SearchScreen/hooks/useSearchData.ts`
- [x] `src/screens/SearchScreen/hooks/useFilterState.ts`

**状态**: ✅ Complete

---

## Stage 3: 抽离筛选面板组件
**目标**: 将内联的 SharpFilterPanel 抽离为独立组件

**成功标准**:
- [x] FilterPanel 组件独立
- [x] 接受 props 驱动

**文件**:
- [x] `src/screens/SearchScreen/components/FilterPanel.tsx`

**状态**: ✅ Complete

---

## Stage 4: 抽离头部和空状态组件
**目标**: 分离搜索栏和空状态页面

**成功标准**:
- [x] SearchHeader 组件独立
- [x] EmptyState 组件已存在 (src/components/search/SearchEmptyState.tsx)

**文件**:
- [x] `src/screens/SearchScreen/components/SearchHeader.tsx`
- [x] 复用 `src/components/search/SearchEmptyState.tsx`

**状态**: ✅ Complete

---

## Stage 5: 创建结果渲染器
**目标**: 将各种结果类型的渲染逻辑抽离

**成功标准**:
- [x] 每种类型有独立的渲染器
- [x] 统一的数据转换逻辑

**文件**:
- [x] `src/screens/SearchScreen/components/renderers/video.tsx`
- [x] `src/screens/SearchScreen/components/renderers/bangumi.tsx`
- [x] `src/screens/SearchScreen/components/renderers/movie.tsx`
- [x] `src/screens/SearchScreen/components/renderers/article.tsx`
- [x] `src/screens/SearchScreen/components/renderers/user.tsx`
- [x] `src/screens/SearchScreen/components/renderers/live.tsx`
- [x] `src/screens/SearchScreen/components/renderers/types.ts`

**状态**: ✅ Complete

---

## Stage 6: 创建结果列表组件
**目标**: 封装 FlatList 逻辑

**文件**:
- [x] `src/screens/SearchScreen/components/SearchResults.tsx` (已创建，因复杂性暂时未使用)

**状态**: ⏸️ Paused (组件过于复杂，需要进一步简化)

---

## Stage 7: 重写主组件
**目标**: 用子模块重构 SearchScreen.tsx

**文件**:
- [x] `src/screens/SearchScreen/index.tsx` (已创建，实验性版本)

**状态**: ⏸️ Paused (需要集成完整的渲染逻辑)

---

## Stage 8: 测试验证
**目标**: 确保所有搜索功能正常

**测试用例**:
- [ ] 空状态页面：热搜榜、搜索历史
- [ ] 视频搜索：切换筛选器（排序、时长、分区）
- [ ] 番剧搜索结果
- [ ] 影视搜索结果
- [ ] 直播搜索结果
- [ ] 专栏搜索结果
- [ ] 用户搜索结果
- [ ] 点击结果跳转详情页

**状态**: ⏸️ Pending (等待主组件完成)

---

## 已完成模块列表

### Utils ✅
- `stripHtml.ts` - HTML 标签清理
- `normalizeUrl.ts` - URL 规范化
- `extractYear.ts` - 年份提取
- `formatDuration.ts` - 时长格式化

### Hooks ✅
- `useSearchData.ts` - 搜索逻辑、状态管理、API 调用
- `useFilterState.ts` - 筛选器状态管理

### Components ✅
- `FilterPanel.tsx` - 独立筛选面板 (约 280 行)
- `SearchHeader.tsx` - 搜索栏封装
- `renderers/video.tsx` - 视频结果渲染器
- `renderers/bangumi.tsx` - 番剧结果渲染器
- `renderers/movie.tsx` - 影视结果渲染器
- `renderers/article.tsx` - 专栏结果渲染器
- `renderers/user.tsx` - 用户结果渲染器
- `renderers/live.tsx` - 直播结果渲染器

---

## 后续工作

1. **简化 SearchResults 组件**: 移除复杂的内联渲染逻辑
2. **集成渲染器**: 在主组件中使用新创建的渲染器
3. **测试**: 确保所有功能正常
4. **迁移**: 将原始 SearchScreen.tsx 迁移到新架构
