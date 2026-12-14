// Run against Vite preview with Playwright, pngjs and Chrome. A WebGL readback
// alone misses compositor failures in the iframe behind the transparent screen.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const url = process.argv[2] || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({channel:'chrome', args:['--enable-gpu','--mute-audio']});

function screenBrightness(png, {x,y}) {
    const {width,height,data} = PNG.sync.read(Buffer.from(png, 'base64'));
    let sum = 0;
    for (let row = -3; row <= 3; row++) {
        for (let col = -3; col <= 3; col++) {
            const i = 4*((Math.round(y*height)+row)*width + Math.round(x*width)+col);
            sum += data[i] + data[i+1] + data[i+2];
        }
    }
    return sum/(7*7*3);
}

async function exercise(mobile) {
    const viewport = mobile ? {width:390,height:844} : {width:1600,height:1000};
    const page = await browser.newPage({
        viewport, isMobile:mobile, hasTouch:mobile, deviceScaleFactor:2,
        colorScheme:'light', reducedMotion:'no-preference',
    });
    const session = await page.context().newCDPSession(page);
    const frames = [];
    session.on('Page.screencastFrame', ({metadata,data,sessionId}) => {
        frames.push({time:1000*metadata.timestamp, png:data});
        session.send('Page.screencastFrameAck',{sessionId}).catch(() => {});
    });
    await page.goto(url);
    await page.locator('#computer-screen.is-loaded').waitFor({state:'attached'});
    await session.send('Page.startScreencast',{
        format:'png',maxWidth:640,maxHeight:640,everyNthFrame:1,
    });
    // Record layout at animation cadence. Do not block presentation with
    // single-frame screenshots or insert pauses into the camera animation.
    await page.evaluate(() => {
        const display = document.querySelector('#computer-screen');
        window.displayPath = [];
        function sample() {
            const view = document.body.dataset.view;
            if (view === 'transition') {
                const r = display.getBoundingClientRect();
                window.displayPath.push({
                    time:performance.timeOrigin + performance.now(),
                    x:(r.left + r.width/2)/innerWidth, y:(r.top + r.height/2)/innerHeight,
                });
            }
            if (view !== 'desk') requestAnimationFrame(sample);
        }
        sample();
    });
    if (mobile) await page.locator('#enter').tap();
    else await page.keyboard.press('Enter');
    await page.locator('body[data-view=desk]').waitFor();
    await session.send('Page.stopScreencast');
    const path = await page.evaluate(() => window.displayPath);
    await page.close();

    // In the middle third of the move, the door has cleared the screen.
    // The lake wallpaper reads around 60–110 here. When the iframe drops
    // out, the entry background shines through the cutout at about 245.
    const first = path[0].time, duration = path.at(-1).time - first;
    const samples = [];
    for (const {time,png} of frames) {
        const t = (time - first) / duration;
        if (t < .34 || t > .72) continue;
        const point = path.findLast(p => p.time <= time);
        if (time - point.time > 80) continue;
        samples.push(screenBrightness(png,point));
    }
    const flashed = samples.filter(value => value > 220).length;
    console.log(viewport.width, 'px at DPR 2,', samples.length, 'samples,',
        flashed, 'white frames, peak brightness', Math.round(Math.max(...samples)));
    assert(samples.length >= 8, 'Not enough presented frames during entry');
    return flashed;
}

try {
    const desktop = await exercise(false);
    const mobile = await exercise(true);
    assert.equal(desktop + mobile, 0, 'Monitor flashed while crossing the doorway');
} finally {
    await browser.close();
}
