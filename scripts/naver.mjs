// _site/books.json 으로 네이버 블로그용 그림과 코드를 만들어 _site/naver/ 에 둔다.
//   w/a0..a8, b0..b8.png : 위젯 책장 조각. 파일 이름과 개수가 늘 같아서 위젯 코드는 한 번만 넣으면 된다.
//   r/1 .. r/14          : 조각을 누르면 거치는 주소. 책이 바뀌면 여기서 가리키는 독후감이 바뀐다.
//   strips/01.png ...    : 고정글에 한 장씩 올리는 그림
import { mkdir, writeFile, readFile, cp } from "node:fs/promises";
import { chromium } from "playwright-core";

const SHELF = "https://hwayeongd.github.io/bookshelf/";
const W = 170, EDGE = 7, SLOTS = 7, K = 1, CAP = 12, CELL = 249, BOARD = 9;
const HEIGHTS = [CAP + CELL + BOARD, CELL + BOARD];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
const web = u => /^https:\/\//.test(u ?? "") ? u : "";
const tones = { 문학: [["#c9573f", "#fff3e6"], ["#f0e3cd", "#5a3320"], ["#e59a6b", "#40200f"], ["#8d3b46", "#fbe9dc"]], 인문: [["#2f4858", "#eef1ee"], ["#d9dcd8", "#22303a"], ["#57636b", "#f4f4f0"], ["#1f2a36", "#dfe6ea"]] };
const fonts = '<link href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@700&family=IBM+Plex+Sans+KR:wght@500;600;700&display=swap" rel="stylesheet">';
const cat = '<svg width="46" viewBox="0 0 96 130"><path d="M70 120C92 122 96 104 84 92" fill="none" stroke="#ddd6cb" stroke-width="9" stroke-linecap="round"/><path d="M45 130C12 130 8 102 19 80 25 64 34 56 45 56 58 56 66 66 71 80 80 106 76 130 45 130Z" fill="#f8f5ef"/><path d="M52 57C62 60 67 69 71 80 80 106 76 130 46 130 66 118 66 82 52 57Z" fill="#d5cdc0"/><path d="M25 34 25 7 42 21ZM65 34 65 7 48 21Z" fill="#f8f5ef"/><ellipse cx="45" cy="40" rx="24" ry="21" fill="#f8f5ef"/><path d="M54 21C74 28 74 54 52 60 62 50 62 32 54 21Z" fill="#d5cdc0"/><path d="M31 40Q35 45 39 40M50 40Q54 45 58 40M42 48Q45 51 48 48" fill="none" stroke="#4b3a2e" stroke-width="2.6" stroke-linecap="round"/></svg>';
const basket = '<svg width="104" viewBox="0 0 190 120"><path d="M22 52C20 22 46 14 74 20 100 6 150 10 166 34 172 42 170 52 168 56H22Z" fill="#7f94a3"/><path d="M74 20C96 26 104 40 104 56H168C170 52 172 42 166 34 150 10 100 6 74 20Z" fill="#647a8a"/><path d="M8 48H182L170 112C169 117 166 120 160 120H30C24 120 21 117 20 112Z" fill="#dcb87c"/><path d="M12 66H178M15 84H175M18 102H172M34 50 42 118M62 50 66 118M95 50V118M128 50 124 118M156 50 148 118" stroke="#a97f45" stroke-width="3" opacity=".8"/><path d="M4 44H186V56H4Z" fill="#ebcb93"/></svg>';

// 큰 책등 사진을 먼저 쓰고, 예스24의 넓적한 대체 이미지는 걸러 낸다
async function findSpines(page, books) {
  await page.setContent("<!DOCTYPE html><title>-</title>");
  for (const [i, b] of books.entries()) {
    const side = web(b.yes24?.side), urls = side ? [...new Set([side.replace(/\/SIDE\/L$/, "/SIDE/XL"), side])] : [];
    const hit = await page.evaluate(async list => {
      for (const u of list) {
        const r = await new Promise(ok => { const m = new Image(); m.onload = () => ok(m.naturalWidth / m.naturalHeight); m.onerror = () => ok(0); setTimeout(() => ok(0), 9000); m.src = u; });
        if (r > 0 && r < .42) return { u, r };
      }
      return null;
    }, urls);
    const t = (tones[b.kind] || tones.문학)[i % 4];
    b.img = hit?.u || ""; b.ratio = hit?.r || Math.min(.2, .07 + (b.pages || 250) * .00015); b.mm = Math.min(232, Math.max(170, b.yes24?.height || 205));
    b.face = hit ? "background:#d9cfc2" : `background:${esc(b.color || t[0])};color:${esc(b.ink || t[1])}`;
  }
}

