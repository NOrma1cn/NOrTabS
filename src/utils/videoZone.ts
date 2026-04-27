/**
 * B站视频分区解析工具
 * 同时兼容新版 (video_zone_v2) 和旧版分区系统
 * 新版主分区 TID: 1001-1031, 子分区: 2001-2205
 * 旧版主分区 TID: 1-234, 子分区: 20-240
 */

// 主分区类型
export interface VideoZone {
  tid: number;
  name: string;
  code: string;
  subZones?: SubZone[];
}

// 子分区类型
export interface SubZone {
  tid: number;
  name: string;
  code: string;
  description?: string;
  urlRoute?: string;
}

// 所有主分区数据（同时包含新版和旧版 TID）
export const MAIN_ZONES: VideoZone[] = [
  // 新版主分区 (1001-1031)
  { tid: 1001, name: "影视", code: "cinephile" },
  { tid: 1002, name: "娱乐", code: "ent" },
  { tid: 1003, name: "音乐", code: "music" },
  { tid: 1004, name: "舞蹈", code: "dance" },
  { tid: 1005, name: "动画", code: "douga" },
  { tid: 1006, name: "绘画", code: "painting" },
  { tid: 1007, name: "鬼畜", code: "kichiku" },
  { tid: 1008, name: "游戏", code: "game" },
  { tid: 1009, name: "资讯", code: "information" },
  { tid: 1010, name: "知识", code: "knowledge" },
  { tid: 1011, name: "人工智能", code: "ai" },
  { tid: 1012, name: "科技数码", code: "tech" },
  { tid: 1013, name: "汽车", code: "car" },
  { tid: 1014, name: "时尚美妆", code: "fashion" },
  { tid: 1015, name: "家装房产", code: "home" },
  { tid: 1016, name: "户外潮流", code: "outdoors" },
  { tid: 1017, name: "健身", code: "gym" },
  { tid: 1018, name: "体育运动", code: "sports" },
  { tid: 1019, name: "手工", code: "handmake" },
  { tid: 1020, name: "美食", code: "food" },
  { tid: 1021, name: "小剧场", code: "shortplay" },
  { tid: 1022, name: "旅游出行", code: "travel" },
  { tid: 1023, name: "三农", code: "rural" },
  { tid: 1024, name: "动物", code: "animal" },
  { tid: 1025, name: "亲子", code: "parenting" },
  { tid: 1026, name: "健康", code: "health" },
  { tid: 1027, name: "情感", code: "emotion" },
  { tid: 1028, name: "神秘学", code: "mysticism" },
  { tid: 1029, name: "vlog", code: "vlog" },
  { tid: 1030, name: "生活兴趣", code: "life_joy" },
  { tid: 1031, name: "生活经验", code: "life_experience" },
  // 旧版主分区 (1-234) - 用于兼容 API 返回的旧 tid
  { tid: 1, name: "动画", code: "animate" },
  { tid: 3, name: "音乐", code: "music" },
  { tid: 4, name: "游戏", code: "game" },
  { tid: 5, name: "娱乐", code: "ent" },
  { tid: 11, name: "电视剧", code: "tv" },
  { tid: 13, name: "番剧", code: "anime" },
  { tid: 23, name: "电影", code: "movie" },
  { tid: 36, name: "知识", code: "knowledge" },
  { tid: 119, name: "鬼畜", code: "kichiku" },
  { tid: 129, name: "舞蹈", code: "dance" },
  { tid: 155, name: "时尚", code: "fashion" },
  { tid: 160, name: "生活", code: "life" },
  { tid: 167, name: "国创", code: "guochuang" },
  { tid: 177, name: "纪录片", code: "documentary" },
  { tid: 181, name: "影视", code: "cinephile" },
  { tid: 188, name: "科技", code: "tech" },
  { tid: 211, name: "美食", code: "food" },
  { tid: 217, name: "动物圈", code: "animal" },
  { tid: 223, name: "汽车", code: "car" },
  { tid: 234, name: "运动", code: "sports" },
];

