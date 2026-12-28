import * as C from './core.js';
import { icon, butterfly, bow, clover, wings, lace } from './art.js';
import { load, save, drop, ledger } from './store.js';

const $ = (q, r = document) => r.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const W = ['', '一', '二', '三', '四', '五', '六', '日'], EN = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MEAL = { b: '早餐', l: '午餐', d: '晚餐', s: '加餐' }, SECRET_URL = 'https://github.com/MewoCafe/suri/settings/secrets/actions/new', RUN_URL = 'https://github.com/MewoCafe/suri/actions/workflows/remind.yml';
const hm = t => new Date(t).toTimeString().slice(0, 5), md = d => `${+d.slice(5, 7)}月${+d.slice(8)}日`;
const today = () => C.dayOf(S, Date.now());
const when = t => { const d = C.dayOf(S, t), n = C.diff(d, today()); return (n === 0 ? '' : n === 1 ? '昨天 ' : md(d) + ' ') + hm(t); };
const btn = (act, label, cls = 'btn', data = '') => `<button class="${cls}" data-act="${act}" ${data}>${label}</button>`;
const id = v => `data-id="${esc(v)}"`;

let S = C.fresh(), Y = null, pics = {}, app = '', shown = '';
const ui = { tab: 'today', wd: 0, eat: 'menu' }, sheets = [];

/* ---------- 桌面 ---------- */
function money(v) { return Y.hide ? '••••' : new Intl.NumberFormat('zh-CN', { style: 'currency', currency: Y.cur, currencyDisplay: 'narrowSymbol', maximumFractionDigits: v % 100 ? 2 : 0 }).format(v / 100); }
const moodCard = () => { const m = S.mood.at(-1); return m ? `<section class="notch mood"><div class="pic">${pics.pic ? `<img src="${esc(pics.pic)}" alt="">` : bow}</div><div class="mt"><small>此刻的心情</small><h2>${esc(m.name)}</h2><p>${esc(m.text || '还没有字卡，写几句它就会说话')}</p></div>${butterfly}</section>` : ''; };
function home() {
  const n = new Date(), d = C.ymd(n), t = today(), p = C.progress(S, t), next = C.tasksOn(S, t).find(x => !C.isDone(S, t, x.id));
  return `<header class="clock"><p class="script">${EN[C.wd(d)]}</p><time>${hm(n)}</time><p>${md(d)}　星期${W[C.wd(d)]}</p></header>${moodCard()}
  <div class="wids"><button class="wid" data-act="app" data-v="day"><small>今日必做</small><b>${p.done}<i>/${p.total}</i></b><span class="ell">${S.rest[t] ? '今天休息' : next ? '接下来 ' + esc(next.title) : p.total ? '都做完了' : '今天没有安排'}</span></button>
  <button class="wid" data-act="app" data-v="yubai"><small>${Y ? '本月支出' : '记账'}</small><b class="${Y && money(Y.month).length > 8 ? 'sm' : ''}">${Y ? esc(money(Y.month)) : '余白'}</b><span class="ell">${Y ? '今天 ' + esc(money(Y.day)) : '点开建立账本'}</span></button></div>
  <div class="apps"><button data-act="app" data-v="day"><span class="ic rike">${lace}${icon('check')}${p.total > p.done && !S.rest[t] ? `<em>${p.total - p.done}</em>` : ''}</span>日课</button><button data-act="app" data-v="yubai"><span class="ic"><img src="icons/yubai.svg" alt=""></span>余白</button><button data-act="open" data-sheet="set"><span class="ic set">${icon('gear')}</span>设置</button></div>
  <div class="dock"><button data-act="quickNote">${icon('pen')}随手记</button><button data-act="pay">${icon('coin')}记一笔</button></div>`;
}
const welcome = () => `<div class="hello"><p class="script">Quiet Days</p>${wings}<h1>素日</h1><p>两个小软件住在这里：日课管每周必做的事，余白管记账。</p>${btn('demo', '先看看示例')}${btn('blank', '从空白开始', 'btn ghost')}${btn('import', '恢复备份', 'link')}</div>`;

