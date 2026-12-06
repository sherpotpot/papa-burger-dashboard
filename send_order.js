const { chromium } = require('playwright');

(async () => {
  const day = new Date().toLocaleString('en-US', {
    timeZone: 'Asia/Manila',
    weekday: 'short'
  });

  let lines = [];

  if (day === 'Tue' || day === 'Sun') {
    lines = [
      'Hi! Papa Burger bun order:',
      '- 120 - Burger Buns',
      '- 40 - 4in hotdog buns',
      '- 20 - 6in hotdog buns'
    ];
  } else if (day === 'Thu') {
    lines = [
      'Hi! Papa Burger bun order:',
      '- 150 - Burger Buns',
      '- 50 - 4in hotdog buns',
      '- 20 - 6in hotdog buns'
    ];
  } else {
    console.log('Not an order day (' + day + '). Exiting.');
    process.exit(0);
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
  });

  // Load saved cookies (fix domain/sameSite formatting for Playwright)
  const rawCookies = JSON.parse(process.env.FB_COOKIES);
  const cleanCookies = rawCookies.map(c => ({
    name: c.name,
    value: c.value,
    domain: c.domain.startsWith('.') ? c.domain : '.' + c.domain.replace(/^www\./, ''),
    path: c.path || '/',
    secure: true,
    httpOnly: Boolean(c.httpOnly),
    sameSite: 'None'
  }));
  await context.addCookies(cleanCookies);

  const threadUrl = (process.env.THREAD_URL || '').trim();
  const page = await context.newPage();
  await page.goto(threadUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);

  // Print current URL and page title so we can verify login succeeded
  console.log('Current URL:', page.url());
  console.log('Page Title:', await page.title());

  // Dismiss any Messenger E2EE PIN / Restore popup if present
  const dismissSelectors = [
    '[aria-label="Close"]',
    'text="Don\'t restore"',
    'text="Continue without restoring"'
  ];
  for (const sel of dismissSelectors) {
    const btn = page.locator(sel).first();
    if (await btn.isVisible().catch(() => false)) {
      console.log('Dismissing popup:', sel);
      await btn.click();
      await page.waitForTimeout(1500);
    }
  }

  // Locate the Messenger chat input box
  const textbox = page.locator('[aria-label="Message"], [role="textbox"]').last();
  await textbox.waitFor({ state: 'visible', timeout: 30000 });
  await textbox.click();

  // Type each line using Shift+Enter so it sends as one clean message
  for (let i = 0; i < lines.length; i++) {
    await page.keyboard.type(lines[i], { delay: 30 });
    if (i < lines.length - 1) {
      await page.keyboard.down('Shift');
      await page.keyboard.press('Enter');
      await page.keyboard.up('Shift');
    }
  }

  await page.keyboard.press('Enter');
  console.log('Order sent successfully for ' + day);
  await page.waitForTimeout(4000);
  await browser.close();
})();