// 所有子分区数据（按主分区组织，同时包含新版和旧版）
const SUB_ZONES: VideoZone[] = [
  // 影视 (1001)
  {
    tid: 1001,
    name: "影视",
    code: "cinephile",
    subZones: [
      { tid: 2001, name: "影视解读", code: "film_analysis" },
      { tid: 2002, name: "影视剪辑", code: "film_editing" },
      { tid: 2003, name: "影视资讯", code: "film_news" },
      { tid: 2004, name: "影视正片搬运", code: "film_upload" },
      { tid: 2005, name: "短剧短片", code: "short_drama" },
      { tid: 2006, name: "AI影视", code: "ai_film" },
      { tid: 2007, name: "影视reaction", code: "film_reaction" },
      { tid: 2008, name: "影视综合", code: "film_general" },
    ],
  },
  // 娱乐 (1002)
  {
    tid: 1002,
    name: "娱乐",
    code: "ent",
    subZones: [
      { tid: 2009, name: "娱乐评论", code: "ent_commentary" },
      { tid: 2010, name: "明星剪辑", code: "star_editing" },
      { tid: 2011, name: "娱乐饭拍&现场", code: "ent_fan拍摄" },
      { tid: 2012, name: "娱乐资讯", code: "ent_news" },
      { tid: 2013, name: "娱乐reaction", code: "ent_reaction" },
      { tid: 2014, name: "娱乐综艺正片", code: "variety_show" },
      { tid: 2015, name: "娱乐综合", code: "ent_general" },
    ],
  },
  // 音乐 (1003)
  {
    tid: 1003,
    name: "音乐",
    code: "music",
    subZones: [
      { tid: 2016, name: "原创音乐", code: "original_music" },
      { tid: 2017, name: "MV", code: "mv" },
      { tid: 2018, name: "音乐现场", code: "music_live" },
      { tid: 2019, name: "乐迷饭拍", code: "music_fancam" },
      { tid: 2020, name: "翻唱", code: "cover" },
      { tid: 2021, name: "演奏", code: "instrumental" },
      { tid: 2022, name: "VOCALOID", code: "vocaloid" },
      { tid: 2023, name: "AI音乐", code: "ai_music" },
      { tid: 2024, name: "电台·歌单", code: "radio_playlist" },
      { tid: 2025, name: "音乐教学", code: "music_tutorial" },
      { tid: 2026, name: "乐评盘点", code: "music_review" },
      { tid: 2027, name: "音乐综合", code: "music_general" },
    ],
  },
  // 舞蹈 (1004)
  {
    tid: 1004,
    name: "舞蹈",
    code: "dance",
    subZones: [
      { tid: 2028, name: "宅舞", code: "otaku_dance" },
      { tid: 2029, name: "街舞", code: "street_dance" },
      { tid: 2030, name: "颜值·网红舞", code: "viral_dance" },
      { tid: 2031, name: "明星舞蹈", code: "star_dance" },
      { tid: 2032, name: "国风舞蹈", code: "chinese_dance" },
      { tid: 2033, name: "舞蹈教学", code: "dance_tutorial" },
      { tid: 2034, name: "芭蕾舞", code: "ballet" },
      { tid: 2035, name: "wota艺", code: "wotagei" },
      { tid: 2036, name: "舞蹈综合", code: "dance_general" },
    ],
  },
  // 动画 (1005)
  {
    tid: 1005,
    name: "动画",
    code: "douga",
    subZones: [
      { tid: 2037, name: "同人动画", code: "doujin_anime" },
      { tid: 2038, name: "模玩周边", code: "figure_merch" },
      { tid: 2039, name: "cosplay", code: "cosplay" },
      { tid: 2040, name: "二次元线下", code: "acg_event" },
      { tid: 2041, name: "动漫剪辑", code: "anime_editing" },
      { tid: 2042, name: "动漫评论", code: "anime_review" },
      { tid: 2043, name: "动漫速读", code: "anime_recap" },
      { tid: 2044, name: "动漫配音", code: "anime_dubbing" },
      { tid: 2045, name: "动漫资讯", code: "anime_news" },
      { tid: 2046, name: "网文解读", code: "web_novel" },
      { tid: 2047, name: "虚拟up主", code: "vtuber" },
      { tid: 2048, name: "特摄", code: "tokusatsu" },
      { tid: 2049, name: "布袋戏", code: "puppetry" },
      { tid: 2050, name: "漫画·动态漫", code: "manga_motion_manga" },
      { tid: 2051, name: "广播剧", code: "audio_drama" },
      { tid: 2052, name: "动漫reaction", code: "anime_reaction" },
      { tid: 2053, name: "动漫教学", code: "anime_tutorial" },
      { tid: 2054, name: "二次元其他", code: "acg_other" },
    ],
  },
  // 绘画 (1006)
  {
    tid: 1006,
    name: "绘画",
    code: "painting",
    subZones: [
      { tid: 2055, name: "二次元绘画", code: "acg_painting" },
      { tid: 2056, name: "非二次元绘画", code: "realistic_painting" },
      { tid: 2057, name: "绘画学习", code: "painting_tutorial" },
      { tid: 2058, name: "绘画综合", code: "painting_general" },
    ],
  },
  // 鬼畜 (1007)
  {
    tid: 1007,
    name: "鬼畜",
    code: "kichiku",
    subZones: [
      { tid: 2059, name: "鬼畜调教", code: "kichiku_edit" },
      { tid: 2060, name: "鬼畜剧场", code: "kichiku_theater" },
      { tid: 2061, name: "人力VOCALOID", code: "human_vocaloid" },
      { tid: 2062, name: "音MAD", code: "mad" },
      { tid: 2063, name: "鬼畜综合", code: "kichiku_general" },
    ],
  },
  // 游戏 (1008)
  {
    tid: 1008,
    name: "游戏",
    code: "game",
    subZones: [
      { tid: 2064, name: "单人RPG游戏", code: "single_rpg" },
      { tid: 2065, name: "MMORPG游戏", code: "mmorpg" },
      { tid: 2066, name: "单机主机类游戏", code: "console_game" },
      { tid: 2067, name: "SLG游戏", code: "slg" },
      { tid: 2068, name: "回合制策略游戏", code: "turn_based_strategy" },
      { tid: 2069, name: "即时策略游戏", code: "rts" },
      { tid: 2070, name: "MOBA游戏", code: "moba" },
      { tid: 2071, name: "射击游戏", code: "shooter" },
      { tid: 2072, name: "体育竞速游戏", code: "sports_racing" },
      { tid: 2073, name: "动作竞技游戏", code: "action" },
      { tid: 2074, name: "音游舞游", code: "rhythm_dance" },
      { tid: 2075, name: "模拟经营游戏", code: "simulation" },
      { tid: 2076, name: "女性向游戏", code: "otome" },
      { tid: 2077, name: "休闲/小游戏", code: "casual" },
      { tid: 2078, name: "沙盒类", code: "sandbox" },
      { tid: 2079, name: "其他游戏", code: "game_other" },
    ],
  },
  // 资讯 (1009)
  {
    tid: 1009,
    name: "资讯",
    code: "information",
    subZones: [
      { tid: 2080, name: "时政资讯", code: "politics_news" },
      { tid: 2081, name: "海外资讯", code: "international_news" },
      { tid: 2082, name: "社会资讯", code: "social_news" },
      { tid: 2083, name: "综合资讯", code: "general_news" },
    ],
  },
  // 知识 (1010)
  {
    tid: 1010,
    name: "知识",
    code: "knowledge",
    subZones: [
      { tid: 2084, name: "应试教育", code: "exam_edu" },
      { tid: 2085, name: "非应试语言学习", code: "language_learning" },
      { tid: 2086, name: "大学专业知识", code: "university_knowledge" },
      { tid: 2087, name: "商业财经", code: "business_finance" },
      { tid: 2088, name: "社会观察", code: "social_observation" },
      { tid: 2089, name: "时政解读", code: "political_commentary" },
      { tid: 2090, name: "人文历史", code: "humanities_history" },
      { tid: 2091, name: "设计艺术", code: "design_art" },
      { tid: 2092, name: "心理杂谈", code: "psychology" },
      { tid: 2093, name: "职场发展", code: "career_development" },
      { tid: 2094, name: "科学科普", code: "science" },
      { tid: 2095, name: "其他知识杂谈", code: "knowledge_other" },
    ],
  },
  // 人工智能 (1011)
  {
    tid: 1011,
    name: "人工智能",
    code: "ai",
    subZones: [
      { tid: 2096, name: "AI学习", code: "ai_learning" },
      { tid: 2097, name: "AI资讯", code: "ai_news" },
      { tid: 2098, name: "AI杂谈", code: "ai_general" },
    ],
  },
  // 科技数码 (1012)
  {
    tid: 1012,
    name: "科技数码",
    code: "tech",
    subZones: [
      { tid: 2099, name: "电脑", code: "computer" },
      { tid: 2100, name: "手机", code: "mobile_phone" },
      { tid: 2101, name: "平板电脑", code: "tablet" },
      { tid: 2102, name: "摄影摄像", code: "photography" },
      { tid: 2103, name: "工程机械", code: "engineering_machinery" },
      { tid: 2104, name: "自制发明/设备", code: "diy_device" },
      { tid: 2105, name: "科技数码综合", code: "tech_general" },
    ],
  },
  // 汽车 (1013)
  {
    tid: 1013,
    name: "汽车",
    code: "car",
    subZones: [
      { tid: 2106, name: "汽车测评", code: "car_review" },
      { tid: 2107, name: "汽车文化", code: "car_culture" },
      { tid: 2108, name: "汽车生活", code: "car_life" },
      { tid: 2109, name: "汽车技术", code: "car_tech" },
      { tid: 2110, name: "汽车综合", code: "car_general" },
    ],
  },
  // 时尚美妆 (1014)
  {
    tid: 1014,
    name: "时尚美妆",
    code: "fashion",
    subZones: [
      { tid: 2111, name: "美妆", code: "makeup" },
      { tid: 2112, name: "护肤", code: "skincare" },
      { tid: 2113, name: "仿妆cos", code: "cosplay_makeup" },
      { tid: 2114, name: "鞋服穿搭", code: "fashion_wear" },
      { tid: 2115, name: "箱包配饰", code: "accessories" },
      { tid: 2116, name: "珠宝首饰", code: "jewelry" },
      { tid: 2117, name: "三坑", code: "three_pits" },
      { tid: 2118, name: "时尚解读", code: "fashion_commentary" },
      { tid: 2119, name: "时尚综合", code: "fashion_general" },
    ],
  },
  // 家装房产 (1015)
  {
    tid: 1015,
    name: "家装房产",
    code: "home",
    subZones: [
      { tid: 2120, name: "买房租房", code: "renting_buying" },
      { tid: 2121, name: "家庭装修", code: "renovation" },
      { tid: 2122, name: "家居展示", code: "home_display" },
      { tid: 2123, name: "家用电器", code: "appliances" },
    ],
  },
  // 户外潮流 (1016)
  {
    tid: 1016,
    name: "户外潮流",
    code: "outdoors",
    subZones: [
      { tid: 2124, name: "露营", code: "camping" },
      { tid: 2125, name: "徒步", code: "hiking" },
      { tid: 2126, name: "户外探秘", code: "outdoor_exploration" },
      { tid: 2127, name: "户外综合", code: "outdoors_general" },
    ],
  },
  // 健身 (1017)
  {
    tid: 1017,
    name: "健身",
    code: "gym",
    subZones: [
      { tid: 2128, name: "健身科普", code: "fitness_science" },
      { tid: 2129, name: "健身跟练教学", code: "fitness_tutorial" },
      { tid: 2130, name: "健身记录", code: "fitness_log" },
      { tid: 2131, name: "健身身材展示", code: "fitness_showcase" },
      { tid: 2132, name: "健身综合", code: "fitness_general" },
    ],
  },
  // 体育运动 (1018)
  {
    tid: 1018,
    name: "体育运动",
    code: "sports",
    subZones: [
      { tid: 2133, name: "潮流运动", code: "trendy_sports" },
      { tid: 2134, name: "足球", code: "football" },
      { tid: 2135, name: "篮球", code: "basketball" },
      { tid: 2136, name: "跑步", code: "running" },
      { tid: 2137, name: "武术", code: "martial_arts" },
      { tid: 2138, name: "格斗", code: "combat" },
      { tid: 2139, name: "羽毛球", code: "badminton" },
      { tid: 2140, name: "体育资讯", code: "sports_news" },
      { tid: 2141, name: "体育赛事", code: "sports_event" },
      { tid: 2142, name: "体育综合", code: "sports_general" },
    ],
  },
  // 手工 (1019)
  {
    tid: 1019,
    name: "手工",
    code: "handmake",
    subZones: [
      { tid: 2143, name: "文具手帐", code: "stationery_journal" },
      { tid: 2144, name: "轻手作", code: "light_craft" },
      { tid: 2145, name: "传统手工艺", code: "traditional_craft" },
      { tid: 2146, name: "解压手工", code: "stress_relief_craft" },
      { tid: 2147, name: "DIY玩具", code: "diy_toy" },
      { tid: 2148, name: "其他手工", code: "craft_other" },
    ],
  },
  // 美食 (1020)
  {
    tid: 1020,
    name: "美食",
    code: "food",
    subZones: [
      { tid: 2149, name: "美食制作", code: "cooking" },
      { tid: 2150, name: "美食探店", code: "food_exploration" },
      { tid: 2151, name: "美食测评", code: "food_review" },
      { tid: 2152, name: "美食记录", code: "food_log" },
      { tid: 2153, name: "美食综合", code: "food_general" },
    ],
  },
  // 小剧场 (1021)
  {
    tid: 1021,
    name: "小剧场",
    code: "shortplay",
    subZones: [
      { tid: 2154, name: "剧情演绎", code: "drama_performance" },
      { tid: 2155, name: "语言类小剧场", code: "comedy_sketch" },
      { tid: 2156, name: "UP主小综艺", code: "up_variety" },
      { tid: 2157, name: "街头采访", code: "street_interview" },
    ],
  },
  // 旅游出行 (1022)
  {
    tid: 1022,
    name: "旅游出行",
    code: "travel",
    subZones: [
      { tid: 2158, name: "旅游记录", code: "travel_log" },
      { tid: 2159, name: "旅游攻略", code: "travel_guide" },
      { tid: 2160, name: "城市出行", code: "city_travel" },
      { tid: 2161, name: "公共交通", code: "public_transport" },
    ],
  },
  // 三农 (1023)
  {
    tid: 1023,
    name: "三农",
    code: "rural",
    subZones: [
      { tid: 2162, name: "农村种植", code: "rural_planting" },
      { tid: 2163, name: "赶海捕鱼", code: "fishing" },
      { tid: 2164, name: "打野采摘", code: "foraging" },
      { tid: 2165, name: "农业技术", code: "agriculture" },
      { tid: 2166, name: "农村生活", code: "rural_life" },
    ],
  },
  // 动物 (1024)
  {
    tid: 1024,
    name: "动物",
    code: "animal",
    subZones: [
      { tid: 2167, name: "猫", code: "cat" },
      { tid: 2168, name: "狗", code: "dog" },
      { tid: 2169, name: "小宠异宠", code: "exotic_pet" },
      { tid: 2170, name: "野生动物·动物解说科普", code: "wildlife" },
      { tid: 2171, name: "动物综合·二创", code: "animal_general" },
    ],
  },
  // 亲子 (1025)
  {
    tid: 1025,
    name: "亲子",
    code: "parenting",
    subZones: [
      { tid: 2172, name: "孕产护理", code: "pregnancy_care" },
      { tid: 2173, name: "婴幼护理", code: "infant_care" },
      { tid: 2174, name: "儿童才艺", code: "child_talent" },
      { tid: 2175, name: "萌娃", code: "cute_child" },
      { tid: 2176, name: "亲子互动", code: "parent_child_interaction" },
      { tid: 2177, name: "亲子教育", code: "parenting_education" },
      { tid: 2178, name: "亲子综合", code: "parenting_general" },
    ],
  },
  // 健康 (1026)
  {
    tid: 1026,
    name: "健康",
    code: "health",
    subZones: [
      { tid: 2179, name: "健康科普", code: "health_science" },
      { tid: 2180, name: "养生", code: "wellness" },
      { tid: 2181, name: "两性知识", code: "sex_edu" },
      { tid: 2182, name: "心理健康", code: "mental_health" },
      { tid: 2183, name: "助眠视频·ASMR", code: "asmr" },
      { tid: 2184, name: "医疗保健综合", code: "healthcare_general" },
    ],
  },
  // 情感 (1027)
  {
    tid: 1027,
    name: "情感",
    code: "emotion",
    subZones: [
      { tid: 2185, name: "家庭关系", code: "family_relationship" },
      { tid: 2186, name: "恋爱关系", code: "romantic_relationship" },
      { tid: 2187, name: "人际关系", code: "interpersonal_relationship" },
      { tid: 2188, name: "自我成长", code: "self_growth" },
    ],
  },
  // 神秘学 (1028)
  {
    tid: 1028,
    name: "神秘学",
    code: "mysticism",
    subZones: [
      { tid: 2189, name: "塔罗占卜", code: "tarot" },
      { tid: 2190, name: "星座占星", code: "astrology" },
      { tid: 2191, name: "传统玄学", code: "traditional_metaphysics" },
      { tid: 2192, name: "疗愈成长", code: "healing" },
      { tid: 2193, name: "其他神秘学", code: "mysticism_other" },
    ],
  },
  // vlog (1029)
  {
    tid: 1029,
    name: "vlog",
    code: "vlog",
    subZones: [
      { tid: 2194, name: "中外生活vlog", code: "vlog_life" },
      { tid: 2195, name: "学生vlog", code: "student_vlog" },
      { tid: 2196, name: "职业vlog", code: "career_vlog" },
      { tid: 2197, name: "其他vlog", code: "vlog_other" },
    ],
  },
  // 生活兴趣 (1030)
  {
    tid: 1030,
    name: "生活兴趣",
    code: "life_joy",
    subZones: [
      { tid: 2198, name: "休闲玩乐", code: "leisure" },
      { tid: 2199, name: "线下演出", code: "offline_event" },
      { tid: 2200, name: "文玩文创", code: "cultural_creative" },
      { tid: 2201, name: "潮玩玩具", code: "designer_toy" },
      { tid: 2202, name: "兴趣综合", code: "hobby_general" },
    ],
  },
  // 生活经验 (1031)
  {
    tid: 1031,
    name: "生活经验",
    code: "life_experience",
    subZones: [
      { tid: 2203, name: "生活技能", code: "life_skill" },
      { tid: 2204, name: "办事流程", code: "administrative_process" },
      { tid: 2205, name: "婚嫁", code: "wedding" },
    ],
  },
  // ============ 旧版子分区 (兼容旧版 API) ============
  // 音乐区 (旧版 tid=3)
  {
    tid: 3,
    name: "音乐",
    code: "music",
    subZones: [
      { tid: 28, name: "原创音乐", code: "original" },
      { tid: 29, name: "音乐现场", code: "music_scene" },
      { tid: 30, name: "VOCALOID·UTAU", code: "vocaloid" },
      { tid: 31, name: "翻唱", code: "cover" },
      { tid: 59, name: "演奏", code: "play" },
      { tid: 130, name: "音乐综合", code: "music_zonghe" },
      { tid: 193, name: "MV", code: "mv" },
      { tid: 194, name: "电音", code: "electronic" },
    ],
  },
  // 三农区 (旧版 tid=251)
  {
    tid: 251,
    name: "三农",
    code: "rural",
    subZones: [], // 旧版没有子分区定义
  },
];

