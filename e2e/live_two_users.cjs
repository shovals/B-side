// Two real users against the live Supabase project, driven in two browsers:
// sign up (manual artists) → discover each other → mutual like → match (realtime) →
// This or That (hidden until both finish) → chat both ways. Deletes its profiles at the end.
//
// Usage:
//   npx expo export --platform web --output-dir /tmp/web   # .env must point at Supabase
//   serve /tmp/web on http://127.0.0.1:8099 with SPA fallback
//   node e2e/live_two_users.cjs <screenshot-dir>
// In a proxied sandbox, Chromium needs HTTPS_PROXY (picked up below).
const { chromium } = require('playwright');
const S = process.argv[2];
const URL = process.env.APP_URL || 'http://127.0.0.1:8099';
const log = (...a) => console.log(...a);

async function signup(browser, name, artists, tag) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  pages.push(p);
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && p.errors.push(m.text()));
  await p.goto(URL + '/');
  await p.getByText('לבחור אמנים בעצמי').click();
  for (const a of artists) await p.getByText(a, { exact: true }).click();
  await p.getByPlaceholder('שם השיר').fill(tag);
  await p.getByPlaceholder('אמן', { exact: true }).fill(artists[0]);
  await p.getByText('המשך', { exact: true }).click();
  await p.getByText('עוד רגע מתחילים').waitFor();
  await p.locator('input:visible').first().fill(name);
  await p.getByText('המשך', { exact: true }).locator('visible=true').click();
  return p;
}