/* ---------- 日课 ---------- */
const win = (title, body, more = '') => `<section class="window"><header><i></i><i></i><i></i><h2>${title}</h2>${more || '<span></span>'}</header>${body}</section>`;
const uses = title => C.matchItems(S, title).map(i => `<span class="tag">−${i.per}${esc(i.unit)} ${esc(i.name)}</span>`).join('');
const head = (en, sub, right = '') => `<header class="top"><div><p class="script">${en}</p><p class="sub">${sub}</p></div>${right}</header>`;
function taskRow(t, day) {
  const d = C.isDone(S, day, t.id), now = day === today(), soon = !t.date && t.from > day, miss = day < today() && !d && !S.rest[day] && !soon;
  return `<li class="task ${d ? 'done' : ''}">${now ? `<button class="tick" data-act="tick" ${id(t.id)} aria-pressed="${d}" aria-label="${d ? '取消完成' : '完成'}：${esc(t.title)}">${icon('check')}</button>` : `<span class="tick ${miss ? 'miss' : ''}" aria-label="${d ? '已完成' : miss ? '没做' : soon ? '下周开始' : '未到'}">${d ? icon('check') : miss ? icon('close') : ''}</span>`}<button class="tb" data-act="editTask" ${id(t.id)}><b>${esc(t.title)}</b><span>${soon ? '下周开始 · ' : ''}${t.time ? t.time + (t.remind ? ' 提醒' : '') : '随时'} · +${t.pts}${t.fine ? ` / 漏了 −${t.fine}` : ''}</span>${uses(t.title)}</button></li>`;
}
const weekDots = () => { const t = today(), m = C.monday(t); return `<div class="dots">${[1, 2, 3, 4, 5, 6, 7].map(i => { const d = C.addDays(m, i - 1), p = d < t && S.hist[d] ? { total: S.hist[d].t, done: S.hist[d].d } : C.progress(S, d), r = S.rest[d], v = p.total ? p.done / p.total : 0; return `<button data-act="wd" data-v="${i}" class="${d === t ? 'now' : ''}" aria-label="星期${W[i]}，${r ? '休息' : `完成 ${p.done}/${p.total}`}"><i style="--v:${v}">${r ? '休' : v === 1 ? icon('check') : ''}</i>${W[i]}</button>`; }).join('')}</div>`; };
const expiry = n => n < 0 ? `过期 ${-n} 天` : n === 0 ? '今天到期' : `剩 ${n} 天`;
const comments = n => S.comments.slice(0, n).map(c => `<li class="cm"><span class="av">${esc([...S.set.name][0])}</span><div><p>${esc(c.text)}</p><small>${esc(S.set.name)} · ${esc(c.why)} · ${when(c.at)}</small></div></li>`).join('');
function todayView() {
  const t = today(), l = C.tasksOn(S, t), p = C.progress(S, t), fines = C.openFines(S), rest = S.rest[t], start = new Date(toStart(t)).getTime(), trail = S.mood.filter(m => m.until > start);
  const alert = [...S.foods.map(f => [C.left(f, t), f]).filter(x => x[0] <= 3).sort((a, b) => a[0] - b[0]).map(([n, f]) => `<button class="line" data-act="editFood" ${id(f.id)}><span>${esc(f.name)}</span><em class="${n < 1 ? 'hot' : ''}">${expiry(n)}</em></button>`), ...S.items.filter(C.isLow).map(i => `<button class="line" data-act="restock" ${id(i.id)}><span>${esc(i.name)}</span><em>只剩 ${i.qty} ${esc(i.unit)}</em></button>`)];
  return head(EN[C.wd(t)], `${md(t)}　星期${W[C.wd(t)]}`, `<button class="rb" data-act="open" data-sheet="set" aria-label="设置">${icon('gear')}</button>`)
  + (S.demo ? `<div class="demo"><span>现在是示例内容</span>${btn('keep', '就在上面改', 'link')}${btn('blank', '清空', 'link')}</div>` : '')
  + moodCard() + (trail.length > 1 ? `<p class="trail">${trail.slice(-5).map(m => `${hm(Math.max(m.at, start))} ${esc(m.name)}`).join('<i>·</i>')}</p>` : '')
  + `<div class="nums"><div><b>${C.streakNow(S, t)}</b>连续天数</div><div><b>${S.bal}</b>积分</div><button data-act="tab" data-v="award"><b>${fines.length}</b>张罚单</button></div>`
  + win(`今日必做 ${p.done}/${p.total}`, (rest ? `<div class="empty">${wings}<p>今天休息，不扣分也不断连续。</p>${btn('rest', '取消休息', 'link')}</div>` : l.length ? `<ul>${l.map(x => taskRow(x, t)).join('')}</ul>` : `<div class="empty">${clover}<p>今天还没有安排</p>${btn('newTask', '添加一件', 'btn sm')}</div>`) + (l.length && !rest ? `<footer><span>${p.done === p.total ? `全部完成，过了今天 +${S.set.perfect} 分` : `还有 ${p.total - p.done} 件`}</span>${p.done === p.total ? '' : btn('rest', '今天请假', 'link')}</footer>` : ''))
  + `<section class="card"><h3>这一周</h3>${weekDots()}</section>` + (alert.length ? `<section class="card"><h3>留意一下</h3>${alert.join('')}</section>` : '')
  + `<section class="card"><h3>留言 ${btn('open', `字卡 ${S.cards.length} 句`, 'link', 'data-sheet="cards"')}</h3>${S.comments.length ? `<ul>${comments(4)}</ul>` : `<p class="hint">${S.cards.length ? '做完一件事，这里就会多一条留言。' : '先往字卡里写几句话，做完事情它会随机挑 2～4 句回你。'}</p>`}</section>`;
}
const toStart = d => { const x = C.toDate(d); x.setHours(S.set.start || 0, 0, 0, 0); return x; };
function weekView() {
  const t = today(), w = ui.wd || C.wd(t), d = C.addDays(C.monday(t), w - 1), l = C.planOn(S, d, t), later = C.laterOnce(S, t);
  return head(EN[w], md(d) + (d === t ? '　今天' : ''), `<button class="rb solid" data-act="newTask" aria-label="添加必做的事">${icon('plus')}</button>`)
  + `<section class="folder"><div class="tabs" role="tablist">${[1, 2, 3, 4, 5, 6, 7].map(i => `<button role="tab" aria-selected="${i === w}" aria-label="星期${W[i]}" data-act="wd" data-v="${i}">${W[i]}</button>`).join('')}</div>${l.length ? `<ul>${l.map(x => taskRow(x, d)).join('')}</ul>` : `<div class="empty">${butterfly}<p>星期${W[w]}还是空的</p>${btn('newTask', '添加一件', 'btn sm')}</div>`}<footer><span>${l.length} 件，做完共 +${l.reduce((a, x) => a + x.pts, 0)} 分</span></footer></section>`
  + (later.length ? `<section class="card"><h3>之后只做一次的</h3>${later.map(x => `<button class="line" data-act="editTask" ${id(x.id)}><span>${esc(x.title)}</span><em>${md(x.date)}</em></button>`).join('')}</section>` : '')
  + `<p class="hint c">每周按星期循环。点一件事可以修改，只有当天能打勾。</p>`;
}
const seg = (k, o) => `<div class="seg">${o.map(([v, l]) => `<button data-act="${k}" data-v="${v}" aria-pressed="${ui[k] === v}">${l}</button>`).join('')}</div>`;
function eatView() {
  const t = today(), w = C.wd(t); let h = head('Table', '食谱、储存期和采购', `<button class="rb solid" data-act="${ui.eat === 'menu' ? 'newRecipe' : ui.eat === 'food' ? 'newFood' : 'focusBuy'}" aria-label="添加">${icon('plus')}</button>`) + seg('eat', [['menu', '每周食谱'], ['food', `食物 ${S.foods.length}`], ['buy', `采购 ${S.buy.length}`]]);
  if (ui.eat === 'menu') {
    const miss = C.missing(S);
    h += `<div class="menu">${[1, 2, 3, 4, 5, 6, 7].map(d => { const m = S.meals[d] || {}; return `<button class="card day ${d === w ? 'now' : ''}" data-act="editMeal" data-id="${d}"><b>${W[d]}</b><span>${['b', 'l', 'd', 's'].filter(k => m[k]).map(k => `<i>${MEAL[k]}</i>${esc(m[k])}<br>`).join('') || '<i>还没安排</i>'}</span></button>`; }).join('')}</div>`
    + (miss.length ? `<section class="card"><h3>这周还缺 ${btn('addMissing', '加入采购', 'link')}</h3><p>${miss.map(esc).join('、')}</p></section>` : '')
    + `<section class="card"><h3>菜谱 ${btn('newRecipe', '添加', 'link')}</h3>${S.recipes.map(r => `<button class="line" data-act="editRecipe" ${id(r.id)}><span>${esc(r.name)}</span><em>${r.ings.length ? `有 ${r.ings.filter(i => C.has(S, i)).length}/${r.ings.length} 样食材` : ''}</em></button>`).join('') || '<p class="hint">把常做的菜写进来，会帮你对照家里缺什么。</p>'}</section>`;
  } else if (ui.eat === 'food') {
    const l = S.foods.map(f => [C.left(f, t), f]).sort((a, b) => a[0] - b[0]);
    h += l.length ? `<section class="card"><ul>${l.map(([n, f]) => { const span = Math.max(1, C.diff(f.bought, f.exp)); return `<li class="food"><button data-act="editFood" ${id(f.id)}><b>${esc(f.name)}</b><span>${esc([f.qty, f.place].filter(Boolean).join(' · '))}</span></button><em class="${n < 1 ? 'hot' : ''}">${expiry(n)}</em>${btn('ate', '吃完', 'mini', id(f.id))}<i class="life"><i style="width:${Math.max(0, Math.min(100, n / span * 100))}%"></i></i></li>`; }).join('')}</ul></section>` : `<div class="card empty">${bow}<p>冰箱里还没有记录</p>${btn('newFood', '放进一样', 'btn sm')}</div>`;
    h += '<p class="hint c">自动填的天数参考美国 foodsafety.gov 的冷藏表，取偏保守的一端。包装日期更早就按包装，闻着不对别吃。</p>';
  } else h += `<section class="card"><form id="buyf" class="add1"><input id="buyi" name="v" maxlength="100" placeholder="要买什么" aria-label="要买什么" autocomplete="off"><button class="btn sm">加上</button></form>${S.buy.map(b => `<div class="line"><button class="tick" data-act="bought" ${id(b.id)} aria-label="买到了 ${esc(b.name)}">${icon('check')}</button><span>${esc(b.name)}</span><button class="mini" data-act="unbuy" ${id(b.id)}>不买了</button></div>`).join('') || '<p class="hint">没有要买的东西。</p>'}</section>`;
  return h;
}
function noteRow(n) {
  const m = n.used ? [] : C.matchItems(S, n.text), nm = u => S.items.find(i => i.id === u[0]);
  return `<li class="note"><button class="nb" data-act="${m.length ? 'useNote' : 'editNote'}" ${id(n.id)}><p>${esc(n.text)}</p>${m.length ? m.map(i => `<span class="tag">点两下 −${i.per}${esc(i.unit)} ${esc(i.name)}</span>`).join('') : ''}${(n.used || []).map(u => nm(u) ? `<span class="tag ok">已扣 ${u[1]}${esc(nm(u).unit)} ${esc(nm(u).name)}</span>` : '').join('')}<small>${when(n.at)}</small></button><button class="ib" data-act="editNote" ${id(n.id)} aria-label="修改这条">${icon('more')}</button></li>`;
}
function stuffView() {
  return head('Notes', '随手记一句，顺便扣掉用品', `<button class="rb solid" data-act="newItem" aria-label="添加用品">${icon('plus')}</button>`)
  + win('记事本', `<form id="notef" class="add1"><input name="v" id="notei" maxlength="300" placeholder="今日洗衣服" aria-label="写一条记事" autocomplete="off"><button class="btn sm">记下</button></form>${S.notes.length ? `<ul>${S.notes.slice(0, 30).map(noteRow).join('')}</ul>` : '<p class="hint pad">写“洗衣服”这样的词，对应的用品会出现在下面，点两下就扣。</p>'}`)
  + `<h3 class="hh">用品</h3>` + (S.items.length ? `<div class="grid">${S.items.map(i => { const dl = C.daysLeft(i, Date.now()); return `<div class="item ${C.isLow(i) ? 'low' : ''}"><button class="ibody" data-act="useItem" ${id(i.id)} aria-label="${esc(i.name)}，剩 ${i.qty} ${esc(i.unit)}，点两下用掉 ${i.per}"><span>${esc(i.name)}</span><b>${i.qty}<i>${esc(i.unit)}</i></b><small>${i.per ? `每次 ${i.per}，还能用 ${Math.floor(i.qty / i.per + 1e-9)} 次` : ''}${dl !== null ? `<br>照现在约 ${dl} 天用完` : ''}</small></button><footer><button class="mini" data-act="restock" ${id(i.id)}>补货</button><button class="ib" data-act="editItem" ${id(i.id)} aria-label="修改 ${esc(i.name)}">${icon('more')}</button></footer></div>`; }).join('')}</div><p class="hint c">在卡片上点两下，用掉一次的量。</p>` : `<div class="card empty">${clover}<p>还没有用品</p>${btn('newItem', '添加一样', 'btn sm')}</div>`);
}
function awardView() {
  const f = C.openFines(S), lock = S.set.lock && f.length;
  return head('Reward', '做到了有糖，漏掉了要还') + `<section class="notch bal"><div><small>现在的积分</small><strong>${S.bal}</strong><p>连续 ${C.streakNow(S, today())} 天　最长 ${Math.max(S.best, C.streakNow(S, today()))} 天</p></div>${bow}</section>`
  + (f.length ? win(`罚单 ${f.length}`, `<ul>${f.map(x => `<li class="task"><button class="tick" data-act="payFine" ${id(x.id)} aria-label="完成罚单：${esc(x.name)}">${icon('check')}</button><div class="tb"><b>${esc(x.name)}</b><span>${md(x.day)}漏了 ${x.missed.map(esc).join('、')}</span></div></li>`).join('')}</ul>${lock ? '<footer><span>还完罚单才能兑换奖励</span></footer>' : ''}`) : '')
  + `<section class="card"><h3>奖励 ${btn('newReward', '添加', 'link')}</h3>${S.rewards.map(r => `<div class="line"><button class="grow" data-act="editReward" ${id(r.id)}><span>${esc(r.name)}</span><small>${r.cost} 分</small></button><button class="mini solid" data-act="redeem" ${id(r.id)} ${lock || S.bal < r.cost ? 'disabled' : ''}>${S.bal < r.cost ? `差 ${r.cost - S.bal}` : '兑换'}</button></div>`).join('') || '<p class="hint">写下想奖励自己的东西，标上需要多少分。</p>'}</section>`
  + `<section class="card"><h3>惩罚签 ${btn('newForfeit', '添加', 'link')}</h3>${S.forfeits.map(r => `<button class="line" data-act="editForfeit" ${id(r.id)}><span>${esc(r.name)}</span></button>`).join('') || '<p class="hint">漏掉的那天会从这里随机抽一张。空着就只扣分。</p>'}</section>`
  + (S.log.length ? `<section class="card"><h3>积分记录</h3>${S.log.slice(0, 15).map(l => `<div class="line flat"><span>${esc(l.why)}<small>${when(l.at)}</small></span><em>${l.n > 0 ? '+' : l.n < 0 ? '−' : ''}${Math.abs(l.n)}</em></div>`).join('')}</section>` : '');
}

