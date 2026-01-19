# B站鉴权系统文档

本文档总结了 NOrTabS 项目中所有与登录态、WBI签名、Cookie管理相关的实现细节。

## 目录

- [核心文件](#核心文件)
- [Cookie管理系统](#cookie管理系统)
- [Cookie刷新机制](#cookie刷新机制)
- [WBI签名系统](#wbi签名系统)
- [二维码登录系统](#二维码登录系统)
- [登录状态管理](#登录状态管理)
- [CSRF保护](#csrf保护)
- [关键常量](#关键常量)
- [API端点列表](#api端点列表)
- [使用示例](#使用示例)

---

## 核心文件

| 文件路径 | 用途 | 关键功能 |
|----------|------|----------|
| `src/api/bilibili.ts` | B站API核心封装 | 登录、WBI签名、Cookie、API调用 |
| `src/auth/session.ts` | 会话管理 | 客人模式状态管理 |
| `src/auth/AuthContext.tsx` | 认证上下文 | React Context登录状态管理 |
| `src/screens/LoginScreen.tsx` | 登录页面 | 二维码登录UI与逻辑 |
| `src/screens/AccountHome.tsx` | 账户首页 | 显示登录信息、Cookie详情 |

---

## Cookie管理系统

> 位置: `src/api/bilibili.ts` 第13-147行

### 核心变量

```typescript
let cookieCache: string | null = null;
let cookieCacheTime = 0;
const COOKIE_CACHE_TTL = 5000; // 5秒缓存
```

### 关键函数

| 函数名 | 功能 | 返回值 |
|--------|------|--------|
| `parseCookieString(raw)` | 解析Cookie字符串为对象 | `Record<string, string>` |
| `stringifyCookieMap(map)` | 序列化Cookie对象为字符串 | `string` |
| `getSavedCookie()` | 获取保存的Cookie | `Promise<string>` |
| `getSavedCookieEncoded()` | 获取URL编码后的Cookie | `Promise<string>` |
| `clearCookieCache()` | 清除Cookie缓存 | `void` |

### 设备指纹Cookie补齐

`ensureDeviceCookies` 函数（第54-105行）会自动补齐以下Cookie：

- `buvid3` - 设备指纹3（UUID格式）
- `buvid4` - 设备指纹4（UUID格式）
- `b_nut` - 时间戳
- `_uuid` - 从buvid3生成
- `b_lsid` - 会话ID（随机hex）
- `buvid_fp` - 设备指纹（32字符hex）

通过调用 `/x/frontend/finger/spi` 端点获取设备指纹，失败时回退到随机生成。

### 数据存储

- **AsyncStorage键**: `bili_cookies`
- **格式**: 分号分隔的Cookie字符串

### Cookie关键字段

| Cookie | 用途 | 格式 |
|--------|------|------|
| `SESSDATA` | 会话数据 | Base64编码 |
| `bili_jct` | CSRF令牌 | 32字符十六进制 |
| `DedeUserID` | 用户ID | 数字 |
| `DedeUserID__ckMd5` | 用户ID校验 | 32字符MD5 |

---

## Cookie刷新机制

> 参考: [Web端Cookie刷新](https://sessionhu.github.io/bilibili-API-collect/docs/login/cookie_refresh.html)

自2023年以来，B站Web端Cookie会随着敏感接口的访问逐渐失效。官方实现了一套风控机制，需要定期刷新Cookie以保持登录状态。

### 核心概念

- **refresh_token**: 登录时返回的持久化刷新口令，需要保存到本地存储
- **refresh_csrf**: 实时刷新口令，通过RSA加密获取
- **CorrespondPath**: RSA-OAEP加密后的路径参数

### 刷新流程（伪代码）

```python
cookie, refresh_token = 进行登录操作()  # 二维码/密码/短信

while True:
    if 每日第一次访问接口:
        if 检查是否需要刷新(cookie):
            CorrespondPath = 生成CorrespondPath(当前毫秒时间戳)
            refresh_csrf = 获取refresh_csrf(CorrespondPath, cookie)
            refresh_token_old = refresh_token  # 保存旧token
            cookie, refresh_token = 刷新Cookie(refresh_token, refresh_csrf, cookie)
            确认更新(refresh_token_old, cookie)  # 使用新Cookie + 旧token
    do_somethings(cookie)
```

### 步骤1: 检查是否需要刷新

**接口**: `GET https://passport.bilibili.com/x/passport-login/web/cookie/info`

| 参数 | 类型 | 必要性 | 说明 |
|------|------|--------|------|
| csrf | str | 非必要 | Cookie中的`bili_jct` |

**返回**:
```json
{
  "code": 0,
  "data": {
    "refresh": true,      // 是否需要刷新
    "timestamp": 1684466082562  // 当前毫秒时间戳
  }
}
```

### 步骤2: 生成CorrespondPath

将 `refresh_${timestamp}` 使用RSA-OAEP算法加密，密文用小写Base16编码。

**公钥 (JWK格式)**:
```json
{
  "kty": "RSA",
  "n": "y4HdjgJHBlbaBN04VERG4qNBIFHP6a3GozCl75AihQloSWCXC5HDNgyinEnhaQ_4-gaMud_GF50elYXLlCToR9se9Z8z433U3KjM-3Yx7ptKkmQNAMggQwAVKgq3zYAoidNEWuxpkY_mAitTSRLnsJW-NCTa0bqBFF6Wm1MxgfE",
  "e": "AQAB"
}
```

**JavaScript示例**:
```javascript
const publicKey = await crypto.subtle.importKey(
  "jwk",
  {
    kty: "RSA",
    n: "y4HdjgJHBlbaBN04VERG4qNBIFHP6a3GozCl75AihQloSWCXC5HDNgyinEnhaQ_4-gaMud_GF50elYXLlCToR9se9Z8z433U3KjM-3Yx7ptKkmQNAMggQwAVKgq3zYAoidNEWuxpkY_mAitTSRLnsJW-NCTa0bqBFF6Wm1MxgfE",
    e: "AQAB",
  },
  { name: "RSA-OAEP", hash: "SHA-256" },
  true,
  ["encrypt"],
);

async function getCorrespondPath(timestamp) {
  const data = new TextEncoder().encode(`refresh_${timestamp}`);
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: "RSA-OAEP" }, publicKey, data)
  );
  return encrypted.reduce((str, c) => str + c.toString(16).padStart(2, "0"), "");
}
```

### 步骤3: 获取refresh_csrf

**接口**: `GET https://www.bilibili.com/correspond/1/{correspondPath}`

请求该URL会返回HTML页面，从中提取 `id="1-name"` 的div内容即为 `refresh_csrf`。

```html
<div id="1-name">b0cc8411ded2f9db2cff2edb3123acac</div>
```

### 步骤4: 刷新Cookie

**接口**: `POST https://passport.bilibili.com/x/passport-login/web/cookie/refresh`

| 参数 | 类型 | 必要性 | 说明 |
|------|------|--------|------|
| csrf | str | 必要 | Cookie中的`bili_jct` |
| refresh_csrf | str | 必要 | 上一步获取的实时刷新口令 |
| source | str | 必要 | 固定为`main_web` |
| refresh_token | str | 必要 | 登录时保存的持久化刷新口令 |

**返回**:
```json
{
  "code": 0,
  "data": {
    "status": 0,
    "message": "",
    "refresh_token": "ae1bd1149b56af9743ffe7bbbeff3e51"  // 新的refresh_token
  }
}
```

刷新成功后会通过Set-Cookie设置新的Cookie: `sid`、`DedeUserID`、`DedeUserID__ckMd5`、`SESSDATA`、`bili_jct`

### 步骤5: 确认更新

**接口**: `POST https://passport.bilibili.com/x/passport-login/web/confirm/refresh`

| 参数 | 类型 | 必要性 | 说明 |
|------|------|--------|------|
| csrf | str | 必要 | **新Cookie**中的`bili_jct` |
| refresh_token | str | 必要 | **旧的**refresh_token（刷新前的） |

此步骤会让旧的refresh_token对应的Cookie失效。

### 错误码

| 错误码 | 说明 |
|--------|------|
| 0 | 成功 |
| -101 | 账号未登录 |
| -111 | csrf校验失败 |
| 86095 | refresh_csrf错误或refresh_token与cookie不匹配 |

### 项目实现状态

> **注意**: 当前项目尚未实现Cookie自动刷新机制，需要后续添加。

建议实现位置: `src/api/bilibili.ts`

需要存储的额外字段:
- `refresh_token` - AsyncStorage键可用 `bili_refresh_token`

---

## WBI签名系统

> 位置: `src/api/bilibili.ts` 第149-522行

### WBI缓存配置

```typescript
type WbiCache = {
  mixinKey: string;
  updatedAt: number;
};
const WBI_CACHE_TTL = 6 * 60 * 60 * 1000; // 6小时缓存
```

### 核心函数

| 函数名 | 功能 | 返回值 |
|--------|------|--------|
| `getWbiMixinKey(forceRefresh?)` | 获取WBI混合密钥 | `Promise<string>` |
| `buildWbiMixinKey(imgKey, subKey)` | 构建混合密钥 | `string` (32字符) |
| `md5(input)` | MD5加密（自实现） | `string` |
| `buildWbiSignedUrl(path, params)` | 构建WBI签名URL | `Promise<{url, wts, wRid}>` |
| `fetchJsonWithWbi(path, params, referer?)` | 带WBI的JSON请求 | `Promise<{json, finalUrl, wts, wRid}>` |
| `requestWbi<T>(path, params)` | 简化WBI请求 | `Promise<T>` |
| `signWithWbi(params)` | 对参数签名 | `Promise<{wts, w_rid}>` |

### WBI签名流程

```
1. 从 /x/web-interface/nav 获取 wbi_img.img_url 和 wbi_img.sub_url
2. 从URL中提取图片名称作为 imgKey 和 subKey
3. 使用 buildWbiMixinKey() 构建64字符的混合密钥
4. 参数按key排序后拼接
5. 使用 MD5(queryString + mixinKey) 生成签名
6. 附加 w_rid 和 wts 参数到请求
```

### 混合密钥生成

```typescript
function buildWbiMixinKey(imgKey: string, subKey: string): string {
  const raw = imgKey + subKey;
  // 使用固定的置换表重新排列字符
  const mixinKeyEncTab = [46, 47, 18, 2, 53, 8, 23, 32, ...]; // 共64个索引
  let mixinKey = '';
  for (let i = 0; i < 32; i++) {
    mixinKey += raw[mixinKeyEncTab[i]];
  }
  return mixinKey;
}
```

---

## 二维码登录系统

> 位置: `src/api/bilibili.ts` 第2160-2395行

### Web端登录

```typescript
// 生成二维码
export async function generateQrLogin(signal?: AbortSignal): Promise<{
  url: string;
  qrcodeKey: string;
}>

// 轮询登录状态
export async function pollQrLoginStatus(qrcodeKey: string): Promise<QrLoginStatus>
// 状态类型: 'not_scanned' | 'scanned' | 'expired' | 'confirmed'

// 带URL的登录状态轮询（提取Cookie）
export async function pollQrLoginStatusWithUrl(qrcodeKey: string): Promise<{
  status: QrLoginStatus;
  confirmUrl?: string;
  cookies?: {
    SESSDATA?: string;
    bili_jct?: string;
    DedeUserID?: string;
    DedeUserID__ckMd5?: string;
    refresh_token?: string;
  };
}>
```

### TV端登录

TV端登录使用独立的应用密钥：

```typescript
const TV_APP_KEY = '4409e2ce8ffd12b8';
const TV_APP_SEC = '59b43e04ad6965f34319062b478f83dd';

// TV签名函数
function tvSign(params: Record<string, any>): string {
  const keys = Object.keys(params).sort();
  const qs = keys.map((k) => `${k}=${params[k]}`).join('&');
  return md5(qs + TV_APP_SEC);
}

// TV二维码生成
export async function generateTvQrLogin(signal?: AbortSignal): Promise<{
  url: string;
  authCode: string;
}>

// TV二维码轮询
export async function pollTvQrLoginStatus(authCode: string, signal?: AbortSignal): Promise<{
  status: QrLoginStatus;
  cookies?: {...};
  sso?: string[];
}>
```

### 登录流程（LoginScreen.tsx）

1. 调用 `generateQrLogin()` 获取URL和key
2. 通过WebView向HTML发送 `{type: 'set_qr', url}`
3. JS渲染二维码（优先本地生成，降级到API）
4. 启动轮询 `pollQrLoginStatusWithUrl(key)`
5. 登录成功后保存Cookie到AsyncStorage
6. 触发 `auth/refresh` 事件刷新AuthContext

---

## 登录状态管理

### 检查登录状态

> 位置: `src/api/bilibili.ts` 第2876-2967行

```typescript
export async function checkLogin(): Promise<{
  isLogin: boolean;
  uname?: string;
  mid?: number;
  face?: string;
  vipStatus?: number;
  vipType?: number;
  vipLabel?: string;
}>

export async function fetchUserNav(): Promise<{
  data: NavData;
  mixinKey: string;
  imgKey: string;
  subKey: string;
}>

export async function logout(csrf: string): Promise<boolean>
```

### NavData结构

```typescript
export interface NavData {
  isLogin?: boolean;
  uname?: string;
  mid?: number;
  face?: string;
  email_verified?: number;
  mobile_verified?: number;
  money?: number;
  moral?: number;
  level_info?: NavLevelInfo;
  vip?: NavVip;
  wallet?: NavWallet;
  wbi_img?: { img_url?: string; sub_url?: string };
}
```

### React Context（AuthContext.tsx）

```typescript
interface AuthInfo {
  isLogin: boolean;
  uname?: string;
  mid?: number;
  face?: string;
}

interface AuthContextValue {
  authInfo: AuthInfo | null;
  checking: boolean;
  initialized: boolean;
  refreshAuth: () => Promise<AuthInfo>;
  logout: () => Promise<void>;
  setAuthInfo: (info: AuthInfo) => void;
}
```

**事件监听**:
- `auth/logout` - 退出登录事件
- `auth/refresh` - 刷新认证事件
- `app/forceLoginState` - 强制登录状态变更事件

### 客人模式（session.ts）

```typescript
let guestMode = false;

export function setGuestMode(v: boolean): void
export function isGuestMode(): boolean
```

---

## CSRF保护

需要CSRF令牌（`bili_jct`）的操作：

| 操作 | 函数 | 说明 |
|------|------|------|
| 发送弹幕 | `sendDanmaku()` | 必须 |
| 发送评论 | `postReply()` | 必须 |
| 清空历史 | `clearHistory()` | 必须 |
| 退出登录 | `logout()` | 必须 |
| 播放上报 | `reportPlayStart()` | 可选 |
| 心跳上报 | `reportVideoHeartbeat()` | 可选 |

**CSRF获取方式**: 从Cookie中读取 `bili_jct` 字段

---

## 关键常量

```typescript
// API基础URL
const BASE_URL = 'https://api.bilibili.com';
const PASSPORT_BASE_URL = 'https://passport.bilibili.com';
const LIVE_BASE_URL = 'https://api.live.bilibili.com';

// TV应用密钥
const TV_APP_KEY = '4409e2ce8ffd12b8';
const TV_APP_SEC = '59b43e04ad6965f34319062b478f83dd';

// 缓存时间
const COOKIE_CACHE_TTL = 5000;           // 5秒
const WBI_CACHE_TTL = 6 * 60 * 60 * 1000; // 6小时
```

### 请求头模板

```typescript
const headers: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36...',
  'Referer': 'https://www.bilibili.com',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  'Origin': 'https://www.bilibili.com',
  ...(cookie ? { 'Cookie': cookie } : {}),
};
```

---

## API端点列表

### 鉴权相关

| 端点 | 用途 | 需WBI签名 | 需登录 |
|------|------|-----------|--------|
| `/x/web-interface/nav` | 获取用户导航信息+WBI密钥 | 否 | 否 |
| `/x/passport-login/web/qrcode/generate` | 生成Web二维码 | 否 | 否 |
| `/x/passport-login/web/qrcode/poll` | 轮询Web二维码状态 | 否 | 否 |
| `/x/passport-tv-login/qrcode/auth_code` | 生成TV二维码 | 否 | 否 |
| `/x/passport-tv-login/qrcode/poll` | 轮询TV二维码状态 | 否 | 否 |

### 需要WBI签名的接口

| 端点 | 用途 |
|------|------|
| `/x/web-interface/wbi/search/type` | 搜索 |
| `/x/space/wbi/arc/search` | 用户视频列表 |
| `/x/space/wbi/acc/info` | 用户空间信息 |

### 需要登录的接口

| 端点 | 用途 |
|------|------|
| `/x/v2/reply/add` | 发布评论 |
| `/x/v2/dm/post` | 发送弹幕 |
| `/x/v2/history/clear` | 清空历史 |

---

## 使用示例

### 发送需要认证的请求

```typescript
// 从保存的Cookie获取CSRF令牌
const cookieStr = await getSavedCookie();
const cookieMap = parseCookieString(cookieStr);
const csrf = cookieMap['bili_jct'];

// 发送弹幕
await sendDanmaku({
  cid: 12345,
  aid: 67890,
  msg: '弹幕内容',
  csrf,
});
```

### WBI签名请求

```typescript
// 搜索接口（自动WBI签名）
const results = await searchVideos('关键词', { page: 1 });

// 等价于内部执行：
// 1. getWbiMixinKey() 获取WBI混合密钥
// 2. 参数排序 + MD5签名
// 3. 添加 w_rid 和 wts 参数
// 4. 发送请求
```

### 手动签名

```typescript
// 获取签名参数
const { wts, w_rid } = await signWithWbi({
  keyword: '搜索词',
  page: 1,
});

// 构建请求URL
const url = `${BASE_URL}/x/web-interface/wbi/search/type?keyword=搜索词&page=1&wts=${wts}&w_rid=${w_rid}`;
```

---

## 参考资源

- [bilibili-API-collect](https://socialsisteryi.github.io/bilibili-API-collect/) - B站API文档
- [bilibili-API-collect (sessionhu分支)](https://sessionhu.github.io/bilibili-API-collect/) - 更新版API文档
- [WBI签名文档](https://socialsisteryi.github.io/bilibili-API-collect/docs/misc/sign/wbi.html)
- [登录基本信息](https://socialsisteryi.github.io/bilibili-API-collect/docs/login/login_info.html)
- [Cookie刷新机制](https://sessionhu.github.io/bilibili-API-collect/docs/login/cookie_refresh.html)
