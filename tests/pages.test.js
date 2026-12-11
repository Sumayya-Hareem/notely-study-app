const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8000/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch();
  for (const [name, w, h] of [['desk', 1280, 800], ['mob', 390, 844]]) {
    console.log('== ' + name);
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g|net::ERR/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
    // home
    await p.goto(BASE + 'index.html'); await p.waitForTimeout(300);
    ok(await p.locator('#try-out .chip').count() >= 4, 'home: try-it shows key terms');
    await p.fill('#try-text', 'short'); await p.waitForTimeout(400); ok((await p.textContent('#try-out')).includes('at least 25 words'), 'home: short text message');
    await p.fill('#try-text', 'A stack is a data structure that stores items in a last-in, first-out order. The push operation adds an item to the top of the stack. The pop operation removes the item from the top of the stack. A queue is a data structure that stores items in a first-in, first-out order.'); await p.waitForTimeout(400);
    ok(await p.locator('#try-out .one').count() === 1, 'home: one-sentence summary');
    await p.click('#try-go'); await p.waitForURL('**/workspace.html'); await p.waitForTimeout(400);
    ok((await p.inputValue('#title')) === 'Notes from the home page', 'home: continue opens a new note');
    ok((await p.inputValue('#notes')).startsWith('A stack is'), 'home: text carried across');
    ok(await p.locator('#st-grid').count() === 0, 'sanity');
    // sets
    await p.goto(BASE + 'sets.html'); await p.waitForTimeout(300);
    ok(await p.locator('.set:not(.own)').count() === 7, 'sets: 7 sets');
    await p.click('#subj [data-s="Science"]'); ok(await p.locator('.set:not(.own)').count() === 2, 'sets: Science has 2');
    ok((await p.textContent('#count')).trim() === '2 sets in Science', 'sets: count text: ' + await p.textContent('#count'));
    await p.click('#subj [data-s="All"]'); await p.fill('#q', 'queue'); ok(await p.locator('.set:not(.own)').count() === 1, 'sets: search queue');
    await p.fill('#q', 'zzzz'); ok(await p.locator('#none:visible').count() === 1, 'sets: empty state'); await p.click('#reset'); ok(await p.locator('.set:not(.own)').count() === 7, 'sets: reset');
    await p.click('[data-pv="mughal-empire"]'); await p.waitForTimeout(200);
    ok(await p.locator('dialog[open]').count() === 1 && (await p.textContent('#pv-t')).includes('Mughal'), 'sets: preview dialog');
    ok(await p.locator('#pv-body .mk').count() >= 3, 'sets: preview highlights terms');
    await p.screenshot({ path: `/tmp/nl_${name}_preview.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); ok(await p.locator('dialog[open]').count() === 0, 'sets: Escape closes');
    await p.click('[data-pv="mughal-empire"]'); await p.click('#pv-go'); await p.waitForURL('**/workspace.html'); await p.waitForTimeout(400);
    ok((await p.inputValue('#title')).startsWith('The Mughal'), 'sets: study this set opens note');
    // how
    await p.goto(BASE + 'how.html'); await p.waitForTimeout(300);
    ok(await p.locator('.scores li').count() === 5, 'how: 5 sentences scored');
    ok(await p.locator('.scores li.kept').count() === 2, 'how: two kept');
    await p.fill('#insp-text', 'tiny'); await p.waitForTimeout(400); ok((await p.textContent('#insp-out')).includes('at least 25'), 'how: short message');
    await p.click('.faq summary >> nth=0'); ok(await p.locator('.faq details[open]').count() === 1, 'how: faq opens');
    // pricing
    await p.goto(BASE + 'pricing.html'); await p.waitForTimeout(300);
    ok((await p.textContent('#plus-price')) === 'Rs 900', 'pricing: monthly Rs 900');
    await p.click('[data-b="y"]'); ok((await p.textContent('#plus-price')) === 'Rs 600', 'pricing: yearly Rs 600'); ok((await p.textContent('#plus-sub')).includes('Rs 7,200'), 'pricing: yearly total'); ok((await p.textContent('#save-msg')).includes('Rs 3,600'), 'pricing: saving text: ' + await p.textContent('#save-msg'));
    await p.click('[data-b="m"]'); ok((await p.textContent('#plus-price')) === 'Rs 900', 'pricing: back to monthly');
    ok(await p.locator('#cmp-body tr').count() === 10, 'pricing: 10 comparison rows');
    await p.click('#join'); await p.waitForTimeout(150); ok(await p.locator('dialog[open]').count() === 1, 'pricing: waitlist opens');
    await p.click('#wl-send'); ok(await p.locator('#f-email.bad').count() === 1, 'pricing: empty email error');
    await p.fill('#email', 'nope'); await p.click('#wl-send'); ok(await p.locator('#f-email.bad').count() === 1, 'pricing: bad email error');
    await p.fill('#email', 'sana@example.com'); await p.click('#wl-send'); ok((await p.textContent('#wl-ok')).includes('sana@example.com'), 'pricing: success');
    await p.click('#wl-close');
    // about
    await p.goto(BASE + 'about.html'); await p.waitForTimeout(300);
    await p.click('#fb button[type=submit]'); ok(await p.locator('#g-email.bad').count() === 1 && await p.locator('#g-msg.bad').count() === 1, 'about: empty errors');
    await p.fill('#mail', 'a@b.co'); await p.fill('#msg', 'short'); await p.click('#fb button[type=submit]'); ok(await p.locator('#g-email.bad').count() === 0 && await p.locator('#g-msg.bad').count() === 1, 'about: message too short');
    await p.fill('#msg', 'This is a long enough message.'); await p.click('#fb button[type=submit]'); ok(await p.locator('#fb-ok:visible').count() === 1, 'about: sent');
    const de = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(de[0] === de[1], 'about: no overflow ' + de);
    ok(errs.length === 0, 'no errors ' + JSON.stringify(errs));
    await ctx.close();
  }
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