// 扁平化的所有分区数据（便于快速查找）
const ALL_ZONES_MAP: Map<number, { main: VideoZone; sub?: SubZone }> =
  new Map();

// 初始化分区映射表
function initZonesMap(): void {
  for (const mainZone of SUB_ZONES) {
    if (mainZone.subZones) {
      for (const sub of mainZone.subZones) {
        ALL_ZONES_MAP.set(sub.tid, { main: mainZone, sub });
      }
    }
    // 主分区本身也可能被查询
    ALL_ZONES_MAP.set(mainZone.tid, { main: mainZone });
  }
  // 添加没有子分区的主分区
  for (const main of MAIN_ZONES) {
    if (!ALL_ZONES_MAP.has(main.tid)) {
      ALL_ZONES_MAP.set(main.tid, { main });
    }
  }
}

initZonesMap();

/**
 * 根据 tid 获取主分区信息
 * @param tid 视频分区ID
 * @returns 主分区信息，如果不存在返回 undefined
 */
export function getMainZone(tid: number): VideoZone | undefined {
  const zone = ALL_ZONES_MAP.get(tid);
  return zone?.main;
}

/**
 * 根据 tid 获取子分区信息
 * @param tid 视频分区ID
 * @returns 子分区信息，如果不存在或本身就是主分区返回 undefined
 */
