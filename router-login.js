
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: false });
  const page = await browser.newPage();
  
  // Login
  await page.goto('http://192.168.1.1/');
  await page.type('#username', 'admin');
  await page.type('#password', 'babygirl');
  await page.click('#login-button'); // Adjust selector as needed
  await page.waitForNavigation();
  
  // Save page content
  const content = await page.content();
  console.log(content);
  
  // Take screenshot
  await page.screenshot({ path: 'router_dashboard.png', fullPage: true });
  
  // Keep browser open
  // await browser.close();
})();

