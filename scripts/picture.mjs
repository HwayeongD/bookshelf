// _site/ 를 열어 네이버 블로그에 올릴 책장 그림 _site/shelf.png 를 찍는다.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const types = { html: "text/html; charset=utf-8", json: "application/json", png: "image/png" };
const server = createServer(async (q, s) => {
  const path = new URL(q.url, "http://x").pathname.replace(/\/$/, "/index.html");
  try { if (path.includes("..")) throw 0; const f = await readFile("_site" + path); s.writeHead(200, { "content-type": types[path.split(".").pop()] || "application/octet-stream" }); s.end(f); }
  catch { s.writeHead(404); s.end(); }
}).listen(0, "127.0.0.1");
await new Promise(r => server.once("listening", r));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 1000 }, deviceScaleFactor: 3, colorScheme: "light" });
  await page.goto(`http://127.0.0.1:${server.address().port}/?picture`);
  await page.waitForSelector("body[data-ready]", { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".room").screenshot({ path: "_site/shelf.png" });
  console.log("책장 그림을 만들었습니다: shelf.png");
} finally { await browser.close(); server.close(); }
