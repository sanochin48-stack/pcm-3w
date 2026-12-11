// PCMアプリ お知らせの送信（GitHub Actions から朝7時・夜8時に動く）
// 必要な設定（GitHubの Settings → Secrets and variables → Actions）：
//   VAPID_PUBLIC, VAPID_PRIVATE, GAS_URL, PUSH_KEY
import webpush from "web-push";

const { VAPID_PUBLIC, VAPID_PRIVATE, GAS_URL, PUSH_KEY } = process.env;
const ONLY_ID = (process.env.ONLY_ID || "").trim();     // 手動テスト用：このIDにだけ送る
const SLOT = (process.env.SLOT || "auto").trim();       // morning / night / auto
const TOTAL = 21;

for (const [k, v] of Object.entries({ VAPID_PUBLIC, VAPID_PRIVATE, GAS_URL, PUSH_KEY })) {
  if (!v) { console.error(`設定 ${k} がありません`); process.exit(1); }
}
webpush.setVapidDetails("mailto:noreply@example.com", VAPID_PUBLIC, VAPID_PRIVATE);

// 日本時間の今日の日付と時刻帯
const jst = new Date(Date.now() + 9 * 3600 * 1000);
const todayJst = jst.toISOString().slice(0, 10);
const slot = SLOT === "auto" ? (jst.getUTCHours() < 14 ? "morning" : "night") : SLOT;
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

const MSG = {
  morning: d => d === 8 || d === 15 ? `${Math.ceil(d / 7)}週目の文になりました。今日の一文が出ています。` : "今日の一文が出ています。",
  night: d => d === TOTAL ? "最後の夜です。今朝の一文が、もう一度出ています。" : "夜の時間です。今朝の一文が、もう一度出ています。",
};

const res = await fetch(`${GAS_URL}?action=subs&key=${encodeURIComponent(PUSH_KEY)}`, { redirect: "follow" });
const text = await res.text();
let subs;
try { subs = JSON.parse(text); } catch { console.error("通知先を読めませんでした:", text.slice(0, 200)); process.exit(1); }

let sent = 0, skipped = 0, gone = 0, failed = 0;
for (const s of subs) {
  if (ONLY_ID && s.id !== ONLY_ID) continue;
  const day = s.start ? daysBetween(s.start, todayJst) + 1 : 0;
  if (!ONLY_ID && (day < 1 || day > TOTAL)) { skipped++; continue; }   // 期間外には送らない
  const payload = JSON.stringify({ title: "PCMアプリ", body: MSG[slot](day), url: s.page || "" });
  try {
    await webpush.sendNotification(s.sub, payload, { TTL: 6 * 3600 });
    sent++;
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) { gone++; console.log(`ID ${s.id}: 宛先が無効（お知らせを受け取り直す必要あり）`); }
    else { failed++; console.log(`ID ${s.id}: 送信失敗 ${e.statusCode || ""} ${e.body || e.message}`); }
  }
}
console.log(`${todayJst} ${slot}: 送信 ${sent} / 期間外 ${skipped} / 無効 ${gone} / 失敗 ${failed}`);
if (failed > 0 && sent === 0) process.exit(1);
