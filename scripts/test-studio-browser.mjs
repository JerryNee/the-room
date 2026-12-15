// Run after npm run build with Playwright and a locally installed Chrome or WebKit.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium, webkit } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://127.0.0.1:4173/';
const browser = process.env.BROWSER === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--mute-audio'] });
const errors = [];

// The toolbar interpolates more slowly than the foreground text. Sample
// its paint so rgb() and color(srgb ...) serialization give the same result.
const waitForAppearance = (frame, phase) => frame.waitForFunction(phase => {
    const bar = document.querySelector('.os-toolbar');
    if (!bar) return false;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = getComputedStyle(bar).backgroundColor;
    ctx.fillRect(0,0,1,1);
    const [red,,,alpha] = ctx.getImageData(0,0,1,1).data;
    return alpha > 0 && (phase === 'day' ? red > 235 : phase === 'night' ? red < 40 : red > 65 && red < 205);
}, phase, { timeout: 4500 });

async function exercise(mobile) {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const page = await browser.newPage({
        viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
        colorScheme: 'dark',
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
    // Count actual sample starts in JianweiOS, independently of the browser's
    // audio output device and the radio's HTML media element.
    await page.addInitScript(() => {
        if (window === window.parent) return;
        window.inputSounds = 0;
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            start.apply(this, args);
            if (this.buffer?.length) window.inputSounds++;
        };
    });
    await page.goto(url);
    const display = page.locator('#computer-screen');
    await page.locator('#computer-screen.is-loaded').waitFor({ state:'attached' });
    if (mobile) await press(page.locator('#enter'));
    else await page.keyboard.press('Enter');
    await view('desk');
    // Deliberately oppose the room lighting in both browser appearances.
    const desktop = await (await display.elementHandle()).contentFrame();
    const checkSounds = async (expected, action) => {
        const before = await desktop.evaluate(() => window.inputSounds);
        await action();
        if (expected) await desktop.waitForFunction(n => window.inputSounds >= n, before+expected, {timeout:3000});
        assert.equal(await desktop.evaluate(() => window.inputSounds) - before, expected, 'Input sound count');
    };
    const roomMenuAction = async name => {
        const menu = desktop.locator('.os-start-menu');
        assert(await menu.isHidden());
        await press(desktop.getByRole('button',{name:'JianweiOS menu',exact:true}));
        await menu.waitFor();
        if (mobile) assert.equal(await menu.getByRole('button',{name:/Expand desktop|Fit to display/}).count(),0);
        await press(menu.getByRole('button',{name,exact:true}));
        await menu.waitFor({state:'hidden'});
    };
    await waitForAppearance(desktop, 'day');
    await page.emulateMedia({ colorScheme: 'light' });
    assert.equal(await page.evaluate(() => window.jerryCafe.audio.src), '');
    assert.equal(await page.locator('#welcome:visible,.room-header:visible,.room-footer:visible').count(),0);

    const tapMonitor = async () => {
        const s = await display.boundingBox();
        const {width,height} = page.viewportSize();
        assert(s && s.width>width*.18 && s.x>0);
        await tap((s.x+s.width/2)/width,(s.y+s.height/2)/height);
    };
    const open = async () => {
        await tapMonitor();
        await view('computer');
    };
    const reflection = () => page.evaluate(() => Number(getComputedStyle(document.body,'::after').opacity));
    const glass = page.frameLocator('#computer-screen').locator('#monitor-glass');
    await glass.waitFor({state:'attached'});
    const edgeLight = () => glass.evaluate(el => Number(getComputedStyle(el,'::after').opacity));
    assert.equal(await edgeLight(),0);
    assert(await glass.evaluate(el => ['', '::before', '::after'].every(pseudo =>
        !getComputedStyle(el,pseudo).backgroundImage.includes('url('))), 'Unexpected surface texture');
    if (!mobile) {
        // Use the projected display to check the actual camera, including
        // the small pointer-driven parallax after a left-button drag ends.
        const desk = await display.boundingBox();
        // Sample WebGL alpha over the live iframe. The reflection starts on
        // the left and travels into the right half as the camera orbits.
        const windowOnGlass = turned => page.waitForFunction(turned => {
            const canvas = document.querySelector('#webgl canvas');
            const {x,y,width,height} = document.querySelector('#computer-screen').getBoundingClientRect();
            const sx = canvas.width/innerWidth, sy = canvas.height/innerHeight;
            const sample = document.createElement('canvas');
            sample.width = 40;
            sample.height = 16;
            const ctx = sample.getContext('2d');
            ctx.drawImage(canvas,x*sx,(y+.2*height)*sy,width*sx,.6*height*sy,0,0,40,16);
            const alpha = col => {
                const pixels = ctx.getImageData(col,0,8,16).data;
                let sum = 0;
                for (let i=3; i<pixels.length; i+=4) sum += pixels[i];
                return sum/(8*16);
            };
            const left = alpha(7), right = alpha(24);
            return turned ? right>15 && right<80 : left>15 && left<80 && right<5;
        },turned);
        await windowOnGlass(false);
        await page.mouse.move(662,804);
        await page.mouse.down();
        await page.mouse.move(535,804,{steps:8});
        await windowOnGlass(true);
        await page.mouse.move(945,732,{steps:14});
        await page.waitForFunction(x =>
            Math.abs(document.querySelector('#computer-screen').getBoundingClientRect().x - x) > 25,desk.x);
        await page.mouse.up();
        await page.mouse.move(720,450);
        await page.waitForFunction(({x,width}) => {
            const box = document.querySelector('#computer-screen').getBoundingClientRect();
            return Math.abs(box.x-x) < 1 && Math.abs(box.width-width) < 1;
        },desk);
        await windowOnGlass(false);
        console.log('Projected window followed the camera across the display and back.');
        await page.mouse.move(172,220);
        await page.waitForFunction(width =>
            document.querySelector('#computer-screen').getBoundingClientRect().width > width+3,desk.width);
        await page.mouse.move(1240,740);
        await page.waitForFunction(width =>
            document.querySelector('#computer-screen').getBoundingClientRect().width < width-3,desk.width);
        console.log('Mouse orbit released to the desk and pointer parallax resumed.');

        // The live desktop moves above the reflected window when the camera
        // settles. The light must already be gone before that layer changes.
        const daylight = await reflection();
        const clockInset = () => desktop.locator('.os-toolbar-time').evaluate(el =>
            innerWidth - el.getBoundingClientRect().right);
        const inset = await clockInset();
        assert(inset >= 0 && inset < 32, 'Clock should end the toolbar');
        assert(daylight > .9);
        const midReflection = () => page.waitForFunction(() => {
            const light = Number(getComputedStyle(document.body,'::after').opacity);
            return document.body.dataset.view === 'transition' && light > .1 && light < .8;
        });
        await tapMonitor();
        await midReflection();
        await page.keyboard.press('Escape');
        await view('desk');
        assert.equal(await reflection(),daylight);
        await tapMonitor();
        await midReflection();
        await view('computer');
        assert.equal(await reflection(),0);
        assert(await edgeLight() > 0);
        assert.equal(await desktop.getByRole('button',{name:/Expand desktop|Fit to display|Back to room/}).count(),0);
        assert(Math.abs(await clockInset() - inset) < 1, 'Clock shifted on approach');
        await page.keyboard.press('Escape');
        await midReflection();
        await view('desk');
        assert.equal(await reflection(),daylight);
        assert.equal(await edgeLight(),0);
        console.log('Daylight reflection faded on approach, return and interrupted approach.');
    }

    // Use projected objects, not in-page shortcuts or application commands.
    const held = page.locator('canvas.held-print');
    if (!mobile) await page.evaluate(() => {
        const samples = window.printOpacity = [];
        function sample() {
            const print = document.querySelector('canvas.held-print');
            if (print?.hidden && samples.length) return;
            if (print && !print.hidden) samples.push(Number(getComputedStyle(print).opacity));
            requestAnimationFrame(sample);
        }
        sample();
    });
    await tap(...(mobile ? [.61,.326] : [.601,.18]));
    await held.waitFor({state:'visible'});
    await page.waitForTimeout(mobile ? 140 : 850);
    await tap(.5,.5);
    await page.waitForTimeout(mobile ? 130 : 480);
    if (mobile) await page.goBack();
    else await tap(.93,.93);
    await held.waitFor({state:'hidden'});
    if (!mobile) {
        const samples = await page.evaluate(() => window.printOpacity);
        const full = samples.indexOf(1);
        const intermediate = v => v > 0 && v < 1;
        assert(full > 0 && samples.slice(0,full).some(intermediate), 'Missing pickup light transition');
        assert(samples.slice(full+1).some(intermediate), 'Missing return light transition');
        console.log('Mounted and foreground lighting blended on pickup and return.');
    }
    assert.equal(new URL(page.url()).hash,'');
    await tap(...(mobile ? [.9,.62] : [.804,.81]));
    await at('Notebook');
    await tap(.2,.82);
    await at('Desk');
    await tap(...(mobile ? [.19,.473] : [.33,.51]));
    await page.locator('body.evening').waitFor();
    if (!mobile) await waitForAppearance(desktop, 'transition');
    await waitForAppearance(desktop, 'night');
    console.log(mobile ? 'Room appearance passed with reduced motion.' : 'Desktop appearance followed the lamp through dusk.');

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

    const checkGlass = async ({width, height}) => {
        const w = Math.min(width * .948, height * .9 * 16/9);
        await desktop.waitForFunction(w => document.documentElement.classList.contains('in-monitor') &&
            Math.abs(innerWidth - w) <= 1 && Math.abs(innerHeight - w*9/16) <= 1, w);
        const box = await display.boundingBox();
        assert(Math.abs(box.width - w) < 1 && Math.abs(box.height - w*9/16) < 1);
        assert(box.x>0 && box.y>0 && box.x+box.width<width && box.y+box.height<height);
        assert.equal(await page.locator('body.expanded').count(),0);
    };
    if (mobile) {
        // The same landscape desktop stays on the physical display throughout
        // the dolly. Test real motion, including an edge tap on the narrow rim.
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const initial = await desktop.evaluate(() => [innerWidth, innerHeight]);
        await open();
        await checkGlass(viewport);
        assert.deepEqual(await desktop.evaluate(() => [innerWidth, innerHeight]), initial);
        const box = await display.boundingBox();
        await page.touchscreen.tap(viewport.width/2, box.y-4);
        await view('desk');
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await open();
        const shortcuts = desktop.locator('.os-shortcut');
        assert.equal(await shortcuts.count(), 12);
        for (const icon of await shortcuts.all()) {
            const target = await icon.boundingBox();
            const id = await icon.getAttribute('data-app');
            assert(target.width>=44 && target.height>=44, id+' tap target');
            // Music has its own playback checks below.
            if (id === 'music') continue;
            await press(icon);
            const app = desktop.locator('.os-window-layer.is-active[data-app="'+id+'"]');
            const content = app.locator('.os-window-content');
            await content.waitFor();
            const close = app.getByRole('button',{name:'Close window',exact:true});
            const hit = await close.boundingBox();
            assert(hit.width >= 44 && hit.height >= 44, id+' window controls');
            assert(await content.evaluate(el => el.clientHeight >= 140 && el.scrollWidth <= el.clientWidth+1), id);
            if (id === 'resume') {
                await press(app.getByRole('button',{name:'Preview PDF'}));
                const pages = app.locator('.file-pdf-pages');
                await pages.locator('img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
                assert.equal(await pages.locator('img').count(),2);
                await press(app.getByRole('button',{name:'Zoom in',exact:true}));
                assert(await pages.evaluate(el => el.scrollWidth > el.clientWidth));
                await press(app.getByRole('button',{name:'Fit to width',exact:true}));
                assert(await pages.evaluate(el => el.scrollWidth <= el.clientWidth+1));
                await press(app.getByRole('button',{name:'View summary'}));
            } else if (id === 'photos') {
                await press(app.locator('.photos-album-button').first());
                await press(app.locator('.photos-detail-photo-button').first());
                assert.equal(await glass.evaluate(el => getComputedStyle(el,'::before').opacity),'0');
                await press(app.locator('.photos-lightbox-nav--next'));
                await press(app.locator('.photos-lightbox-close'));
                await press(app.locator('.photos-back-button'));
            } else if (id === 'projects') {
                const project = app.locator('.file-projects nav > button').nth(1);
                await press(project);
                await tap(.5,.85);
                await view('desk');
                await open();
                await app.waitFor();
                assert.equal(await project.getAttribute('aria-pressed'),'true');
            } else if (id === 'jerryordle') {
                const key = app.locator('.wordle-key').first();
                const tile = app.locator('.wordle-game__board .wordle-tile').first();
                await checkSounds(1, () => press(key));
                await tile.getByText(await key.innerText(), {exact:true}).waitFor();
                await checkSounds(1, () => page.keyboard.press('Backspace'));
                await tile.getByText(await key.innerText(), {exact:true}).waitFor({state:'hidden'});
                assert.equal(await page.locator('body').getAttribute('data-view'), 'computer');
            }
            await press(close);
            await app.waitFor({state:'detached'});
        }
        console.log('Framed desktop, bezel exit, app touch targets and window restoration passed.');
    } else {
        await open();
        const start = desktop.locator('.os-start-button');
        await start.focus();
        await page.keyboard.press('ArrowDown');
        await desktop.locator('.os-start-menu button:first-child:focus').waitFor();
        await page.keyboard.press('End');
        await desktop.locator('.os-start-menu button:last-child:focus').waitFor();
        await page.keyboard.press('Escape');
        await desktop.locator('.os-start-button:focus').waitFor();
        await view('computer');
        await desktop.locator('.os-shortcuts button').first().focus();
        await page.keyboard.press('ArrowDown');
        await desktop.locator('.os-shortcuts [data-app="about"]:focus').waitFor();
        console.log('Desktop arrow navigation and menu focus recovery passed.');

        await start.hover();
        await checkSounds(1, () => page.mouse.down());
        await checkSounds(1, () => page.mouse.up());
        await page.keyboard.press('Escape');
        await checkSounds(1, async () => {
            await page.keyboard.down('j');
            await page.keyboard.down('j'); // auto-repeat
            await page.keyboard.up('j');
            await page.keyboard.press('Control+.');
        });
        await roomMenuAction('Mute input sounds');
        await checkSounds(0, async () => {
            await page.keyboard.press('j');
            await tapMonitor();
        });
        await roomMenuAction('Enable input sounds');
    }
    assert.equal(await reflection(),0);
    assert(await edgeLight() > 0);
    assert(await glass.evaluate(el => el.clientWidth === innerWidth && el.clientHeight === innerHeight &&
        getComputedStyle(el).pointerEvents === 'none' && Number(getComputedStyle(el).opacity) === 1));
    assert(await desktop.evaluate(() => window.jerryCafe === window.parent.jerryCafe &&
        window.jerryCafe.audio === window.parent.jerryCafe.audio));
    const music = desktop.locator('.os-shortcut[data-app="music"]');
    await checkSounds(mobile ? 1 : 2, () => press(music));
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
        for (const size of [{width:844,height:390},viewport]) {
            await page.setViewportSize(size);
            await checkGlass(size);
            const button = await desktop.locator('.record-play').boundingBox();
            assert(button && button.width>=36 && button.x+button.width<=size.width);
            await press(desktop.locator('.record-play'));
            await playback('After the Rain',false);
            await press(desktop.locator('.record-play'));
            await playback('After the Rain',true);
        }
    } else {
        await roomMenuAction('Expand desktop');
        await page.locator('body.expanded').waitFor();
        assert(await glass.isHidden());
        await roomMenuAction('Fit to display');
        await page.locator('body:not(.expanded)').waitFor();
        assert(await glass.isVisible());
    }
    await press(desktop.locator('[aria-label="Minimize window"]').first());
    await desktop.locator('.os-window-layer.is-active').waitFor({state:'hidden'});
    await playback('After the Rain',true);
    if (mobile) await tap(.45,.86);
    else await page.keyboard.press('Escape');
    await view('desk');
    assert(Math.abs(await reflection() - .08) < .001);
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
    await roomMenuAction('Back to room');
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
    const standalone = await browser.newPage({colorScheme:'dark'});
    await standalone.goto(new URL('/os/', url).href);
    await waitForAppearance(standalone, 'night');
    await standalone.emulateMedia({colorScheme:'light'});
    await waitForAppearance(standalone, 'day');
    await standalone.close();
    console.log('Standalone desktop followed system appearance.');
    assert.deepEqual(errors,[]);
} finally {
    await browser.close();
}
