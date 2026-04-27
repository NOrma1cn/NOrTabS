// 音源脚本 - 使用普通字符串避免转义问题

export const CR_SCRIPT = `/*!
 * @name 新澜音源(公益版)
 * @description 澜音插件 支持所有平台最高320k
 * @version v4.0.0
 * @author 时迁酱
 * @homepage https://source.shiqianjiang.cn
 */

// 插件信息
var pluginInfo = {
  name: "新澜音源(公益版)",
  version: "v4.0.0",
  author: "时迁酱",
  description: "澜音插件 支持所有平台最高320k",
  updateMd5: "6cd9d36abc88c641032e483b58c9ec90",
  apiKey: "",
  type:'cr'
};

// 支持的音源配置
var sources = {
  kw: {
    name: "酷我音乐",
    qualitys: ["128k","320k"]
  },
  mg: {
    name: "咪咕音乐",
    qualitys: ["128k","320k"]
  },
  kg: {
    name: "酷狗音乐",
    qualitys: ["128k","320k"]
  },
  tx: {
    name: "QQ音乐",
    qualitys: ["128k","320k"]
  },
  wy: {
    name: "网易云音乐",
    qualitys: ["128k","320k"]
  }
};
// api 地址
var apiUrl = "https://source.shiqianjiang.cn";
// 获取工具函数
var request = cerumusic.request;
var NoticeCenter = cerumusic.NoticeCenter;

// 插件名格式化 修饰
function pluginName(source){
  return "[" + pluginInfo.name + " <" + sources[source].name + ">]";
}

// 获取音乐链接的主要方法
function musicUrl(source, musicInfo, quality) {
  console.log("收到解析请求", '-------------不优雅的分割线-------------');

  // 检查source是否有效
  if (!sources[source]) {
    return Promise.reject(new Error("无效的音源: " + source));
  }

  // 检查quality是否有效
  if (!sources[source].qualitys.includes(quality)) {
    return Promise.reject(new Error("无效的音质: " + quality + "，支持的音质: " + sources[source].qualitys.join(', ')));
  }

  var songId = musicInfo.hash || musicInfo.songmid || musicInfo.id;

  if (!songId) {
    return Promise.reject(new Error('音乐ID不存在'));
  }

  console.log(pluginName(source) + " 请求音乐链接: 歌曲ID: " + songId + ", 音质: " + quality);

  return request(apiUrl + "/music/url?source=" + source + "&songId=" + songId + "&quality=" + quality, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': pluginInfo.apiKey,
      'User-Agent': "CeruMusic-Plugin/" + pluginInfo.version
    },
    timeout: 15000
  }).then(function(result) {
    console.info(pluginName(source) + " 请求响应数据:", result.body);
    console.log(pluginName(source) + " 请求结束，响应状态码: " + result.statusCode);

    if (result.statusCode === 200 && result.body && result.body.code === 200) {
      if (result.body.url) {
        console.log(pluginName(source) + " 获取音乐链接成功: " + songId + ", 音质: " + quality + ", 链接: " + result.body.url);
        return result.body.url;
      } else {
        throw new Error('返回数据中没有音乐链接');
      }
    } else if (result.body && result.body.code) {
      switch (result.body.code) {
        case 403:
          NoticeCenter('error', { title: '音乐链接获取失败', content: "来源: " + pluginName(source) + ", 错误: API Key失效或鉴权失败" });
          throw new Error('API Key失效或鉴权失败');
        case 429:
          NoticeCenter('error', { title: '音乐链接获取失败', content: "来源: " + pluginName(source) + ", 错误: 请求过于频繁" });
          throw new Error('请求过于频繁，请稍后再试');
        case 500:
          throw new Error("服务器错误: " + (result.body.message || '未知错误'));
        default:
          throw new Error("API错误: " + (result.body.message || '未知错误'));
      }
    } else {
      throw new Error("HTTP请求失败: " + result.statusCode);
    }
  }).catch(function(error) {
    console.error(pluginName(source) + " 获取音乐链接失败:", error.message);
    throw error;
  });
}

// 导出插件
module.exports = {
  pluginInfo,
  sources,
  musicUrl
};
`;

export const LX_SCRIPT = `/*!
 * @name 新澜音源(公益版)
 * @description 支持所有平台320k音质
 * @version v4.0.0
 * @author 时迁酱
 */

var DEV_ENABLE = false;
var UPDATE_ENABLE = false;
var API_URL = "https://source.shiqianjiang.cn/api/music";
var API_KEY = "";
var MUSIC_QUALITY = {"kw":["128k","320k"],"mg":["128k","320k"],"kg":["128k","320k"],"tx":["128k","320k"],"wy":["128k","320k"]};

var MUSIC_SOURCE = Object.keys(MUSIC_QUALITY);
var lxApi = globalThis.lx;
var EVENT_NAMES = lxApi.EVENT_NAMES;
var request = lxApi.request;
var on = lxApi.on;
var send = lxApi.send;
var env = lxApi.env;
var version = lxApi.version;

var httpFetch = function(url, options) {
  options = options || { method: "GET" };
  return new Promise(function(resolve, reject) {
    console.log("--- start --- " + url);
    request(url, options, function(err, resp) {
      if (err) return reject(err);
      console.log("API Response: ", resp);
      resolve(resp);
    });
  });
};

var handleGetMusicUrl = function(source, musicInfo, quality) {
  var songId = musicInfo.hash || musicInfo.songmid;
  var requestUrl = API_URL + "/url?source=" + source + "&songId=" + songId + "&quality=" + quality;

  var headers = {
    "Content-Type": "application/json",
    "User-Agent": env ? "lx-music-" + env + "/" + version : "lx-music-request/" + version
  };

  if (API_KEY) {
    headers["X-API-Key"] = API_KEY;
  }

  return httpFetch(requestUrl, {
    method: "GET",
    headers: headers,
    follow_max: 5,
  }).then(function(res) {
    var body = res.body;
    if (!body || isNaN(Number(body.code))) throw new Error("unknown error");

    switch (body.code) {
      case 200:
        console.log("handleGetMusicUrl success, URL: " + body.url);
        return body.url;
      case 403:
        throw new Error("权限不足或Key失效");
      case 429:
        throw new Error("请求过速，请稍后再试");
      case 500:
        throw new Error("获取URL失败: " + (body.message || "未知错误"));
      default:
        throw new Error(body.message || "未知错误");
    }
  });
};

var musicSources = {};
MUSIC_SOURCE.forEach(function(item) {
  musicSources[item] = {
    name: item,
    type: "music",
    actions: ["musicUrl"],
    qualitys: MUSIC_QUALITY[item],
  };
});

on(EVENT_NAMES.request, function(params) {
  var action = params.action;
  var source = params.source;
  var info = params.info;

  switch (action) {
    case "musicUrl":
      console.log("Handle Action(musicUrl)");
      console.log("source", source);
      console.log("quality", info.type);
      console.log("musicInfo", info.musicInfo);
      return handleGetMusicUrl(source, info.musicInfo, info.type);
    default:
      console.error("action(" + action + ") not support");
      return Promise.reject("action not support");
  }
});

send(EVENT_NAMES.inited, {
  status: true,
  openDevTools: DEV_ENABLE,
  sources: musicSources,
});
`;
