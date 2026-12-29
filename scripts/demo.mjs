// 네이버 블로그에서 쓸 두 가지 모양을 예스24 인문 베스트셀러 10권으로 만들어 _site/demo/ 에 둔다.
//   1) strips/01.png ... : 책마다 한 장, 글 안에 넣고 각각 링크를 건다
//   2) widget.png + 코드 : 폭 170px 위젯에 넣는 세워 꽂은 책장
import { mkdir, writeFile, cp } from "node:fs/promises";
import { chromium } from "playwright-core";
import { api, search, sleep, https } from "./build.mjs";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
const writer = s => String(s ?? "").split(/[\/,|]/)[0].replace(/\s*(저|지음|글|편저|공저|원저|원)\s*$/, "").trim();
const short = s => String(s ?? "").replace(/\s*[(\[][^()\[\]]*[)\]]\s*$/, "").trim() || s; // 제목 끝의 "(개정판)" 같은 표시는 뺀다
const tones = [["#2f4858", "#eef1ee"], ["#c9573f", "#fff3e6"], ["#d9dcd8", "#22303a"], ["#8d3b46", "#fbe9dc"], ["#57636b", "#f4f4f0"]];

export async function top10() {
  const cats = (await api("category/list"))?.data ?? [];
  const cat = cats.find(c => c.categoryName === "인문" && /^국내도서/.test(c.categoryFullPath ?? "")) || cats.find(c => c.categoryName === "인문");
  if (!cat) throw new Error("예스24 분야 목록에서 '인문'을 찾지 못했습니다.");
  const data = await api("category/bestseller", { categoryId: cat.categoryId, page: "1", pageSize: "10" });
  const items = (data?.items ?? []).slice(0, 10);
  if (!items.length) throw new Error("인문 베스트셀러를 받지 못했습니다.");
  const books = [];
  for (const [i, x] of items.entries()) {
    let size = x.length;
    if (!size && x.isbn13) { size = (await search(x.isbn13)).find(y => y.itemId === x.itemId)?.length; await sleep(150); }
    books.push({ rank: i + 1, title: short(x.title), author: writer(x.author), publisher: x.publisher, link: https(x.link), side: https(x.sideCover), mm: size || 0 });
    console.log(`${i + 1}위 ${x.title} / ${writer(x.author)}`);
  }
  return { category: cat.categoryFullPath || cat.categoryName, date: data.meta?.pubDate ?? new Date().toISOString(), books };
}