/* ---------- 弹层 ---------- */
const fi = (k, l, d, o = '') => `<label class="f"><span>${l}</span><input data-f="${k}" value="${esc(d[k])}" ${o}></label>`;
const ta = (k, l, d, o = '') => `<label class="f"><span>${l}</span><textarea data-f="${k}" ${o}>${esc(d[k])}</textarea></label>`;
const sw = (k, l, d) => `<label class="f row"><span>${l}</span><input type="checkbox" role="switch" data-f="${k}" ${d[k] ? 'checked' : ''}></label>`;
const NUM = 'type="text" inputmode="decimal" maxlength="9"', foot = (act, d, del) => `<div class="acts">${btn(act, '保存')}${d.id ? btn(del, '删除', 'btn ghost') : ''}</div>`;
const SHEETS = {
  task: { title: d => d.id ? '修改这件事' : '添加必做的事', body: d => fi('title', '做什么', d, 'maxlength="60" placeholder="洗衣服"')
    + `<div class="f"><span>哪几天</span><div class="days">${[1, 2, 3, 4, 5, 6, 7].map(i => `<button data-act="dayPick" data-v="${i}" aria-pressed="${!d.once && d.days.includes(i)}" ${d.once ? 'disabled' : ''}>${W[i]}</button>`).join('')}</div></div>` + sw('once', '只做一次', d) + (d.once ? fi('date', '日期', d, 'type="date"') : '')
    + fi('time', '几点（可不填）', d, 'type="time"') + sw('remind', '到点提醒', d) + `<div class="two">${fi('pts', '做完加分', d, NUM)}${fi('fine', '漏掉扣分', d, NUM)}</div>` + foot('saveTask', d, 'delTask') + '<p class="hint">名字里带用品的关键词，打勾时会自动扣掉用量。</p>' },
  meal: { title: d => `星期${W[d.wd]}吃什么`, body: d => Object.entries(MEAL).map(([k, l]) => fi(k, l, d, 'list="dish" maxlength="100"')).join('') + `<datalist id="dish">${S.recipes.map(r => `<option value="${esc(r.name)}">`).join('')}</datalist><div class="acts">${btn('saveMeal', '保存')}</div><p class="hint">一餐几道菜就用逗号隔开。</p>` },
  recipe: { title: d => d.id ? '菜谱' : '添加菜谱', body: d => fi('name', '菜名', d, 'maxlength="60"') + ta('ings', '食材，一行一样', d, 'rows="4"') + ta('steps', '做法', d, 'rows="5"') + foot('saveRecipe', d, 'delRecipe') },
  food: { title: d => d.id ? '修改食物' : '放进一样食物', body: d => fi('name', '名字', d, 'maxlength="60" placeholder="鸡胸肉"') + fi('qty', '分量', d, 'maxlength="30" placeholder="2 块"') + `<div class="f"><span>放在哪里</span><div class="seg">${['冷藏', '冷冻', '常温'].map(p => `<button data-act="place" data-v="${p}" aria-pressed="${d.place === p}">${p}</button>`).join('')}</div></div><div class="two">${fi('bought', '放入日期', d, 'type="date"')}${fi('days', '能放几天', d, NUM)}</div><p class="hint" id="sug">${sugText(d)}</p>` + foot('saveFood', d, 'delFood') },
  item: { title: d => d.id ? '修改用品' : '添加用品', body: d => fi('name', '名字', d, 'maxlength="40" placeholder="洗衣凝珠"') + `<div class="two">${fi('qty', '现在有多少', d, NUM)}${fi('unit', '单位', d, 'maxlength="6" placeholder="颗"')}</div><div class="two">${fi('per', '每次用多少', d, NUM)}${fi('low', '剩多少时提醒', d, NUM)}</div>` + fi('keys', '关键词', d, 'maxlength="80" placeholder="洗衣服，洗床单"') + foot('saveItem', d, 'delItem') + '<p class="hint">记事本或必做事项里出现关键词，就会联动这件用品。</p>' },
  restock: { title: d => `${esc(d.name)}补货`, body: d => fi('n', `买了多少${d.unit ? `（${esc(d.unit)}）` : ''}`, d, NUM) + fi('price', '花了多少钱（可不填）', d, NUM) + `<div class="acts">${btn('saveStock', '入库')}${btn('stockBuy', '先记到采购', 'btn ghost')}</div><p class="hint">填了价钱，会接着打开余白让你确认这笔账。</p>` },
  got: { title: d => `买到了${esc(d.name)}`, body: d => fi('price', '花了多少钱（可不填）', d, NUM) + `<div class="acts">${btn('gotFood', '放进食物')}${btn('gotDone', '划掉就好', 'btn ghost')}</div>` },
  note: { title: () => '修改记事', body: d => ta('text', '内容', d, 'rows="4" maxlength="1000"') + `<div class="acts">${btn('saveNote', '保存')}${d.used ? btn('backNote', '退回用量', 'btn ghost') : ''}${btn('delNote', '删除', 'btn ghost')}</div>` },
  reward: { title: d => d.id ? '修改奖励' : '添加奖励', body: d => fi('name', '奖励自己什么', d, 'maxlength="60"') + fi('cost', '需要多少分', d, NUM) + foot('saveReward', d, 'delReward') },
  forfeit: { title: d => d.id ? '修改惩罚签' : '添加惩罚签', body: d => fi('name', '漏掉时要做什么', d, 'maxlength="60" placeholder="出门走 2000 步"') + foot('saveForfeit', d, 'delForfeit') },
  cards: { title: () => `字卡 ${S.cards.length} 句`, init: d => d.text = '', body: d => ta('text', '一行一句，可以一次写很多', d, 'rows="5"') + `<div class="acts">${btn('addCards', '加进去')}${btn('fileCards', '导入文件', 'btn ghost')}</div><p class="hint">文件可以是 JSON，如 ["第一句","第二句"]，也可以是一行一句的文本。</p>` + (S.cards.length ? `<div class="acts">${btn('try', '试抽一条', 'link')}${btn('outCards', '导出 JSON', 'link')}${btn('wipeCards', '全部删除', 'link')}</div><ul class="cards">${S.cards.slice(0, 300).map((c, i) => `<li><span>${esc(c)}</span><button class="ib" data-act="delCard" data-v="${i}" aria-label="删除这句">${icon('close')}</button></li>`).join('')}</ul>${S.cards.length > 300 ? `<p class="hint">这里只列出前 300 句，抽取时会用到全部。</p>` : ''}` : '') },
  set: { title: () => '设置', body: () => `<button class="line" data-act="open" data-sheet="remind"><span>${icon('bell')}提醒</span></button><button class="line" data-act="open" data-sheet="cards"><span>${icon('card')}字卡</span><em>${S.cards.length} 句</em></button><button class="line" data-act="open" data-sheet="rule"><span>${icon('pen')}名字、规则和心情</span></button><button class="line" data-act="pic" data-v="wall"><span>${icon('image')}桌面壁纸</span><em>${pics.wall ? '已换' : '默认'}</em></button><button class="line" data-act="pic" data-v="pic"><span>${icon('image')}心情卡里的照片</span><em>${pics.pic ? '已换' : '蝴蝶结'}</em></button>${pics.wall || pics.pic ? btn('noPic', '两张都恢复默认', 'link') : ''}<button class="line" data-act="backup"><span>${icon('down')}备份日课</span><em>${S.backupAt ? md(S.backupAt) : '还没备份过'}</em></button><button class="line" data-act="import"><span>${icon('up')}恢复备份</span></button><p class="hint">内容只存在这台手机里，换手机或删掉图标前先备份。余白的账本在余白自己的设置里备份。</p>${btn('wipe', '清空日课', 'link')}` },
  rule: { title: () => '名字、规则和心情', init: d => Object.assign(d, S.set, { moods: S.set.moods.join('\n') }), body: d => fi('name', '谁在给你留言', d, 'maxlength="12"') + fi('start', '凌晨几点前算前一天（0～6）', d, NUM) + fi('perfect', '全部完成额外加分', d, NUM) + sw('lock', '有罚单时不能兑换奖励', d) + ta('moods', '心情，一行一个', d, 'rows="6"') + `<div class="acts">${btn('saveRule', '保存')}</div><p class="hint">漏掉的事过了当天才扣分。连续 7 天全部完成另加 20 分，请假不会断。</p>` },
  remind: { title: () => '提醒', body: () => { const st = pushState(), n = C.slots(S, today()).length; return `<h3>放进手机日历</h3><p>最准时。把带提醒的事做成每周重复的日历闹钟，不打开素日也会响。</p><div class="acts">${btn('ics', '生成日历文件', 'btn', n ? '' : 'disabled')}</div><p class="hint">${n ? '改了时间要重新导入，并删掉日历里旧的那份。' : '还没有打开提醒的事。'}</p><h3>素日自己的通知</h3><p>由 GitHub 定时来敲手机，可能晚十几分钟，偶尔会漏。通知会读你做没做完，再配一句字卡。</p>
    ${st === 'install' ? '<p class="hint">先用 Safari 的“分享 → 添加到主屏幕”，再从桌面图标打开，这里才会出现开关。需要 iOS 16.4 或更新。</p>' : st === 'denied' ? '<p class="hint">通知被关掉了。到手机的 设置 → 通知 → 素日 里打开。</p>' : st === 'off' ? btn('pushOn', '开启通知') : `<ol><li>复制提醒配置。它相当于钥匙，别发给别人。</li><li>打开 GitHub，名称填 <b>PUSH_CONFIG</b>，内容粘贴进去，保存。</li><li>打开运行页点 Run workflow，手机应该在一分钟左右收到一条。</li></ol><div class="acts">${btn('copyPush', S.push?.copied === JSON.stringify(C.slots(S, today())) ? '已复制' : S.push?.copied ? '时间改过，重新复制' : '复制提醒配置')}${btn('testPush', '本机试一条', 'btn ghost')}</div><div class="acts"><a class="link" href="${SECRET_URL}" target="_blank" rel="noopener">填到 GitHub</a><a class="link" href="${RUN_URL}" target="_blank" rel="noopener">运行页</a></div>`}`; } },
};
const sugText = d => { const s = C.suggestDays(d.name, d.place); return s ? `${s.kind}${d.place}建议 ${s.n} 天` : '没有把握的种类，请按包装上的日期填'; };
let lastFocus;
function openSheet(name, d = {}) { $('#say').classList.remove('on'); if (!sheets.length) lastFocus = document.activeElement; SHEETS[name].init?.(d); sheets.push({ name, d }); drawSheets(true); $('#sheets .ov:last-child .sheet').focus({ preventScroll: true }); }
function closeSheet(n = 1) { sheets.splice(-n); drawSheets(); if (!sheets.length && lastFocus?.isConnected) lastFocus.focus({ preventScroll: true }); }
function drawSheets(fresh) {
  const b = $('#sheets'), pos = [...b.children].map(o => $('.sb', o).scrollTop);
  b.innerHTML = sheets.map(({ name, d }, i) => { const s = SHEETS[name], last = i === sheets.length - 1; return `<div class="ov ${fresh && last ? 'new' : ''}" ${last ? '' : 'inert'}><div class="sheet" role="dialog" aria-modal="true" tabindex="-1" aria-label="${s.title(d)}"><header><h2>${s.title(d)}</h2><button class="rb" data-act="close" aria-label="关闭">${icon('close')}</button></header><div class="sb">${s.body(d)}</div></div></div>`; }).join('');
  [...b.children].forEach((o, i) => { if (pos[i] && !(fresh && i === sheets.length - 1)) $('.sb', o).scrollTop = pos[i]; });
  $('#phone').classList.toggle('sheeted', !!sheets.length); for (const q of ['#home', '#day', '#yubai', '#bar']) $(q).inert = !!sheets.length;
}
const D = () => sheets.at(-1)?.d;

