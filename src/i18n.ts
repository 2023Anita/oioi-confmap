export type Lang = 'zh' | 'en' | 'ja';
export const LANGS: Lang[] = ['zh', 'en', 'ja'];

const S = {
  map: { zh: '地图', en: 'Map', ja: 'マップ' },
  timeline: { zh: '时间轴', en: 'Timeline', ja: 'タイムライン' },
  saved: { zh: '我的会议', en: 'Saved', ja: '保存済み' },
  calendar: { zh: '日历', en: 'Calendar', ja: 'カレンダー' },
  settings: { zh: '设置', en: 'Settings', ja: '設定' },
  globe: { zh: '地球', en: 'Globe', ja: '地球儀' },
  flat: { zh: '平面', en: 'Flat', ja: '平面' },
  search: { zh: '搜索会议、城市、国家…', en: 'Search conferences, cities, countries…', ja: '学会・都市・国を検索…' },
  filters: { zh: '筛选', en: 'Filters', ja: 'フィルター' },
  all: { zh: '全部', en: 'All', ja: 'すべて' },
  range: { zh: '时间', en: 'When', ja: '期間' },
  r_upcoming: { zh: '未结束', en: 'Upcoming', ja: '開催予定' },
  r_3m: { zh: '3 个月内', en: 'Next 3 mo', ja: '3か月以内' },
  r_6m: { zh: '6 个月内', en: 'Next 6 mo', ja: '6か月以内' },
  r_12m: { zh: '12 个月内', en: 'Next 12 mo', ja: '12か月以内' },
  r_all: { zh: '含已结束', en: 'Incl. past', ja: '終了分も' },
  format: { zh: '形式', en: 'Format', ja: '形式' },
  in_person: { zh: '线下', en: 'In person', ja: '現地' },
  hybrid: { zh: '线上线下', en: 'Hybrid', ja: 'ハイブリッド' },
  virtual: { zh: '线上', en: 'Virtual', ja: 'オンライン' },
  country: { zh: '国家/地区', en: 'Country', ja: '国・地域' },
  any_country: { zh: '所有国家/地区', en: 'All countries', ja: 'すべての国・地域' },
  open_only: { zh: '只看仍可投稿', en: 'Deadline still open', ja: '締切前のみ' },
  sort: { zh: '排序', en: 'Sort', ja: '並び順' },
  by_deadline: { zh: '按截止', en: 'Deadline', ja: '締切順' },
  by_start: { zh: '按会期', en: 'Start date', ja: '開催日順' },
  rank: { zh: '分级', en: 'Rank', ja: 'ランク' },
  tier: { zh: '级别', en: 'Tier', ja: 'ティア' },
  tier1: { zh: '旗舰', en: 'Flagship', ja: '旗艦' },
  tier2: { zh: '重要', en: 'Major', ja: '主要' },
  countries: { zh: '国家/地区', en: 'Countries', ja: '国・地域' },
  conferences: { zh: '场会议', en: 'conferences', ja: '件' },
  results: { zh: '{n} 场会议', en: '{n} conferences', ja: '{n} 件の学会' },
  no_results: { zh: '没有符合条件的会议', en: 'No conferences match', ja: '該当する学会はありません' },
  reset: { zh: '清除筛选', en: 'Reset filters', ja: 'リセット' },
  next_deadline: { zh: '下一个截止', en: 'Next deadline', ja: '次の締切' },
  days_to: { zh: '天后截止：{t}', en: 'days to {t} deadline', ja: '日後 {t} 締切' },
  days: { zh: '天', en: 'days', ja: '日' },
  closed: { zh: '已截止', en: 'Closed', ja: '締切済み' },
  no_deadline: { zh: '截止时间待公布', en: 'Deadline TBA', ja: '締切未発表' },
  days_to_open: { zh: '天后开幕', en: 'days to opening', ja: '日後に開幕' },
  ended: { zh: '已结束', en: 'Ended', ja: '終了' },
  ongoing: { zh: '进行中', en: 'Happening now', ja: '開催中' },
  starts_in: { zh: '{n} 天后开幕', en: 'starts in {n} d', ja: '{n} 日後開幕' },
  deadlines: { zh: '截止时间', en: 'Deadlines', ja: '締切' },
  your_time: { zh: '你的时间', en: 'your time', ja: '現地時刻' },
  tz_unknown: { zh: '主办方未写时区，按最早可能时刻倒计时', en: 'Time zone not stated — counting down to the earliest possible moment', ja: 'タイムゾーン未記載：最も早い時刻で計算' },
  dl_abstract: { zh: '摘要', en: 'Abstract', ja: '抄録' },
  dl_paper: { zh: '全文', en: 'Paper', ja: '論文' },
  dl_late_breaking: { zh: '最新进展摘要', en: 'Late-breaking', ja: 'レイトブレイキング' },
  dl_early_bird_registration: { zh: '早鸟注册', en: 'Early-bird registration', ja: '早期登録' },
  dl_registration: { zh: '注册', en: 'Registration', ja: '参加登録' },
  dates: { zh: '会期', en: 'Dates', ja: '会期' },
  venue: { zh: '地点', en: 'Venue', ja: '会場' },
  organizer: { zh: '主办', en: 'Organizer', ja: '主催' },
  cme: { zh: '继续教育学分', en: 'CME credits', ja: '単位' },
  official: { zh: '官网', en: 'Website', ja: '公式サイト' },
  source: { zh: '信息来源', en: 'Source', ja: '出典' },
  checked: { zh: '核对于', en: 'Checked', ja: '確認日' },
  confidence_medium: { zh: '部分信息来自间接来源，请以官网为准', en: 'Partly from an indirect source — confirm on the official site', ja: '一部は間接情報です。公式サイトで確認してください' },
  save: { zh: '收藏', en: 'Save', ja: '保存' },
  unsave: { zh: '已收藏', en: 'Saved', ja: '保存済み' },
  add_cal: { zh: '加入日历', en: 'Add to calendar', ja: 'カレンダーに追加' },
  share: { zh: '分享', en: 'Share', ja: '共有' },
  copied: { zh: '链接已复制', en: 'Link copied', ja: 'リンクをコピーしました' },
  close: { zh: '关闭', en: 'Close', ja: '閉じる' },
  saved_empty: { zh: '还没有收藏的会议。在卡片上点“收藏”，会议和倒计时会出现在这里（只保存在本机浏览器）。', en: 'Nothing saved yet. Tap “Save” on a conference card; saved items stay in this browser only.', ja: 'まだ保存がありません。カードの「保存」を押すとここに表示されます（このブラウザのみに保存）。' },
  saved_ics: { zh: '下载收藏的日历 (.ics)', en: 'Download saved as .ics', ja: '保存分を .ics でダウンロード' },
  subscribe: { zh: '订阅学科日历', en: 'Subscribe to discipline calendar', ja: '分野カレンダーを購読' },
  subscribe_hint: { zh: '订阅链接会自动更新：复制后在 Apple/Google/Outlook 日历里“通过 URL 添加”。', en: 'Feeds update automatically: add the URL in Apple / Google / Outlook calendar (“From URL”).', ja: 'URL で購読すると自動更新されます（Apple / Google / Outlook）。' },
  remove: { zh: '移除', en: 'Remove', ja: '削除' },
  theme_dark: { zh: '深色', en: 'Dark', ja: 'ダーク' },
  theme_light: { zh: '浅色', en: 'Light', ja: 'ライト' },
  simple: { zh: '简洁模式', en: 'Simple mode', ja: 'シンプル' },
  effects: { zh: '全息特效', en: 'Hologram effects', ja: 'ホログラム効果' },
  language: { zh: '语言', en: 'Language', ja: '言語' },
  theme: { zh: '主题', en: 'Theme', ja: 'テーマ' },
  projection: { zh: '投影', en: 'Projection', ja: '投影' },
  data_sources: { zh: '数据来源', en: 'Data', ja: 'データ' },
  report: { zh: '报错', en: 'Report an error', ja: '誤りを報告' },
  footer_note: { zh: '会议信息以官网为准。', en: 'Always confirm on the official site.', ja: '最新情報は公式サイトで確認してください。' },
  list: { zh: '列表', en: 'List', ja: 'リスト' },
  year: { zh: '年份', en: 'Year', ja: '年' },
  today: { zh: '今天', en: 'Today', ja: '今日' },
  prev: { zh: '上一个', en: 'Previous', ja: '前へ' },
  next: { zh: '下一个', en: 'Next', ja: '次へ' },
  more: { zh: '还有 {n} 项', en: '+{n} more', ja: '他 {n} 件' },
  in_city: { zh: '这里有 {n} 场会议', en: '{n} conferences here', ja: 'ここで {n} 件' },
  loading: { zh: '正在载入…', en: 'Loading…', ja: '読み込み中…' },
  offline: { zh: '离线模式：显示上次缓存的数据', en: 'Offline: showing cached data', ja: 'オフライン：キャッシュを表示' },
  webgl_off: { zh: '此设备不支持 WebGL 地图，已切换为列表。', en: 'This device cannot draw the WebGL map; showing the list.', ja: 'WebGL 非対応のためリスト表示です。' },
  updated: { zh: '数据更新于', en: 'Data updated', ja: 'データ更新' },
  tz_note: { zh: '时间均已换算为你的本地时区', en: 'Times shown in your local time zone', ja: '時刻はローカル時間で表示' },
  medium: { zh: '待核', en: 'unverified', ja: '要確認' },
  academy: { zh: 'OiOi 医学 AI 学院', en: 'OiOi MedAI Academy', ja: 'OiOi MedAI Academy' },
};

