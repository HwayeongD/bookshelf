// books.json 을 읽고 예스24에서 책등 이미지와 책 정보를 받아 _site/ 를 만든다.
// 키는 환경 변수 YES24_API_KEY 로만 받고, 결과물에는 남기지 않는다.
import { readFile, writeFile, cp, rm, mkdir } from "node:fs/promises";

const API = process.env.YES24_API_BASE || "https://apis.yes24.com";
const KEY = (process.env.YES24_API_KEY || "").trim();
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => String(s ?? "").normalize("NFC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
export const https = u => { const s = String(u ?? "").replace(/^\/\//, "https://").replace(/^http:\/\//, "https://"); return /^https:\/\/([\w-]+\.)*yes24\.com\//.test(s) ? s : ""; };

export function pick(book, items) {
  if (book.isbn) {
    const isbn = String(book.isbn).replace(/\D/g, "");
    const hit = items.find(x => String(x.isbn13 ?? "") === isbn);
    if (hit) return hit;
  }
  const t = norm(book.title), a = norm(book.author);
  const byAuthor = items.filter(x => !a || norm(x.author).includes(a));
  return byAuthor.find(x => norm(x.title) === t) || byAuthor.find(x => norm(x.title).startsWith(t)) || null;
}

export async function api(path, params = {}) {
  const url = `${API}/v1/${path}?` + new URLSearchParams(params);
  for (let n = 1; ; n++) {
    const res = await fetch(url, { headers: { "X-Api-Key": KEY } }).catch(e => ({ status: 0, error: e }));
    if (res.status === 404) return null;
    if (res.status === 200) {
      const body = await res.json();
      if (body.success === false) throw new Error(`예스24 응답 오류: ${body.errorCode ?? ""} ${body.message ?? ""}`);
      return body.data ?? null;
    }
    if (res.status === 401 || res.status === 403) throw new Error("예스24가 API 키를 받아 주지 않았습니다. 저장소의 YES24_API_KEY 값을 확인해 주세요.");
    if (n === 3) throw new Error(`예스24에 연결하지 못했습니다 (상태 ${res.status}).`);
    await sleep(1500 * n);
  }
}

export const search = async query => (await api("goods/itemList", { query, category: "BOOK", detail: "Y", pageSize: "20" }))?.items ?? [];

export async function build() {
  const books = JSON.parse(await readFile("books.json", "utf8"));
  for (const [i, b] of books.entries()) {
    if (!b.title || !b.author) throw new Error(`books.json 의 ${i + 1}번째 책에 title 또는 author 가 없습니다.`);
    if (b.review && !/^https:\/\//.test(b.review)) throw new Error(`"${b.title}"의 review 주소는 https:// 로 시작해야 합니다.`);
  }
  if (!KEY) console.log("::warning::YES24_API_KEY 가 없어서 모든 책등을 그림으로 만듭니다.");
  const out = [];
  for (const b of books) {
    const book = { ...b };
    if (KEY) {
      let hit = b.isbn ? pick(b, await search(String(b.isbn).replace(/\D/g, ""))) : null;
      hit ||= pick(b, await search(b.title));
      if (hit) {
        book.yes24 = { link: https(hit.link), side: https(hit.sideCover), height: hit.length || null, thick: hit.height || null };
        book.pages ||= hit.pages || undefined;
        book.publisher ||= hit.publisher || undefined;
        console.log(`찾음: ${b.title}`);
      } else console.log(`::warning::예스24에서 "${b.title}"을 찾지 못해 책등을 그림으로 만듭니다. isbn 을 적으면 정확해집니다.`);
      await sleep(150);
    }
    out.push(book);
  }
  await rm("_site", { recursive: true, force: true });
  await mkdir("_site");
  await cp("site", "_site", { recursive: true });
  await writeFile("_site/books.json", JSON.stringify(out));
}

if (import.meta.url === `file://${process.argv[1]}`) build().catch(e => { console.log(`::error::${e.message}`); process.exit(1); });