/* ---------- 渲染与保存 ---------- */
function render(top) {
  $('#phone').style.setProperty('--wall', pics.wall ? `url("${pics.wall}")` : 'none'); $('#phone').classList.toggle('photo', !!pics.wall);
  $('#home').hidden = !!app; $('#day').hidden = app !== 'day'; $('#yubai').hidden = app !== 'yubai'; $('#bar').hidden = !app; $('#phone').dataset.app = app;
  if (!app) { $('#home').innerHTML = S.ready ? home() : welcome(); return; }
  if (app !== 'day') return;
  const v = $('#view'), y = v.scrollTop, typed = ['notei', 'buyi'].map(k => [k, $('#' + k)?.value, document.activeElement?.id === k]);
  v.innerHTML = { today: todayView, week: weekView, eat: eatView, stuff: stuffView, award: awardView }[ui.tab](); v.scrollTop = top ? 0 : y;
  if (!top) for (const [k, val, f] of typed) { const e = $('#' + k); if (e && val) e.value = val; if (e && f) e.focus({ preventScroll: true }); }
  $('#nav').innerHTML = [['today', 'sun', '今日'], ['week', 'week', '日程'], ['eat', 'bowl', '餐桌'], ['stuff', 'box', '用品'], ['award', 'gift', '赏罚']].map(([k, i, l]) => `<button data-act="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${icon(i)}${l}</button>`).join('');
}
let toastT, undo, sayT;
function toast(msg, fn) { undo = fn; const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${fn ? '<button data-act="undo">撤销</button>' : ''}`; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), fn ? 6000 : 3200); }
function say(why) { const text = C.speak(S.cards); if (!text) return; S.comments.unshift({ at: Date.now(), why, text }); S.comments.length = Math.min(S.comments.length, 100); pop(text); }
function pop(text) { const t = $('#say'); t.innerHTML = `<span class="av">${esc([...S.set.name][0])}</span><div><small>${esc(S.set.name)}</small><p>${esc(text)}</p></div>`; t.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => t.classList.remove('on'), 5200); }
const bc = 'BroadcastChannel' in self ? new BroadcastChannel('suri') : null; let chain = Promise.resolve();
function commit() {
  render(); drawSheets(); const snap = structuredClone(S); chain = chain.then(() => save(snap)).then(() => bc?.postMessage(1)).catch(e => { console.error(e); toast('没有保存成功，请先导出备份'); });
  if (navigator.setAppBadge && S.push) { const t = today(), p = C.progress(S, t), n = S.rest[t] ? 0 : p.total - p.done; (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); }
}
bc?.addEventListener('message', async () => { const x = await load(); if (x) { S = x; render(); if (!sheets.length) drawSheets(); } });
if ('BroadcastChannel' in self) new BroadcastChannel('yubai').onmessage = () => peek(); // 余白记完账，桌面的数字跟着变
const need = (v, m) => { if (v) return true; toast(m); return false; };
const numb = v => { const t = String(v ?? '').trim().replace('，', '.'); return /^\d+(\.\d+)?$/.test(t) ? +t : null; };
function shareFile(name, text, type, done) {
  const f = new File([text], name, { type });
  if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).then(done, e => { if (e.name !== 'AbortError') toast('没有导出成功'); });
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); done?.();
}
const pick = (accept, fn) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); };
async function shrink(file, max) { const u = URL.createObjectURL(file); try { const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .84); } finally { URL.revokeObjectURL(u); } }
function roll() { // 跨天结算 + 心情推进
  if (!S.ready) return false; const now = Date.now(), r = C.settle(S, today(), uid, now), m = C.advanceMood(S, now), bad = r.filter(x => !x.ok), good = r.filter(x => x.ok);
  if (bad.length) toast(`${md(bad[0].day)}${bad.length > 1 ? `等 ${bad.length} 天` : ''}有漏掉的事，扣了 ${bad.reduce((a, x) => a + x.lost, 0)} 分${bad.some(x => x.fine) ? '，抽到了罚单' : ''}`); else if (good.length) toast(`${md(good.at(-1).day)}全部完成，加分已到账`);
  return r.length || m || shown !== today();
}
async function peek() { try { Y = C.spent(await ledger(), C.ymd(new Date())); } catch { Y = null; } if (!app) render(); }

/* ---------- 余白 ---------- */
const hush = () => { $('#say').classList.remove('on'); $('#toast').classList.remove('on'); };
function openLedger(q) {
  hush();
  app = 'yubai'; const b = $('#yubai'); let f = $('iframe', b); const h = q ? '#' + new URLSearchParams({ add: 1, ...q }) : '';
  if (!f) { f = document.createElement('iframe'); f.title = '余白记账'; f.src = '../yubai/' + h; b.append(f); } else if (h) f.contentWindow.location.hash = h;
  sheets.length = 0; drawSheets(); render(); if (!q) tipBar();
}
function tipBar() { if (!localStorage.getItem('suri-bar')) { localStorage.setItem('suri-bar', 1); toast('点最底下的小横条回到桌面'); } }
const pay = (name, v, cat) => openLedger({ expr: v, note: name, cat });

/* ---------- 通知 ---------- */
const alone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushState = () => !('PushManager' in self && 'Notification' in self && 'serviceWorker' in navigator) || (/iPhone|iPad/.test(navigator.userAgent) && !alone()) ? 'install' : Notification.permission === 'denied' ? 'denied' : S.push && Notification.permission === 'granted' ? 'on' : 'off';

/* ---------- 操作 ---------- */
const find = (k, e) => S[k].find(x => x.id === e.id);
const put = (k, d, o) => { const i = S[k].findIndex(x => x.id === d.id); i >= 0 ? S[k][i] = { ...S[k][i], ...o } : S[k].push({ id: uid(), ...o }); sheets.pop(); commit(); };
const del = (k, name) => { const x = D(), i = S[k].findIndex(v => v.id === x.id), old = S[k].splice(i, 1)[0]; sheets.pop(); commit(); toast(`删掉了${name || old.name}`, () => { S[k].splice(i, 0, old); commit(); }); };
let tapped = {};
const twice = (k, hint, fn) => { const n = Date.now(); if (tapped.k === k && n - tapped.t < 900) { tapped = {}; fn(); } else { tapped = { k, t: n }; toast(hint); } };
const usedText = u => u.map(([i, n]) => { const x = S.items.find(v => v.id === i); return x ? `${x.name} −${n}` : ''; }).filter(Boolean).join('，');
const A = {
  home: () => { app = ''; hush(); render(); peek(); }, app: e => { if (e.v === 'yubai') return openLedger(); app = 'day'; render(true); tipBar(); },
  tab: e => { app = 'day'; ui.tab = e.v; ui.wd = 0; render(true); }, wd: e => { const same = ui.tab === 'week'; ui.tab = 'week'; ui.wd = +e.v; render(!same); }, eat: e => { ui.eat = e.v; render(true); },
  open: e => openSheet(e.sheet), close: () => closeSheet(), undo: () => { const f = undo; undo = null; $('#toast').classList.remove('on'); f?.(); },
  quickNote: () => { app = 'day'; ui.tab = 'stuff'; render(true); $('#notei').focus(); }, pay: () => openLedger({}),
  demo: () => { S = C.sample(C.ymd(new Date()), uid, Date.now()); roll(); commit(); navigator.storage?.persist?.(); }, keep: () => { S.demo = false; commit(); toast('示例变成你的了，慢慢改'); },
  blank: () => { if (S.ready && !confirm('清空示例，从空白开始？')) return; S = C.fresh(); S.ready = true; roll(); commit(); navigator.storage?.persist?.(); },
  tick: e => {
    const t = today(), n = Date.now(), x = find('tasks', e); if (C.isDone(S, t, x.id)) { C.uncomplete(S, t, x.id, n); return commit(); }
    const u = C.complete(S, t, x.id, n), p = C.progress(S, t); say(x.title); commit(); toast(`+${x.pts} 分${u.length ? '，' + usedText(u) : ''}${p.done === p.total ? '，今天全部完成' : ''}`);
  },
  rest: () => { const t = today(); S.rest[t] ? delete S.rest[t] : S.rest[t] = true; commit(); },
  newTask: () => openSheet('task', { title: '', days: [ui.tab === 'week' && ui.wd || C.wd(today())], once: false, date: today(), time: '', remind: true, pts: '3', fine: '2' }), editTask: e => { const t = find('tasks', e); openSheet('task', { ...t, once: !!t.date, date: t.date || today() }); },
  dayPick: e => { const d = D(), v = +e.v; d.days = d.days.includes(v) ? d.days.filter(x => x !== v) : [...d.days, v].sort(); drawSheets(); },
  saveTask: () => { const d = D(), pts = numb(d.pts), fine = numb(d.fine); if (!need(d.title.trim(), '写一下要做什么') || !need(d.once ? d.date : d.days.length, '选一下哪天做') || !need(pts !== null && fine !== null, '分数要填数字')) return; put('tasks', d, { title: d.title.trim(), days: d.once ? [] : d.days, date: d.once ? d.date : '', time: d.time, remind: !!d.time && d.remind, pts, fine, from: d.from || (d.once && d.date < today() ? d.date : today()), until: '' }); },
  delTask: () => { const t = find('tasks', D()), day = today(); if (C.isDone(S, day, t.id)) return toast('今天已经打勾了，先取消再删'); t.until = day; sheets.pop(); commit(); toast(`删掉了${t.title}`, () => { t.until = ''; commit(); }); },
  editMeal: e => openSheet('meal', { b: '', l: '', d: '', s: '', ...S.meals[e.id], wd: +e.id }), saveMeal: () => { const { wd, b, l, d, s } = D(); S.meals[wd] = { b: b.trim(), l: l.trim(), d: d.trim(), s: s.trim() }; sheets.pop(); commit(); },
  newRecipe: () => openSheet('recipe', { name: '', ings: '', steps: '' }), editRecipe: e => { const r = find('recipes', e); openSheet('recipe', { ...r, ings: r.ings.join('\n') }); }, saveRecipe: () => { const d = D(); if (need(d.name.trim(), '写一下菜名')) put('recipes', d, { name: d.name.trim(), ings: C.dishes(d.ings), steps: d.steps }); }, delRecipe: () => del('recipes'),
  addMissing: () => { const m = C.missing(S); m.forEach(name => S.buy.push({ id: uid(), name })); commit(); toast(`${m.length} 样加入了采购`); },
  newFood: () => openSheet('food', { name: '', qty: '', place: '冷藏', bought: today(), days: '' }), editFood: e => { const f = find('foods', e); openSheet('food', { ...f, days: String(C.diff(f.bought, f.exp)), own: true }); }, place: e => { D().place = e.v; autoDays(); drawSheets(); },
  saveFood: () => { const d = D(), n = numb(d.days); if (!need(d.name.trim(), '写一下是什么') || !need(d.bought, '选一下放入日期') || !need(n !== null && Number.isInteger(n), '能放几天要填整数')) return; const after = d.after; put('foods', d, { name: d.name.trim(), qty: d.qty.trim(), place: d.place, bought: d.bought, exp: C.addDays(d.bought, n) }); after && pay(...after); }, delFood: () => del('foods'),
  ate: e => { const i = S.foods.findIndex(f => f.id === e.id), f = S.foods.splice(i, 1)[0]; say(`吃完了${f.name}`); commit(); toast(`${f.name}吃完了`, () => { S.foods.splice(i, 0, f); commit(); }); },
  focusBuy: () => $('#buyi').focus(), unbuy: e => { const i = S.buy.findIndex(b => b.id === e.id), b = S.buy.splice(i, 1)[0]; commit(); toast(`划掉了${b.name}`, () => { S.buy.splice(i, 0, b); commit(); }); },
  bought: e => { const b = find('buy', e), i = S.items.find(x => x.name === b.name); i ? openSheet('restock', { id: i.id, name: i.name, unit: i.unit, n: '', price: '', buy: b.id }) : openSheet('got', { id: b.id, name: b.name, price: '' }); },
  gotFood: () => { const d = D(), p = d.price ? numb(d.price) : 0; if (!need(p !== null, '价钱要填数字')) return; S.buy = S.buy.filter(b => b.id !== d.id); sheets.pop(); commit(); openSheet('food', { name: d.name, qty: '', place: '冷藏', bought: today(), days: '', after: p ? [d.name, p, '餐饮'] : null }); autoDays(); drawSheets(); },
  gotDone: () => { const d = D(), p = d.price ? numb(d.price) : 0; if (!need(p !== null, '价钱要填数字')) return; S.buy = S.buy.filter(b => b.id !== d.id); sheets.pop(); commit(); if (p) pay(d.name, p, '购物'); },
  newItem: () => openSheet('item', { name: '', qty: '', unit: '', per: '1', low: '', keys: '' }), editItem: e => openSheet('item', { ...find('items', e) }),
  saveItem: () => { const d = D(), q = numb(d.qty), per = numb(d.per), low = d.low === '' ? 0 : numb(d.low); if (!need(d.name.trim(), '写一下名字') || !need(q !== null && per > 0 && low !== null, '数量要填数字，每次用量要大于 0')) return; put('items', d, { name: d.name.trim(), qty: q, unit: d.unit.trim(), per, low, keys: d.keys.trim(), log: d.log || [] }); }, delItem: () => del('items'),
  useItem: e => { const i = find('items', e); if (!i.qty) return toast(`${i.name}已经用完了`); twice('i' + i.id, `再点一下，用掉 ${Math.min(i.per, i.qty)} ${i.unit}`, () => { const at = Date.now(), n = C.consume(S, i.id, i.per, at); say(`用了${i.name}`); commit(); toast(`${i.name} −${n}`, () => { C.giveBack(S, [[i.id, n]], at); commit(); }); }); },
  restock: e => { const i = find('items', e); openSheet('restock', { id: i.id, name: i.name, unit: i.unit, n: '', price: '' }); },
  saveStock: () => { const d = D(), n = numb(d.n), p = d.price ? numb(d.price) : 0, i = find('items', d); if (!need(n > 0, '填一下买了多少') || !need(p !== null, '价钱要填数字')) return; i.qty = Math.round((i.qty + n) * 100) / 100; S.buy = S.buy.filter(b => b.id !== d.buy && b.name !== i.name); sheets.pop(); commit(); toast(`${i.name} +${n}`); if (p) pay(i.name, p, '购物'); },
  stockBuy: () => { const d = D(); if (!S.buy.some(b => b.name === d.name)) S.buy.push({ id: uid(), name: d.name }); sheets.pop(); commit(); toast('记到采购清单了'); },
  useNote: e => { const n = find('notes', e), m = C.matchItems(S, n.text); twice('n' + n.id, `再点一下，扣掉 ${m.map(i => `${i.name} ${i.per}`).join('，')}`, () => { const at = Date.now(), u = m.map(i => [i.id, C.consume(S, i.id, i.per, at)]).filter(x => x[1] > 0); if (!u.length) return toast('已经用完了，先补货'); n.used = u; n.usedAt = at; say(n.text); commit(); toast(usedText(u), () => { C.giveBack(S, u, at); n.used = null; commit(); }); }); },
  editNote: e => openSheet('note', { ...find('notes', e) }), saveNote: () => { const d = D(); if (need(d.text.trim(), '内容是空的')) put('notes', d, { text: d.text.trim() }); }, delNote: () => del('notes', '这条记事'), backNote: () => { const n = find('notes', D()); C.giveBack(S, n.used, n.usedAt); n.used = null; sheets.pop(); commit(); toast('用量退回来了'); },
  payFine: e => { const f = find('fines', e); f.done = true; say(`还了罚单：${f.name}`); commit(); toast('这张罚单还清了', () => { f.done = false; commit(); }); },
  newReward: () => openSheet('reward', { name: '', cost: '' }), editReward: e => openSheet('reward', { ...find('rewards', e) }), saveReward: () => { const d = D(), c = numb(d.cost); if (need(d.name.trim(), '写一下奖励') && need(c > 0, '分数要大于 0')) put('rewards', d, { name: d.name.trim(), cost: c }); }, delReward: () => del('rewards'),
  redeem: e => { const r = find('rewards', e); if (S.bal < r.cost) return; C.points(S, -r.cost, `兑换：${r.name}`); say(`兑换了${r.name}`); commit(); toast(`${r.name}，去享受吧`, () => { C.points(S, r.cost, `退回：${r.name}`); commit(); }); },
  newForfeit: () => openSheet('forfeit', { name: '' }), editForfeit: e => openSheet('forfeit', { ...find('forfeits', e) }), saveForfeit: () => { const d = D(); if (need(d.name.trim(), '写一下要做什么')) put('forfeits', d, { name: d.name.trim() }); }, delForfeit: () => del('forfeits'),
  addCards: () => { const d = D(); try { join(C.parseCards(d.text)) && (d.text = ''); drawSheets(); } catch { toast('这段 JSON 不完整'); } }, fileCards: () => pick('.json,.txt,application/json,text/plain', async f => { try { join(C.parseCards(await f.text())); } catch { toast('这个文件读不出来，检查一下 JSON 格式'); } }),
  delCard: e => { const i = +e.v, c = S.cards.splice(i, 1)[0]; commit(); toast('删掉了一句', () => { S.cards.splice(i, 0, c); commit(); }); }, wipeCards: () => { const old = S.cards; if (!confirm(`删除全部 ${old.length} 句字卡？`)) return; S.cards = []; commit(); toast('字卡清空了', () => { S.cards = old; commit(); }); },
  try: () => pop(C.speak(S.cards)), outCards: () => shareFile('字卡.json', JSON.stringify(S.cards, null, 1), 'application/json'),
  saveRule: () => { const d = D(), st = numb(d.start), p = numb(d.perfect), m = C.parseCards(d.moods); if (!need(st !== null && Number.isInteger(st) && st <= 6, '凌晨几点填 0 到 6') || !need(p !== null, '加分要填数字') || !need(m.length, '至少留一个心情')) return; S.set = { name: d.name.trim() || '小纸条', start: st, perfect: p, lock: !!d.lock, moods: m }; sheets.pop(); commit(); },
  pic: e => pick('image/*', async f => { try { pics[e.v] = await shrink(f, e.v === 'wall' ? 1600 : 700); await save(pics[e.v], e.v); render(); drawSheets(); toast('换好了'); } catch { toast('这张图片打不开，换一张试试'); } }), noPic: async () => { await drop('wall'); await drop('pic'); pics = {}; render(); drawSheets(); },
  backup: () => shareFile(`素日备份-${C.ymd(new Date())}.json`, JSON.stringify({ ...S, push: null, pics }), 'application/json', () => { S.backupAt = C.ymd(new Date()); commit(); }),
  import: () => pick('.json,application/json', async f => { try { const raw = JSON.parse(await f.text()), n = C.normalize(raw); if (S.ready && !S.demo && !confirm(`用这份备份（${n.tasks.length} 件事、${n.cards.length} 句字卡）替换现在的内容？`)) return; n.push = S.push; S = n; for (const k of ['wall', 'pic']) { const v = raw.pics?.[k]; if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)) { pics[k] = v; await save(v, k); } else { delete pics[k]; await drop(k); } } sheets.length = 0; roll(); commit(); toast('恢复好了'); } catch (e) { toast(e instanceof SyntaxError ? '文件读不出来，请选择素日的备份文件' : e.message); } }),
  wipe: () => { if (!confirm('清空日课里的全部内容？\n删除后无法找回，建议先备份。余白的账本不受影响。')) return; S = C.fresh(); S.ready = true; sheets.length = 0; roll(); commit(); toast('已清空'); },
  ics: () => shareFile('日课提醒.ics', C.toICS(S, today(), new Date().toISOString().replace(/[-:]|\.\d+/g, '')), 'text/calendar'),
  pushOn: async () => {
    try {
      if (await Notification.requestPermission() !== 'granted') return drawSheets(); const reg = await navigator.serviceWorker.ready, old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe();
      const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']), raw = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)), pub = btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), j = await crypto.subtle.exportKey('jwk', k.privateKey);
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }); S.push = { endpoint: sub.endpoint, pub, key: { kty: j.kty, crv: j.crv, x: j.x, y: j.y, d: j.d }, copied: '' }; commit();
    } catch (e) { console.error(e); toast('没有开启成功，检查网络后再试一次'); }
  },
  copyPush: async () => { const sl = C.slots(S, today()); if (!need(sl.length, '先给某件事打开提醒')) return; const { endpoint, pub, key } = S.push; try { await navigator.clipboard.writeText(JSON.stringify({ endpoint, pub, key, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, slots: sl })); S.push.copied = JSON.stringify(sl); commit(); toast('复制好了，去 GitHub 粘贴'); } catch { toast('没有复制成功，再点一次'); } },
  testPush: async () => { const r = await navigator.serviceWorker.ready; r.showNotification('日课', { body: C.speak(S.cards) || '通知可以用了', icon: 'icons/icon-192.png' }); },
};
const join = l => { const n = l.filter(c => !S.cards.includes(c)); S.cards.push(...n); commit(); toast(n.length ? `加了 ${n.length} 句` : '没有新的句子'); return n.length; };
const autoDays = () => { const d = D(); if (d.own) return; const s = C.suggestDays(d.name, d.place); d.days = s ? String(s.n) : ''; };

document.addEventListener('click', e => { if (e.target.classList.contains('ov')) return closeSheet(); const b = e.target.closest('button[data-act]'); if (b && !b.disabled) A[b.dataset.act]({ ...b.dataset }); });
document.addEventListener('input', e => { const t = e.target, d = D(), k = t.dataset.f; if (!k || !d) return; d[k] = t.type === 'checkbox' ? t.checked : t.value; if (k === 'once') drawSheets(); if (k === 'days') d.own = true; if (k === 'name' && sheets.at(-1).name === 'food') { autoDays(); if (!d.own) $('#sheets .ov:last-child [data-f=days]').value = d.days; $('#sug').textContent = sugText(d); } });
document.addEventListener('submit', e => { e.preventDefault(); const i = e.target.v, v = i.value.trim(); if (!v) return; i.value = ''; if (e.target.id === 'notef') S.notes.unshift({ id: uid(), at: Date.now(), text: v, used: null, usedAt: 0 }); else S.buy.push({ id: uid(), name: v }); commit(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheets.length) closeSheet(); });
const go = () => { if (location.hash === '#day' && S.ready) { app = 'day'; ui.tab = 'today'; history.replaceState(null, '', location.pathname); render(true); } };

/* ---------- 启动 ---------- */
function beat() { if (roll()) { shown = today(); if (sheets.length) save(structuredClone(S)); else commit(); } else if (!app) { const c = $('.clock time'); if (c) c.textContent = hm(Date.now()); } }
setInterval(beat, 15e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) { beat(); peek(); } });
(async () => {
  try { const x = await load(); if (x) S = x; pics = { wall: await load('wall'), pic: await load('pic') }; } catch (e) { console.error(e); $('#home').innerHTML = '<div class="hello"><p>打不开本地数据。请关闭无痕模式，或重新打开页面。</p></div>'; return; }
  shown = today(); if (roll()) commit(); else render(); go(); peek(); if (S.ready) navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller; let done;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done && !sheets.length && app !== 'yubai') { done = true; chain.then(() => location.reload()); } });
    navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'day') { location.hash = 'day'; go(); } });
    navigator.serviceWorker.register('sw.js', { type: 'module' }).catch(console.error); navigator.serviceWorker.register('../yubai/sw.js', { scope: '../yubai/' }).catch(console.error);
  }
})();