const RUN = Math.random().toString(36).slice(2, 6);
const pages = [];
(async () => {
  const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } } : {});
  const dana = await signup(b, `דנה-${RUN}`, ['Miles Davis', 'John Coltrane', 'Avishai Cohen'], 'So What');
  await dana.getByText(/אין כרגע אנשים חדשים|התאמה מוזיקלית/).first().waitFor({ timeout: 20000 });
  log('Dana signed up');
  const yoni = await signup(b, `יוני-${RUN}`, ['Miles Davis', 'Avishai Cohen', 'John Coltrane'], 'Wonderwall');
  await yoni.getByText(`דנה-${RUN}`).waitFor({ timeout: 20000 });
  log('Yoni sees Dana in Discover');
  await yoni.screenshot({ path: `${S}/live-1-yoni-discover.png` });

  // Dana refreshes to see Yoni, likes him: no match yet.
  // No reload: switching tabs should be enough to bring in people who just joined.
  await dana.getByRole('tab', { name: /התאמות/ }).click();
  await dana.getByRole('tab', { name: /גילוי/ }).click();
  await dana.getByText(`יוני-${RUN}`).waitFor({ timeout: 20000 });
  await dana.getByRole('button', { name: 'לייק' }).click();
  await dana.waitForTimeout(1500);
  log('Dana liked Yoni; match modal shown to Dana?', await dana.getByText('יש התאמה!').isVisible());

  // Yoni likes back → match.
  await yoni.getByRole('button', { name: 'לייק' }).click();
  await yoni.getByText('יש התאמה!').waitFor({ timeout: 15000 });
  log('Yoni got "It\'s a match!"');
  await yoni.screenshot({ path: `${S}/live-2-match.png` });

  // Dana should get the match in realtime (tab badge / matches list) without reloading.
  await dana.getByRole('tab', { name: /התאמות/ }).click();
  await dana.getByText(`יוני-${RUN}`).waitFor({ timeout: 15000 });
  log('Dana sees the match in realtime');

  // Yoni plays This or That.
  await yoni.getByText('למשחק זה או זה').click();
  for (let i = 0; i < 7; i++) {
    await yoni.getByText(`שאלה ${i + 1} מתוך 7`).waitFor({ timeout: 15000 });
    const btns = [];
    for (const x of await yoni.getByRole('button').all()) if (await x.isVisible()) btns.push(x);
    await btns[btns.length - 1].click();
  }
  await yoni.getByText(/מחכים ש/).waitFor({ timeout: 15000 });
  log('Yoni finished and is waiting for Dana');
  await yoni.screenshot({ path: `${S}/live-3-waiting.png` });

  // Dana opens the chat, sends a message, plays.
  await dana.getByText(`יוני-${RUN}`).locator("visible=true").first().click();
  await dana.getByPlaceholder('כתיבת הודעה…').fill('היי! ראיתי שאתה שומע Wonderwall');
  await dana.keyboard.press('Enter');
  await dana.getByText('זה או זה:').first().click();
  for (let i = 0; i < 7; i++) {
    await dana.getByText(`שאלה ${i + 1} מתוך 7`).waitFor({ timeout: 15000 });
    const btns = [];
    for (const x of await dana.getByRole('button').all()) if (await x.isVisible()) btns.push(x);
    await btns[btns.length - 2].click();
  }
  await dana.getByText('התוצאות').first().waitFor({ timeout: 15000 });
  log('Dana sees results');
  await dana.screenshot({ path: `${S}/live-4-results.png` });

  // Yoni: message from Dana arrives in realtime; game result too.
  await yoni.getByText('לצ׳אט').click();
  await yoni.getByText('היי! ראיתי שאתה שומע Wonderwall').waitFor({ timeout: 15000 });
  await yoni.getByText(/סיימתם את זה או זה/).waitFor({ timeout: 15000 });
  log('Yoni got Dana\'s message and the game result in realtime');
  await yoni.getByPlaceholder('כתיבת הודעה…').fill('חחח כן! איזה שיר אחרון שמעת?');
  await yoni.keyboard.press('Enter');
  await dana.goto(URL + '/discover');
  await dana.getByRole('tab', { name: /התאמות/ }).click();
  await dana.getByText(`יוני-${RUN}`).locator("visible=true").first().click();
  await dana.getByText('חחח כן! איזה שיר אחרון שמעת?').last().waitFor({ timeout: 15000 });
  log('Dana got Yoni\'s reply');
  await dana.screenshot({ path: `${S}/live-5-chat.png` });

  // Yoni blocks Dana from the chat; Dana's chat closes and the match disappears, in realtime.
  await yoni.getByRole('button', { name: 'אפשרויות נוספות' }).locator('visible=true').first().click();
  await yoni.getByText('⛔ חסימה').click();
  await yoni.getByRole('button', { name: 'חסימה', exact: true }).last().click();
  await yoni.getByText(/נחסם/).waitFor({ timeout: 15000 });
  await yoni.screenshot({ path: `${S}/live-6-blocked.png` });
  await yoni.getByRole('button', { name: 'סגירה' }).last().click();
  log('Yoni blocked Dana');
  await dana.getByText('השיחה הזו כבר לא זמינה.').waitFor({ timeout: 15000 });
  log('Dana\'s chat closed in realtime');
  await dana.screenshot({ path: `${S}/live-7-gone.png` });
  await dana.goto(URL + '/discover');
  await dana.getByRole('tab', { name: /התאמות/ }).click();
  await dana.waitForTimeout(2000);
  const still = await dana.getByText(`יוני-${RUN}`).locator('visible=true').count();
  if (still) throw new Error('Yoni still shows in Dana\'s matches after the block');
  await yoni.goto(URL + '/profile');
  await yoni.getByText(`דנה-${RUN}`).waitFor({ timeout: 15000 });
  log('Match gone for Dana; Dana listed under Yoni\'s blocked users');

  log('ERRORS dana:', JSON.stringify(dana.errors), 'yoni:', JSON.stringify(yoni.errors));
})()
  .catch(async (e) => {
    for (const [i, pg] of pages.entries()) {
      await pg.screenshot({ path: `${S}/fail-${i}.png` }).catch(() => {});
      log(`page ${i} url=${pg.url().replace(URL, '')} text=`, (await pg.locator('body').innerText().catch(() => '')).replace(/\n+/g, ' | ').slice(0, 300));
    }
    console.error('FAIL', e.message.split('\n').slice(0, 4).join(' | ')); process.exitCode = 1; })
  .finally(async () => {
    // Always delete the test profiles, even after a failure.
    let n = 0;
    for (const p of pages) {
      try {
        await p.goto(URL + '/profile');
        await p.getByText('התנתקות ומחיקת הנתונים').click({ timeout: 10000 });
        await p.getByText('לבחור אמנים בעצמי').waitFor({ timeout: 15000 });
        n++;
      } catch {}
    }
    log(`cleanup: deleted ${n} of ${pages.length} test profiles`);
    process.exit();
  });
