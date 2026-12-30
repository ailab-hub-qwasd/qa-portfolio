import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

let browser, page;
before(async () => {
  browser = await chromium.launch({
    channel: process.platform === "win32" ? "msedge" : "chrome",
  });
  page = await browser.newPage({ reducedMotion: "reduce", offline: true });
  page.setDefaultTimeout(5000);
  await page.goto(new URL("./index.html", import.meta.url).href);
});
after(async () => await browser?.close());

test("各作品のテスト実績が詳細を開く前に読める", async () => {
  const cards = page.locator("article");
  assert.deepEqual(await cards.locator("h3").allTextContents(), [
    "Clip Factory",
    "JobFit",
    "MonBoard",
    "ローカルLLM環境",
  ]);
  assert.deepEqual(
    (await cards.locator(".result").allInnerTexts()).map((s) => s.trim()),
    [
      "自動テスト301件すべて成功",
      "9分類・25項目の動作確認",
      "カテゴリ別23ケースで確認",
      "自動テスト21件",
    ],
  );
  for (const result of await cards.locator(".result").all())
    assert.ok(await result.isVisible());
});

test("Enterで対象の詳細だけを開閉できる", async () => {
  const details = page.locator("details");
  assert.equal(await details.count(), 4);
  for (const card of await details.all()) {
    const trigger = card.locator("summary");
    await trigger.press("Enter");
    assert.equal(await page.locator("details[open]").count(), 1);
    assert.ok(await card.locator("div").isVisible());
    await trigger.press("Enter");
    assert.ok(await card.locator("div").isHidden());
  }
});

test("ページ上部へ戻るリンクが機能する", async () => {
  await page.locator('footer a[href="#top"]').click();
  await page.waitForFunction(
    () => window.scrollY === 0 && location.hash === "#top",
  );
});

for (const width of [320, 375, 760, 761, 1280]) {
  test(width + "pxで全詳細を開いても横にあふれず、列数が正しい", async () => {
    await page.setViewportSize({ width, height: 820 });
    await page
      .locator("details")
      .evaluateAll((nodes) => nodes.forEach((el) => (el.open = true)));
    const grid = page.locator(".works-grid");
    assert.equal(
      await grid.evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      ),
      width <= 760 ? 1 : 2,
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert.equal(
      await page
        .locator("main *")
        .evaluateAll(
          (nodes) =>
            nodes.filter(
              (el) => el.clientWidth && el.scrollWidth > el.clientWidth + 2,
            ).length,
        ),
      0,
    );
  });
}
