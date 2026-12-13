// Optional release check using Playwright and a locally installed Chrome or WebKit.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium, webkit } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://127.0.0.1:4173/';
const browser = process.env.BROWSER === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--mute-audio'] });
const errors = [];

async function exercise(mobile) {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const page = await browser.newPage({
        viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
        reducedMotion: mobile ? 'reduce' : 'no-preference',
    });
    const press = locator => mobile ? locator.tap() : locator.click();
    const button = selector => press(page.locator(selector));
    const waitForView = name => page.locator('body[data-view="' + name + '"]').waitFor();
    page.setDefaultTimeout(20000);
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => {
        if (msg.type() === 'error' || /WebGL.*(?:error|invalid)/i.test(msg.text())) errors.push(msg.text());
    });
    page.on('response', res => {
        if (res.status() >= 400) errors.push(res.status() + ' ' + res.url());
    });
    await page.goto(url);
    const display = page.locator('#computer-screen');
    await page.locator('#computer-screen.is-loaded').waitFor({ state: 'attached' });
    if (mobile) await button('#enter');
    else await page.keyboard.press('Enter');
    await waitForView('desk');
    await button('#light');
    await page.locator('body.evening').waitFor();
    const screen = await display.boundingBox();
    assert(screen && screen.width > viewport.width * .18 && screen.x > 0);
    const center = [screen.x + screen.width / 2, screen.y + screen.height / 2];
    if (mobile) await page.touchscreen.tap(...center);
    else await page.mouse.click(...center);
    await waitForView('computer');
    const desktop = await (await display.elementHandle()).contentFrame();
    const music = desktop.locator('.os-shortcut[data-app="music"]');
    await press(music);
    await press(desktop.locator('.record-play'));
    await desktop.waitForFunction(() => document.querySelector('audio')?.currentTime > 0);
    await desktop.evaluate(() => {
        const audio = document.querySelector('audio');
        audio.currentTime = audio.duration - .25;
    });
    await desktop.waitForFunction(() => {
        const audio = document.querySelector('audio');
        return audio.src.includes('almond') && !audio.paused && audio.currentTime > 0;
    });
    if (mobile) {
        for (const size of [{width: 844, height: 390}, viewport]) {
            await page.setViewportSize(size);
            await desktop.waitForFunction(({width, height}) =>
                Math.abs(innerWidth - width) < 2 && innerHeight <= height && innerHeight > height - 95, size);
            const control = await desktop.locator('.record-play').boundingBox();
            assert(control && control.x >= 0 && control.y >= 0 &&
                control.x + control.width <= size.width && control.y + control.height <= size.height);
            assert.equal(await desktop.locator('audio').evaluate(audio => audio.paused), false);
            await press(desktop.locator('.record-play'));
            await desktop.waitForFunction(() => document.querySelector('audio').paused);
            await press(desktop.locator('.record-play'));
            await desktop.waitForFunction(() => !document.querySelector('audio').paused);
        }
    }
    await press(desktop.locator('[aria-label="Minimize window"]').first());
    await desktop.locator('.os-window-layer.is-active').waitFor({state: 'hidden'});
    assert.equal(await desktop.locator('audio').evaluate(audio => audio.paused), false);
    await press(music);
    const audio = await desktop.locator('audio').elementHandle();
    await press(desktop.locator('[aria-label="Close window"]').first());
    await desktop.waitForFunction(element => element.paused, audio);
    if (mobile) await button('.v2-back-button');
    else await page.keyboard.press('Escape');
    await waitForView('desk');
    const error = await page.locator('canvas.has-entry').evaluate(canvas =>
        (canvas.getContext('webgl2') || canvas.getContext('webgl')).getError());
    assert.equal(error, 0);
    await page.close();
    console.log(mobile ? 'Touch and rotation passed.' : 'Desktop passed.');
}

try {
    await exercise(false);
    await exercise(true);
    assert.deepEqual(errors, []);
} finally {
    await browser.close();
}