export type Key = keyof typeof S;

let lang: Lang = 'zh';
export function setLang(l: Lang) {
  lang = l;
  document.documentElement.lang = l === 'zh' ? 'zh-CN' : l;
}
export function getLang(): Lang {
  return lang;
}
export function t(k: Key, vars?: Record<string, string | number>): string {
  let s: string = (S[k] && (S[k] as Record<Lang, string>)[lang]) || (S[k] as Record<Lang, string>)?.en || k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, String(b));
  return s;
}

export function detectLang(): Lang {
  const q = new URLSearchParams(location.search).get('lang');
  if (q && (LANGS as string[]).includes(q)) return q as Lang;
  try {
    const p = JSON.parse(localStorage.getItem('confmap:prefs') || '{}');
    if (p.lang && (LANGS as string[]).includes(p.lang)) return p.lang;
  } catch { /* ignore */ }
  const n = (navigator.languages || [navigator.language]).map((x) => x.toLowerCase());
  for (const x of n) {
    if (x.startsWith('zh')) return 'zh';
    if (x.startsWith('ja')) return 'ja';
    if (x.startsWith('en')) return 'en';
  }
  return 'en';
}

const regionCache = new Map<string, Intl.DisplayNames>();
export function countryName(cc: string | null | undefined, fallback?: string | null): string {
  if (!cc) return fallback || '';
  try {
    let dn = regionCache.get(lang);
    if (!dn) {
      dn = new Intl.DisplayNames([lang === 'zh' ? 'zh-Hans' : lang], { type: 'region' });
      regionCache.set(lang, dn);
    }
    return dn.of(cc) || fallback || cc;
  } catch {
    return fallback || cc;
  }
}

export function locale(): string {
  return lang === 'zh' ? 'zh-CN' : lang === 'ja' ? 'ja-JP' : 'en-GB';
}

export function pick(names: { zh?: string | null; en?: string | null; ja?: string | null } | undefined): string {
  if (!names) return '';
  return (names[lang] || names.en || names.zh || '') as string;
}
