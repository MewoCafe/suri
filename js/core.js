// 纯逻辑：不碰界面，页面、后台通知和测试共用
const p2 = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diff = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5); // b - a
export const wd = s => toDate(s).getDay() || 7; // 周一 = 1 … 周日 = 7
export const monday = s => addDays(s, 1 - wd(s));
// 一天可以从凌晨几点算起，给晚睡的人用
export const dayOf = (s, now) => ymd(new Date(now - (s.set.start || 0) * 36e5));
const num = v => Math.round(v * 100) / 100;

export const MOODS = ['平静', '雀跃', '犯困', '柔软', '发呆', '想散步', '有点黏人', '清醒', '慢吞吞', '想听歌', '小得意', '微微低落', '期待', '懒洋洋', '专注', '想晒太阳'];
export const fresh = () => ({
  v: 1, ready: false, demo: false, settled: '', bal: 0, streak: 0, best: 0,
  set: { name: '小纸条', start: 0, perfect: 5, lock: true, moods: [...MOODS] },
  tasks: [], done: {}, rest: {}, hist: {}, log: [], rewards: [], forfeits: [], fines: [],
  meals: {}, recipes: [], foods: [], items: [], notes: [], buy: [], cards: [], comments: [], mood: [], push: null, backupAt: '',
});

/* ---------- 每周必做 ---------- */
export const tasksOn = (s, day) => s.tasks.filter(t => t.from <= day && (!t.until || day < t.until) && (t.date ? t.date === day : t.days.includes(wd(day))))
  .sort((a, b) => order(s, a) - order(s, b));
// 日程页看的是“每周安排”：本周那天已经过去、下周才开始的事也要列出来
export const planOn = (s, day, today) => s.tasks.filter(t => t.date ? t.date === day && (!t.until || day < t.until) : t.days.includes(wd(day)) && (!t.until || today < t.until || (t.from <= day && day < t.until)))
  .sort((a, b) => order(s, a) - order(s, b));
export const laterOnce = (s, today) => s.tasks.filter(t => t.date && !t.until && t.date > addDays(monday(today), 6)).sort((a, b) => a.date < b.date ? -1 : 1);
const mins = t => t ? +t.slice(0, 2) * 60 + +t.slice(3) : 0;
const order = (s, t) => t.time ? (mins(t.time) - (s.set.start || 0) * 60 + 1440) % 1440 : 9999;
export const isDone = (s, day, id) => !!s.done[day]?.[id];
export function points(s, n, why, at = Date.now()) {
  const real = Math.max(-s.bal, n); s.bal += real; // 积分最低到 0，不会欠债
  s.log.unshift({ at, n: real, why }); s.log.length = Math.min(s.log.length, 200); return real;
}
export function complete(s, day, id, now) {
  const t = s.tasks.find(x => x.id === id); if (!t || isDone(s, day, id)) return null;
  const used = matchItems(s, t.title).map(i => [i.id, consume(s, i.id, i.per, now)]).filter(u => u[1] > 0);
  (s.done[day] ||= {})[id] = { at: now, pts: t.pts, used }; points(s, t.pts, t.title, now); return used;
}
export function uncomplete(s, day, id, now) {
  const r = s.done[day]?.[id]; if (!r) return; giveBack(s, r.used, r.at); points(s, -r.pts, '取消：' + (s.tasks.find(t => t.id === id)?.title || ''), now); delete s.done[day][id];
}
export function progress(s, day) { const l = tasksOn(s, day); return { total: l.length, done: l.filter(t => isDone(s, day, t.id)).length }; }
export const streakNow = (s, today) => { const p = progress(s, today); return s.streak + (!s.rest[today] && p.total && p.done === p.total ? 1 : 0); };