export async function render(browserPage, books, out) {
  const page = browserPage;
  // 큰 책등 사진을 먼저 쓰고, 넓적한 대체 이미지는 걸러 낸다
  await page.setContent("<!DOCTYPE html><title>-</title>");
  for (const b of books) {
    const urls = [...new Set([b.side.replace(/\/SIDE\/L$/, "/SIDE/XL"), b.side])].filter(Boolean);
    const hit = await page.evaluate(async list => {
      for (const u of list) {
        const r = await new Promise(ok => { const m = new Image(); m.onload = () => ok(m.naturalWidth / m.naturalHeight); m.onerror = () => ok(0); setTimeout(() => ok(0), 9000); m.src = u; });
        if (r > 0 && r < .42) return { u, r };
      }
      return null;
    }, urls);
    b.img = hit?.u || ""; b.ratio = hit?.r || .11; b.mm = Math.min(235, Math.max(170, b.mm || 212));
    if (!hit) console.log(`::warning::책등 사진이 없어 그림으로 대신합니다: ${b.title}`);
  }
  const wood = "linear-gradient(#e6bf94 0 4px,#d2a273 4px calc(100% - 4px),#a87649 0)";
  const fonts = '<link href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@700&family=IBM+Plex+Sans+KR:wght@500;600;700&display=swap" rel="stylesheet">';
  const face = (b, i) => b.img ? `background:#d9cfc2` : `background:${tones[i % 5][0]};color:${tones[i % 5][1]}`;

  const strips = books.map((b, i) => {
    const L = Math.round(b.mm * 3.85), T = Math.max(44, Math.round(L * b.ratio)), x = 26 + (i * 37) % 60;
    return `<div class="s"><div class="lie" style="width:${L}px;height:${T}px;margin-left:${x}px;${face(b, i)}">${b.img ? `<img src="${esc(b.img)}" style="width:${T}px;height:${L}px;top:${T}px">` : `<em style="font-size:${Math.min(38, T * .5)}px">${esc(b.title)}</em>`}</div>
<div class="pl"><b>${esc(b.title)}</b><span>${esc(b.author)}</span></div></div>`;
  }).join("");
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.setContent(`<!DOCTYPE html>${fonts}<style>*{box-sizing:border-box}body{margin:0;background:#fff;color:#33200f;font-family:"IBM Plex Sans KR","Noto Sans CJK KR",sans-serif}
.s{width:1000px;padding:14px 14px 26px;background:#fff}.lie{position:relative;overflow:hidden;border-radius:7px 5px 5px 7px;box-shadow:0 0 0 1px rgb(60 30 10/.16),12px 0 14px -6px rgb(40 20 5/.35)}
.lie img{position:absolute;left:0;transform-origin:0 0;transform:rotate(-90deg)}.lie::after{content:"";position:absolute;inset:0;background:linear-gradient(rgb(255 255 255/.2),transparent 24%,transparent 72%,rgb(40 15 0/.24))}
.lie em{position:absolute;inset:0 40px;display:flex;align-items:center;font:700 34px "Gowun Batang","Noto Serif CJK KR",serif;white-space:nowrap}
.pl{height:88px;padding:0 28px;display:flex;align-items:center;gap:26px;border-radius:4px;background:${wood};box-shadow:0 10px 14px rgb(40 20 5/.24)}
.pl b{flex:1;min-width:0;font-size:42px;font-weight:700;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pl span{flex:none;max-width:260px;font-size:30px;font-weight:500;color:#5d3d22;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}</style>${strips}`, { waitUntil: "load" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (const b of document.querySelectorAll(".pl b")) for (let f = 42; b.scrollWidth > b.clientWidth && f > 31; f--) b.style.fontSize = f + "px";
  });
  await mkdir(`${out}/strips`, { recursive: true });
  for (const [i, el] of (await page.locator(".s").all()).entries()) {
    books[i].strip = `strips/${String(i + 1).padStart(2, "0")}.png`;
    await el.screenshot({ path: `${out}/${books[i].strip}` });
  }

  // 위젯: 폭 170, 높이 600 안에 들어가는 가장 큰 배율을 고른다
  const W = 170, side = 7, room = W - side * 2 - 6, board = 9;
  let lay;
  for (let k = 1.25; k > .5; k -= .02) {
    const rows = [[]]; let used = 0;
    for (const [i, b] of books.entries()) {
      const h = Math.round(b.mm * k), w = Math.max(11, Math.round(h * b.ratio));
      if (used + w > room) { rows.push([]); used = 0; }
      rows.at(-1).push({ i, w, h, x: side + 3 + used }); used += w + 1;
    }
    const hs = rows.map(r => Math.max(...r.map(q => q.h)) + 16), H = 12 + hs.reduce((a, b) => a + b + board, 0);
    lay = { rows, hs, H }; if (rows.length <= 2 && H <= 590) break;
  }
  const areas = []; let y = 12;
  const shelves = lay.rows.map((r, n) => {
    const top = y, h = lay.hs[n]; y += h + board;
    return `<div class="c" style="top:${top}px;height:${h}px"></div><div class="b" style="top:${top + h}px"></div>` + r.map(q => {
      const b = books[q.i], t = top + h - q.h; areas.push({ i: q.i, coords: [q.x, t, q.x + q.w, t + q.h] });
      return `<div class="k" style="left:${q.x}px;top:${t}px;width:${q.w}px;height:${q.h}px;${face(b, q.i)}">${b.img ? `<img src="${esc(b.img)}">` : `<em>${esc(b.title)}</em>`}</div>`;
    }).join("");
  }).join("");
  await page.setViewportSize({ width: W, height: Math.max(600, lay.H) });
  await page.setContent(`<!DOCTYPE html>${fonts}<style>*{box-sizing:border-box}body{margin:0}#w{position:relative;width:${W}px;height:${lay.H}px;background:#d2a273;box-shadow:inset 2px 0 #e6bf94,inset -2px 0 #a87649,inset 0 3px #e6bf94,inset 0 -2px #a87649}
.c{position:absolute;left:${side}px;right:${side}px;background:linear-gradient(rgb(35 15 0/.5),rgb(35 15 0/.1) 22px,transparent 60px),#b98a5c}.b{position:absolute;left:0;right:0;height:${board}px;border-top:2px solid #e6bf94;box-shadow:inset 0 -2px #a87649}
.k{position:absolute;border-radius:2px 2px 1px 1px;overflow:hidden;box-shadow:0 0 0 .5px rgb(60 30 10/.3),3px 0 5px rgb(30 12 0/.45)}.k img{width:100%;height:100%;display:block}.k::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgb(255 255 255/.18),transparent 24%,transparent 74%,rgb(40 15 0/.25))}
.k em{position:absolute;inset:10px 0;writing-mode:vertical-rl;margin:auto;font:700 10px "Gowun Batang","Noto Serif CJK KR",serif;white-space:nowrap;display:flex;align-items:center}</style><div id="w">${shelves}</div>`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.locator("#w").screenshot({ path: `${out}/widget.png` });
  return { width: W, height: lay.H, areas };
}

async function main() {
  const top = await top10();
  await mkdir("_site/demo", { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await (await browser.newContext({ deviceScaleFactor: 2.5, viewport: { width: 1000, height: 900 } })).newPage();
    const widget = await render(page, top.books, "_site/demo");
    await cp("site/demo/index.html", "_site/demo/index.html");
    await writeFile("_site/demo/data.json", JSON.stringify({ ...top, widget }));
    console.log(`예시를 만들었습니다: ${top.category}, 위젯 ${widget.width}x${widget.height}`);
  } finally { await browser.close(); }
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.log(`::error::${e.message}`); process.exit(1); });
