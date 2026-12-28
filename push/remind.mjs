// 由 GitHub Actions 定时运行：到点就敲一下手机。推送不带任何内容，
// 具体提醒哪件事由手机里的 sw.js 读取本机数据决定。
import { createPrivateKey, sign } from 'node:crypto';
const b64 = v => Buffer.from(v).toString('base64url');
export function jwt(cfg, now) {
  const body = `${b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${b64(JSON.stringify({ aud: new URL(cfg.endpoint).origin, exp: Math.floor(now / 1000) + 36e3, sub: 'https://mewocafe.github.io/suri/' }))}`;
  return `${body}.${sign('sha256', Buffer.from(body), { key: createPrivateKey({ key: cfg.key, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
// (from, to] 之间有没有到点的提醒
export function due(cfg, from, to) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: cfg.tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }), W = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  for (let m = Math.floor(from / 6e4) + 1; m <= Math.floor(to / 6e4); m++) {
    const p = Object.fromEntries(f.formatToParts(m * 6e4).map(x => [x.type, x.value])), t = `${p.hour}:${p.minute}`, day = `${p.year}-${p.month}-${p.day}`, w = W.indexOf(p.weekday);
    if (cfg.slots.some(s => s.t === t && (s.on ? s.on === day : s.d.includes(w)))) return true;
  }
  return false;
}
export async function send(cfg, now, post = fetch) {
  if (!cfg.endpoint.startsWith('https://')) throw Error('提醒配置不对，请重新复制');
  const r = await post(cfg.endpoint, { method: 'POST', headers: { Authorization: `vapid t=${jwt(cfg, now)}, k=${cfg.pub}`, TTL: '3600', Urgency: 'high' } });
  if (!r.ok) throw Error(r.status === 404 || r.status === 410 ? '手机上的通知订阅已失效，请重新开启并更新配置' : `推送服务返回 ${r.status}`);
}
async function main() {
  const E = process.env; if (!E.PUSH_CONFIG) return console.log('还没有设置 PUSH_CONFIG，跳过');
  let cfg; try { cfg = JSON.parse(E.PUSH_CONFIG); } catch { throw Error('PUSH_CONFIG 不完整，请重新复制'); }
  const api = p => fetch(`${E.GITHUB_API_URL}/repos/${E.GITHUB_REPOSITORY}/actions/${p}`, { headers: { Authorization: `Bearer ${E.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' } }).then(r => { if (!r.ok) throw Error(`GitHub API ${r.status}`); return r.json(); });
  // 两次运行都用“开始时间”当边界，中间不漏也不重
  const to = Date.parse((await api(`runs/${E.GITHUB_RUN_ID}`)).run_started_at), prev = (await api('workflows/remind.yml/runs?status=success&per_page=1')).workflow_runs[0];
  const from = Math.max(prev ? Date.parse(prev.run_started_at) : to - 9e5, to - 72e5);
  if (E.GITHUB_EVENT_NAME === 'workflow_dispatch' || due(cfg, from, to)) await send(cfg, Date.now());
  console.log('检查完成'); // 日志是公开的，不写时间和内容
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e.message); process.exit(1); });