// 过了一天才结算：做完有加分，漏掉扣分并抽罚单。很久没打开时最多追究最近 3 天。
export function settle(s, today, uid, now, rnd = Math.random) {
  if (!s.settled || s.settled >= today) { s.settled ||= addDays(today, -1); return []; }
  const out = [];
  for (let d = addDays(s.settled, 1); d < today; d = addDays(d, 1)) {
    const l = tasksOn(s, d), miss = l.filter(t => !isDone(s, d, t.id)), rest = !!s.rest[d];
    s.hist[d] = { t: l.length, d: l.length - miss.length, r: rest };
    if (rest || !l.length) continue;
    if (!miss.length) {
      s.streak++; s.best = Math.max(s.best, s.streak); if (s.set.perfect) points(s, s.set.perfect, '全部完成', now);
      if (s.streak % 7 === 0) points(s, 20, `连续 ${s.streak} 天`, now);
      out.push({ day: d, ok: true }); continue;
    }
    s.streak = 0; if (diff(d, today) > 3) continue;
    const lost = -points(s, -miss.reduce((a, t) => a + t.fine, 0), `漏了 ${miss.length} 件`, now);
    const f = s.forfeits.length ? s.forfeits[Math.floor(rnd() * s.forfeits.length)].name : '';
    if (f) s.fines.unshift({ id: uid(), day: d, name: f, missed: miss.map(t => t.title), done: false });
    out.push({ day: d, ok: false, n: miss.length, lost, fine: f });
  }
  s.settled = addDays(today, -1);
  const old = addDays(today, -120); for (const k of ['done', 'rest', 'hist']) for (const d in s[k]) if (d < old) delete s[k][d];
  return out;
}
export const openFines = s => s.fines.filter(f => !f.done);

/* ---------- 用品 ---------- */
export const keysOf = i => String(i.keys || '').split(/[,，、\s]+/).filter(Boolean);
export const matchItems = (s, text) => s.items.filter(i => keysOf(i).some(k => text.includes(k)));
export function consume(s, id, n, now) {
  const i = s.items.find(x => x.id === id); if (!i) return 0; const real = num(Math.min(i.qty, n)); if (real <= 0) return 0;
  i.qty = num(i.qty - real); i.log.push({ at: now, n: real }); if (i.log.length > 60) i.log.shift(); return real;
}
export function giveBack(s, used, at) { for (const [id, n] of used || []) { const i = s.items.find(x => x.id === id); if (!i) continue; i.qty = num(i.qty + n); const k = i.log.findIndex(l => l.at === at && l.n === n); if (k >= 0) i.log.splice(k, 1); } }
export const isLow = i => i.qty <= i.low;
export function daysLeft(i, now) { // 用过 3 次、跨了至少 3 天才估算
  if (i.log.length < 3) return null; const span = (now - i.log[0].at) / 864e5; if (span < 3) return null;
  return Math.floor(i.qty / (i.log.reduce((a, l) => a + l.n, 0) / span));
}

/* ---------- 食物与食谱 ---------- */
// 天数取 foodsafety.gov 冷藏表里偏保守的一端：[名称, 匹配词, 冷藏天数, 冷冻天数]
export const KEEP = [
  ['肉馅', /肉馅|肉末|绞肉/, 2, 90], ['鸡鸭肉', /鸡胸|鸡腿|鸡翅|鸡肉|鸭肉|鸭腿|整鸡/, 2, 270], ['熟鸡蛋', /熟鸡蛋|煮鸡蛋|水煮蛋|茶叶蛋/, 7, 0], ['带壳鸡蛋', /蛋$/, 21, 0],
  ['剩菜熟食', /剩|熟|米饭|炖|红烧/, 3, 60], ['虾', /虾/, 3, 180], ['三文鱼等肥鱼', /三文鱼|金枪鱼|鲭鱼/, 2, 60], ['鳕鱼等瘦鱼', /鳕鱼|龙利鱼|巴沙鱼|鱼/, 2, 180], ['整块猪牛羊', /牛排|牛肉|猪肉|羊肉|排骨|里脊|五花/, 3, 120],
];
export function suggestDays(name, place) { if (place === '常温') return null; const k = KEEP.find(k => k[1].test(name)); const n = k?.[place === '冷冻' ? 3 : 2]; return n ? { kind: k[0], n } : null; }
export const left = (f, today) => diff(today, f.exp);
export const has = (s, ing) => s.foods.some(f => f.name.includes(ing) || ing.includes(f.name));
export const dishes = text => String(text || '').split(/[,，、\n+＋]+/).map(x => x.trim()).filter(Boolean);
export function missing(s, days = [1, 2, 3, 4, 5, 6, 7]) { // 这周的菜还缺什么
  const need = new Set(); for (const d of days) for (const m of Object.values(s.meals[d] || {})) for (const n of dishes(m)) for (const i of s.recipes.find(r => r.name === n)?.ings || []) if (!has(s, i) && !s.buy.some(b => b.name === i)) need.add(i);
  return [...need];
}