function layout(books) {
  const rows = [[], []]; let n = 0, x = EDGE + 3;
  for (const [i, b] of books.entries()) {
    const h = Math.round(b.mm * K), w = Math.max(12, Math.round(h * b.ratio));
    if (rows[n].length === SLOTS || x + w > W - EDGE - 3) { if (++n > 1) break; x = EDGE + 3; }
    rows[n].push({ i, x, w, h }); x += w + 1;
  }
  return rows;
}

export async function render(page, books, out) {
  await findSpines(page, books);
  await mkdir(`${out}/w`, { recursive: true }); await mkdir(`${out}/strips`, { recursive: true });

  const rows = layout(books), tops = [0, HEIGHTS[0]], cells = [CAP, HEIGHTS[0]];
  const html = rows.map((r, n) => {
    const y = cells[n], end = r.length ? r.at(-1).x + r.at(-1).w + 1 : EDGE + 3, start = end + SLOTS - r.length + 5, size = n ? 104 : 46;
    const prop = start + size < W - EDGE - 2 ? `<div class="p" style="right:${n && !r.length ? 18 : "auto"}${n && !r.length ? "px" : ""};${n && !r.length ? "" : `left:${start}px;`}bottom:${HEIGHTS[0] + HEIGHTS[1] - y - CELL}px">${n ? basket : cat}</div>` : "";
    return `<div class="c" style="top:${y}px"></div><div class="b" style="top:${y + CELL}px"></div>${prop}` + r.map(q => {
      const b = books[q.i], t = y + CELL - q.h;
      return `${b.done ? "" : `<div class="m" style="left:${q.x + Math.round(q.w * .3)}px;top:${t - 9}px;width:${Math.max(5, Math.min(8, Math.round(q.w * .4)))}px"></div>`}<div class="k" style="left:${q.x}px;top:${t}px;width:${q.w}px;height:${q.h}px;${b.face}">${b.img ? `<img src="${esc(b.img)}">` : `<em>${esc((b.spine || [b.title])[0])}</em>`}</div>`;
    }).join("");
  }).join("");
  const H = HEIGHTS[0] + HEIGHTS[1];
  await page.setViewportSize({ width: W, height: H });
  await page.setContent(`<!DOCTYPE html>${fonts}<style>*{box-sizing:border-box}body{margin:0}#w{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:#d2a273;box-shadow:inset 2px 0 #e6bf94,inset -2px 0 #a87649,inset 0 3px #e6bf94,inset 0 -2px #a87649}
.c{position:absolute;left:${EDGE}px;right:${EDGE}px;height:${CELL}px;background:linear-gradient(rgb(35 15 0/.5),rgb(35 15 0/.1) 22px,transparent 60px),#b98a5c}.b{position:absolute;left:0;right:0;height:${BOARD}px;background:#d2a273;border-top:2px solid #e6bf94;box-shadow:inset 0 -2px #a87649}
.k{position:absolute;border-radius:2px 2px 1px 1px;overflow:hidden;box-shadow:0 0 0 .5px rgb(60 30 10/.3),3px 0 5px rgb(30 12 0/.45)}.k img{width:100%;height:100%;display:block}.k::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgb(255 255 255/.18),transparent 24%,transparent 74%,rgb(40 15 0/.25))}
.k em{position:absolute;inset:14px 0 8px;display:flex;align-items:center;font:700 11px/1 "Gowun Batang","Noto Serif CJK KR",serif;writing-mode:vertical-rl;white-space:nowrap;margin:auto}
.m{position:absolute;height:16px;background:linear-gradient(90deg,#ee5a45,#d8412f)}.p{position:absolute}.p svg{display:block;filter:drop-shadow(4px 1px 3px rgb(30 12 0/.45))}</style><div id="w">${html}</div>`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);

  // 0: 왼쪽 틀, 1~7: 책(없으면 1px), 8: 나머지. 한 줄의 폭을 더하면 언제나 170
  for (const [n, r] of rows.entries()) {
    const cuts = [0, r[0]?.x ?? EDGE + 3];
    for (let s = 0; s < SLOTS; s++) cuts.push(cuts.at(-1) + (r[s] ? r[s].w + 1 : 1));
    cuts.push(W);
    for (let s = 0; s < cuts.length - 1; s++) {
      if (cuts[s + 1] <= cuts[s]) throw new Error("위젯 조각의 폭이 맞지 않습니다.");
      await page.screenshot({ path: `${out}/w/${"ab"[n]}${s}.png`, clip: { x: cuts[s], y: tops[n], width: cuts[s + 1] - cuts[s], height: HEIGHTS[n] } });
    }
  }
  for (let n = 0; n < 2; n++) for (let s = 0; s < SLOTS; s++) {
    const q = rows[n][s], b = q && books[q.i], to = web(b?.review) || SHELF, dir = `${out}/r/${n * SLOTS + s + 1}`;
    await mkdir(dir, { recursive: true });
    await writeFile(`${dir}/index.html`, `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${esc(to)}"><title>${esc(b?.title || "나의 책장")}</title><script>location.replace(${JSON.stringify(to).replace(/</g, "\\u003c")})</script><a href="${esc(to)}">${esc(b?.title || "나의 책장")} 열기</a></html>`);
  }

  // 고정글용 그림: 책마다 한 장
  const wood = "linear-gradient(#e6bf94 0 4px,#d2a273 4px calc(100% - 4px),#a87649 0)";
  const strips = books.map((b, i) => {
    const L = Math.round(b.mm * 3.85), T = Math.max(44, Math.round(L * b.ratio));
    return `<div class="s"><div class="lie" style="width:${L}px;height:${T}px;margin-left:${26 + (i * 37) % 60}px;${b.face}">${b.img ? `<img src="${esc(b.img)}" style="width:${T}px;height:${L}px;top:${T}px">` : `<em style="font-size:${Math.min(38, T * .5)}px">${esc(b.title)}</em>`}</div><div class="pl"><b>${esc(b.title)}</b><span>${esc(b.author)}</span></div></div>`;
  }).join("");
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.setContent(`<!DOCTYPE html>${fonts}<style>*{box-sizing:border-box}body{margin:0;background:#fff;color:#33200f;font-family:"IBM Plex Sans KR","Noto Sans CJK KR",sans-serif}
.s{width:1000px;padding:14px 14px 26px;background:#fff}.lie{position:relative;overflow:hidden;border-radius:7px 5px 5px 7px;box-shadow:0 0 0 1px rgb(60 30 10/.16),12px 0 14px -6px rgb(40 20 5/.35)}
.lie img{position:absolute;left:0;transform-origin:0 0;transform:rotate(-90deg)}.lie::after{content:"";position:absolute;inset:0;background:linear-gradient(rgb(255 255 255/.2),transparent 24%,transparent 72%,rgb(40 15 0/.24))}
.lie em{position:absolute;inset:0 40px;display:flex;align-items:center;font:700 34px "Gowun Batang","Noto Serif CJK KR",serif;white-space:nowrap}
.pl{height:88px;padding:0 28px;display:flex;align-items:center;gap:26px;border-radius:4px;background:${wood};box-shadow:0 10px 14px rgb(40 20 5/.24)}
.pl b{flex:1;min-width:0;font-size:42px;font-weight:700;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pl span{flex:none;max-width:260px;font-size:30px;font-weight:500;color:#5d3d22;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}</style>${strips}`, { waitUntil: "load" });
  await page.evaluate(async () => { await document.fonts.ready; for (const b of document.querySelectorAll(".pl b")) for (let f = 42; b.scrollWidth > b.clientWidth && f > 31; f--) b.style.fontSize = f + "px"; });
  const list = [];
  for (const [i, el] of (await page.locator(".s").all()).entries()) {
    const strip = `strips/${String(books.length - i).padStart(2, "0")}.png`;
    await el.screenshot({ path: `${out}/${strip}` });
    list.push({ title: books[i].title, author: books[i].author, link: web(books[i].review), strip });
  }
  return { list, inWidget: rows.flat().length };
}

