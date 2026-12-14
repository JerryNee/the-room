// Run after npm run build with Playwright and a locally installed Chrome or WebKit.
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
    const tap = (x,y) => {
        const {width,height} = page.viewportSize();
        return mobile ? page.touchscreen.tap(x*width,y*height) : page.mouse.click(x*width,y*height);
    };
    const view = name => page.locator('body[data-view="' + name + '"]').waitFor();
    const at = name => page.waitForFunction(text =>
        document.querySelector('#room-status').textContent.startsWith(text),name);
    const playback = (title, playing) => page.waitForFunction(([title,playing]) => {
        const p = window.jerryCafe;
        return p.title === title && p.playing === playing && (!playing || p.time > .05);
    }, [title, playing]);
    page.setDefaultTimeout(18000);
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => {
        if (msg.type() === 'error' || /WebGL.*(?:error|invalid)/i.test(msg.text())) errors.push(msg.text());
    });
    page.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + res.url()); });
    await page.goto(url);
    const display = page.locator('#computer-screen');
    await page.locator('#computer-screen.is-loaded').waitFor({ state:'attached' });
    if (mobile) await press(page.locator('#enter'));
    else await page.keyboard.press('Enter');
    await view('desk');
    assert.equal(await page.evaluate(() => window.jerryCafe.audio.src), '');
    assert.equal(await page.locator('#welcome:visible,.room-header:visible,.room-footer:visible').count(),0);

    // Use projected objects, not in-page shortcuts or application commands.
    const held = page.locator('canvas.held-print');
    await tap(...(mobile ? [.61,.326] : [.601,.18]));
    await held.waitFor({state:'visible'});
    await page.waitForTimeout(mobile ? 140 : 850);
    await tap(.5,.5);
    await page.waitForTimeout(mobile ? 130 : 480);
    if (mobile) await page.goBack();
    else await tap(.93,.93);
    await held.waitFor({state:'hidden'});
    assert.equal(new URL(page.url()).hash,'');
    await tap(...(mobile ? [.9,.62] : [.804,.81]));
    await at('Notebook');
    await tap(.2,.82);
    await at('Desk');
    await tap(...(mobile ? [.19,.473] : [.33,.51]));
    await page.locator('body.evening').waitFor();

    const radio = () => tap(...(mobile ? [.18,.566] : [.328,.665]));
    await radio();
    await at('Radio');
    await playback('Window Seat',true);
    await tap(...(mobile ? [.745,.557] : [.647,.61]));
    await playback('Almond Latte',true);
    await page.mouse.move(viewport.width*(mobile ? .745 : .65),viewport.height*.495);
    await page.mouse.down();
    await page.mouse.move(viewport.width*(mobile ? .83 : .70),viewport.height*.485,{steps:6});
    await page.mouse.up();
    const before = await page.evaluate(() => [window.jerryCafe.level,window.jerryCafe.time]);
    assert.ok(before[0]>.36);
    await tap(.87,.92);
    await at('Desk');

    const open = async () => {
        const s = await display.boundingBox();
        const {width,height} = page.viewportSize();
        assert(s && s.width>width*.18 && s.x>0);
        await tap((s.x+s.width/2)/width,(s.y+s.height/2)/height);
        await view('computer');
    };
    // The phone changes its iframe dimensions only behind the aligned wallpaper.
    // Exercise real motion in both directions before the reduced-motion checks.
    if (mobile) {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.evaluate(() => {
            const panel = document.querySelector('#css');
            const screen = document.querySelector('#computer-screen');
            const observations = [];
            const observer = new MutationObserver(() => {
                const expanded = document.body.classList.contains('expanded');
                if (expanded === (observations.at(-1)?.expanded ?? false)) return;
                const layer = getComputedStyle(panel, '::after');
                observations.push({
                    expanded, inert: panel.inert, covered: Number(layer.opacity) > .9 && layer.content !== 'none',
                    sameFrame: screen === document.querySelector('#computer-screen'),
                });
            });
            observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
            window.finishMonitorCheck = () => { observer.disconnect(); return observations; };
        });
        await open();
        await press(page.frameLocator('#computer-screen').locator('.v2-back-button'));
        await view('desk');
        const changes = await page.evaluate(() => window.finishMonitorCheck());
        assert.deepEqual(changes, [true, false].map(expanded =>
            ({ expanded, inert: true, covered: true, sameFrame: true })));
        assert.equal(await page.locator('#css.is-reframing, body.expanded').count(), 0);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        console.log('Mobile monitor handoff passed in both directions.');
    }
    await open();
    const desktop = await (await display.elementHandle()).contentFrame();
    assert(await desktop.evaluate(() => window.jerryCafe === window.parent.jerryCafe &&
        window.jerryCafe.audio === window.parent.jerryCafe.audio));
    const music = desktop.locator('.os-shortcut[data-app="music"]');
    await press(music);
    await desktop.getByRole('heading',{name:'Almond Latte'}).waitFor();
    assert.equal(Number(await desktop.locator('.record-level').inputValue()),Math.round(before[0]*100));
    assert(await page.evaluate(time => window.jerryCafe.time > time,before[1]));
    await press(desktop.getByRole('button',{name:'Mute music',exact:true}));
    await page.waitForFunction(() => window.jerryCafe.muted);
    await press(desktop.locator('.record-controls [aria-label="Unmute music"]'));
    await page.waitForFunction(() => !window.jerryCafe.muted);

    // Let the media element fire a real ended event.
    await page.evaluate(() => {
        const audio = window.jerryCafe.audio;
        audio.currentTime = audio.duration - .25;
    });
    await playback('After the Rain',true);
    if (mobile) {
        assert.equal(await desktop.locator('#expand').count(),0);
        for (const size of [{width:844,height:390},viewport]) {
            await page.setViewportSize(size);
            await desktop.waitForFunction(({width,height}) =>
                Math.abs(innerWidth-width)<2 && innerHeight<=height && innerHeight>height-95,size);
            const button = await desktop.locator('.v2-back-button').boundingBox();
            assert(button && button.height>=43 && button.x+button.width<=size.width+1);
            await press(desktop.locator('.record-play'));
            await playback('After the Rain',false);
            await press(desktop.locator('.record-play'));
            await playback('After the Rain',true);
        }
    } else {
        await press(desktop.locator('#expand'));
        await page.locator('body.expanded').waitFor();
        await press(desktop.locator('#expand'));
        await page.locator('body:not(.expanded)').waitFor();
    }
    await press(desktop.locator('[aria-label="Minimize window"]').first());
    await desktop.locator('.os-window-layer.is-active').waitFor({state:'hidden'});
    await playback('After the Rain',true);
    if (mobile) await press(desktop.locator('.v2-back-button'));
    else await page.keyboard.press('Escape');
    await view('desk');
    await radio();
    await at('Radio');
    await playback('After the Rain',true);
    await tap(.425,.46);
    await playback('After the Rain',false);
    const paused = await page.evaluate(() => window.jerryCafe.time);
    await tap(.87,.92);
    await at('Desk');
    await open();
    await press(music);
    await desktop.locator('.record-play[aria-label="Play"]').waitFor();
    assert.equal(await page.evaluate(() => window.jerryCafe.time),paused);
    await press(desktop.locator('.record-play'));
    await playback('After the Rain',true);
    await press(desktop.getByRole('button',{name:'Close window',exact:true}));
    await playback('After the Rain',false);
    await press(desktop.locator('.v2-back-button'));
    await view('desk');
    await radio();
    await at('Radio');
    assert(await page.evaluate(() => !window.jerryCafe.playing && window.jerryCafe.time>0));
    const gl = await page.locator('#webgl canvas').evaluateAll(canvases =>
        canvases.map(canvas => (canvas.getContext('webgl2') || canvas.getContext('webgl')).getError()));
    assert.deepEqual(gl,[0,0]);
    await page.close();
    console.log(mobile ? 'Touch, rotation and two-way playback passed.' : 'Desktop and two-way playback passed.');
}

try {
    await exercise(false);
    await exercise(true);
    assert.deepEqual(errors,[]);
} finally {
    await browser.close();
}