export function getSubZone(tid: number): SubZone | undefined {
  const zone = ALL_ZONES_MAP.get(tid);
  return zone?.sub;
}

/**
 * 根据 tid 获取完整的分区信息
 * @param tid 视频分区ID
 * @returns 分区信息对象，包含主分区和子分区（如果有）
 */
export function getZoneInfo(tid: number): {
  main: VideoZone;
  sub?: SubZone;
  isMainZone: boolean;
} | null {
  const zone = ALL_ZONES_MAP.get(tid);
  if (!zone) return null;
  return {
    ...zone,
    isMainZone: !zone.sub,
  };
}

/**
 * 根据 tid 获取显示名称
 * @param tid 视频分区ID
 * @returns 分区显示名称，如果是子分区返回 "主分区 - 子分区" 格式
 */
export function getZoneDisplayName(tid: number): string {
  const info = getZoneInfo(tid);
  if (!info) return "未知分区";
  if (info.sub) {
    return `${info.main.name} · ${info.sub.name}`;
  }
  return info.main.name;
}

/**
 * 获取所有主分区列表
 * @returns 主分区数组
 */
export function getAllMainZones(): VideoZone[] {
  return MAIN_ZONES;
}

/**
 * 获取指定主分区下的所有子分区
 * @param mainTid 主分区ID
 * @returns 子分区数组，如果没有子分区返回空数组
 */