// 위젯에 넣는 코드. 책과 상관없이 늘 같다. 그림 사이가 벌어지지 않도록 한 줄로 쓴다.
export function widgetCode() {
  const base = SHELF + "naver/", a = (href, inner) => `<a href="${href}" target="_top">${inner}</a>`;
  const img = (n, s, alt) => `<img src="${base}w/${"ab"[n]}${s}.png" height="${HEIGHTS[n]}" border="0" align="top" alt="${alt}">`;
  const row = n => img(n, 0, "") + Array.from({ length: SLOTS }, (_, s) => a(`${base}r/${n * SLOTS + s + 1}/`, img(n, s + 1, "최근 책"))).join("") + a(SHELF, img(n, SLOTS + 1, "책장"));
  return `<table width="${W}" border="0" cellpadding="0" cellspacing="0"><tr><td nowrap>${row(0)}<br>${row(1)}</td></tr><tr><td align="center" height="34"><font size="2">${a(SHELF, "<b>책장 전체 보기</b>")}</font></td></tr><tr><td align="center"><font size="1"><a href="https://www.yes24.com" target="_blank">책등 이미지: 예스24</a></font></td></tr></table>`;
}

async function main() {
  const books = JSON.parse(await readFile("_site/books.json", "utf8")).reverse(); // 최근 책부터
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await (await browser.newContext({ deviceScaleFactor: 3 })).newPage();
    const made = await render(page, books, "_site/naver");
    await cp("site/naver/index.html", "_site/naver/index.html");
    await writeFile("_site/naver/data.json", JSON.stringify({ ...made, code: widgetCode() }));
    console.log(`네이버용 그림을 만들었습니다: 위젯에 ${made.inWidget}권, 고정글용 ${made.list.length}장`);
  } finally { await browser.close(); }
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.log(`::error::${e.message}`); process.exit(1); });
