const { chromium } = require('playwright');

(async () => {
  const day = new Date().toLocaleString('en-US', {
    timeZone: 'Asia/Manila',
    weekday: 'short'
  });

  let message = '';

  if (day === 'Tue' || day === 'Sun') {
    message = [
      'Hi! Papa Burger bun order:',
      '- 120 - Burger Buns',
      '- 40 - 4in hotdog buns',
      '- 20 - 6in hotdog buns'
    ].join('\n');
  } else if (day === 'Thu') {
    message = [
      'Hi! Papa Burger bun order:',
      '- 150 - Burger Buns',
      '- 50 - 4in hotdog buns',
      '- 20 - 6in hotdog buns'
    ].join('\n');
  } else {
    console.log('Not an order day (' + day + '). Exiting.');
    process.exit(0);
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
  });

  // Load saved cookies
  const rawCookies = JSON.parse(process.env.FB_COOKIES);
  const cleanCookies = rawCookies.map(c => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path || '/',
    secure: Boolean(c.secure),
    httpOnly: Boolean(c.httpOnly),
    sameSite: ['Strict', 'Lax', 'None'].includes(c.sameSite) ? c.sameSite : 'Lax'
  }));
  await context.addCookies(cleanCookies);

  const page = await context.newPage();
  const threadUrl = (process.env.THREAD_URL || '').trim();
if (!threadUrl.startsWith('http')) {
  throw new Error('THREAD_URL secret is empty or missing https://');
}
await page.goto(threadUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);

  // Dismiss any Messenger PIN / restore backup popup if shown
  const closeBtn = page.locator('[aria-label="Close"]').first();
  if (await closeBtn.isVisible().catch(() => false)) {
    await closeBtn.click();
    await page.waitForTimeout(1000);
  }

  // Type and send the order
  const textbox = page.locator('[role="textbox"][contenteditable="true"]').last();
  await textbox.waitFor({ state: 'visible', timeout: 30000 });
  await textbox.click();
  await textbox.fill(message);
  await page.keyboard.press('Enter');

  console.log('Order sent successfully for ' + day);
  await page.waitForTimeout(4000);
  await browser.close();
})();
