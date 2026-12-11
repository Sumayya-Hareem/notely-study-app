const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8000/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch();
  for (const [name, w, h] of [['desk', 1300, 900], ['mob', 390, 844]]) {
    console.log('== ' + name);
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g|net::ERR/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
    await p.goto(BASE + 'workspace.html'); await p.waitForTimeout(500);
    ok(await p.locator('.nitem').count() === 1, 'seeded one note');
    ok((await p.inputValue('#title')) === 'How neural networks learn', 'title loaded');
    ok((await p.textContent('#wc')) === '193 words', 'word count 193: ' + await p.textContent('#wc'));
    ok(await p.locator('.sum li').count() === 5, 'summary has 5 items');
    ok(await p.locator('.chip').count() >= 6, 'key terms shown');
    await p.click('.seg [data-len="3"]'); ok(await p.locator('.sum li').count() === 3, 'short summary has 3');
    await p.click('.chip >> nth=0'); ok(await p.locator('.back mark.dim').count() > 0, 'chip focuses highlights');
    await p.screenshot({ path: `/tmp/nl_ws_${name}_sum.png`, fullPage: true });
    // flashcards
    await p.click('#t-fc'); const total = parseInt((await p.textContent('#n-fc')).trim());
    ok(total >= 6, 'cards count ' + total);
    await p.click('#idx'); await p.waitForTimeout(300);
    ok(await p.locator('#got:not([disabled])').count() === 1, 'card flipped, got-it enabled');
    await p.screenshot({ path: `/tmp/nl_ws_${name}_fc.png`, fullPage: true });
    let rounds = 0;
    while (await p.locator('#idx').count() && rounds < 60) { if (await p.locator('#got[disabled]').count()) { await p.click('#idx'); await p.waitForTimeout(260); } await p.click('#got'); rounds++; }
    ok(rounds === total, 'one pass per round, rounds=' + rounds);
    ok(await p.locator('#again-round').count() === 1, 'round complete offers another round');
    await p.click('#again-round'); rounds = 0;
    while (await p.locator('#idx').count() && rounds < 60) { if (await p.locator('#got[disabled]').count()) { await p.click('#idx'); await p.waitForTimeout(260); } await p.click('#got'); rounds++; }
    ok(rounds === total, 'second round, rounds=' + rounds);
    ok((await p.textContent('.empty .score')) === 'All cards known', 'all known state');
    const pct = await p.evaluate(() => document.querySelector('.np i').style.width); ok(pct === '100%', 'rail progress 100%: ' + pct);
    await p.click('#reset'); ok(await p.locator('#idx').count() === 1, 'reset brings cards back');
    // quiz
    await p.click('#t-qz'); const qn = parseInt(await p.textContent('#n-qz')); ok(qn >= 5, 'quiz size ' + qn);
    for (let i = 0; i < qn; i++) { await p.click('.opt >> nth=0'); await p.waitForTimeout(80); await p.click('#nextq'); }
    ok(await p.locator('.score').count() === 1, 'quiz results: ' + await p.textContent('.score'));
    await p.screenshot({ path: `/tmp/nl_ws_${name}_qz.png`, fullPage: true });
    await p.click('#retry'); ok(await p.locator('.opt').count() >= 3, 'retry gives new quiz');
    // new note
    await p.click('#new'); await p.waitForTimeout(200);
    ok(await p.locator('.nitem').count() === 2, 'new note added');
    ok(await p.locator('.empty').count() === 1, 'empty state for blank note');
    await p.click('#t-sum'); await p.fill('#title', 'Test note');
    await p.fill('#notes', window = 'A stack is a data structure that stores items in a last-in, first-out order. The push operation adds an item to the top of the stack. The pop operation removes an item from the top of the stack. A queue is different because the first item in is the first item out.');
    await p.waitForTimeout(900);
    ok(await p.locator('.sum li').count() >= 1, 'summary appears after typing');
    ok((await p.textContent('#saved')).includes('Saved'), 'saved message: ' + await p.textContent('#saved'));
    // reload keeps
    await p.reload(); await p.waitForTimeout(400);
    ok((await p.inputValue('#title')) === 'Test note', 'active note restored after reload');
    ok(await p.locator('.nitem').count() === 2, 'two notes persisted');
    // add set
    await p.selectOption('#addset', 'photosynthesis'); await p.waitForTimeout(300);
    ok(await p.locator('.nitem').count() === 3, 'set added');
    await p.selectOption('#addset', 'photosynthesis'); await p.waitForTimeout(200);
    ok(await p.locator('.nitem').count() === 3, 'same set not duplicated');
    // search
    await p.fill('#find', 'stack'); ok(await p.locator('.nitem').count() === 1, 'search "stack" finds 1: ' + await p.locator('.nitem').count());
    await p.fill('#find', 'zzzz'); ok(await p.locator('#rail-empty:visible').count() === 1, 'no match message');
    await p.fill('#find', '');
    // url set
    await p.goto(BASE + 'workspace.html?set=mughal-empire'); await p.waitForTimeout(400);
    ok((await p.inputValue('#title')).startsWith('The Mughal Empire'), 'set from URL opened'); ok(!/set=/.test(p.url()), 'URL cleaned');
    await p.reload(); await p.waitForTimeout(300); ok(await p.locator('.nitem').count() === 4, 'reload does not duplicate');
    // delete
    await p.click('#del'); await p.waitForTimeout(150); ok(await p.locator('dialog[open]').count() === 1, 'confirm dialog open');
    await p.click('dialog button[data-r="0"]'); ok(await p.locator('.nitem').count() === 4, 'cancel keeps note');
    await p.click('#del'); await p.click('dialog button[data-r="1"]'); await p.waitForTimeout(200); ok(await p.locator('.nitem').count() === 3, 'delete removes note');
    // file import
    await p.setInputFiles('#file', { name: 'bio.txt', mimeType: 'text/plain', buffer: Buffer.from('Mitosis is the process in which a cell divides into two identical cells. During mitosis the chromosomes line up and are pulled apart. The spindle is a structure of fibres that pulls the chromosomes apart.') });
    await p.waitForTimeout(300); ok((await p.inputValue('#title')) === 'bio', 'text file opened as note');
    // wipe
    await p.click('#wipe'); await p.click('dialog button[data-r="1"]'); await p.waitForTimeout(200);
    ok(await p.locator('.nitem').count() === 1, 'wipe leaves a blank note');
    await p.reload(); await p.waitForTimeout(300); ok(await p.locator('.nitem').count() === 1, 'not re-seeded after wipe');
    const de = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(de[0] === de[1], 'no horizontal overflow ' + de);
    ok(errs.length === 0, 'no errors ' + JSON.stringify(errs));
    await ctx.close();
  }
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
