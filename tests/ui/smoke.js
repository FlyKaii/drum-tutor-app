// Browser smoke tests. Usage: node ui/smoke.js http://127.0.0.1:PORT [song_id]
const { chromium } = require('playwright');
const base = process.argv[2];
const songId = process.argv[3];
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${info}`); };

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const txt = sel => page.evaluate(s => document.querySelector(s).textContent, sel);

  await page.goto(base + '/?demo');
  await page.waitForTimeout(800);
  check('demo loads', (await txt('#songTitle')) === 'Demo Groove');
  check('parts listed', (await page.locator('#sectionList .part').count()) === 7);
  check('3D canvas present', (await page.locator('#view3d canvas').count()) === 1);

  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  const t1 = await txt('#time');
  check('playback advances', !t1.startsWith('0:00'), t1);
  await page.keyboard.press('Space');

  await page.locator('#sectionList .part', { hasText: 'Chorus 1' }).locator('[data-a=loop]').click();
  check('loop a part', (await txt('#hudLoop')).includes('13–20'), await txt('#hudLoop'));
  await page.keyboard.press('-'); await page.keyboard.press('-');
  check('slow down', (await txt('#speedReadout')) === '90%');
  await page.keyboard.press(']');
  check('leaving loop turns it off', await page.evaluate(() => document.querySelector('#hudLoop').classList.contains('hidden')));
  await page.keyboard.press('ArrowRight');
  check('bar step', (await txt('#hudPos')).startsWith('Bar 22'), await txt('#hudPos'));
  await page.keyboard.press('.');
  check('note step names the hit', (await txt('#toast')).length > 3, await txt('#toast'));

  // loop wraps and tempo trainer speeds up
  await page.keyboard.press('1');
  await page.click('#tabs [data-tab=practice]');
  await page.check('#trainerOn');
  await page.selectOption('#trEvery', '1');
  await page.keyboard.press('Space');
  await page.waitForTimeout(9000);
  await page.keyboard.press('Space');
  const sp = parseInt(await txt('#speedReadout'));
  check('tempo trainer ramps', sp > 60, sp + '%');

  // edit + undo
  await page.click('#tabs [data-tab=edit]');
  await page.click('#editToggle');
  const before = await page.evaluate(() => document.querySelector('#editInfo').textContent);
  const box = await page.locator('#highway').boundingBox();
  await page.mouse.click(box.x + box.width * 0.7, box.y + 26 + (box.height - 32) / 8 * 3.5);
  check('edit adds note', (await txt('#editInfo')).includes('Unsaved'));
  await page.keyboard.press('Control+z');
  check('undo', (await txt('#editInfo')).includes('Undone'));

  if (songId) {
    await page.goto(base + '/?song=' + songId);
    await page.waitForTimeout(1500);
    check('analyzed song loads', (await page.locator('#sectionList .part').count()) >= 1);
    const srcs = await page.evaluate(() => [...document.querySelectorAll('#sourceSeg button')].map(b => b.dataset.src + ':' + !b.disabled).join(','));
    check('all stems available', srcs === 'mix:true,drums:true,backing:true,none:true', srcs);
    await page.click('#tabs [data-tab=sound]');
    for (const src of ['drums', 'backing', 'mix']) {
      await page.click(`#sourceSeg [data-src=${src}]`);
      await page.keyboard.press('Space'); await page.waitForTimeout(1200); await page.keyboard.press('Space');
    }
    check('stem switching plays', !(await txt('#time')).startsWith('0:00'), await txt('#time'));
  }

  // phone layout: nothing hidden under the transport bar
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  m.on('pageerror', e => errors.push('mobile: ' + e.message));
  await m.goto(base + '/?demo'); await m.waitForTimeout(800);
  const overlap = await m.evaluate(() => {
    const hw = document.querySelector('#highway').getBoundingClientRect();
    const tp = document.querySelector('.transport').getBoundingClientRect();
    return hw.bottom - tp.top;
  });
  check('mobile highway clear of transport', overlap <= 1, `overlap ${overlap}px`);

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  process.exit(results.every(r => r.ok) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