export function getSubZonesByMainTid(mainTid: number): SubZone[] {
  const mainZone = SUB_ZONES.find((z) => z.tid === mainTid);
  return mainZone?.subZones || [];
}

/**
 * 检查 tid 是否为主分区
 * @param tid 视频分区ID
 * @returns 是否为主分区
 */
export function isMainZone(tid: number): boolean {
  const info = getZoneInfo(tid);
  return info?.isMainZone ?? false;
}

/**
 * 获取主分区的 tid 列表
 * @returns 主分区 tid 数组
 */
export function getMainZoneTids(): number[] {
  return MAIN_ZONES.map((z) => z.tid);
}

/**
 * 根据主分区 code 获取主分区信息
 * @param code 主分区代号
 * @returns 主分区信息，不存在返回 undefined
 */
export function getMainZoneByCode(code: string): VideoZone | undefined {
  return MAIN_ZONES.find((z) => z.code === code);
}

/**
 * 根据子分区 code 获取子分区信息
 * @param code 子分区代号
 * @returns 子分区信息及主分区信息，不存在返回 undefined
 */
export function getZoneBySubCode(
  code: string,
): { main: VideoZone; sub: SubZone } | undefined {
  for (const mainZone of SUB_ZONES) {
    const sub = mainZone.subZones?.find((s) => s.code === code);
    if (sub) {
      return { main: mainZone, sub };
    }
  }
  return undefined;
}