/* ---------- 字卡与心情 ---------- */
export function parseCards(text) { // JSON 或一行一句
  let a; const t = text.replace(/^\uFEFF/, '').trim();
  if (/^[[{]/.test(t)) {
    const walk = v => typeof v === 'string' ? v.split(/\r?\n/) : Array.isArray(v) ? v.flatMap(walk) : v && typeof v === 'object' ? walk(v.text ?? v.content ?? v.line ?? v.句子 ?? Object.values(v).filter(x => typeof x === 'object' || typeof x === 'string')) : [];
    a = walk(JSON.parse(t));
  } else a = t.split(/\r?\n/);
  return [...new Set(a.map(x => x.trim().slice(0, 200)).filter(Boolean))];
}
export function speak(cards, rnd = Math.random) { // 随机 2~4 句，用标点接成一条评论
  if (!cards.length) return ''; const pool = [...cards], n = Math.min(pool.length, 2 + Math.floor(rnd() * 3)), pick = a => a[Math.floor(rnd() * a.length)]; let out = '';
  for (let i = 0; i < n; i++) {
    const line = pool.splice(Math.floor(rnd() * pool.length), 1)[0].replace(/[，。,.;；、~～…\s]+$/, ''); if (!line) continue;
    out += line + (/[！？!?♡♪）)]$/.test(line) ? (i < n - 1 ? ' ' : '') : i < n - 1 ? pick(['，', '，', '。', '……', '～']) : pick(['。', '～', '……', '！']));
  }
  return out.trim();
}
// 心情按时间段推进并存下来：离开期间照样会变，刷新页面不会变
export function advanceMood(s, now, rnd = Math.random) {
  const pool = s.set.moods.length ? s.set.moods : MOODS; let last = s.mood.at(-1), n = 0;
  if (last && last.until <= now && now - last.until > 1728e5) last = { until: now - 864e5, name: last.name };
  while (!last || last.until <= now) {
    const at = last ? last.until : now, opts = pool.filter(m => m !== last?.name), src = opts.length ? opts : pool;
    last = { at, until: at + Math.round((90 + rnd() * 210) * 6e4), name: src[Math.floor(rnd() * src.length)], text: speak(s.cards, rnd) }; s.mood.push(last); n++;
  }
  if (s.mood.length > 40) s.mood.splice(0, s.mood.length - 40); return n;
}

/* ---------- 提醒 ---------- */
// 凌晨的任务如果算在前一天，真正响铃的星期要往后挪一天
const late = (s, t) => mins(t.time) < (s.set.start || 0) * 60;
const active = (s, today) => s.tasks.filter(t => t.remind && t.time && (!t.until || t.until > today) && (!t.date || t.date >= today));
export function slots(s, today) {
  const m = new Map(), once = [];
  for (const t of active(s, today)) { const k = late(s, t) ? 1 : 0; if (t.date) once.push({ t: t.time, on: addDays(t.date, k) }); else for (const d of t.days) { const x = (d - 1 + k) % 7 + 1; m.set(t.time, (m.get(t.time) || new Set()).add(x)); } }
  return [...[...m].map(([t, d]) => ({ t, d: [...d].sort() })), ...once].sort((a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : 0);
}
export function dueNow(s, now) { // 最近 3 小时内到点、还没做的
  const day = dayOf(s, now), d = new Date(now), cur = (d.getHours() * 60 + d.getMinutes() - (s.set.start || 0) * 60 + 1440) % 1440;
  return s.rest[day] ? [] : tasksOn(s, day).filter(t => t.remind && t.time && !isDone(s, day, t.id) && order(s, t) <= cur && cur - order(s, t) < 180);
}
export function toICS(s, today, stamp) {
  const enc = new TextEncoder(), txt = v => v.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const fold = l => { let out = '', n = 0; for (const c of l) { const b = enc.encode(c).length; if (n + b > 73) { out += '\r\n '; n = 1; } out += c; n += b; } return out; };
  const D = ['', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//suri//rike//ZH', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:日课'];
  for (const t of active(s, today)) {
    const k = late(s, t) ? 1 : 0, days = t.date ? [] : t.days.map(d => (d - 1 + k) % 7 + 1).sort(); let d = t.date ? addDays(t.date, k) : today; if (!t.date) { if (!days.length) continue; while (!days.includes(wd(d))) d = addDays(d, 1); }
    L.push('BEGIN:VEVENT', `UID:${t.id}@suri`, `DTSTAMP:${stamp}`, `DTSTART:${d.replaceAll('-', '')}T${t.time.replace(':', '')}00`, 'DURATION:PT15M', ...(t.date ? [] : [`RRULE:FREQ=WEEKLY;BYDAY=${days.map(x => D[x]).join()}`]), `SUMMARY:${txt(t.title)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${txt(t.title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  return [...L, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}

/* ---------- 余白 ---------- */
export function spent(y, today) { // 只读：从记账本算今天和本月支出，换算到本位币
  if (!y?.ready) return null; const cur = Object.fromEntries(y.accounts.map(a => [a.id, a.cur])); let day = 0, month = 0;
  for (const t of y.txs) if (t.type === 'out' && t.date.slice(0, 7) === today.slice(0, 7) && t.date <= today) { const c = cur[t.acc] || y.base, v = Math.round(t.amt * (c === y.base ? 1 : y.rates[c] || 0)); month += v; if (t.date === today) day += v; }
  return { day, month, cur: y.base, hide: !!y.hide, budget: y.budget?.total || 0 };
}

/* ---------- 备份 ---------- */
export function normalize(x) {
  if (!x || typeof x !== 'object' || x.v !== 1 || !Array.isArray(x.tasks) || !x.set) throw Error('这不是素日的备份文件');
  const f = fresh(), str = (v, n = 200) => String(v ?? '').slice(0, n), n = (v, d = 0) => Number.isFinite(+v) ? +v : d, day = v => /^\d{4}-\d\d-\d\d$/.test(v) ? v : '', tm = v => /^\d\d:\d\d$/.test(v) ? v : '';
  const arr = (k, fn) => (Array.isArray(x[k]) ? x[k] : []).filter(Boolean).map(fn), obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, strs = v => (Array.isArray(v) ? v : []).map(c => str(c)).filter(Boolean), used = u => (Array.isArray(u) ? u : []).map(a => [str(a?.[0]), n(a?.[1])]);
  const dated = (v, fn) => Object.fromEntries(Object.entries(obj(v)).filter(([k]) => day(k)).map(([k, e]) => [k, fn(e)]));
  return { ...f, ready: true, demo: !!x.demo, settled: day(x.settled), bal: Math.max(0, n(x.bal)), streak: n(x.streak), best: n(x.best), backupAt: day(x.backupAt),
    set: { name: str(x.set.name, 20) || f.set.name, start: Math.min(6, Math.max(0, Math.floor(n(x.set.start)))), perfect: Math.max(0, n(x.set.perfect, 5)), lock: x.set.lock !== false, moods: strs(x.set.moods) },
    tasks: arr('tasks', t => ({ id: str(t.id), title: str(t.title), days: (Array.isArray(t.days) ? t.days : []).map(Number).filter(d => d >= 1 && d <= 7), date: day(t.date), time: tm(t.time), remind: !!t.remind, pts: Math.max(0, n(t.pts)), fine: Math.max(0, n(t.fine)), from: day(t.from) || '2000-01-01', until: day(t.until) })),
    done: dated(x.done, e => Object.fromEntries(Object.entries(obj(e)).map(([k, r]) => [k, { at: n(r?.at), pts: n(r?.pts), used: used(r?.used) }]))), rest: dated(x.rest, Boolean), hist: dated(x.hist, h => ({ t: n(h?.t), d: n(h?.d), r: !!h?.r })),
    log: arr('log', l => ({ at: n(l.at), n: n(l.n), why: str(l.why) })), rewards: arr('rewards', r => ({ id: str(r.id), name: str(r.name), cost: Math.max(1, n(r.cost, 1)) })), forfeits: arr('forfeits', r => ({ id: str(r.id), name: str(r.name) })),
    fines: arr('fines', r => ({ id: str(r.id), day: day(r.day) || '2000-01-01', name: str(r.name), missed: strs(r.missed), done: !!r.done })),
    meals: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(d => [d, Object.fromEntries(['b', 'l', 'd', 's'].map(k => [k, str(obj(x.meals)[d]?.[k])]))])),
    recipes: arr('recipes', r => ({ id: str(r.id), name: str(r.name), ings: strs(r.ings), steps: str(r.steps, 4000) })),
    foods: arr('foods', r => ({ id: str(r.id), name: str(r.name), qty: str(r.qty, 40), place: ['冷藏', '冷冻', '常温'].includes(r.place) ? r.place : '冷藏', bought: day(r.bought) || '2000-01-01', exp: day(r.exp) || '2000-01-01' })),
    items: arr('items', i => ({ id: str(i.id), name: str(i.name), qty: Math.max(0, n(i.qty)), unit: str(i.unit, 10), per: Math.max(0, n(i.per, 1)), low: Math.max(0, n(i.low)), keys: str(i.keys), log: (Array.isArray(i.log) ? i.log : []).map(l => ({ at: n(l?.at), n: n(l?.n) })) })),
    notes: arr('notes', o => ({ id: str(o.id), at: n(o.at), text: str(o.text, 1000), used: o.used ? used(o.used) : null, usedAt: n(o.usedAt) })), buy: arr('buy', b => ({ id: str(b.id), name: str(b.name) })),
    cards: strs(x.cards), comments: arr('comments', c => ({ at: n(c.at), why: str(c.why), text: str(c.text, 1000) })), mood: arr('mood', m => ({ at: n(m.at), until: n(m.until), name: str(m.name), text: str(m.text, 1000) })),
  };
}

export function sample(today, uid, now) {
  const s = fresh(), t = (title, days, time, pts, fine = 2, remind = !!time) => s.tasks.push({ id: uid(), title, days, date: '', time, remind, pts, fine, from: today, until: '' }), all = [1, 2, 3, 4, 5, 6, 7];
  Object.assign(s, { ready: true, demo: true, settled: addDays(today, -1), bal: 24 });
  t('喝一杯温水', all, '08:00', 1, 1); t('洗脸护肤', all, '22:30', 2, 1); t('洗衣服', [1, 4, 7], '19:30', 3); t('换床单', [6], '10:00', 4); t('倒垃圾', [2, 5, 7], '20:00', 2); t('运动 30 分钟', [1, 3, 5], '18:30', 5, 3); t('擦桌子和灶台', [2, 6], '', 3); t('整理冰箱', [7], '15:00', 3); t('给植物浇水', [3, 7], '09:00', 2);
  const it = (name, qty, unit, per, low, keys) => s.items.push({ id: uid(), name, qty, unit, per, low, keys, log: [] });
  it('洗衣凝珠', 18, '颗', 2, 6, '洗衣服'); it('垃圾袋', 4, '个', 1, 5, '倒垃圾'); it('卸妆棉', 60, '片', 2, 10, '卸妆，洗脸'); it('猫砂', 6, '公斤', .5, 1, '铲屎');
  const fd = (name, qty, place, a, n) => s.foods.push({ id: uid(), name, qty, place, bought: addDays(today, -a), exp: addDays(today, n) });
  fd('鸡胸肉', '2 块', '冷藏', 1, 1); fd('鸡蛋', '8 个', '冷藏', 5, 16); fd('虾仁', '一袋', '冷冻', 10, 170);
  const rc = (name, ings, steps) => s.recipes.push({ id: uid(), name, ings, steps });
  rc('番茄炒蛋', ['番茄', '鸡蛋'], '蛋先炒到半凝固盛出\n番茄炒出汁，倒回鸡蛋，加盐'); rc('虾仁滑蛋', ['虾仁', '鸡蛋'], '虾仁煎到变色\n倒入蛋液，小火推匀，完全凝固后出锅'); rc('香煎鸡胸', ['鸡胸肉', '黑胡椒'], '鸡胸片薄，抹盐和黑胡椒\n中火两面煎熟，中心不再发粉');
  const M = [['燕麦牛奶', '香煎鸡胸', '番茄炒蛋'], ['吐司', '番茄炒蛋', '青菜面'], ['燕麦牛奶', '虾仁滑蛋', '香煎鸡胸'], ['玉米', '青菜面', '番茄炒蛋'], ['吐司', '香煎鸡胸', '虾仁滑蛋'], ['馄饨', '番茄炒蛋', '火锅'], ['煎饺', '虾仁滑蛋', '粥']];
  M.forEach(([b, l, d], i) => s.meals[i + 1] = { b, l, d, s: '' });
  s.buy.push({ id: uid(), name: '牛奶' }); [['看一集剧', 10], ['买一杯奶茶', 25], ['一件想要的小东西', 120]].forEach(([name, cost]) => s.rewards.push({ id: uid(), name, cost }));
  ['出门走 2000 步', '睡前半小时不看手机', '把水槽擦亮'].forEach(name => s.forfeits.push({ id: uid(), name }));
  s.cards = ['我看见你做完了', '今天也有好好生活', '慢一点也没关系', '先夸你一句', '房间好像亮了一点', '这件事交给你果然放心', '记得喝水', '风把窗帘吹起来了', '晚一点再担心别的', '你比昨天轻盈', '给你留了一颗糖', '不许偷偷熬夜哦'];
  return s;
}
