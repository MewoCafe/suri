import test from 'node:test'; import assert from 'node:assert/strict'; import { webcrypto, createPublicKey, verify } from 'node:crypto';
import * as C from '../js/core.js'; import { due, jwt, send } from '../push/remind.mjs';
let n = 0; const uid = () => 'x' + ++n, eq = assert.deepEqual, M = '2026-12-28', T = Date.parse('2026-12-28T12:00:00');
const base = () => { const s = C.fresh(); s.ready = true; s.settled = '2026-12-27'; s.tasks = [{ id: 'a', title: '洗衣服', days: [1, 2], date: '', time: '08:30', remind: true, pts: 3, fine: 2, from: M, until: '' }]; s.items = [{ id: 'i', name: '凝珠', qty: 5, unit: '颗', per: 2, low: 1, keys: '洗衣服，洗床单', log: [] }]; return s; };
test('周一到周日', () => { eq(C.wd(M), 1); eq(C.wd('2026-12-27'), 7); eq(C.monday('2026-12-27'), '2026-12-21'); eq(C.tasksOn(base(), M).length, 1); eq(C.tasksOn(base(), '2026-12-30').length, 0); });
test('完成任务扣用品，取消全部还原', () => { const s = base(); C.complete(s, M, 'a', T); eq([s.items[0].qty, s.bal], [3, 3]); eq(C.complete(s, M, 'a', T), null); C.uncomplete(s, M, 'a', T + 1); eq([s.items[0].qty, s.bal, s.items[0].log.length], [5, 0, 0]); });
test('不够时只扣剩下的，撤销也只还那么多', () => { const s = base(); s.items[0].qty = 1; C.complete(s, M, 'a', T); eq(s.items[0].qty, 0); C.uncomplete(s, M, 'a', T); eq(s.items[0].qty, 1); });
test('结算：全勤加分、漏做扣分抽罚单、不重复结算', () => {
  const s = base(); s.forfeits = [{ id: 'f', name: '走路' }]; C.complete(s, M, 'a', T); let r = C.settle(s, '2026-12-29', uid, T); eq([r[0].ok, s.bal, s.streak], [true, 8, 1]);
  r = C.settle(s, '2026-12-30', uid, T); eq([r[0].lost, s.bal, s.streak, s.fines.length], [2, 6, 0, 1]); eq(C.settle(s, '2026-12-30', uid, T), []);
});
test('休息日不扣分不断连续；积分不会变负', () => { const s = base(); s.streak = 4; s.rest[M] = true; C.settle(s, '2026-12-29', uid, T); eq([s.streak, s.bal], [4, 0]); C.settle(s, '2026-12-30', uid, T); eq([s.streak, s.bal], [0, 0]); });
test('很久没打开最多追究 3 天', () => { const s = base(); s.tasks[0].days = [1, 2, 3, 4, 5, 6, 7]; s.forfeits = [{ name: 'x' }]; C.settle(s, '2027-01-20', uid, T); eq(s.fines.length, 3); });
test('晚睡设置：凌晨算前一天，提醒星期顺延', () => { const s = base(); s.set.start = 3; eq(C.dayOf(s, Date.parse('2026-12-29T02:00:00')), M); s.tasks[0].time = '01:00'; eq(C.slots(s, M), [{ t: '01:00', d: [2, 3] }]); eq(C.dueNow(s, Date.parse('2026-12-29T01:10:00')).length, 1); });
test('心情：刷新不变，离开后会变，间隔 1.5~5 小时', () => { const s = base(); C.advanceMood(s, T); const a = JSON.stringify(s.mood); eq(C.advanceMood(s, T + 6e4), 0); eq(JSON.stringify(s.mood), a); assert(C.advanceMood(s, T + 864e5) >= 4); s.mood.reduce((p, m) => (eq(m.at, p.until), assert.notEqual(m.name, p.name), m)); assert(s.mood.every(m => m.until - m.at >= 54e5 && m.until - m.at <= 18e6)); C.advanceMood(s, T + 864e7); assert(s.mood.length <= 40 && s.mood.at(-1).until > T + 864e7); });
test('字卡：JSON 各种写法与一行一句', () => { for (const x of ['["甲","乙"]', '{"cards":["甲","乙"]}', '[{"text":"甲"},{"content":"乙"}]', '甲\r\n\n乙\n甲', '{"日常":["甲"],"夜晚":["乙"]}']) eq(C.parseCards(x), ['甲', '乙']); assert.throws(() => C.parseCards('[坏')); });
test('评论由 2~4 句不重复的字卡组成', () => { const c = ['一一', '二二。', '三三！', '四四', '五五']; const seen = new Set(); for (let i = 0; i < 300; i++) { const o = C.speak(c), k = ['一一', '二二', '三三', '四四', '五五'].filter(x => o.includes(x)); seen.add(k.length); assert(!/。。|！！|，$/.test(o), o); } eq([...seen].sort(), [2, 3, 4]); eq(C.speak([]), ''); });
test('食物建议天数与缺料', () => { eq(C.suggestDays('鸡胸肉', '冷藏').n, 2); eq(C.suggestDays('煮鸡蛋', '冷藏').n, 7); eq(C.suggestDays('鸡蛋', '冷冻'), null); eq(C.suggestDays('牛奶', '冷藏'), null); const s = C.sample(M, uid, T); eq(C.missing(s).sort(), ['番茄', '黑胡椒'].sort()); });
test('日历文件', () => { const s = base(); s.tasks[0].title = '洗,衣服'.repeat(12); const i = C.toICS(s, M, '20261228T000000Z'); assert(i.includes('DTSTART:20261228T083000') && i.includes('BYDAY=MO,TU') && i.includes('\\,')); assert(i.split('\r\n').every(l => Buffer.byteLength(l) <= 75)); });
test('备份来回一致，坏文件被拒绝', () => { const s = C.sample(M, uid, T); C.complete(s, M, s.tasks[0].id, T); C.advanceMood(s, T); s.meals = C.normalize(s).meals; eq(C.normalize(JSON.parse(JSON.stringify(s))), s); assert.throws(() => C.normalize({ v: 1 })); });
test('记账本支出换算', () => { const y = { ready: true, base: 'CNY', rates: { USD: 7 }, accounts: [{ id: 'a', cur: 'CNY' }, { id: 'u', cur: 'USD' }], txs: [{ type: 'out', acc: 'a', amt: 100, date: M }, { type: 'out', acc: 'u', amt: 100, date: '2026-12-01' }, { type: 'in', acc: 'a', amt: 9, date: M }] }; const r = C.spent(y, M); eq([r.day, r.month], [100, 800]); });
test('推送：时间窗不漏不重，签名有效，内容为空', async () => {
  const k = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), cfg = { endpoint: 'https://web.push.apple.com/abc', pub: 'P', key: await webcrypto.subtle.exportKey('jwk', k.privateKey), tz: 'Asia/Shanghai', slots: [{ t: '08:30', d: [1] }] }, at = Date.parse('2026-12-28T00:30:00Z');
  eq([due(cfg, at - 6e5, at), due(cfg, at, at + 6e5), due(cfg, at - 1e3, at + 5e3), due(cfg, at + 864e5 - 6e5, at + 864e5 + 6e5)], [true, false, true, false]);
  const [h, b, g] = jwt(cfg, at).split('.'); assert(verify('sha256', Buffer.from(h + '.' + b), { key: createPublicKey({ key: await webcrypto.subtle.exportKey('jwk', k.publicKey), format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(g, 'base64url')));
  let sent; await send(cfg, at, async (u, o) => (sent = o, { ok: true })); assert(!sent.body); await assert.rejects(send(cfg, at, async () => ({ ok: false, status: 410 })), /失效/);
});
test('周日添加周一的事，日程里立刻看得到，也不会被罚', () => {
  const s = base(), sun = '2026-12-27', mon = '2026-12-21'; s.settled = '2026-12-26'; s.tasks[0].from = sun; s.tasks[0].days = [1];
  eq(C.planOn(s, mon, sun).length, 1); eq(C.tasksOn(s, mon).length, 0); eq(C.settle(s, '2026-12-28', uid, T), []); eq(C.tasksOn(s, M).length, 1);
  s.tasks[0].until = '2026-12-28'; eq(C.planOn(s, M, M).length, 0);
  s.tasks.push({ id: 'o', title: '一次', days: [], date: '2027-01-08', time: '', from: M, until: '' }); eq(C.laterOnce(s, M).length, 1); eq(C.laterOnce(s, '2027-01-08').length, 0);
});
