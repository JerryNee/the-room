# Jerry's Room

This is the repository for my portfolio website, <a href="https://jerrynee.vercel.app"><samp>Jerry's Room</samp></a>. Open the walnut door and step into a sunlit studio. The display on the desk runs <samp>JianweiOS</samp> — a working desktop with my projects, resume, photo albums, music, and a word game inside.

Both layers live in this one repo: the three.js scene is in <samp>src/outer/</samp>, and the React desktop that gets composited onto the monitor is in <samp>src/os/</samp>. Thanks for taking the time to check this out! If you have any questions or comments, feel free to shoot me an email at <samp><a href="mailto:nijianweijerry@gmail.com">nijianweijerry@gmail.com</a></samp> or find me on GitHub <a href="https://github.com/JerryNee"><samp>@JerryNee</samp></a>.

<br>

## Local development

```bash
# Install dependencies
npm i

# Run the local dev server
npm run dev
```

Open `/` to try the room or `/os/` to use the desktop directly. Links such as `/os/#projects` and `/os/#contact` open an app immediately. Click or tap the monitor to use the apps directly on its screen. Click outside the display, press Escape or choose **Back to room** from the JianweiOS menu at the top left. Your windows stay open. On a computer, the same menu offers **Expand desktop** and **Fit to display**.

Choose **Mute input sounds** in the JianweiOS menu to silence typing and clicks. The preference applies to both versions of the desktop. Room ambience and Music Disk have separate controls.

Inside the studio, pick up a print, flip it with a tap or swipe, or drag it down to put it back. The lamp changes the light. Open the notebook for a sketch and the project index. Tap the radio to listen to *Café Hours*. Turn the large knob for volume and the small knob to tune to another track. Music Disk shares the same playback position. Drag to look around. Release the mouse button to return to the desk. Click the background to leave a close-up or press Tab for keyboard controls.

## Checks and production build

```bash
# Type-check
npm run typecheck

# Check the framing of the door and desk, then the monitor's pointer coordinates
npm run test:room

# Build for production (outputs to dist/)
npm run build
```

<br>

## Credits

<samp>Jerry's Room</samp> is designed and developed by Jianwei Ni. The studio is built from procedural meshes, original photography and baked contact shading. See [the studio guide](docs/studio.md) for the scene sources, lighting bake and browser checks. The earlier room used models by Ibrahim.Bhl, crumhirnd, Cre8t!ve V!be, Baldev Ranna, 45P3R4, danish_blends, Blizzy, and MADE.COM. Room-entry audio is sourced from BigSoundBank / LaSonotheque and edited and integrated for this project. Details are documented in <samp>docs/audio-assets.md</samp>. Built with Three.js, React, and Framer Motion.

<br>

## 简体中文

这是我的作品集网站 <a href="https://jerrynee.vercel.app"><samp>Jerry's Room</samp></a> 的仓库。推开胡桃木门，走进拱窗旁的工作室。桌上的显示器运行着 <samp>JianweiOS</samp> —— 一个真正可用的桌面系统。外层 three.js 场景在 <samp>src/outer/</samp>，内层 React 桌面在 <samp>src/os/</samp>。运行 <samp>npm i && npm run dev</samp> 启动开发服务器。[维护指南](docs/studio.md) 介绍了建模、阴影烘焙及浏览器测试。有任何问题欢迎邮件联系。
