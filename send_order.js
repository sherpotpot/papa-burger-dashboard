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

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled']
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
  });

  const rawCookies = JSON.parse(process.env.FB_COOKIES);
  const cleanCookies = rawCookies.map(c => {
    const cookie = {
      name: c.name,
      value: String(c.value),
      domain: c.domain.startsWith('.') ? c.domain : '.' + c.domain.replace(/^www\./, ''),
      path: c.path || '/',
      secure: c.secure !== false,
      httpOnly: Boolean(c.httpOnly)
    };
    if (c.expirationDate && typeof c.expirationDate === 'number') {
      cookie.expires = Math.floor(c.expirationDate);
    }
    return cookie;
  });

  await context.addCookies(cleanCookies);

  const threadUrl = (process.env.THREAD_URL || '').trim();
  const page = await context.newPage();
  await page.goto(threadUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);

  const currentUrl = page.url();
  console.log('Current URL:', currentUrl);
  console.log('Page Title:', await page.title());

  if (currentUrl.includes('login') || currentUrl.includes('checkpoint')) {
    await browser.close();
    throw new Error('Facebook redirected to login/checkpoint. Session cookies were not accepted on this cloud IP.');
  }

  const dismissSelectors = [
    '[aria-label="Close"]',
    'text="Don\'t restore"',
    'text="Continue without restoring"'
  ];
  for (const sel of dismissSelectors) {
    const btn = page.locator(sel).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(1000);
    }
  }

  const textbox = page.locator('[aria-label="Message"], [role="textbox"]').last();
  await textbox.waitFor({ state: 'visible', timeout: 10000 });
  await textbox.click();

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
