// End-to-end test: injects content.js into a mock chat page and checks
// what ends up in the prompt box. Run with `npm test`.
const fs = require("fs");
const path = require("path");
const assert = require("assert/strict");
const { chromium } = require("playwright");

const SCRIPT = path.join(__dirname, "..", "content.js");

const pageHtml = (editor) => `<!doctype html><html><body style="font:16px sans-serif;padding:20px">
<div id="resp">
  <p id="p1">関数 foo は配列をソートしてから重複を除去します。</p>
  <p id="p2">計算量は O(n log n) です。</p>
</div>
<div style="height:200px"></div>${editor}</body></html>`;

async function select(page, id) {
  await page.evaluate((id) => {
    const r = document.createRange();
    r.selectNodeContents(document.getElementById(id));
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  }, id);
  await page.waitForTimeout(50);
}

// Blank-line count can differ between editors; compare Markdown structure.
const normalize = (s) => s.replace(/\n{2,}/g, "\n\n").trim();

const EXPECTED_FIRST = "> 関数 foo は配列をソートしてから重複を除去します。";
const EXPECTED_FINAL = [
  "> 関数 foo は配列をソートしてから重複を除去します。",
  "> 計算量は O(n log n) です。",
].join("\n\n");

const editors = [
  ["textarea", '<textarea id="ed"></textarea>', (p) => p.locator("#ed").inputValue()],
  [
    "contenteditable",
    '<div id="ed" contenteditable="true" role="textbox" style="min-height:40px;border:1px solid"></div>',
    (p) => p.locator("#ed").innerText(),
  ],
];

(async () => {
  const browser = await chromium.launch();
  let failed = false;
  // ページ内のエラー（content.js の例外）もテストの失敗にする。
  // イベントの処理中に起きた例外はクリックやキー操作を失敗させないので、見ていないと気づけない。
  const pageErrors = [];
  const origNewPage = browser.newPage.bind(browser);
  browser.newPage = async (...args) => {
    const page = await origNewPage(...args);
    page.on("pageerror", (e) => pageErrors.push(e.message));
    return page;
  };
  for (const [name, editor, read] of editors) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    try {
      await page.setContent(pageHtml(editor));
      await page.addScriptTag({ path: SCRIPT });
      const ui = (sel) => page.locator(`#quote-reply-host >> ${sel}`);

      // 1. Quote button
      await select(page, "p1");
      await ui("button[data-act=quote]").click();
      assert.equal(normalize(await read(page)), EXPECTED_FIRST);

      // 2. Keyboard shortcut appends a second, separate quote
      await select(page, "p2");
      await page.keyboard.press("Alt+KeyQ");
      assert.equal(normalize(await read(page)), EXPECTED_FINAL);

      // 3. No comment UI exists
      assert.equal(await ui("button[data-act=comment]").count(), 0);

      console.log(`ok - ${name}`);
    } catch (e) {
      failed = true;
      console.error(`not ok - ${name}\n${e.message}`);
    } finally {
      await page.close();
    }
  }
  // サイトが mouseup / pointerup の伝わりを止めていてもボタンが出るか（chat.sakana.ai で起きた）
  {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    try {
      await page.setContent(pageHtml('<textarea id="ed"></textarea>'));
      await page.evaluate(() => {
        for (const type of ["mouseup", "pointerup"]) {
          document.getElementById("resp").addEventListener(type, (e) => e.stopPropagation());
        }
      });
      await page.addScriptTag({ path: SCRIPT });
      await page.evaluate(() => {
        const p1 = document.getElementById("p1");
        const r = document.createRange();
        r.selectNodeContents(p1);
        getSelection().removeAllRanges();
        getSelection().addRange(r);
        p1.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, composed: true }));
      });
      await page.waitForTimeout(50);
      await page.locator("#quote-reply-host >> button[data-act=quote]").click();
      assert.equal(normalize(await page.locator("#ed").inputValue()), EXPECTED_FIRST);
      console.log("ok - stopped propagation");
    } catch (e) {
      failed = true;
      console.error(`not ok - stopped propagation\n${e.message.split("\n")[0]}`);
    } finally {
      await page.close();
    }
  }

  // Trusted Types: Gemini などは innerHTML への代入を禁止している。そういうページでも動くか。
  {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    try {
      await page.route("https://trusted-types.test/", (route) =>
        route.fulfill({
          contentType: "text/html; charset=utf-8",
          headers: { "Content-Security-Policy": "require-trusted-types-for 'script'" },
          body: pageHtml('<textarea id="ed"></textarea>'),
        })
      );
      await page.goto("https://trusted-types.test/");
      // addScriptTag はスクリプト要素を作るので Trusted Types に止められる。evaluate で直接実行する。
      await page.evaluate(fs.readFileSync(SCRIPT, "utf8"));
      await select(page, "p1");
      await page.locator("#quote-reply-host >> button[data-act=quote]").click();
      assert.equal(normalize(await page.locator("#ed").inputValue()), EXPECTED_FIRST);
      console.log("ok - trusted types");
    } catch (e) {
      failed = true;
      console.error(`not ok - trusted types\n${e.message}`);
    } finally {
      await page.close();
    }
  }

  if (pageErrors.length) {
    failed = true;
    console.error(`not ok - page errors\n${[...new Set(pageErrors)].join("\n")}`);
  } else {
    console.log("ok - no page errors");
  }

  await browser.close();
  process.exit(failed ? 1 : 0);
})();
