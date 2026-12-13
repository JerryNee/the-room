import * as THREE from 'three';
import TWEEN from '@tweenjs/tween.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
    CSS3DObject,
    CSS3DRenderer,
} from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import {
    CAMERA_POSES, DESK_SURFACE_Y, FREE_ORBIT_OVERVIEW_POSE, FREE_ORBIT_TARGET_Y_OFFSET,
    ROOM_DEPTH_OFFSET, deskZ, frameScene, monitorWidth, portraitLayout, roomPoint,
    type CameraPose,
} from './framing';
import { appFromHash, desktopLink, RoomChrome, showFallback, type RoomApp } from './RoomChrome';
import { createDeskPhoto, createPlaque, createCastShadow } from './details';
import { getMonitorProjection } from './monitorProjection';

type SceneState =
    | 'entry-door'
    | 'door-opening'
    | 'room-idle'
    | 'focus-computer'
    | 'returning-room';

type HotspotKey = 'door' | 'computer' | 'photos' | 'music' | 'light';
type PlacementKey =
    | 'mouse'
    | 'keyboard'
    | 'mac-studio'
    | 'mac-logo'
    | 'computer'
    | 'homepod'
    | 'plant'
    | 'riser'
    | 'floor-lamp';

const HOTSPOTS = {
    door: 'Enter room',
    computer: 'Open computer',
    photos: 'Photos',
    music: 'Music Disk',
    light: 'Change lighting',
};

const REDUCED_MOTION = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
).matches;

const DOOR_MODEL_URL = '/models/JianweiDoor/jianwei_door.glb';
const DOOR_SHADOW_TEXTURE_URL = '/models/JianweiDoor/jianwei_door_shadow.png';
// v=2: braces slimmed ~1mm to stop z-fighting with the frame planks
const OFFICE_DESK_MODEL_URL = '/models/OfficeDesk/office_desk.glb?v=5';
const MODERN_CHAIR_MODEL_URL = '/models/AppleDesk/ModernChair/modern_chair.glb';
const STUDIO_DISPLAY_MODEL_URL = '/models/AppleDesk/StudioDisplay/studio_display.glb';
const MONITOR_RAISER_MODEL_URL = '/models/AppleDesk/MonitorRaiser/monitor_raiser.glb';
const MAC_STUDIO_MODEL_URL = '/models/AppleDesk/MacStudio/mac_studio.glb';
const MAC_STUDIO_LOGO_TEXTURE_URL =
    '/models/AppleDesk/MacStudio/mac_studio_logo_clean.png';
const KEYBOARD_MODEL_URL = '/models/AppleDesk/Keyboard/keyboard.glb';
const MOUSE_MODEL_URL = '/models/AppleDesk/Mouse/mouse.glb';
const HOMEPOD_MINI_MODEL_URL = '/models/AppleDesk/HomePodMini/homepod_mini.glb';
const POTTED_PLANT_MODEL_URL = '/models/AppleDesk/PottedPlant/mini_plant.glb';
const FLOOR_LAMP_MODEL_URL = '/models/AppleDesk/FloorLamp/rita_floor_lamp.glb';
const BAKED_ENVIRONMENT_MODEL_URL =
    '/models/BakedRoom/jianwei_baked_environment.glb';
// Bump when the baked shadow textures are regenerated, so browsers
// don't keep serving the previous bake from disk cache.
const BAKED_SURFACE_TEXTURE_VERSION = 6;
const BAKED_ROOM_FLOOR_SURFACE_TEXTURE_URL = `/textures/baked/real_room_floor_baked_surface.png?v=${BAKED_SURFACE_TEXTURE_VERSION}`;
const BAKED_DESK_SURFACE_TEXTURE_URL = `/textures/baked/real_desk_baked_surface.png?v=${BAKED_SURFACE_TEXTURE_VERSION}`;
const ROOM_AMBIENCE_AUDIO_URL = '/audio/room/jerry-room-house-tone.mp3';
const ROOM_STARTUP_AUDIO_URL = '/audio/startup/jerry-room-entry.mp3';
const DOOR_OPEN_AUDIO_URL = '/audio/room/door-open-b-hard-cut-105.mp3';
const THRESHOLD_WHOOSH_AUDIO_URL = '/audio/room/threshold-whoosh.mp3';
const MONITOR_MOUSE_DOWN_AUDIO_URL = '/audio/mouse/mouse_down.mp3';
const MONITOR_MOUSE_UP_AUDIO_URL = '/audio/mouse/mouse_up.mp3';
const MONITOR_KEYBOARD_AUDIO_URLS = [
    '/audio/keyboard/key_1.mp3',
    '/audio/keyboard/key_2.mp3',
    '/audio/keyboard/key_3.mp3',
    '/audio/keyboard/key_4.mp3',
    '/audio/keyboard/key_5.mp3',
    '/audio/keyboard/key_6.mp3',
];
const ROOM_AMBIENCE_VOLUME = 0.4;
const ROOM_STARTUP_VOLUME = 0.34;
const DOOR_OPEN_VOLUME = 0.75;
const THRESHOLD_WHOOSH_VOLUME = 0;
const MONITOR_MOUSE_DOWN_VOLUME = 0.3;
const MONITOR_MOUSE_UP_VOLUME = 0.22;
const MONITOR_KEYBOARD_VOLUME = 0.26;
const MONITOR_RAISER_HEIGHT = 0.15;
const DOOR_REVEAL_ORIGIN_Y = 1.08;
const DOOR_REVEAL_START_SCALE = 0.006;
const DOOR_REVEAL_DURATION = 840;
const PORTAL_PLANE_WIDTH = 0.82;
const PORTAL_PLANE_HEIGHT = 2.04;
const PORTAL_VOLUME_HALF_DEPTH = 1.18;
const PORTAL_VOLUME_PADDING = 0.08;
const PORTAL_SOURCE_POSITION = new THREE.Vector3(0, 1.08, -0.082);
// The logical portal camera stays centred at 1.08, but the binary stencil must
// reach the floor. The old 2.04m mask stopped at y=0.06 and exposed a visible
// strip of the cool CSS backdrop between the warm room and the light pool.
const PORTAL_STENCIL_TOP_Y =
    PORTAL_SOURCE_POSITION.y + PORTAL_PLANE_HEIGHT / 2;
const PORTAL_STENCIL_BOTTOM_Y = 0;
const PORTAL_STENCIL_HEIGHT = PORTAL_STENCIL_TOP_Y - PORTAL_STENCIL_BOTTOM_Y;
const PORTAL_STENCIL_CENTER_Y =
    (PORTAL_STENCIL_TOP_Y + PORTAL_STENCIL_BOTTOM_Y) / 2;
// Horizontal pool of light the open doorway throws onto the entry-side
// ground: doorway-wide at the threshold, fanning wider with distance with a
// growing penumbra, so the floor reads as a gradient instead of the hard
// cool-to-warm line where the stencil cuts the room floor.
const DOOR_FLOOR_POOL_WIDTH = 5.2;
const DOOR_FLOOR_POOL_DEPTH = 3.2;
const DOOR_FLOOR_POOL_COLOR: [number, number, number] = [241, 241, 238];
const DOOR_FLOOR_POOL_MAX_ALPHA = 1;
const DOOR_FLOOR_POOL_SPREAD = 0.4;
// Extend a few centimetres through the binary portal cut so MSAA/stencil edge
// samples always land on the same warm colour as the room. The overlap fades
// in before the threshold, stays solid just outside it, then becomes a pool.
const DOOR_FLOOR_POOL_THRESHOLD_OVERLAP = 0.06;
const DOOR_FLOOR_POOL_THRESHOLD_PLATEAU = 0.1;
const DOOR_OPENING_HALF_WIDTH = 0.44;
const DOOR_BAKED_SHADOW_OPACITY = 0.45;
const DOOR_BAKED_SHADOW_OPEN_OPACITY = 0.22;
const DOOR_BAKED_SHADOW_FADE_DURATION = 1050;
const PORTAL_CROSSING_POSITION = new THREE.Vector3(0, 1.62, 0.08);
const THRESHOLD_SCREEN_FADE_PROGRESS = 0.78;
const THRESHOLD_SWITCH_PROGRESS = 0.9;
const ENTRY_EASING = TWEEN.Easing.Quartic.Out;
const smootherStep = (amount: number) =>
    amount * amount * amount * (amount * (amount * 6 - 15) + 10);
const ENTRY_INTRO_DELAY = 80;
const ENTRY_INTRO_DURATION = 1240;
const ENTRY_INTRO_SNAP_PROGRESS = 0.985;
const ROOM_ORBIT_SPEED = 0.00012;
const ROOM_ORBIT_YAW_AMPLITUDE = 0.16;
const ROOM_ORBIT_POSITION_LERP = 0.008;
const ROOM_ORBIT_TARGET_LERP = 0.03;
const ENTRY_PARALLAX_POSITION_LERP = 0.045;
const ENTRY_PARALLAX_TARGET_LERP = 0.06;
const ENTRY_PARALLAX_X = 0.16;
const ENTRY_PARALLAX_Y = 0.07;
const ENTRY_PARALLAX_TARGET_X = 0.027;
const ENTRY_PARALLAX_TARGET_Y = 0.012;
const MONITOR_CSS_SIZE = new THREE.Vector2(1280, 720);
const MOBILE_MONITOR_QUERY =
    '(max-width: 768px), (max-width: 1024px) and (pointer: coarse)';
const FALLBACK_MONITOR_WORLD_SIZE = new THREE.Vector2(0.92, 0.518);
const FALLBACK_MONITOR_POSITION = new THREE.Vector3(0, 1.255, -3.545);
const MONITOR_NORMAL = new THREE.Vector3(0, 0, 1);
const MONITOR_SIDE_HIDE_FACING = 0.015;
const MONITOR_SIDE_FULL_FACING = 0.15;
const MONITOR_SIDE_BLACK_OPACITY = 0.94;
const STUDIO_DISPLAY_SCREEN_MESH = 'NYVmzMLiovxElXF';
const STUDIO_DISPLAY_SCREEN_SCALE = new THREE.Vector2(1.006, 1.006);
const STUDIO_DISPLAY_SCREEN_VERTICAL_OFFSET = 0;
const STUDIO_DISPLAY_SCREEN_SURFACE_OFFSET = 0.0012;
const USE_BAKED_ENVIRONMENT_MODEL = false;

export default class SpatialPortfolio {
    private container: HTMLElement;
    private cssRoot: HTMLElement;
    private ui: RoomChrome;
    private readonly portrait = window.matchMedia(portraitLayout);
    private readonly sky = new THREE.HemisphereLight(0xf8f5ee, 0xcac2b5, .5);
    private readonly key = new THREE.DirectionalLight(0xffefdc, .9);
    private readonly fill = new THREE.DirectionalLight(0xe7ecff, .12);
    private evening = false;
    private lightMix = { value: 0 };
    private lightTween: { stop: () => void } | null = null;
    private deskReady = false;
    private monitorReady = false;
    private enterRequested = false;
    private focusedApp: RoomApp | null = null;
    private initialApp = appFromHash();
    private expanded = false;
    private deskZoom = 0;
    private fallback = false;
    private roomScheduled = false;
    private decorScheduled = false;
    private orbitHintTimer?: number;
    private dirty = true;
    private monitorTimeout?: number;
    private castShadow?: THREE.Mesh;
    private entrySettled = false;
    private renderer: THREE.WebGLRenderer;
    private cssRenderer: CSS3DRenderer;
    private orbitControls: OrbitControls;
    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private raycaster: THREE.Raycaster;
    private pointer: THREE.Vector2;
    private cameraTarget: THREE.Vector3;
    private state: SceneState;
    private doorPivot: THREE.Group;
    private entryDoorRoot: THREE.Group;
    private entrySeed: THREE.Sprite | null;
    private portalStencil: THREE.Mesh;
    private roomWarmVoid: THREE.Mesh | null;
    private roomGroup: THREE.Group;
    private riserSetGroup: THREE.Group;
    private doorReady: boolean;
    private doorObjects: THREE.Object3D[];
    private hotspotObjects: THREE.Object3D[];
    private hoveredKey: HotspotKey | null;
    private hoverPausedUntil: number;
    private focusedKey: HotspotKey | null;
    private animationFrame: number | null;
    private cameraTween: { stop: () => void } | null = null;
    private roomOrbitStartedAt: number;
    private roomOrbitPosition: THREE.Vector3;
    private roomOrbitTarget: THREE.Vector3;
    private entryParallaxPosition: THREE.Vector3;
    private entryParallaxTarget: THREE.Vector3;
    private thresholdFlareTimer: number | null;
    private portalReleased: boolean;
    private entryDoorFadeTween: { stop: () => void } | null;
    private doorFloorPoolMesh: THREE.Mesh | null;
    private doorFloorPoolMaterial: THREE.MeshBasicMaterial | null;
    private doorBakedShadowMesh: THREE.Mesh | null;
    private doorBakedShadowMaterial: THREE.MeshBasicMaterial | null;
    private monitorCssObject: CSS3DObject | null;
    private monitorElement: HTMLIFrameElement | null;
    private monitorIframe: HTMLIFrameElement | null;
    private mobileMonitorQuery = window.matchMedia(MOBILE_MONITOR_QUERY);
    private monitorViewportSize = MONITOR_CSS_SIZE.clone();
    private monitorGlassMaterial: THREE.MeshBasicMaterial | null;
    private monitorDimmingMaterial: THREE.MeshBasicMaterial | null;
    private monitorWorldPosition: THREE.Vector3;
    private monitorWorldQuaternion: THREE.Quaternion;
    private monitorPlanePosition: THREE.Vector3;
    private monitorPlaneQuaternion: THREE.Quaternion;
    private monitorPlaneNormal: THREE.Vector3;
    private monitorPlaneSize: THREE.Vector2;
    private placementMode: boolean;
    private placementKey: PlacementKey | null;
    private placementTarget: THREE.Object3D | null;
    private placementPanelEl: HTMLDivElement | null;
    private placementCodeEl: HTMLPreElement | null;
    private placementStatusEl: HTMLDivElement | null;
    private muted: boolean;
    private freeOrbitEnabled: boolean;
    private doorTravelProgress: number;
    private roomAmbienceAudio: HTMLAudioElement | null;
    private roomStartupAudio: HTMLAudioElement | null;
    private doorOpenAudio: HTMLAudioElement | null;
    private thresholdWhooshAudio: HTMLAudioElement | null;
    private monitorMouseDownAudio: HTMLAudioElement | null;
    private monitorMouseUpAudio: HTMLAudioElement | null;
    private monitorKeyboardAudios: HTMLAudioElement[];
    private monitorKeyboardAudioCursor: number;
    private ambienceFadeTween: { stop: () => void } | null;
    private ambienceVolume: number;
    private roomAmbienceStarted: boolean;

    constructor() {
        // Debug handle for tooling (e.g. the Blender shadow-bake pipeline
        // extracts real world transforms from the live scene through this).
        (window as unknown as { __spatialPortfolio?: SpatialPortfolio }).__spatialPortfolio = this;
        this.container = document.getElementById('webgl') || document.body;
        this.cssRoot =
            document.getElementById('css') ||
            document.body.insertBefore(document.createElement('div'), this.container);
        this.scene = new THREE.Scene();
        this.scene.background = null;
        this.scene.fog = new THREE.Fog(0xdfe0de, 7.5, 15);
        this.camera = new THREE.PerspectiveCamera(
            42,
            window.innerWidth / window.innerHeight,
            0.05,
            100
        );
        this.cameraTarget = CAMERA_POSES.loading.target.clone();
        this.camera.position.copy(CAMERA_POSES.loading.position);
        this.camera.lookAt(this.cameraTarget);
        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2(10, 10);
        this.state = 'entry-door';
        this.entrySeed = null;
        this.roomWarmVoid = null;
        this.roomGroup = new THREE.Group();
        this.roomGroup.position.z = ROOM_DEPTH_OFFSET;
        this.roomGroup.visible = false;
        this.riserSetGroup = new THREE.Group();
        this.riserSetGroup.name = 'RiserSetGroup';
        this.riserSetGroup.position.set(0, 0, -0.108);
        this.roomGroup.add(this.riserSetGroup);
        this.doorReady = false;
        this.doorObjects = [];
        this.hotspotObjects = [];
        this.hoveredKey = null;
        this.hoverPausedUntil = 0;
        this.focusedKey = null;
        this.animationFrame = null;
        this.roomOrbitStartedAt = performance.now();
        this.roomOrbitPosition = CAMERA_POSES.room.position.clone();
        this.roomOrbitTarget = CAMERA_POSES.room.target.clone();
        this.entryParallaxPosition = CAMERA_POSES.entry.position.clone();
        this.entryParallaxTarget = CAMERA_POSES.entry.target.clone();
        this.thresholdFlareTimer = null;
        this.portalReleased = false;
        this.entryDoorFadeTween = null;
        this.doorFloorPoolMesh = null;
        this.doorFloorPoolMaterial = null;
        this.doorBakedShadowMesh = null;
        this.doorBakedShadowMaterial = null;
        this.monitorCssObject = null;
        this.monitorElement = null;
        this.monitorIframe = null;
        this.monitorGlassMaterial = null;
        this.monitorDimmingMaterial = null;
        this.monitorWorldPosition = new THREE.Vector3();
        this.monitorWorldQuaternion = new THREE.Quaternion();
        this.monitorPlanePosition = FALLBACK_MONITOR_POSITION.clone();
        this.monitorPlaneQuaternion = new THREE.Quaternion();
        this.monitorPlaneNormal = MONITOR_NORMAL.clone();
        this.monitorPlaneSize = FALLBACK_MONITOR_WORLD_SIZE.clone();
        const placementParam = new URLSearchParams(window.location.search).get('place');
        const placementAlias =
            placementParam === 'monitor' || placementParam === 'display'
                ? 'computer'
                : placementParam;
        this.placementKey =
            placementAlias === 'mouse' ||
            placementAlias === 'keyboard' ||
            placementAlias === 'mac-studio' ||
            placementAlias === 'mac-logo' ||
            placementAlias === 'homepod' ||
            placementAlias === 'plant' ||
            placementAlias === 'riser' ||
            placementAlias === 'floor-lamp' ||
            placementAlias === 'computer'
                ? placementAlias
                : null;
        this.placementMode = this.placementKey !== null;
        this.placementTarget = null;
        this.placementPanelEl = null;
        this.placementCodeEl = null;
        this.placementStatusEl = null;
        this.muted = true;
        this.freeOrbitEnabled = false;
        this.doorTravelProgress = 0;
        this.roomAmbienceAudio = null;
        this.roomStartupAudio = null;
        this.doorOpenAudio = null;
        this.thresholdWhooshAudio = null;
        this.monitorMouseDownAudio = null;
        this.monitorMouseUpAudio = null;
        this.monitorKeyboardAudios = [];
        this.monitorKeyboardAudioCursor = 0;
        this.ambienceFadeTween = null;
        this.ambienceVolume = 0;
        this.roomAmbienceStarted = false;

        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            stencil: true,
            // Log depth + MSAA makes silhouette edges of geometry hidden
            // behind the monitor (its stand, rear ports) bleed through the
            // screen's occlusion plane at far camera distances: log depth is
            // written per pixel via gl_FragDepth, and at edge pixels the
            // extrapolated depth can land centimeters closer to the camera,
            // beating the punch-out plane. The standard depth buffer at the
            // 0.05/100 clip range shows no z-fighting on the office-desk
            // planks it was originally enabled for, so keep it off.
            logarithmicDepthBuffer: false,
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 0.96;
        this.renderer.shadowMap.enabled = false;
        this.renderer.domElement.className = 'v2-canvas';
        this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement);
        this.orbitControls.enabled = false;
        this.orbitControls.enableDamping = true;
        this.orbitControls.dampingFactor = 0.06;
        this.orbitControls.enablePan = false;
        this.orbitControls.minDistance = 0.95;
        this.orbitControls.maxDistance = 4.8;
        this.orbitControls.minPolarAngle = 0.62;
        this.orbitControls.maxPolarAngle = Math.PI * 0.49;
        this.orbitControls.target.copy(CAMERA_POSES.room.target);
        this.orbitControls.update();
        this.cssRenderer = new CSS3DRenderer();
        this.cssRenderer.setSize(window.innerWidth, window.innerHeight);
        this.cssRenderer.domElement.className = 'v2-css3d';
        this.setupEnvironment();
        this.container.innerHTML = '';
        this.cssRoot.innerHTML = '';
        this.container.style.pointerEvents = 'auto';
        this.cssRoot.style.pointerEvents = 'none';
        this.cssRoot.appendChild(this.cssRenderer.domElement);
        this.container.appendChild(this.renderer.domElement);

        this.ui = new RoomChrome();
        this.setupUI();
        this.addLights();
        this.scene.add(this.roomGroup);
        this.addEvents();
        this.updateMonitorInteractivity();
        if (this.initialApp || this.placementMode) {
            this.ui.setEntering(true);
            this.prepareDecor();
        }
        this.addEntryHall();
        this.updateFraming();
        window.setTimeout(() => {
            if (this.state === 'entry-door' && !this.doorReady && !this.placementMode) this.useFallback();
        }, 30000);
        this.animate();
    }

    private useFallback() {
        if (this.fallback) return;
        this.fallback = true;
        if (this.animationFrame !== null) window.cancelAnimationFrame(this.animationFrame);
        window.clearTimeout(this.monitorTimeout);
        this.roomAmbienceAudio?.pause();
        this.roomStartupAudio?.pause();
        showFallback();
        const destination = this.initialApp ?? this.focusedApp ?? appFromHash();
        if (destination) window.location.replace(desktopLink(destination));
        else if (this.enterRequested || this.state !== 'entry-door') window.location.assign('/os/');
    }

    private prepareRoom() {
        if (this.roomScheduled || this.fallback) return;
        this.roomScheduled = true;
        this.monitorTimeout = window.setTimeout(() => {
            // A failed iframe navigation can fire 'load' without mounting the OS.
            if (!this.placementMode && (!this.monitorReady || !this.deskReady)) this.useFallback();
        }, 30000);
        // Give the door and the functional part of the desk priority over decor.
        this.addRoom();
        this.loadStudioDisplayModel();
        if (!USE_BAKED_ENVIRONMENT_MODEL) this.loadDeskModel();
    }

    // The chair, Mac, speaker, mouse and plant are the largest meshes.
    // Visitors following a direct link should never have to fetch them.
    private prepareDecor() {
        this.prepareRoom();
        if (this.decorScheduled || this.fallback) return;
        this.decorScheduled = true;
        this.loadMonitorRaiserModel();
        this.loadKeyboardModel();
        this.loadFloorLampModel();
        this.loadChairModel();
        const finish = () => {
            if (this.fallback) return;
            this.loadMacStudioModel();
            this.loadMouseModel();
            this.loadHomePodMiniModel();
            this.loadPottedPlantModel();
            const photo = createDeskPhoto();
            this.registerHotspot('photos', photo.children);
            this.roomGroup.add(photo);
            this.dirty = true;
        };
        window.setTimeout(finish, this.placementMode ? 0 : 240);
    }

    private setupUI() {
        const { ui } = this;
        ui.enter.addEventListener('pointerenter', () => this.prepareDecor(), { once: true });
        ui.enter.addEventListener('focus', () => this.prepareDecor(), { once: true });
        ui.enter.addEventListener('click', (event) => {
            if (this.fallback || event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            this.requestEntry();
        });
        ui.back.addEventListener('click', () => this.returnToRoom());
        ui.sound.addEventListener('click', () => this.toggleMuted());
        ui.light.addEventListener('click', () => this.toggleEvening());
        ui.orbit.addEventListener('click', () => this.toggleFreeOrbit());
        ui.expand.addEventListener('click', () => {
            this.expanded = !this.expanded;
            this.updateMonitorInteractivity();
            this.dirty = true;
        });
        document.querySelectorAll<HTMLElement>('#ui [data-app]').forEach((item) => {
            item.addEventListener('click', (event) => {
                // Outside the room these links open the light, standalone OS.
                if (this.fallback || this.state !== 'room-idle' ||
                    event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                this.focusComputer(item.dataset.app as RoomApp);
            });
        });
        this.renderer.domElement.addEventListener('webglcontextlost', () => this.useFallback());
    }

    private requestEntry() {
        if (this.state !== 'entry-door' || this.placementMode || this.fallback) return;
        this.enterRequested = true;
        this.ui.setEntering(true);
        this.prepareDecor();
        this.checkReady();
    }

    private checkReady() {
        this.dirty = true;
        if (this.fallback || this.placementMode || !this.deskReady || !this.monitorIframe) return;
        if (this.monitorReady) window.clearTimeout(this.monitorTimeout);
        if (this.initialApp && this.monitorReady) {
            const app = this.initialApp;
            this.initialApp = null;
            this.hideEntryDoorImmediately();
            this.roomGroup.visible = true;
            this.state = 'room-idle';
            this.focusComputer(app, false, true);
        } else if (this.enterRequested && !this.initialApp && this.doorReady && this.state === 'entry-door') {
            this.openDoor();
        }
    }

    private updateMonitorInteractivity() {
        const active = this.state === 'focus-computer' && !this.cameraTween;
        this.cssRoot.inert = !active;
        this.cssRoot.classList.toggle('is-monitor-interactive', active);
        this.cssRoot.classList.add('is-projected-monitor');
        if (this.expanded && active) this.monitorIframe?.classList.remove('is-projection-hidden');
        this.ui.setExpanded(active && this.expanded);
        if (this.monitorIframe) this.monitorIframe.tabIndex = active ? 0 : -1;
    }

    private updateFraming() {
        const entry = this.state === 'entry-door' ? 1
            : this.state === 'door-opening' ? 1 - smootherStep(Math.min(1, this.doorTravelProgress / .56))
            : 0;
        frameScene(this.camera, window.innerWidth, window.innerHeight,
            this.portrait.matches, entry, this.deskZoom);
    }

    private toggleEvening() {
        this.evening = !this.evening;
        this.ui.setEvening(this.evening);
        this.lightTween?.stop();
        this.lightTween = new TWEEN.Tween(this.lightMix)
            .to({ value: this.evening ? 1 : 0 }, REDUCED_MOTION ? 1 : 750)
            .easing(TWEEN.Easing.Cubic.InOut)
            .onUpdate(() => this.applyLight())
            .onComplete(() => { this.lightTween = null; })
            .start();
        this.dirty = true;
    }

    private applyLight() {
        const mix = this.lightMix.value;
        this.sky.intensity = .5 - .35 * mix;
        this.sky.color.setHex(0xf8f5ee).lerp(new THREE.Color(0xbacbff), mix);
        this.key.intensity = .9 - .52 * mix;
        this.key.color.setHex(0xffefdc).lerp(new THREE.Color(0xffb46d), mix);
        this.fill.intensity = .12 + .05 * mix;
        this.fill.color.setHex(0xe7ecff).lerp(new THREE.Color(0x8aa6ff), mix);
        const backdrop = this.getRoomWarmVoidMaterial();
        const tint = new THREE.Color(0xffffff).lerp(new THREE.Color(0x303743).convertSRGBToLinear(), mix);
        backdrop?.color.copy(tint);
        for (const name of ['BlenderBakedRealFloorSurface', 'BlenderBakedRealDeskSurface']) {
            const plane = this.roomGroup.getObjectByName(name) as THREE.Mesh | undefined;
            if (plane?.material instanceof THREE.MeshBasicMaterial) plane.material.color.copy(tint);
        }
        const lamp = this.roomGroup.getObjectByName('FloorLampWarmGlow') as THREE.PointLight;
        if (lamp) lamp.intensity = 1.72 + 1.8 * mix;
        // Match the sill to the room so a light strip cannot leak through at night.
        this.doorFloorPoolMaterial?.color.copy(tint);
        this.dirty = true;
    }

    private setupSpatialAudio() {
        this.roomAmbienceAudio = new Audio(ROOM_AMBIENCE_AUDIO_URL);
        this.roomAmbienceAudio.loop = true;
        this.roomAmbienceAudio.preload = 'none';
        this.roomAmbienceAudio.volume = 0;

        this.roomStartupAudio = new Audio(ROOM_STARTUP_AUDIO_URL);
        this.roomStartupAudio.preload = 'none';
        this.roomStartupAudio.volume = ROOM_STARTUP_VOLUME;

        this.doorOpenAudio = this.createOneShotAudio(
            DOOR_OPEN_AUDIO_URL,
            DOOR_OPEN_VOLUME
        );
        this.thresholdWhooshAudio = this.createOneShotAudio(
            THRESHOLD_WHOOSH_AUDIO_URL,
            THRESHOLD_WHOOSH_VOLUME
        );
        this.monitorMouseDownAudio = this.createOneShotAudio(
            MONITOR_MOUSE_DOWN_AUDIO_URL,
            MONITOR_MOUSE_DOWN_VOLUME
        );
        this.monitorMouseUpAudio = this.createOneShotAudio(
            MONITOR_MOUSE_UP_AUDIO_URL,
            MONITOR_MOUSE_UP_VOLUME
        );
        this.monitorKeyboardAudios = MONITOR_KEYBOARD_AUDIO_URLS.map((src) =>
            this.createOneShotAudio(src, MONITOR_KEYBOARD_VOLUME)
        );
    }

    private createOneShotAudio(src: string, volume: number) {
        const audio = new Audio(src);
        audio.preload = 'none';
        audio.volume = volume;
        audio.muted = this.muted;
        return audio;
    }

    private playOneShotAudio(audio: HTMLAudioElement | null, volume: number) {
        if (!audio || this.muted) return;
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
        audio.volume = volume;
        audio.play().catch(() => {
            // Audio is decorative; browsers can still reject playback in edge cases.
        });
    }

    private playDoorOpenSound() {
        this.playOneShotAudio(this.doorOpenAudio, DOOR_OPEN_VOLUME);
    }

    private playThresholdCrossingSound() {
        this.playOneShotAudio(this.thresholdWhooshAudio, THRESHOLD_WHOOSH_VOLUME);
    }

    private playMonitorMouseSound(type: string) {
        if (type === 'mousedown') {
            this.playOneShotAudio(this.monitorMouseDownAudio, MONITOR_MOUSE_DOWN_VOLUME);
        } else if (type === 'mouseup') {
            this.playOneShotAudio(this.monitorMouseUpAudio, MONITOR_MOUSE_UP_VOLUME);
        }
    }

    private playMonitorKeyboardSound(event: KeyboardEvent) {
        if (
            this.muted ||
            event.repeat ||
            !this.isMonitorKeyboardSoundActive() ||
            !this.shouldPlayMonitorKeyboardSound(event)
        ) {
            return;
        }

        const audio = this.monitorKeyboardAudios[this.monitorKeyboardAudioCursor];
        this.monitorKeyboardAudioCursor =
            (this.monitorKeyboardAudioCursor + 1) %
            Math.max(1, this.monitorKeyboardAudios.length);
        this.playOneShotAudio(audio, MONITOR_KEYBOARD_VOLUME);
    }

    private isMonitorKeyboardSoundActive() {
        return (
            !this.placementMode &&
            this.state === 'focus-computer' &&
            this.focusedKey === 'computer' &&
            !this.cameraTween
        );
    }

    private shouldPlayMonitorKeyboardSound(event: KeyboardEvent) {
        if (event.key === 'Escape') return false;
        if (event.metaKey || event.ctrlKey || event.altKey) return false;
        return [
            'Backspace',
            'Delete',
            'Enter',
            'Tab',
            ' ',
        ].includes(event.key) || event.key.length === 1;
    }

    private playRoomArrivalSound() {
        if (this.muted) return;
        this.startRoomAmbience();

        const startup = this.roomStartupAudio;
        if (!startup) return;
        startup.pause();
        startup.currentTime = 0;
        startup.muted = this.muted;
        startup.volume = this.muted ? 0 : ROOM_STARTUP_VOLUME;
        startup.play().catch(() => {
            // Non-critical: the ambient bed still carries the transition.
        });
    }

    private startRoomAmbience() {
        const ambience = this.roomAmbienceAudio;
        if (!ambience) return;

        if (!this.roomAmbienceStarted) {
            this.roomAmbienceStarted = true;
            ambience.muted = this.muted;
            ambience.volume = 0;
            ambience.play().catch(() => {
                this.roomAmbienceStarted = false;
            });
        }

        this.fadeRoomAmbienceTo(ROOM_AMBIENCE_VOLUME, REDUCED_MOTION ? 1 : 2600);
    }

    private fadeRoomAmbienceTo(volume: number, duration: number) {
        if (!this.roomAmbienceAudio) return;
        if (this.ambienceFadeTween) this.ambienceFadeTween.stop();

        const state = { volume: this.ambienceVolume };
        this.ambienceFadeTween = new TWEEN.Tween(state)
            .to({ volume }, duration)
            .easing(TWEEN.Easing.Cubic.Out)
            .onUpdate(() => this.setRoomAmbienceVolume(state.volume))
            .onComplete(() => {
                this.setRoomAmbienceVolume(volume);
                this.ambienceFadeTween = null;
            })
            .start();
    }

    private setRoomAmbienceVolume(volume: number) {
        this.ambienceVolume = volume;
        if (!this.roomAmbienceAudio) return;
        this.roomAmbienceAudio.volume = this.muted ? 0 : volume;
        this.roomAmbienceAudio.muted = this.muted;
    }

    private applyAudioMuteState() {
        this.setRoomAmbienceVolume(this.ambienceVolume);
        if (this.roomStartupAudio) {
            this.roomStartupAudio.muted = this.muted;
            this.roomStartupAudio.volume = this.muted ? 0 : ROOM_STARTUP_VOLUME;
        }
        if (this.doorOpenAudio) {
            this.doorOpenAudio.muted = this.muted;
            this.doorOpenAudio.volume = this.muted ? 0 : DOOR_OPEN_VOLUME;
        }
        if (this.thresholdWhooshAudio) {
            this.thresholdWhooshAudio.muted = this.muted;
            this.thresholdWhooshAudio.volume = this.muted ? 0 : THRESHOLD_WHOOSH_VOLUME;
        }
        if (this.monitorMouseDownAudio) {
            this.monitorMouseDownAudio.muted = this.muted;
            this.monitorMouseDownAudio.volume = this.muted
                ? 0
                : MONITOR_MOUSE_DOWN_VOLUME;
        }
        if (this.monitorMouseUpAudio) {
            this.monitorMouseUpAudio.muted = this.muted;
            this.monitorMouseUpAudio.volume = this.muted ? 0 : MONITOR_MOUSE_UP_VOLUME;
        }
        this.monitorKeyboardAudios.forEach((audio) => {
            audio.muted = this.muted;
            audio.volume = this.muted ? 0 : MONITOR_KEYBOARD_VOLUME;
        });
    }

    private toggleMuted() {
        this.muted = !this.muted;
        if (!this.muted && !this.roomAmbienceAudio) this.setupSpatialAudio();
        this.ui.setSound(!this.muted);
        this.applyAudioMuteState();
        if (!this.muted && this.state === 'room-idle') this.startRoomAmbience();
        if (this.muted) {
            this.roomAmbienceAudio?.pause();
            this.roomAmbienceStarted = false;
        }
    }

    private toggleFreeOrbit() {
        if (this.ui.orbit.disabled && !this.freeOrbitEnabled) return;
        this.setFreeOrbitEnabled(!this.freeOrbitEnabled, true);
    }

    private setFreeOrbitEnabled(enabled: boolean, animateHome = false) {
        if (this.freeOrbitEnabled === enabled) return;
        this.freeOrbitEnabled = enabled;
        this.orbitControls.enabled = enabled;
        this.ui.orbit.setAttribute('aria-pressed', String(enabled));
        this.ui.orbit.title = enabled ? 'Reset view' : 'Rotate the room';
        this.ui.orbit.setAttribute('aria-label', this.ui.orbit.title);
        window.clearTimeout(this.orbitHintTimer);
        this.setHint(enabled && !this.placementMode ? 'Drag to rotate · Scroll or pinch to zoom' : '');
        if (enabled) this.orbitHintTimer = window.setTimeout(() => this.setHint(''), 4000);

        if (enabled) {
            document.body.style.cursor = 'grab';
            const syncOrbitControls = () => {
                this.orbitControls.target.copy(this.getFreeOrbitTarget());
                this.orbitControls.object.position.copy(this.camera.position);
                this.orbitControls.enabled = true;
                this.orbitControls.update();
            };

            if (animateHome && this.state === 'room-idle') {
                this.orbitControls.enabled = false;
                this.moveCamera(
                    this.getFreeOrbitOverviewPose(),
                    REDUCED_MOTION ? 1 : 850,
                    syncOrbitControls,
                    TWEEN.Easing.Cubic.Out
                );
                return;
            }

            syncOrbitControls();
            return;
        }

        document.body.style.cursor = '';
        if (animateHome && this.state === 'room-idle') {
            this.state = 'returning-room';
            this.moveCamera(CAMERA_POSES.room, REDUCED_MOTION ? 1 : 900, () => {
                this.beginRoomOrbit();
                this.state = 'room-idle';
            });
            return;
        }
        this.beginRoomOrbit();
    }

    private getFreeOrbitTarget() {
        if (!this.monitorCssObject) {
            return FREE_ORBIT_OVERVIEW_POSE.target.clone();
        }

        this.monitorCssObject.updateMatrixWorld(true);
        const target = new THREE.Vector3();
        this.monitorCssObject.getWorldPosition(target);
        target.y += FREE_ORBIT_TARGET_Y_OFFSET;
        return target;
    }

    // Slide the orbit target with zoom distance: far out it sits below the
    // monitor so the whole desk group is centered, and as the camera dollies
    // in it rises back to the monitor center so zooming magnifies the screen.
    private updateFreeOrbitTarget() {
        if (!this.monitorCssObject) return;
        const anchor = new THREE.Vector3();
        this.monitorCssObject.getWorldPosition(anchor);
        const distance = this.camera.position.distanceTo(
            this.orbitControls.target
        );
        const zoomOutAmount = THREE.MathUtils.clamp(
            (distance - this.orbitControls.minDistance) /
                (this.orbitControls.maxDistance - this.orbitControls.minDistance),
            0,
            1
        );
        anchor.y += FREE_ORBIT_TARGET_Y_OFFSET * zoomOutAmount;
        this.orbitControls.target.lerp(anchor, 0.18);
    }

    private getFreeOrbitOverviewPose(): CameraPose {
        return {
            position: FREE_ORBIT_OVERVIEW_POSE.position.clone(),
            target: this.getFreeOrbitTarget(),
        };
    }

    private addLights() {
        this.key.position.set(-2.2, 6.4, 3.8);
        this.fill.position.set(3.4, 2.6, 4.2);
        this.scene.add(this.sky, this.key, this.fill);
    }

    private setupEnvironment() {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const environment = new RoomEnvironment();
        this.scene.environment = pmrem.fromScene(environment, 0.02).texture;
        environment.traverse((child) => {
            if (!(child instanceof THREE.Mesh)) return;
            child.geometry.dispose();
            const materials = Array.isArray(child.material)
                ? child.material
                : [child.material];
            materials.forEach((material) => material.dispose());
        });
        pmrem.dispose();
    }

    private addEntryHall() {
        this.portalStencil = new THREE.Mesh(
            new THREE.PlaneGeometry(PORTAL_PLANE_WIDTH, PORTAL_STENCIL_HEIGHT),
            new THREE.MeshBasicMaterial({
                colorWrite: false,
                depthWrite: false,
                stencilWrite: true,
                stencilRef: 1,
                stencilFunc: THREE.AlwaysStencilFunc,
                stencilFail: THREE.KeepStencilOp,
                stencilZFail: THREE.KeepStencilOp,
                stencilZPass: THREE.ReplaceStencilOp,
            })
        );
        this.portalStencil.position.copy(PORTAL_SOURCE_POSITION);
        this.portalStencil.position.y = PORTAL_STENCIL_CENTER_Y;
        this.portalStencil.position.z += 0.007;
        this.portalStencil.renderOrder = -100;
        this.portalStencil.visible = false;
        this.scene.add(this.portalStencil);

        this.entryDoorRoot = new THREE.Group();
        this.entryDoorRoot.name = 'EntryDoorRoot';
        this.entryDoorRoot.visible = false;
        this.scene.add(this.entryDoorRoot);
        this.addEntrySeed();
        this.loadDoorAsset();
    }

    private addEntrySeed() {
        const material = new THREE.SpriteMaterial({
            color: 0xf8f4ea,
            opacity: 0.76,
            transparent: true,
            depthWrite: false,
            toneMapped: false,
        });
        this.entrySeed = new THREE.Sprite(material);
        this.entrySeed.name = 'EntryRevealSeed';
        this.entrySeed.position.set(0, DOOR_REVEAL_ORIGIN_Y, 0.02);
        this.entrySeed.scale.setScalar(0.16);
        this.scene.add(this.entrySeed);
    }

    private loadDoorAsset() {
        const loader = new GLTFLoader();
        loader.load(
            DOOR_MODEL_URL,
            (gltf) => {
                if (this.state !== 'entry-door' || this.fallback) return;

                const modelRoot = gltf.scene;
                modelRoot.name = 'JianweiDoorModel';
                const swing = modelRoot.getObjectByName('DoorSwing') as
                    | THREE.Group
                    | undefined;
                if (!swing) return this.useFallback();

                const loadedRoot = new THREE.Group();
                loadedRoot.name = 'EntryDoorRoot';
                loadedRoot.position.y = DOOR_REVEAL_ORIGIN_Y;
                loadedRoot.scale.setScalar(
                    REDUCED_MOTION ? 1 : DOOR_REVEAL_START_SCALE
                );
                loadedRoot.visible = REDUCED_MOTION;
                modelRoot.position.y = -DOOR_REVEAL_ORIGIN_Y;
                loadedRoot.add(modelRoot);

                const plaque = createPlaque();
                plaque.name = 'DoorPlaque';
                plaque.position.set(-0.424, 1.51, 0.008);
                plaque.userData.hotspotKey = 'door';
                swing.add(plaque);

                this.doorObjects = [];
                loadedRoot.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    if (this.configureDoorBakedShadow(child)) return;
                    child.castShadow = false;
                    child.receiveShadow = false;
                    child.userData.hotspotKey = 'door';
                    this.doorObjects.push(child);
                    this.applyDoorAssetMaterial(child);
                });

                // Keep the threshold transition strictly on the ground. A
                // vertical spill plane makes this isolated door read as if it
                // were mounted in a wall instead of standing in the void.
                const pool = this.createDoorFloorPool();
                if (pool) modelRoot.add(pool);
                this.castShadow = createCastShadow();
                modelRoot.add(this.castShadow);

                this.scene.remove(this.entryDoorRoot);
                this.entryDoorRoot = loadedRoot;
                this.doorPivot = swing;
                this.scene.add(this.entryDoorRoot);
                this.setHint('');
                this.applyLight();
                if (!this.placementMode && !this.initialApp) this.scheduleEntryIntro();
                // Warm up the screen once the door has emerged. Respect data saver.
                const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
                if (!connection?.saveData) window.setTimeout(() => this.prepareRoom(), DOOR_REVEAL_DURATION);
            },
            undefined,
            () => {
                if (this.state === 'entry-door' && !this.placementMode) this.useFallback();
            }
        );
    }

    private createDoorFloorPool() {
        const texture = this.makeDoorFloorPoolTexture();
        if (!texture) return null;

        const material = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            toneMapped: false,
        });
        material.userData.entryBaseOpacity = 0;
        material.userData.entryBaseTransparent = true;
        this.doorFloorPoolMaterial = material;

        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(DOOR_FLOOR_POOL_WIDTH, DOOR_FLOOR_POOL_DEPTH),
            material
        );
        mesh.name = 'DoorFloorLightPool';
        mesh.rotation.x = -Math.PI / 2;
        // Lies on the entry-side ground with a small overlap through the
        // threshold. Drawn before the baked shadow so that shadow can still
        // ground the closed door while the light pool is ramping in.
        const nearEdge =
            PORTAL_SOURCE_POSITION.z - DOOR_FLOOR_POOL_THRESHOLD_OVERLAP;
        mesh.position.set(0, 0.0045, nearEdge + DOOR_FLOOR_POOL_DEPTH / 2);
        mesh.renderOrder = -2;
        mesh.raycast = () => {};
        this.doorFloorPoolMesh = mesh;
        return mesh;
    }

    private makeDoorFloorPoolTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 128;
        const context = canvas.getContext('2d');
        if (!context) return null;

        const smoothstep = (edge0: number, edge1: number, value: number) => {
            const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
            return t * t * (3 - 2 * t);
        };

        const [red, green, blue] = DOOR_FLOOR_POOL_COLOR;
        const image = context.createImageData(canvas.width, canvas.height);
        for (let py = 0; py < canvas.height; py++) {
            for (let px = 0; px < canvas.width; px++) {
                const x =
                    (px / (canvas.width - 1) - 0.5) * DOOR_FLOOR_POOL_WIDTH;
                // Canvas top maps (via flipY) to the edge just inside the
                // portal after the -90° X rotation. z is signed distance from
                // the threshold: negative in the overlap, positive outside.
                const z =
                    (py / (canvas.height - 1)) * DOOR_FLOOR_POOL_DEPTH -
                    DOOR_FLOOR_POOL_THRESHOLD_OVERLAP;

                // Light fans out from the doorway: doorway-wide at the
                // threshold, wider and softer-edged with distance.
                const exteriorDistance = Math.max(0, z);
                const halfWidth =
                    DOOR_OPENING_HALF_WIDTH +
                    exteriorDistance * DOOR_FLOOR_POOL_SPREAD;
                const penumbra = 0.1 + exteriorDistance * 0.2;
                const lateral =
                    1 -
                    smoothstep(
                        halfWidth - penumbra,
                        halfWidth + penumbra,
                        Math.abs(x)
                    );
                const forward =
                    z < 0
                        ? smoothstep(
                              -DOOR_FLOOR_POOL_THRESHOLD_OVERLAP,
                              0,
                              z
                          )
                        : 1 -
                          smoothstep(
                              DOOR_FLOOR_POOL_THRESHOLD_PLATEAU,
                              DOOR_FLOOR_POOL_DEPTH -
                                  DOOR_FLOOR_POOL_THRESHOLD_OVERLAP,
                              z
                          );
                const alpha =
                    DOOR_FLOOR_POOL_MAX_ALPHA * lateral * forward;

                const offset = (py * canvas.width + px) * 4;
                image.data[offset] = red;
                image.data[offset + 1] = green;
                image.data[offset + 2] = blue;
                image.data[offset + 3] = Math.round(alpha * 255);
            }
        }
        context.putImageData(image, 0, 0);

        const texture = new THREE.CanvasTexture(canvas);
        texture.encoding = THREE.sRGBEncoding;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        return texture;
    }

    private configureDoorBakedShadow(mesh: THREE.Mesh) {
        if (!mesh.name.toLowerCase().includes('bakedshadow')) return false;

        const texture = new THREE.TextureLoader().load(DOOR_SHADOW_TEXTURE_URL);
        texture.anisotropy = Math.min(
            8,
            this.renderer.capabilities.getMaxAnisotropy()
        );

        const material = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            // Baked against the old darker backdrop; at full strength it
            // reads as a heavy grey slab in the current high-key entry.
            opacity: DOOR_BAKED_SHADOW_OPACITY,
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
            side: THREE.DoubleSide,
        });
        material.userData.entryBaseOpacity = DOOR_BAKED_SHADOW_OPACITY;
        material.userData.entryBaseTransparent = true;
        mesh.material = material;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.renderOrder = -1;
        mesh.userData.hotspotKey = undefined;
        this.doorBakedShadowMesh = mesh;
        this.doorBakedShadowMaterial = material;
        return true;
    }

    private scheduleEntryIntro() {
        this.camera.position.copy(CAMERA_POSES.loading.position);
        this.cameraTarget.copy(CAMERA_POSES.loading.target);

        window.setTimeout(() => this.playEntryIntro(), REDUCED_MOTION ? 0 : ENTRY_INTRO_DELAY);
    }

    private playEntryIntro() {
        this.revealEntryDoor();
        this.moveCameraLocked(
            CAMERA_POSES.entry,
            REDUCED_MOTION ? 1 : ENTRY_INTRO_DURATION,
            () => {
                if (this.state !== 'entry-door') return;
                this.beginEntryParallax();
                window.requestAnimationFrame(() => {
                    if (this.state !== 'entry-door') return;
                    this.doorReady = true;
                    this.checkReady();
                });
            },
            ENTRY_EASING
        );
    }

    private revealEntryDoor() {
        this.resetEntryDoorFade();
        this.entryDoorRoot.visible = true;

        if (REDUCED_MOTION) {
            this.entryDoorRoot.scale.setScalar(1);
            if (this.entrySeed) this.entrySeed.visible = false;
            return;
        }

        this.entryDoorRoot.scale.setScalar(DOOR_REVEAL_START_SCALE);
        new TWEEN.Tween(this.entryDoorRoot.scale)
            .to({ x: 1, y: 1, z: 1 }, DOOR_REVEAL_DURATION)
            .easing(TWEEN.Easing.Cubic.InOut)
            .start();

        const seed = this.entrySeed;
        const seedMaterial = seed?.material;
        if (seed && seedMaterial instanceof THREE.SpriteMaterial) {
            new TWEEN.Tween({
                opacity: seedMaterial.opacity,
                scale: seed.scale.x,
            })
                .to({ opacity: 0, scale: 0.07 }, 950)
                .easing(TWEEN.Easing.Cubic.Out)
                .onUpdate(({ opacity, scale }) => {
                    seedMaterial.opacity = opacity;
                    seed.scale.setScalar(scale);
                })
                .onComplete(() => {
                    seed.visible = false;
                })
                .start();
        }
    }

    private setEntryDoorOpacity(opacity: number) {
        this.entryDoorRoot.traverse((child) => {
            if (!(child instanceof THREE.Mesh)) return;

            const materials = Array.isArray(child.material)
                ? child.material
                : [child.material];

            materials.forEach((material) => {
                if (!material) return;

                if (material.userData.entryBaseOpacity === undefined) {
                    material.userData.entryBaseOpacity = material.opacity;
                    material.userData.entryBaseTransparent = material.transparent;
                }

                const baseOpacity = material.userData.entryBaseOpacity as number;
                const baseTransparent = material.userData.entryBaseTransparent as boolean;
                material.opacity = baseOpacity * opacity;
                material.transparent = opacity < 0.999 ? true : baseTransparent;
                material.needsUpdate = true;
            });
        });
    }

    private resetEntryDoorFade() {
        if (this.entryDoorFadeTween) {
            this.entryDoorFadeTween.stop();
            this.entryDoorFadeTween = null;
        }
        this.entryDoorRoot.visible = true;
        this.setEntryDoorOpacity(1);
    }

    private hideEntryDoorImmediately() {
        if (this.entryDoorFadeTween) {
            this.entryDoorFadeTween.stop();
            this.entryDoorFadeTween = null;
        }
        this.entryDoorRoot.visible = false;
        this.setEntryDoorOpacity(1);
    }

    private fadeEntryDoorAfterCameraSettles() {
        if (!this.entryDoorRoot.visible) return;

        if (this.entryDoorFadeTween) {
            this.entryDoorFadeTween.stop();
            this.entryDoorFadeTween = null;
        }

        const state = { opacity: 1 };
        this.entryDoorFadeTween = new TWEEN.Tween(state)
            .to({ opacity: 0 }, REDUCED_MOTION ? 1 : 950)
            .easing(TWEEN.Easing.Cubic.Out)
            .onUpdate(() => {
                this.setEntryDoorOpacity(state.opacity);
            })
            .onComplete(() => {
                this.entryDoorRoot.visible = false;
                this.setEntryDoorOpacity(1);
                this.entryDoorFadeTween = null;
            })
            .start();
    }

    private applyDoorAssetMaterial(mesh: THREE.Mesh) {
        const name = mesh.name.toLowerCase();
        const materialOptions = {
            side: THREE.DoubleSide,
            envMapIntensity: 0.28,
            vertexColors: mesh.geometry.hasAttribute('color'),
        };

        if (name.includes('plaque')) return;

        if (name.includes('handle') || name.includes('hinge')) {
            mesh.material = new THREE.MeshStandardMaterial({
                ...materialOptions,
                color: 0xb79964,
                metalness: 0.82,
                roughness: 0.36,
            });
            return;
        }

        if (name.includes('frame')) {
            // The room interior (~238) and door spill glow (~240) both bypass
            // tone mapping, but the ACES shoulder caps a tone-mapped frame
            // near ~230 no matter how light its albedo, leaving it as a grey
            // outline ringing the doorway. Bypass tone mapping here too and
            // pick the albedo so the lit face lands between its neighbours.
            mesh.material = new THREE.MeshPhysicalMaterial({
                ...materialOptions,
                color: 0xa9a7a2,
                metalness: 0,
                roughness: 0.66,
                clearcoat: 0.06,
                clearcoatRoughness: 0.78,
                toneMapped: false,
            });
            return;
        }

        // Door panel: same brightness policy as the frame above — bypass tone
        // mapping and calibrate the albedo against the measured lighting gain,
        // otherwise the leaf reads as a grey slab inside the brightened frame.
        mesh.material = new THREE.MeshPhysicalMaterial({
            ...materialOptions,
            color: 0xa6a49e,
            metalness: 0,
            roughness: 0.62,
            clearcoat: 0.08,
            clearcoatRoughness: 0.72,
            toneMapped: false,
        });
    }

    private addRoom() {
        const warmVoidTexture = this.makeVignetteBackgroundTexture();
        const warmVoidMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            map: warmVoidTexture,
            opacity: 1,
            transparent: true,
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            toneMapped: false,
        });
        const warmVoid = new THREE.Mesh(
            new THREE.SphereGeometry(30, 48, 24),
            warmVoidMat
        );
        warmVoid.name = 'RoomWarmVoid';
        warmVoid.position.set(0, 1.35, deskZ(-3.3));
        warmVoid.renderOrder = -100;
        this.roomWarmVoid = warmVoid;
        this.roomGroup.add(warmVoid);

        if (USE_BAKED_ENVIRONMENT_MODEL) {
            this.loadBakedEnvironmentModel();
        } else {
            this.addBakedRoomShadowPlanes();
            this.applyLight();
        }
    }

    private loadBakedEnvironmentModel() {
        const loader = new GLTFLoader();
        loader.load(
            BAKED_ENVIRONMENT_MODEL_URL,
            (gltf) => {
                const environment = gltf.scene;
                environment.name = 'HenryStyleBakedEnvironment';
                environment.position.z = -ROOM_DEPTH_OFFSET;

                const materialCache = new Map<THREE.Texture, THREE.MeshBasicMaterial>();
                environment.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    const sourceMaterial = Array.isArray(child.material)
                        ? child.material[0]
                        : child.material;
                    const materialWithMaps =
                        sourceMaterial as THREE.MeshStandardMaterial & {
                            emissiveMap?: THREE.Texture | null;
                        };
                    const texture =
                        materialWithMaps.map || materialWithMaps.emissiveMap || null;

                    child.castShadow = false;
                    child.receiveShadow = false;

                    if (!texture) return;
                    texture.encoding = THREE.sRGBEncoding;
                    texture.flipY = false;
                    texture.anisotropy = Math.min(
                        8,
                        this.renderer.capabilities.getMaxAnisotropy()
                    );

                    let bakedMaterial = materialCache.get(texture);
                    if (!bakedMaterial) {
                        bakedMaterial = new THREE.MeshBasicMaterial({
                            map: texture,
                            side: THREE.DoubleSide,
                            toneMapped: false,
                        });
                        materialCache.set(texture, bakedMaterial);
                    }
                    child.material = bakedMaterial;
                    child.renderOrder = 1;
                });

                this.roomGroup.add(environment);
                this.deskReady = true;
                this.checkReady();
            },
            undefined,
            (error) => {
                console.warn('Baked environment model failed to load', error);
                this.addBakedRoomShadowPlanes();
                this.applyLight();
                this.loadDeskModel();
            }
        );
    }

    private addBakedRoomShadowPlanes() {
        this.addBakedShadowPlane({
            name: 'BlenderBakedRealFloorSurface',
            url: BAKED_ROOM_FLOOR_SURFACE_TEXTURE_URL,
            width: 6.4,
            depth: 6.4,
            y: 0.004,
            z: deskZ(-3.42),
            opacity: 1,
            renderOrder: 1,
        });
        this.addBakedShadowPlane({
            name: 'BlenderBakedRealDeskSurface',
            url: BAKED_DESK_SURFACE_TEXTURE_URL,
            width: 3.55,
            depth: 1.72,
            y: DESK_SURFACE_Y + 0.018,
            z: deskZ(-3.66),
            opacity: 1,
            renderOrder: 2,
        });
    }

    private addBakedShadowPlane(options: {
        name: string;
        url: string;
        width: number;
        depth: number;
        y: number;
        z: number;
        opacity: number;
        renderOrder: number;
    }) {
        const texture = new THREE.TextureLoader().load(options.url);
        texture.encoding = THREE.sRGBEncoding;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.anisotropy = Math.min(
            8,
            this.renderer.capabilities.getMaxAnisotropy()
        );

        const material = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            opacity: options.opacity,
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
            side: THREE.DoubleSide,
        });

        const plane = new THREE.Mesh(
            new THREE.PlaneGeometry(options.width, options.depth),
            material
        );
        plane.name = options.name;
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(0, options.y, options.z);
        plane.castShadow = false;
        plane.receiveShadow = false;
        plane.renderOrder = options.renderOrder;
        this.roomGroup.add(plane);
    }

    private getRoomWarmVoidMaterial() {
        if (!this.roomWarmVoid) return null;
        const material = this.roomWarmVoid.material;
        return material instanceof THREE.MeshBasicMaterial ? material : null;
    }

    private showRoomWarmVoid() {
        const material = this.getRoomWarmVoidMaterial();
        if (!this.roomWarmVoid || !material) return;
        this.roomWarmVoid.visible = true;
        material.opacity = 1;
        material.needsUpdate = true;
    }

    private resetRoomWarmth() {
        this.showRoomWarmVoid();
    }

    private completeRoomWarmth() {
        this.showRoomWarmVoid();
    }

    private loadDeskModel() {
        const loader = new GLTFLoader();
        loader.load(
            OFFICE_DESK_MODEL_URL,
            (gltf) => {
                const desk = gltf.scene;
                desk.name = 'OfficeDeskModel';
                const removableChildren: THREE.Object3D[] = [];
                desk.traverse((child) => {
                    const name = child.name.toLowerCase();
                    if (name.includes('reviste') || name === 'group_2') {
                        removableChildren.push(child);
                    }
                });
                removableChildren.forEach((child) => child.parent?.remove(child));
                desk.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    child.castShadow = false;
                    child.receiveShadow = false;
                    const materials = Array.isArray(child.material)
                        ? child.material
                        : [child.material];
                    materials.forEach((material) => {
                        // SketchUp-style model: many surfaces are single-faced
                        // and vanish when viewed from behind (desk side panel,
                        // shelf planks). Render both sides.
                        material.side = THREE.DoubleSide;
                        if ('envMapIntensity' in material) {
                            material.envMapIntensity = 0.18;
                        }
                        if (material instanceof THREE.MeshStandardMaterial) {
                            if (material.name === 'pal2') {
                                material.color.set(0xc8c0b5);
                                material.roughness = Math.max(material.roughness, 0.74);
                                material.needsUpdate = true;
                            }
                            if (material.name.startsWith('edge_color')) {
                                material.color.set(0x9f9a91);
                                material.roughness = 0.76;
                                material.needsUpdate = true;
                            }
                            if (material.name === 'Color_M01') {
                                material.color.set(0xbdb6ad);
                                material.roughness = 0.78;
                                material.needsUpdate = true;
                            }
                            if (material.name === 'Color_D06') {
                                material.color.set(0xa97843);
                                material.roughness = 0.78;
                                material.needsUpdate = true;
                            }
                        }
                    });
                });

                this.fitModelToBox(desk, {
                    center: new THREE.Vector3(0, 0, deskZ(-3.58)),
                    maxSize: new THREE.Vector3(3.52, 0.92, 1.58),
                    stretch: new THREE.Vector3(1.36, 1, 1.3),
                });
                this.roomGroup.add(desk);
                this.deskReady = true;
                this.checkReady();
            },
            undefined,
            (error) => {
                console.warn('Office desk model failed to load', error);
                this.useFallback();
            }
        );
    }

    private loadChairModel() {
        const loader = new GLTFLoader();
        loader.load(
            MODERN_CHAIR_MODEL_URL,
            (gltf) => {
                const chair = gltf.scene;
                chair.name = 'ModernErgonomicChairModel';
                chair.rotation.y = Math.PI / 2 + 0.28;
                chair.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    child.castShadow = false;
                    child.receiveShadow = false;

                    const material = Array.isArray(child.material)
                        ? child.material[0]
                        : child.material;
                    const materialName = material?.name || '';
                    let color = 0x1f2527;
                    let roughness = 0.86;
                    let metalness = 0.02;

                    if (materialName === 'Material.002' || materialName === 'Plane.004__0') {
                        color = 0x66706f;
                        roughness = 0.82;
                    } else if (materialName === '01___Default.001') {
                        color = 0x101416;
                        roughness = 0.7;
                        metalness = 0.08;
                    } else if (materialName === 'Material.003') {
                        color = 0x252c2e;
                        roughness = 0.82;
                    }

                    child.material = new THREE.MeshStandardMaterial({
                        color,
                        roughness,
                        metalness,
                        envMapIntensity: 0.08,
                        side: THREE.DoubleSide,
                    });
                });

                this.fitModelToBox(chair, {
                    center: new THREE.Vector3(0.9, 0, deskZ(-2.42)),
                    maxSize: new THREE.Vector3(0.94, 1.46, 0.94),
                    stretch: new THREE.Vector3(1.12, 1, 1.12),
                });
                this.roomGroup.add(chair);
            },
            undefined,
            (error) => {
                console.warn('Modern chair model failed to load', error);
            }
        );
    }

    private loadFloorLampModel() {
        const loader = new GLTFLoader();
        loader.load(
            FLOOR_LAMP_MODEL_URL,
            (gltf) => {
                const floorLamp = new THREE.Group();
                floorLamp.name = 'FloorLampGroup';

                const lampModel = gltf.scene;
                lampModel.name = 'RitaFloorLampModel';
                const removableChildren: THREE.Object3D[] = [];
                lampModel.traverse((child) => {
                    const name = child.name.toLowerCase();
                    const materialNames =
                        child instanceof THREE.Mesh
                            ? (Array.isArray(child.material)
                                  ? child.material
                                  : [child.material]
                              ).map((material) => material.name.toLowerCase())
                            : [];
                    if (
                        name.includes('plane001_floor') ||
                        materialNames.some((materialName) => materialName === 'floor')
                    ) {
                        removableChildren.push(child);
                    }
                });
                removableChildren.forEach((child) => child.parent?.remove(child));

                lampModel.rotation.y = -0.18;
                lampModel.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    child.castShadow = false;
                    child.receiveShadow = false;
                    const materials = Array.isArray(child.material)
                        ? child.material
                        : [child.material];
                    materials.forEach((material) => {
                        if ('envMapIntensity' in material) {
                            material.envMapIntensity = 0.2;
                        }
                        if (material instanceof THREE.MeshStandardMaterial) {
                            const name = material.name.toLowerCase();
                            if (name.includes('brass')) {
                                material.color.set(0xb08a48);
                                material.metalness = 0.78;
                                material.roughness = 0.34;
                            } else if (name.includes('lamp_shade')) {
                                material.color.set(0xefe1c8);
                                material.roughness = 0.78;
                                material.metalness = 0.02;
                                material.emissive.set(0xffb766);
                                material.emissiveIntensity = 0.06;
                            } else if (name.includes('light_bulb')) {
                                material.color.set(0xffd8a6);
                                material.emissive.set(0xffb35d);
                                material.emissiveIntensity = 1.35;
                                material.roughness = 0.18;
                                material.metalness = 0;
                            } else if (name.includes('marble')) {
                                material.roughness = Math.max(material.roughness, 0.56);
                                material.metalness = 0.04;
                            }
                        }
                        material.needsUpdate = true;
                    });
                });

                this.fitModelToBox(lampModel, {
                    center: new THREE.Vector3(-2.04, 0, -4.08),
                    maxSize: new THREE.Vector3(0.42, 1.62, 0.42),
                });

                const warmLight = new THREE.PointLight(0xffa94f, 1.72, 4.45, 1.9);
                warmLight.name = 'FloorLampWarmGlow';
                warmLight.position.set(-1.98, 1.28, -4.08);
                warmLight.castShadow = false;

                floorLamp.add(lampModel, warmLight);
                this.placeGroupPivotAtBoundsCenter(floorLamp);
                floorLamp.rotation.y = 0;
                floorLamp.position.set(-1.662, 1.10006, -4.08);
                floorLamp.scale.set(1.55797, 1.55797, 1.55797);
                this.roomGroup.add(floorLamp);
                this.registerHotspot('light', [lampModel]);
                this.applyLight();
                this.enablePlacementMode(floorLamp, 'floor-lamp');
            },
            undefined,
            (error) => {
                console.warn('Floor lamp model failed to load', error);
            }
        );
    }

    private loadPottedPlantModel() {
        const loader = new GLTFLoader();
        loader.load(
            POTTED_PLANT_MODEL_URL,
            (gltf) => {
                const plant = gltf.scene;
                plant.name = 'PottedPlantModel';
                plant.rotation.y = -0.16;
                plant.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    child.castShadow = false;
                    child.receiveShadow = false;
                    const materials = Array.isArray(child.material)
                        ? child.material
                        : [child.material];
                    materials.forEach((material) => {
                        material.side = THREE.DoubleSide;
                        if ('envMapIntensity' in material) {
                            material.envMapIntensity = 0.12;
                        }
                        if (material instanceof THREE.MeshStandardMaterial) {
                            const name = material.name.toLowerCase();
                            if (name.includes('ceramic')) {
                                material.color.set(0xf0eee8);
                                material.roughness = 0.72;
                                material.metalness = 0.02;
                            } else if (name.includes('lambert10')) {
                                material.color.set(0x3a3129);
                                material.roughness = 0.9;
                                material.metalness = 0;
                            } else {
                                material.color.multiplyScalar(0.78);
                                material.roughness = Math.max(material.roughness, 0.74);
                                material.metalness = 0;
                            }
                        }
                        material.needsUpdate = true;
                    });
                });

                plant.position.set(-1.202, 0.92, -4.434);
                plant.scale.set(1.05, 1.05, 1.05);
                this.roomGroup.add(plant);
                this.enablePlacementMode(plant, 'plant');
            },
            undefined,
            (error) => {
                console.warn('Potted plant model failed to load', error);
            }
        );
    }

    private loadHomePodMiniModel() {
        const loader = new GLTFLoader();
        loader.load(
            HOMEPOD_MINI_MODEL_URL,
            (gltf) => {
                const homePod = gltf.scene;
                homePod.name = 'HomePodMiniModel';
                homePod.rotation.y = 0.18;
                homePod.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    child.castShadow = false;
                    child.receiveShadow = false;
                    const materials = Array.isArray(child.material)
                        ? child.material
                        : [child.material];
                    materials.forEach((material) => {
                        if ('envMapIntensity' in material) {
                            material.envMapIntensity = 0.18;
                        }
                        if (material instanceof THREE.MeshStandardMaterial) {
                            const name = material.name.toLowerCase();
                            if (name.includes('003')) {
                                material.color.set(0x4b4e4d);
                                material.roughness = 0.84;
                                material.metalness = 0.02;
                            } else if (name.includes('002')) {
                                material.color.set(0x24282a);
                                material.roughness = 0.58;
                                material.metalness = 0.04;
                            } else {
                                material.color.set(0x343739);
                                material.roughness = 0.74;
                                material.metalness = 0.03;
                            }
                        }
                        material.needsUpdate = true;
                    });
                });

                homePod.position.set(-0.928, 0.914, -4.43);
                homePod.scale.set(0.045, 0.045, 0.045);
                this.roomGroup.add(homePod);
                this.registerHotspot('music', [homePod]);
                this.enablePlacementMode(homePod, 'homepod');
            },
            undefined,
            (error) => {
                console.warn('HomePod mini model failed to load', error);
            }
        );
    }

    private loadMouseModel() {
        const loader = new GLTFLoader();
        loader.load(
            MOUSE_MODEL_URL,
            (gltf) => {
                const mouse = gltf.scene;
                mouse.name = 'MouseModel';
                mouse.rotation.y = -1.4508;
                mouse.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    child.castShadow = false;
                    child.receiveShadow = false;
                    const materials = Array.isArray(child.material)
                        ? child.material
                        : [child.material];
                    materials.forEach((material) => {
                        if ('envMapIntensity' in material) {
                            material.envMapIntensity = 0.12;
                        }
                        if (material instanceof THREE.MeshStandardMaterial) {
                            material.roughness = Math.max(material.roughness, 0.48);
                        }
                        material.needsUpdate = true;
                    });
                });

                mouse.position.set(0.45198, 0.93479, -3.8189);
                mouse.scale.set(0.06295, 0.02737, 0.07253);
                this.roomGroup.add(mouse);
                this.registerHotspot('computer', [mouse]);
                this.enablePlacementMode(mouse, 'mouse');
            },
            undefined,
            (error) => {
                console.warn('Mouse model failed to load', error);
            }
        );
    }

    private loadKeyboardModel() {
        const loader = new GLTFLoader();
        loader.load(
            KEYBOARD_MODEL_URL,
            (gltf) => {
                const keyboard = gltf.scene;
                keyboard.name = 'KeyboardModel';
                keyboard.rotation.y = -0.02;
                keyboard.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    child.castShadow = false;
                    child.receiveShadow = false;
                    const materials = Array.isArray(child.material)
                        ? child.material
                        : [child.material];
                    materials.forEach((material) => {
                        if ('envMapIntensity' in material) {
                            material.envMapIntensity = 0.12;
                        }
                        if (material instanceof THREE.MeshStandardMaterial) {
                            material.roughness = Math.max(material.roughness, 0.54);
                        }
                        material.needsUpdate = true;
                    });
                });

                keyboard.position.set(-0.01932, 0.95312, -3.84155);
                keyboard.scale.set(2.46395, 2.46395, 2.46395);
                this.roomGroup.add(keyboard);
                this.registerHotspot('computer', [keyboard]);
                this.enablePlacementMode(keyboard, 'keyboard');
            },
            undefined,
            (error) => {
                console.warn('Keyboard model failed to load', error);
            }
        );
    }

    private loadMacStudioModel() {
        const loader = new GLTFLoader();
        loader.load(
            MAC_STUDIO_MODEL_URL,
            (gltf) => {
                const macStudio = gltf.scene;
                macStudio.name = 'MacStudioModel';
                macStudio.rotation.y = 1.58;
                const logoTexture = new THREE.TextureLoader().load(
                    MAC_STUDIO_LOGO_TEXTURE_URL
                );
                logoTexture.encoding = THREE.sRGBEncoding;
                macStudio.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    const materials = Array.isArray(child.material)
                        ? child.material
                        : [child.material];
                    const materialNames = materials.map((material) =>
                        material.name.toLowerCase()
                    );
                    child.geometry.computeBoundingBox();
                    const bounds = child.geometry.boundingBox;
                    const size = new THREE.Vector3();
                    bounds?.getSize(size);
                    const isSmallOriginalLogoDecal =
                        materialNames.some((name) => name.includes('botton_black')) &&
                        Math.max(size.x, size.y, size.z) < 0.2;
                    if (child.name === 'Object_18' || isSmallOriginalLogoDecal) {
                        child.visible = false;
                        return;
                    }
                    child.castShadow = false;
                    child.receiveShadow = false;
                    materials.forEach((material) => {
                        if ('envMapIntensity' in material) {
                            material.envMapIntensity = 0.18;
                        }
                        if (material instanceof THREE.MeshStandardMaterial) {
                            const name = material.name.toLowerCase();
                            const isPortMaterial =
                                name.includes('black') || name.includes('botton');
                            if (name.includes('botton_box')) {
                                material.map = null;
                                material.normalMap = null;
                                material.roughnessMap = null;
                                material.metalnessMap = null;
                                material.aoMap = null;
                                material.alphaMap = null;
                                material.bumpMap = null;
                                material.displacementMap = null;
                                material.emissiveMap = null;
                                material.color.set(0x777671);
                                material.roughness = 0.42;
                                material.metalness = 0.48;
                            }
                            if (!isPortMaterial) {
                                material.color.set(0x9f9d98);
                                material.roughness = 0.45;
                                material.metalness = 0.35;
                            } else {
                                material.roughness = Math.max(material.roughness, 0.58);
                            }
                        }
                        material.needsUpdate = true;
                    });
                });

                macStudio.position.set(0.462, 1.04512, -4.25);
                macStudio.scale.set(0.13688, 0.13688, 0.13688);
                const macStudioLogo = new THREE.Mesh(
                    new THREE.PlaneGeometry(0.24, 0.24),
                    new THREE.MeshBasicMaterial({
                        map: logoTexture,
                        transparent: true,
                        opacity: 0.78,
                        depthWrite: false,
                        side: THREE.DoubleSide,
                    })
                );
                macStudioLogo.name = 'MacStudioCleanLogo';
                macStudioLogo.position.set(0, 1.306, 0);
                macStudioLogo.rotation.set(-1.5708, 0, 1.52);
                macStudioLogo.scale.set(2.88526, 2.88526, 2.88526);
                macStudioLogo.renderOrder = 5;
                macStudio.add(macStudioLogo);
                this.riserSetGroup.add(macStudio);
                this.enablePlacementMode(macStudio, 'mac-studio');
                this.enablePlacementMode(macStudioLogo, 'mac-logo');
                this.enablePlacementMode(this.riserSetGroup, 'riser');
            },
            undefined,
            (error) => {
                console.warn('Mac Studio model failed to load', error);
            }
        );
    }

    private loadMonitorRaiserModel() {
        const loader = new GLTFLoader();
        loader.load(
            MONITOR_RAISER_MODEL_URL,
            (gltf) => {
                const raiser = gltf.scene;
                raiser.name = 'WoodMonitorRaiserModel';
                raiser.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    child.castShadow = false;
                    child.receiveShadow = false;
                    const materials = Array.isArray(child.material)
                        ? child.material
                        : [child.material];
                    materials.forEach((material) => {
                        if ('envMapIntensity' in material) {
                            material.envMapIntensity = 0.16;
                        }
                        if (material instanceof THREE.MeshStandardMaterial) {
                            material.roughness = Math.max(material.roughness, 0.72);
                            material.metalness = Math.min(material.metalness, 0.04);
                        }
                        material.needsUpdate = true;
                    });
                });

                this.fitModelToBox(raiser, {
                    center: new THREE.Vector3(0, DESK_SURFACE_Y, deskZ(-3.72)),
                    maxSize: new THREE.Vector3(1.36, MONITOR_RAISER_HEIGHT, 0.48),
                    stretch: new THREE.Vector3(1.08, 1, 1),
                });
                this.riserSetGroup.add(raiser);
                this.enablePlacementMode(this.riserSetGroup, 'riser');
            },
            undefined,
            (error) => {
                console.warn('Monitor raiser model failed to load', error);
            }
        );
    }

    private loadStudioDisplayModel() {
        const computer = new THREE.Group();
        computer.name = 'StudioDisplayComputerGroup';
        computer.position.set(0, 0, 0);
        computer.userData.hotspotKey = 'computer';
        const loader = new GLTFLoader();
        loader.load(
            STUDIO_DISPLAY_MODEL_URL,
            (gltf) => {
                const display = gltf.scene;
                display.name = 'StudioDisplayModel';
                display.traverse((child) => {
                    if (!(child instanceof THREE.Mesh)) return;
                    child.castShadow = false;
                    child.receiveShadow = false;
                    const materials = Array.isArray(child.material)
                        ? child.material
                        : [child.material];
                    materials.forEach((material) => {
                        material.side = THREE.DoubleSide;
                        if ('envMapIntensity' in material) {
                            material.envMapIntensity = 0.14;
                        }
                        if (material instanceof THREE.MeshStandardMaterial) {
                            material.roughness = Math.max(material.roughness, 0.5);
                            if (material.transparent || material.opacity < 1) {
                                material.depthWrite = false;
                            }
                        }
                        material.needsUpdate = true;
                    });
                });

                this.fitModelToBox(display, {
                    center: new THREE.Vector3(
                        0,
                        DESK_SURFACE_Y + MONITOR_RAISER_HEIGHT,
                        deskZ(-3.86)
                    ),
                    maxSize: new THREE.Vector3(1.08, 0.82, 0.44),
                });

                const screenHitPlane = this.createMonitorScreen(computer, display);

                computer.add(display);
                this.placeGroupPivotAtBoundsCenter(computer);
                computer.rotation.y = 0;
                computer.position.set(0, 1.47, -4.254);
                computer.scale.set(1, 1, 1);
                this.registerHotspot('computer', [display, screenHitPlane]);
                this.riserSetGroup.add(computer);
                this.enablePlacementMode(computer, 'computer');
                this.scene.updateMatrixWorld(true);
                this.checkReady();
                this.enablePlacementMode(this.riserSetGroup, 'riser');
            },
            undefined,
            (error) => {
                console.warn('Studio Display model failed to load', error);
                this.useFallback();
            }
        );
    }

    private placeGroupPivotAtBoundsCenter(group: THREE.Group) {
        group.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(group);
        if (bounds.isEmpty()) return;

        const pivot = bounds.getCenter(new THREE.Vector3());
        group.children.forEach((child) => {
            child.position.sub(pivot);
        });
        group.position.add(pivot);
        group.updateMatrixWorld(true);
    }

    private createMonitorScreen(group: THREE.Group, display: THREE.Object3D) {
        this.resolveStudioDisplayScreenPlane(display);

        const element = this.createMonitorElement();
        const cssObject = new CSS3DObject(element);
        cssObject.name = 'StudioDisplayCssScreen';
        cssObject.position.copy(this.monitorPlanePosition);
        cssObject.quaternion.copy(this.monitorPlaneQuaternion);
        cssObject.scale.set(
            this.monitorPlaneSize.x / MONITOR_CSS_SIZE.x,
            this.monitorPlaneSize.y / MONITOR_CSS_SIZE.y,
            1
        );
        group.add(cssObject);
        this.monitorCssObject = cssObject;
        this.monitorElement = element;
        this.updateMonitorViewport();

        const occlusionMaterial = new THREE.MeshBasicMaterial({
            color: 0x000000,
            opacity: 0,
            transparent: true,
            side: THREE.DoubleSide,
            blending: THREE.NoBlending,
            toneMapped: false,
        });
        occlusionMaterial.depthWrite = true;
        const occlusionPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(this.monitorPlaneSize.x, this.monitorPlaneSize.y),
            occlusionMaterial
        );
        occlusionPlane.name = 'StudioDisplayScreenOcclusionPlane';
        occlusionPlane.position.copy(this.monitorPlanePosition);
        occlusionPlane.quaternion.copy(this.monitorPlaneQuaternion);
        occlusionPlane.renderOrder = 4;
        group.add(occlusionPlane);

        this.createStudioDisplayGlassLayer(group);
        this.createMonitorDimmingLayer(group);

        return occlusionPlane;
    }

    private resolveStudioDisplayScreenPlane(display: THREE.Object3D) {
        display.updateMatrixWorld(true);
        const screenMesh =
            display.getObjectByName(STUDIO_DISPLAY_SCREEN_MESH) ||
            this.findLikelyStudioDisplayScreen(display);

        if (!screenMesh) {
            this.useFallbackMonitorPlane();
            return;
        }

        if (!(screenMesh instanceof THREE.Mesh)) {
            this.resolveStudioDisplayScreenPlaneFromBox(screenMesh);
            return;
        }

        const geometry = screenMesh.geometry;
        const position = geometry.getAttribute('position');
        if (!position || position.count < 4) {
            this.resolveStudioDisplayScreenPlaneFromBox(screenMesh);
            return;
        }

        const points: THREE.Vector3[] = [];
        for (let index = 0; index < position.count; index += 1) {
            const point = new THREE.Vector3()
                .fromBufferAttribute(position, index)
                .applyMatrix4(screenMesh.matrixWorld);
            if (!points.some((existing) => existing.distanceToSquared(point) < 0.00000001)) {
                points.push(point);
            }
        }

        if (points.length < 4) {
            this.resolveStudioDisplayScreenPlaneFromBox(screenMesh);
            return;
        }

        const half = Math.floor(points.length / 2);
        const average = (items: THREE.Vector3[]) =>
            items
                .reduce((sum, point) => sum.add(point), new THREE.Vector3())
                .multiplyScalar(1 / Math.max(items.length, 1));

        const byX = [...points].sort((a, b) => a.x - b.x);
        const byY = [...points].sort((a, b) => a.y - b.y);
        const leftCenter = average(byX.slice(0, half));
        const rightCenter = average(byX.slice(-half));
        const bottomCenter = average(byY.slice(0, half));
        const topCenter = average(byY.slice(-half));

        const horizontal = rightCenter.clone().sub(leftCenter);
        const vertical = topCenter.clone().sub(bottomCenter);
        const width = horizontal.length();
        const height = vertical.length();
        if (width < 0.1 || height < 0.1) {
            this.resolveStudioDisplayScreenPlaneFromBox(screenMesh);
            return;
        }

        const xAxis = horizontal.clone().normalize();
        const roughYAxis = vertical.clone().normalize();
        const normal = new THREE.Vector3().crossVectors(xAxis, roughYAxis).normalize();
        if (normal.z < 0) {
            normal.negate();
        }
        const yAxis = new THREE.Vector3().crossVectors(normal, xAxis).normalize();
        const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, normal);
        const center = average(points)
            .addScaledVector(yAxis, height * STUDIO_DISPLAY_SCREEN_VERTICAL_OFFSET)
            .addScaledVector(normal, STUDIO_DISPLAY_SCREEN_SURFACE_OFFSET);

        this.monitorPlaneSize.set(
            width * STUDIO_DISPLAY_SCREEN_SCALE.x,
            height * STUDIO_DISPLAY_SCREEN_SCALE.y
        );
        this.monitorPlanePosition.copy(center);
        this.monitorPlaneQuaternion.setFromRotationMatrix(basis);
        this.monitorPlaneNormal.copy(normal);
    }

    private resolveStudioDisplayScreenPlaneFromBox(screenMesh: THREE.Object3D) {
        const box = new THREE.Box3().setFromObject(screenMesh);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());

        this.monitorPlaneSize.set(
            size.x * STUDIO_DISPLAY_SCREEN_SCALE.x,
            size.y * STUDIO_DISPLAY_SCREEN_SCALE.y
        );
        this.monitorPlanePosition.set(
            center.x,
            center.y + size.y * STUDIO_DISPLAY_SCREEN_VERTICAL_OFFSET,
            box.max.z + STUDIO_DISPLAY_SCREEN_SURFACE_OFFSET
        );
        this.monitorPlaneQuaternion.identity();
        this.monitorPlaneNormal.copy(MONITOR_NORMAL);
    }

    private useFallbackMonitorPlane() {
        this.monitorPlanePosition.copy(FALLBACK_MONITOR_POSITION);
        this.monitorPlaneSize.copy(FALLBACK_MONITOR_WORLD_SIZE);
        this.monitorPlaneQuaternion.identity();
        this.monitorPlaneNormal.copy(MONITOR_NORMAL);
    }

    private findLikelyStudioDisplayScreen(display: THREE.Object3D) {
        let best: THREE.Object3D | null = null;
        let bestScore = -Infinity;

        display.traverse((child) => {
            if (!(child instanceof THREE.Mesh)) return;
            const box = new THREE.Box3().setFromObject(child);
            const size = box.getSize(new THREE.Vector3());
            const aspect = size.x / Math.max(size.y, 0.0001);
            const area = size.x * size.y;
            const score =
                area -
                Math.abs(aspect - 16 / 9) * 0.12 -
                Math.max(0, size.z - 0.09) * 0.5;
            if (score > bestScore && size.x > 0.45 && size.y > 0.24) {
                best = child;
                bestScore = score;
            }
        });

        return best;
    }

    private createMonitorElement() {
        // Keep one live document attached throughout camera movement. Mobile
        // projects this plane directly through the same camera used by WebGL.
        const iframe = document.createElement('iframe');
        iframe.src = '/os/';
        iframe.title = 'JianweiOS';
        iframe.id = 'computer-screen';
        iframe.className = 'v2-monitor-screen v2-monitor-iframe';
        iframe.width = String(MONITOR_CSS_SIZE.x);
        iframe.height = String(MONITOR_CSS_SIZE.y);
        iframe.style.width = `${MONITOR_CSS_SIZE.x}px`;
        iframe.style.height = `${MONITOR_CSS_SIZE.y}px`;
        iframe.tabIndex = -1;
        iframe.addEventListener('load', () => {
            iframe.classList.add('is-loaded');
            this.dirty = true;
            iframe.contentWindow?.addEventListener('mousedown', () => this.playMonitorMouseSound('mousedown'));
            iframe.contentWindow?.addEventListener('mouseup', () => this.playMonitorMouseSound('mouseup'));
            iframe.contentWindow?.addEventListener('keydown', (event) => {
                this.playMonitorKeyboardSound(event);
                if (event.key !== 'Escape' || event.repeat) return;
                // Let an OS menu or viewer consume Escape first. Focus can
                // remain in this document after rotating back to desktop.
                window.setTimeout(() => {
                    if (this.focusedKey === 'computer' && !event.defaultPrevented) {
                        this.returnToRoom();
                    }
                }, 0);
            });
        });
        this.monitorIframe = iframe;

        return iframe;
    }

    private createStudioDisplayGlassLayer(group: THREE.Group) {
        const texture = this.makeStudioDisplayGlassTexture();
        const material = new THREE.MeshBasicMaterial({
            map: texture,
            blending: THREE.NormalBlending,
            opacity: 0,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            toneMapped: false,
        });
        this.monitorGlassMaterial = material;
        const layer = this.createMonitorLayer('StudioDisplayLaminatedGlass', material, 0.0016);
        group.add(layer);
    }

    private makeStudioDisplayGlassTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 576;
        const context = canvas.getContext('2d');
        if (!context) {
            return new THREE.CanvasTexture(canvas);
        }

        context.clearRect(0, 0, canvas.width, canvas.height);

        const topGlow = context.createLinearGradient(0, 0, 0, canvas.height);
        topGlow.addColorStop(0, 'rgba(255,255,255,0.026)');
        topGlow.addColorStop(0.08, 'rgba(255,255,255,0.012)');
        topGlow.addColorStop(0.24, 'rgba(255,255,255,0)');
        context.fillStyle = topGlow;
        context.fillRect(0, 0, canvas.width, canvas.height);

        const diagonalSheen = context.createLinearGradient(
            canvas.width * 0.36,
            0,
            canvas.width * 0.78,
            canvas.height
        );
        diagonalSheen.addColorStop(0, 'rgba(255,255,255,0)');
        diagonalSheen.addColorStop(0.54, 'rgba(255,255,255,0)');
        diagonalSheen.addColorStop(0.6, 'rgba(255,255,255,0.006)');
        diagonalSheen.addColorStop(0.66, 'rgba(255,255,255,0)');
        diagonalSheen.addColorStop(1, 'rgba(255,255,255,0)');
        context.fillStyle = diagonalSheen;
        context.fillRect(0, 0, canvas.width, canvas.height);

        const edgeShadow = context.createRadialGradient(
            canvas.width / 2,
            canvas.height / 2,
            canvas.width * 0.34,
            canvas.width / 2,
            canvas.height / 2,
            canvas.width * 0.74
        );
        edgeShadow.addColorStop(0, 'rgba(0,0,0,0)');
        edgeShadow.addColorStop(0.84, 'rgba(0,0,0,0.008)');
        edgeShadow.addColorStop(1, 'rgba(0,0,0,0.05)');
        context.fillStyle = edgeShadow;
        context.fillRect(0, 0, canvas.width, canvas.height);

        const texture = new THREE.CanvasTexture(canvas);
        texture.encoding = THREE.sRGBEncoding;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.needsUpdate = true;
        return texture;
    }

    private createMonitorDimmingLayer(group: THREE.Group) {
        const material = new THREE.MeshBasicMaterial({
            color: 0x020607,
            opacity: 0,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            toneMapped: false,
        });
        this.monitorDimmingMaterial = material;
        const layer = this.createMonitorLayer('StudioDisplayPerspectiveDimmer', material, 0.0022);
        layer.renderOrder = 12;
        group.add(layer);
    }

    private createMonitorLayer(
        name: string,
        material: THREE.MeshBasicMaterial,
        offset: number
    ) {
        const layer = new THREE.Mesh(
            new THREE.PlaneGeometry(this.monitorPlaneSize.x, this.monitorPlaneSize.y),
            material
        );
        layer.name = name;
        layer.position.copy(this.monitorPlanePosition);
        layer.position.addScaledVector(this.monitorPlaneNormal, offset);
        layer.quaternion.copy(this.monitorPlaneQuaternion);
        layer.renderOrder = 8;
        return layer;
    }

    private registerHotspot(key: HotspotKey, objects: THREE.Object3D[]) {
        objects.forEach((object) => {
            object.userData.hotspotKey = key;
            this.hotspotObjects.push(object);
            object.traverse((child) => {
                child.userData.hotspotKey = key;
                if (child instanceof THREE.Mesh) {
                    child.castShadow = false;
                    child.receiveShadow = false;
                }
            });
        });
    }

    private addEvents() {
        window.addEventListener('resize', () => this.resize());
        this.mobileMonitorQuery.addEventListener('change', () => {
            if (this.focusedKey) this.expanded = this.mobileMonitorQuery.matches;
            this.resize();
        });
        window.addEventListener('mousemove', (event) => this.onPointerMove(event));
        this.renderer.domElement.addEventListener('click', (event) => this.onClick(event));
        window.addEventListener('keydown', (event) => this.onKeyDown(event));
        window.addEventListener('message', (event) => {
            if (event.origin !== location.origin || event.source !== this.monitorIframe?.contentWindow ||
                event.data?.type !== 'os:ready') return;
            this.monitorReady = true;
            this.monitorIframe?.classList.add('is-loaded');
            this.checkReady();
            if (this.focusedKey && !this.cameraTween) this.openFocusedApp();
        });
        window.addEventListener('popstate', () => {
            const app = appFromHash();
            if (app && this.roomGroup.visible) this.focusComputer(app, false);
            else if (this.focusedKey) this.returnToRoom(false);
        });
    }

    private onPointerMove(event: MouseEvent) {
        if (this.fallback || this.state === 'focus-computer') return;
        this.entrySettled = false;
        this.dirty = true;
        if (event.target !== this.renderer.domElement) {
            this.pointer.set(10, 10);
            this.setHovered(null);
            return;
        }
        this.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.pointer.y = 1 - (event.clientY / window.innerHeight) * 2;
        this.ui.label.style.left = Math.min(window.innerWidth - 156, event.clientX) + 'px';
        this.ui.label.style.top = Math.min(window.innerHeight - 60, event.clientY) + 'px';
    }

    private onClick(event: MouseEvent) {
        if (this.placementMode || this.freeOrbitEnabled || this.fallback) return;
        if (this.state === 'focus-computer') {
            if (!this.cameraTween) this.returnToRoom();
            return;
        }
        if (this.state !== 'entry-door' && this.state !== 'room-idle') return;
        this.onPointerMove(event);
        const hit = this.getIntersectedHotspot();
        if (hit === 'door') this.requestEntry();
        else if (hit === 'light') this.toggleEvening();
        else if (hit) this.focusComputer(hit);
    }

    private onKeyDown(event: KeyboardEvent) {
        if (this.fallback || this.handlePlacementKey(event) || event.defaultPrevented) return;
        if (event.key === 'Escape') {
            if (this.focusedKey) this.returnToRoom();
            else if (this.freeOrbitEnabled) this.toggleFreeOrbit();
        } else if (this.state === 'entry-door' && event.target === document.body &&
            (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            this.requestEntry();
        }
    }

    private enablePlacementMode(target: THREE.Object3D, key: PlacementKey) {
        if (!this.placementMode || this.placementKey !== key) return;
        if (this.placementTarget === target) return;

        this.placementTarget = target;
        this.activatePlacementView();
        this.createPlacementPanel();
        this.updatePlacementPanel(`${this.getPlacementLabel()} placement mode ready`);
    }

    private activatePlacementView() {
        if (!this.placementTarget) return;

        this.state = 'room-idle';
        this.ui.setView('placement');
        this.deskZoom = 1;
        this.updateFraming();
        this.focusedKey = null;
        this.roomGroup.visible = true;
        this.completeRoomWarmth();
        this.portalStencil.visible = false;
        this.hideEntryDoorImmediately();
        this.setRoomPortalMode(false);
        this.setHovered(null);
        this.setHint('');

        this.scene.updateMatrixWorld(true);
        const targetPosition = this.getPlacementFocusPosition();
        this.camera.position.copy(CAMERA_POSES.room.position);
        this.cameraTarget.copy(targetPosition);
        this.camera.lookAt(this.cameraTarget);
        this.orbitControls.target.copy(targetPosition);
        this.orbitControls.object.position.copy(this.camera.position);
        this.setFreeOrbitEnabled(true);
        this.orbitControls.update();
    }

    private getPlacementFocusPosition() {
        const targetPosition = new THREE.Vector3();
        if (this.placementKey === 'riser' || this.placementKey === 'floor-lamp') {
            const target =
                this.placementKey === 'riser'
                    ? this.riserSetGroup
                    : this.placementTarget;
            target?.updateMatrixWorld(true);
            const bounds = target
                ? new THREE.Box3().setFromObject(target)
                : new THREE.Box3();
            if (!bounds.isEmpty()) {
                return bounds.getCenter(targetPosition);
            }
        }
        this.placementTarget?.getWorldPosition(targetPosition);
        return targetPosition;
    }

    private createPlacementPanel() {
        if (this.placementPanelEl) return;

        const panel = document.createElement('div');
        panel.className = 'v2-placement-panel';
        panel.innerHTML = `
            <div class="v2-placement-title">${this.getPlacementLabel()} Placement</div>
            <div class="v2-placement-help">
                Drag: orbit view<br>
                Arrow keys: move on desk<br>
                R/F: height<br>
                Q/E: ${this.getPlacementRotateHelp()}<br>
                -/=: scale<br>
                Shift: fine step, Option: large step<br>
                C: copy values
            </div>
        `;

        const status = document.createElement('div');
        status.className = 'v2-placement-status';

        const code = document.createElement('pre');
        code.className = 'v2-placement-code';

        panel.appendChild(status);
        panel.appendChild(code);
        document.getElementById("ui")!.appendChild(panel);

        this.placementPanelEl = panel;
        this.placementStatusEl = status;
        this.placementCodeEl = code;
    }

    private handlePlacementKey(event: KeyboardEvent) {
        if (!this.placementMode || !this.placementTarget) return false;
        const target = event.target as HTMLElement | null;
        const tagName = target?.tagName.toLowerCase();
        if (tagName === 'input' || tagName === 'textarea' || target?.isContentEditable) {
            return false;
        }

        const moveStep = event.shiftKey ? 0.004 : event.altKey ? 0.05 : 0.018;
        const heightStep = event.shiftKey ? 0.002 : event.altKey ? 0.025 : 0.008;
        const rotateStep = event.shiftKey ? 0.01 : event.altKey ? 0.14 : 0.04;
        const scaleStep = event.shiftKey ? 0.01 : event.altKey ? 0.08 : 0.03;
        const object = this.placementTarget;
        let handled = true;
        let status = '';

        switch (event.key) {
            case 'ArrowLeft':
                object.position.x -= moveStep;
                status = 'Moved left';
                break;
            case 'ArrowRight':
                object.position.x += moveStep;
                status = 'Moved right';
                break;
            case 'ArrowUp':
                object.position.z -= moveStep;
                status = 'Moved toward monitor';
                break;
            case 'ArrowDown':
                object.position.z += moveStep;
                status = 'Moved toward chair';
                break;
            case 'PageUp':
            case 'r':
            case 'R':
                object.position.y += heightStep;
                status = 'Raised';
                break;
            case 'PageDown':
            case 'f':
            case 'F':
                object.position.y -= heightStep;
                status = 'Lowered';
                break;
            case 'q':
            case 'Q':
                if (this.placementKey === 'riser') {
                    status = 'Riser set rotation is locked';
                    break;
                }
                this.rotatePlacementTarget(rotateStep);
                status =
                    this.placementKey === 'mac-logo'
                        ? 'Rotated on logo plane'
                        : 'Rotated left';
                break;
            case 'e':
            case 'E':
                if (this.placementKey === 'riser') {
                    status = 'Riser set rotation is locked';
                    break;
                }
                this.rotatePlacementTarget(-rotateStep);
                status =
                    this.placementKey === 'mac-logo'
                        ? 'Rotated on logo plane'
                        : 'Rotated right';
                break;
            case '-':
            case '_':
                if (this.placementKey === 'riser') {
                    status = 'Riser set scale is locked';
                    break;
                }
                object.scale.multiplyScalar(Math.max(0.2, 1 - scaleStep));
                status = 'Scaled down';
                break;
            case '=':
            case '+':
                if (this.placementKey === 'riser') {
                    status = 'Riser set scale is locked';
                    break;
                }
                object.scale.multiplyScalar(1 + scaleStep);
                status = 'Scaled up';
                break;
            case 'c':
            case 'C':
                this.copyPlacementCode();
                status = 'Copied placement code';
                break;
            default:
                handled = false;
        }

        if (!handled) return false;
        event.preventDefault();
        event.stopPropagation();
        this.updatePlacementPanel(status);
        return true;
    }

    private rotatePlacementTarget(delta: number) {
        if (!this.placementTarget) return;
        if (this.placementKey === 'mac-logo') {
            this.placementTarget.rotation.z += delta;
            return;
        }
        this.placementTarget.rotation.y += delta;
    }

    private updatePlacementPanel(status = '') {
        if (!this.placementTarget || !this.placementCodeEl) return;

        if (this.placementStatusEl) {
            this.placementStatusEl.textContent = status;
        }
        this.placementCodeEl.textContent = this.getPlacementCode();
    }

    private getPlacementCode() {
        if (!this.placementTarget) return '';
        const object = this.placementTarget;
        const position = object.position;
        const rotation = object.rotation;
        const scale = object.scale;
        const key = this.getPlacementCodeName();
        if (this.placementKey === 'riser') {
            return [
                `${key}.position.set(${this.formatPlacementNumber(position.x)}, ${this.formatPlacementNumber(position.y)}, ${this.formatPlacementNumber(position.z)});`,
            ].join('\n');
        }
        if (this.placementKey === 'mac-logo') {
            return [
                `${key}.position.set(${this.formatPlacementNumber(position.x)}, ${this.formatPlacementNumber(position.y)}, ${this.formatPlacementNumber(position.z)});`,
                `${key}.rotation.set(${this.formatPlacementNumber(rotation.x)}, ${this.formatPlacementNumber(rotation.y)}, ${this.formatPlacementNumber(rotation.z)});`,
                `${key}.scale.set(${this.formatPlacementNumber(scale.x)}, ${this.formatPlacementNumber(scale.y)}, ${this.formatPlacementNumber(scale.z)});`,
            ].join('\n');
        }
        return [
            `${key}.rotation.y = ${this.formatPlacementNumber(object.rotation.y)};`,
            `${key}.position.set(${this.formatPlacementNumber(position.x)}, ${this.formatPlacementNumber(position.y)}, ${this.formatPlacementNumber(position.z)});`,
            `${key}.scale.set(${this.formatPlacementNumber(scale.x)}, ${this.formatPlacementNumber(scale.y)}, ${this.formatPlacementNumber(scale.z)});`,
        ].join('\n');
    }

    private getPlacementLabel() {
        if (this.placementKey === 'computer') return 'Computer';
        if (this.placementKey === 'keyboard') return 'Keyboard';
        if (this.placementKey === 'mac-studio') return 'Mac Studio';
        if (this.placementKey === 'mac-logo') return 'Mac Studio Logo';
        if (this.placementKey === 'homepod') return 'HomePod mini';
        if (this.placementKey === 'plant') return 'Potted Plant';
        if (this.placementKey === 'riser') return 'Riser Set';
        if (this.placementKey === 'floor-lamp') return 'Floor Lamp';
        return 'Mouse';
    }

    private getPlacementRotateHelp() {
        if (this.placementKey === 'riser') return 'locked for grouped move';
        return this.placementKey === 'mac-logo'
            ? 'rotate logo on top surface'
            : 'rotate';
    }

    private getPlacementCodeName() {
        if (this.placementKey === 'computer') return 'computer';
        if (this.placementKey === 'keyboard') return 'keyboard';
        if (this.placementKey === 'mac-studio') return 'macStudio';
        if (this.placementKey === 'mac-logo') return 'macStudioLogo';
        if (this.placementKey === 'homepod') return 'homePod';
        if (this.placementKey === 'plant') return 'plant';
        if (this.placementKey === 'riser') return 'riserSet';
        if (this.placementKey === 'floor-lamp') return 'floorLamp';
        return 'mouse';
    }

    private copyPlacementCode() {
        const code = this.getPlacementCode();
        if (!code || !navigator.clipboard) return;
        navigator.clipboard.writeText(code).catch(() => {
            if (this.placementStatusEl) {
                this.placementStatusEl.textContent = 'Copy failed; select the code manually';
            }
        });
    }

    private formatPlacementNumber(value: number) {
        return Number(value.toFixed(5)).toString();
    }

    private openDoor() {
        if (!this.doorReady) return;
        this.state = 'door-opening';
        this.enterRequested = false;
        this.ui.setView('transition');
        this.doorTravelProgress = 0;
        this.playDoorOpenSound();
        this.resetEntryDoorFade();
        this.resetRoomWarmth();
        this.setHovered(null);
        this.setHint('');
        this.roomGroup.visible = true;
        this.portalStencil.visible = true;
        this.setRoomPortalMode(false);
        this.portalReleased = false;
        const doorDuration = REDUCED_MOTION ? 1 : 1280;
        const cameraDuration = REDUCED_MOTION ? 1 : 2670;
        const cameraStartDelay = REDUCED_MOTION ? 0 : 170;

        const openAngle =
            this.doorPivot.position.x > 0 ? -Math.PI * 0.55 : Math.PI * 0.55;

        new TWEEN.Tween(this.doorPivot.rotation)
            .to({ y: openAngle }, doorDuration)
            .easing(TWEEN.Easing.Cubic.InOut)
            .start();

        if (this.castShadow) {
            const shadow = this.castShadow;
            new TWEEN.Tween(shadow.material as THREE.MeshBasicMaterial)
                .to({ opacity: 0 }, REDUCED_MOTION ? 1 : 560)
                .onComplete(() => { shadow.visible = false; })
                .start();
        }

        if (this.doorFloorPoolMaterial) {
            const poolState = {
                opacity: this.doorFloorPoolMaterial.opacity,
            };
            new TWEEN.Tween(poolState)
                .to({ opacity: 1 }, doorDuration)
                .easing(TWEEN.Easing.Cubic.InOut)
                .onUpdate(() => {
                    if (!this.doorFloorPoolMaterial) return;
                    this.doorFloorPoolMaterial.opacity = poolState.opacity;
                    this.doorFloorPoolMaterial.userData.entryBaseOpacity =
                        poolState.opacity;
                })
                .start();
        }

        // Preserve a restrained contact shadow after the leaf swings open so
        // the freestanding frame remains grounded in the void. The portal
        // compositor draws it once across both sides of the threshold below.
        if (this.doorBakedShadowMaterial) {
            const shadowState = {
                opacity: this.doorBakedShadowMaterial.opacity,
            };
            new TWEEN.Tween(shadowState)
                .to(
                    { opacity: DOOR_BAKED_SHADOW_OPEN_OPACITY },
                    REDUCED_MOTION ? 1 : DOOR_BAKED_SHADOW_FADE_DURATION
                )
                .easing(TWEEN.Easing.Cubic.Out)
                .onUpdate(() => {
                    if (!this.doorBakedShadowMaterial) return;
                    this.doorBakedShadowMaterial.opacity = shadowState.opacity;
                    // setEntryDoorOpacity() runs again when the doorway fades;
                    // keep its cached base in sync so it cannot restore 0.45.
                    this.doorBakedShadowMaterial.userData.entryBaseOpacity =
                        shadowState.opacity;
                })
                .start();
        }

        window.setTimeout(
            () => {
                this.moveCameraThroughDoor(cameraDuration, () => {
                    this.setHovered(null);
                    this.hoverPausedUntil = performance.now() + 450;
                    this.beginRoomOrbit();
                    this.state = 'room-idle';
                    this.setHint('');
                    this.fadeEntryDoorAfterCameraSettles();
                    this.ui.setView('desk');
                    this.ui.launch.focus({ preventScroll: true });
                });
            },
            cameraStartDelay
        );
    }

    private focusComputer(app: RoomApp, push = true, instant = false) {
        if (this.fallback || !this.monitorIframe || this.placementMode) return;
        const pose = this.getComputerFocusPose();
        if (!pose) return;
        this.setFreeOrbitEnabled(false);
        this.focusedKey = 'computer';
        this.focusedApp = app;
        this.state = 'focus-computer';
        this.expanded = this.mobileMonitorQuery.matches;
        this.setHovered(null);
        this.setHint('');
        this.ui.setView('transition');
        if (push) window.history.pushState({ roomFocus: app }, '', '#' + app);
        this.moveCamera(pose, instant || REDUCED_MOTION ? 1 : 1000, () => this.activateMonitor());
        this.updateMonitorInteractivity();
    }

    private activateMonitor() {
        this.ui.setView('computer');
        this.updateMonitorInteractivity();
        if (!this.monitorReady) this.setHint('Opening JianweiOS…');
        this.openFocusedApp();
    }

    private openFocusedApp() {
        if (!this.monitorReady || !this.monitorIframe || !this.focusedApp) return;
        this.setHint('');
        this.monitorIframe.focus({ preventScroll: true });
        if (this.focusedApp !== 'computer') {
            this.monitorIframe.contentWindow?.postMessage({
                type: 'room:open', app: this.focusedApp,
            }, location.origin);
        } else {
            const doc = this.monitorIframe.contentDocument;
            const target = doc?.querySelector<HTMLElement>('.os-window-layer.is-active') ??
                doc?.querySelector<HTMLElement>('.os-shortcut[data-app="projects"]');
            target?.focus({ preventScroll: true });
        }
        this.focusedApp = null;
    }

    private getComputerFocusPose(): CameraPose | null {
        if (!this.monitorCssObject) return null;

        this.monitorCssObject.updateMatrixWorld(true);

        const center = new THREE.Vector3();
        const quaternion = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        this.monitorCssObject.getWorldPosition(center);
        this.monitorCssObject.getWorldQuaternion(quaternion);
        this.monitorCssObject.getWorldScale(scale);

        const normal = MONITOR_NORMAL.clone()
            .applyQuaternion(quaternion)
            .normalize();
        const screenWidth = this.monitorViewportSize.x * Math.abs(scale.x);
        const screenHeight = this.monitorViewportSize.y * Math.abs(scale.y);
        const verticalFov = THREE.MathUtils.degToRad(this.camera.fov);
        const horizontalFov =
            2 * Math.atan(Math.tan(verticalFov / 2) * this.camera.aspect);

        const mobile = this.mobileMonitorQuery.matches;
        const fitWidth = screenWidth / (2 * Math.tan(horizontalFov / 2) * (mobile ? .94 : .9));
        const fitHeight = screenHeight / (2 * Math.tan(verticalFov / 2) * (mobile ? .68 : .81));
        const distance = Math.max(.35, fitWidth, fitHeight);

        return {
            position: center.clone().addScaledVector(normal, distance),
            target: center,
        };
    }

    private returnToRoom(updateHistory = true) {
        if (!this.focusedKey) return;
        this.state = 'returning-room';
        this.setHint('');
        this.focusedKey = null;
        this.focusedApp = null;
        this.expanded = false;
        this.ui.setView('transition');
        this.updateMonitorInteractivity();
        if (updateHistory && window.location.hash) {
            if (window.history.state?.roomFocus) window.history.back();
            else window.history.replaceState({}, '', location.pathname + location.search);
        }
        this.moveCamera(CAMERA_POSES.room, REDUCED_MOTION ? 1 : 860, () => {
            this.beginRoomOrbit();
            this.state = 'room-idle';
            this.ui.setView('desk');
            this.ui.launch.focus({ preventScroll: true });
        });
    }

    private moveCamera(
        pose: CameraPose,
        duration: number,
        onComplete?: () => void,
        easing: (amount: number) => number = TWEEN.Easing.Quintic.InOut
    ) {
        this.cameraTween?.stop();
        const startPosition = this.camera.position.clone();
        const startTarget = this.cameraTarget.clone();
        const tweenState = {
            zoom: this.deskZoom,
            positionX: startPosition.x,
            positionY: startPosition.y,
            positionZ: startPosition.z,
            targetX: startTarget.x,
            targetY: startTarget.y,
            targetZ: startTarget.z,
        };

        this.cameraTween = new TWEEN.Tween(tweenState)
            .to(
                {
                    zoom: this.focusedKey ? 0 : 1,
                    positionX: pose.position.x,
                    positionY: pose.position.y,
                    positionZ: pose.position.z,
                    targetX: pose.target.x,
                    targetY: pose.target.y,
                    targetZ: pose.target.z,
                },
                duration
            )
            .easing(easing)
            .onUpdate(() => {
                this.deskZoom = tweenState.zoom;
                this.updateFraming();
                this.camera.position.set(
                    tweenState.positionX,
                    tweenState.positionY,
                    tweenState.positionZ
                );
                this.cameraTarget.set(
                    tweenState.targetX,
                    tweenState.targetY,
                    tweenState.targetZ
                );
            })
            .onComplete(() => {
                this.cameraTween = null;
                this.camera.position.copy(pose.position);
                this.cameraTarget.copy(pose.target);
                if (onComplete) onComplete();
            })
            .start();
    }

    private moveCameraLocked(
        pose: CameraPose,
        duration: number,
        onComplete?: () => void,
        easing: (amount: number) => number = TWEEN.Easing.Quartic.Out
    ) {
        const startPosition = this.camera.position.clone();
        const startTarget = this.cameraTarget.clone();
        const progress = { value: 0 };
        let finished = false;
        let tween: { stop: () => void } | null = null;

        const finish = () => {
            if (finished) return;
            finished = true;
            this.camera.position.copy(pose.position);
            this.cameraTarget.copy(pose.target);
            this.camera.lookAt(this.cameraTarget);
            if (tween) tween.stop();
            if (onComplete) onComplete();
        };

        tween = new TWEEN.Tween(progress)
            .to({ value: 1 }, duration)
            .easing(TWEEN.Easing.Linear.None)
            .onUpdate(() => {
                if (finished) return;
                if (progress.value >= ENTRY_INTRO_SNAP_PROGRESS) {
                    finish();
                    return;
                }

                const eased = easing(progress.value);
                this.camera.position.lerpVectors(startPosition, pose.position, eased);
                this.cameraTarget.lerpVectors(startTarget, pose.target, eased);
            })
            .onComplete(finish)
            .start();
    }

    private moveCameraThroughDoor(duration: number, onComplete?: () => void) {
        const startPosition = this.camera.position.clone();
        const startTarget = this.cameraTarget.clone();
        const roomPosition = CAMERA_POSES.room.position.clone();
        const roomTarget = CAMERA_POSES.room.target.clone();
        const positionCurve = new THREE.CatmullRomCurve3(
            [
                startPosition,
                new THREE.Vector3(0.45, 1.49, 3.12),
                new THREE.Vector3(0.012, 1.63, 1.58),
                new THREE.Vector3(0.006, 1.65, 0.24),
                new THREE.Vector3(0, 1.72, -0.52),
                roomPoint(0, 1.84, 0.14),
                roomPosition,
            ],
            false,
            'centripetal'
        );
        const targetCurve = new THREE.CatmullRomCurve3(
            [
                startTarget,
                new THREE.Vector3(0, 1.19, -0.24),
                new THREE.Vector3(0, 1.33, -0.98),
                new THREE.Vector3(0, 1.16, -2.04),
                roomPoint(0, 1.02, -2.82),
                roomTarget,
            ],
            false,
            'centripetal'
        );
        positionCurve.arcLengthDivisions = 260;
        targetCurve.arcLengthDivisions = 260;
        positionCurve.updateArcLengths();
        targetCurve.updateArcLengths();
        const progress = { value: 0 };
        let portalReleased = false;
        let entrySoundPlayed = false;
        const releaseAt = THRESHOLD_SWITCH_PROGRESS;
        const playEntrySoundOnce = () => {
            if (entrySoundPlayed) return;
            entrySoundPlayed = true;
            this.pulseThresholdFlare();
            this.playThresholdCrossingSound();
            this.playRoomArrivalSound();
        };

        new TWEEN.Tween(progress)
            .to({ value: 1 }, duration)
            .easing(TWEEN.Easing.Linear.None)
            .onUpdate(() => {
                const value = smootherStep(progress.value);
                this.doorTravelProgress = value;
                this.deskZoom = smootherStep(Math.max(0, (value - .6) / .4));
                this.updateFraming();

                this.camera.position.copy(positionCurve.getPointAt(value));
                this.cameraTarget.copy(targetCurve.getPointAt(value));

                if (this.camera.position.z <= PORTAL_CROSSING_POSITION.z) {
                    playEntrySoundOnce();
                }

                if (value >= releaseAt) {
                    if (!portalReleased) {
                        playEntrySoundOnce();
                        this.portalStencil.visible = false;
                        this.roomGroup.visible = true;
                        this.completeRoomWarmth();
                        this.setRoomPortalMode(false);
                        this.portalReleased = true;
                        portalReleased = true;
                    }
                }
            })
            .onComplete(() => {
                playEntrySoundOnce();
                this.portalStencil.visible = false;
                this.roomGroup.visible = true;
                this.completeRoomWarmth();
                this.setRoomPortalMode(false);
                this.portalReleased = true;
                this.doorTravelProgress = 1;
                this.camera.position.copy(roomPosition);
                this.cameraTarget.copy(roomTarget);
                if (onComplete) onComplete();
            })
            .start();
    }

    private beginEntryParallax() {
        this.entryParallaxPosition.copy(CAMERA_POSES.entry.position);
        this.entryParallaxTarget.copy(CAMERA_POSES.entry.target);
    }

    private updateEntryParallax() {
        if (
            REDUCED_MOTION ||
            this.state !== 'entry-door' ||
            !this.doorReady
        ) {
            return;
        }

        const pointerX = Math.abs(this.pointer.x) <= 1 ? this.pointer.x : 0;
        const pointerY = Math.abs(this.pointer.y) <= 1 ? this.pointer.y : 0;
        const basePosition = CAMERA_POSES.entry.position;
        const baseTarget = CAMERA_POSES.entry.target;

        this.entryParallaxPosition.set(
            basePosition.x + pointerX * ENTRY_PARALLAX_X,
            basePosition.y + pointerY * ENTRY_PARALLAX_Y,
            basePosition.z
        );
        this.entryParallaxTarget.set(
            baseTarget.x + pointerX * ENTRY_PARALLAX_TARGET_X,
            baseTarget.y + pointerY * ENTRY_PARALLAX_TARGET_Y,
            baseTarget.z
        );

        this.camera.position.lerp(
            this.entryParallaxPosition,
            ENTRY_PARALLAX_POSITION_LERP
        );
        this.cameraTarget.lerp(
            this.entryParallaxTarget,
            ENTRY_PARALLAX_TARGET_LERP
        );
        this.entrySettled = this.camera.position.distanceToSquared(this.entryParallaxPosition) < 1e-7 &&
            this.cameraTarget.distanceToSquared(this.entryParallaxTarget) < 1e-7;
    }

    private beginRoomOrbit() {
        this.roomOrbitStartedAt = performance.now();
        this.roomOrbitPosition.copy(CAMERA_POSES.room.position);
        this.roomOrbitTarget.copy(CAMERA_POSES.room.target);
    }

    private updateRoomOrbit() {
        if (REDUCED_MOTION || this.freeOrbitEnabled || this.state !== 'room-idle') {
            return;
        }

        const elapsed = performance.now() - this.roomOrbitStartedAt;
        const center = CAMERA_POSES.room.target;
        const basePosition = CAMERA_POSES.room.position;
        const radius = Math.hypot(
            basePosition.x - center.x,
            basePosition.z - center.z
        );
        const pointerX = Math.abs(this.pointer.x) <= 1 ? this.pointer.x : 0;
        const pointerY = Math.abs(this.pointer.y) <= 1 ? this.pointer.y : 0;
        const yaw = Math.sin(elapsed * ROOM_ORBIT_SPEED) * ROOM_ORBIT_YAW_AMPLITUDE;
        const heightDrift = Math.sin(elapsed * ROOM_ORBIT_SPEED * 0.72 + 0.8) * 0.045;

        this.roomOrbitPosition.set(
            center.x + Math.sin(yaw) * radius + pointerX * 0.055,
            basePosition.y + heightDrift + pointerY * 0.035,
            center.z + Math.cos(yaw) * radius
        );
        this.roomOrbitTarget.set(
            center.x + Math.sin(yaw) * 0.12 + pointerX * 0.075,
            center.y + Math.sin(elapsed * ROOM_ORBIT_SPEED * 0.5) * 0.03 + pointerY * 0.045,
            center.z
        );

        this.camera.position.lerp(this.roomOrbitPosition, ROOM_ORBIT_POSITION_LERP);
        this.cameraTarget.lerp(this.roomOrbitTarget, ROOM_ORBIT_TARGET_LERP);
    }

    private setRoomPortalMode(enabled: boolean) {
        this.setGroupPortalMode(this.roomGroup, enabled);
    }

    private setGroupPortalMode(group: THREE.Group, enabled: boolean) {
        group.traverse((child) => {
            if (!(child instanceof THREE.Mesh)) return;
            const materials = Array.isArray(child.material)
                ? child.material
                : [child.material];
            materials.forEach((material) => {
                material.stencilWrite = enabled;
                material.stencilRef = 1;
                material.stencilFunc = enabled
                    ? THREE.EqualStencilFunc
                    : THREE.AlwaysStencilFunc;
                material.stencilFail = THREE.KeepStencilOp;
                material.stencilZFail = THREE.KeepStencilOp;
                material.stencilZPass = THREE.KeepStencilOp;
            });
        });
    }

    private updateHover() {
        if (this.placementMode) {
            this.setHovered(null);
            return;
        }
        if (this.freeOrbitEnabled) {
            // Free-look mode: no hotspot emphasis or click affordance, just orbit.
            this.setHovered(null);
            return;
        }
        if (performance.now() < this.hoverPausedUntil) {
            this.setHovered(null);
            return;
        }

        if (this.state === 'focus-computer' && this.focusedKey === 'computer') {
            this.setHovered(null);
            return;
        }

        if (this.state !== 'entry-door' && this.state !== 'room-idle') {
            this.setHovered(null);
            return;
        }
        const hit = this.getIntersectedHotspot();
        this.setHovered(hit);
    }

    private getIntersectedHotspot(): HotspotKey | null {
        if (Math.abs(this.pointer.x) > 1 || Math.abs(this.pointer.y) > 1) return null;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const candidates =
            this.state === 'entry-door'
                ? this.entryDoorRoot.visible
                    ? this.doorObjects
                    : []
                : this.hotspotObjects;
        const hits = this.raycaster.intersectObjects(candidates, this.state !== 'entry-door');
        if (!hits.length) return null;
        const key = hits[0].object.userData.hotspotKey as HotspotKey | undefined;
        return key || null;
    }

    private setHovered(key: HotspotKey | null) {
        if (this.hoveredKey === key) return;
        if (this.hoveredKey) {
            this.setHotspotEmphasis(this.hoveredKey, false);
        }
        this.hoveredKey = key;
        if (this.hoveredKey) {
            this.setHotspotEmphasis(this.hoveredKey, true);
            this.ui.label.textContent = HOTSPOTS[this.hoveredKey];
            this.ui.label.classList.add('is-visible');
            document.body.style.cursor = 'pointer';
        } else {
            this.ui.label.classList.remove('is-visible');
            document.body.style.cursor = this.freeOrbitEnabled ? 'grab' : '';
        }
    }

    private setHotspotEmphasis(key: HotspotKey, active: boolean) {
        if (key === 'door') {
            if (active) this.prepareDecor();
            document.body.classList.toggle('door-hover', active);
            const handle = this.entryDoorRoot.getObjectByName('DoorHandle') as THREE.Mesh;
            if (handle?.material instanceof THREE.MeshStandardMaterial) {
                handle.material.emissive.setHex(active ? 0x694424 : 0);
            }
        }
        this.dirty = true;
    }

    private pulseThresholdFlare() {
        // The daylight bloom washes out the dark room at the crossing.
        if (REDUCED_MOTION || this.evening) return;
        if (this.thresholdFlareTimer !== null) {
            window.clearTimeout(this.thresholdFlareTimer);
        }

        this.ui.flare.classList.add('is-visible');
        this.thresholdFlareTimer = window.setTimeout(() => {
            this.ui.flare.classList.remove('is-visible');
            this.thresholdFlareTimer = null;
        }, 320);
    }

    private setHint(text: string) {
        this.ui.hint.textContent = text;
        this.ui.hint.classList.toggle('is-visible', Boolean(text));
    }

    private resize() {
        this.dirty = true;
        this.camera.aspect = window.innerWidth / window.innerHeight;
        if (this.focusedKey && this.mobileMonitorQuery.matches && !this.expanded && this.cameraTween) {
            this.expanded = true;
        }
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.cssRenderer.setSize(window.innerWidth, window.innerHeight);
        this.updateMonitorViewport();
        if (this.focusedKey === 'computer') {
            const pose = this.getComputerFocusPose();
            if (pose) {
                this.cameraTween?.stop();
                this.cameraTween = null;
                this.deskZoom = 0;
                this.camera.position.copy(pose.position);
                this.cameraTarget.copy(pose.target);
                this.activateMonitor();
            }
        }
        this.updateFraming();
    }

    private updateMonitorViewport() {
        if (!this.monitorIframe || !this.monitorCssObject) return;
        const aspect = this.monitorPlaneSize.x / this.monitorPlaneSize.y;
        const width = monitorWidth(window.innerWidth, window.innerHeight, aspect, this.mobileMonitorQuery.matches);
        const height = Math.round(width / aspect);
        this.monitorViewportSize.set(width, height);
        this.monitorIframe.style.width = width + 'px';
        this.monitorIframe.style.height = height + 'px';
        this.monitorCssObject.scale.set(this.monitorPlaneSize.x / width, this.monitorPlaneSize.y / height, 1);
    }

    private updateMonitorProjection() {
        if (!this.monitorIframe || !this.monitorCssObject) return;
        if (this.expanded && !this.cameraTween) return;
        const canvas = this.renderer.domElement.getBoundingClientRect();
        const root = this.cssRoot.getBoundingClientRect();
        const projection = getMonitorProjection(
            this.camera,
            this.monitorCssObject.matrixWorld,
            this.monitorViewportSize,
            {
                width: canvas.width,
                height: canvas.height,
                left: canvas.left - root.left,
                top: canvas.top - root.top,
            }
        );
        this.monitorIframe.classList.toggle('is-projection-hidden', !projection);
        if (projection) {
            this.monitorIframe.style.setProperty('--monitor-projection', projection);
        }
    }

    private updateMonitorScreen() {
        if (
            !this.monitorCssObject ||
            !this.monitorElement ||
            !this.monitorDimmingMaterial
        ) {
            return;
        }

        this.monitorCssObject.getWorldPosition(this.monitorWorldPosition);
        this.monitorCssObject.getWorldQuaternion(this.monitorWorldQuaternion);

        const normal = MONITOR_NORMAL.clone()
            .applyQuaternion(this.monitorWorldQuaternion)
            .normalize();
        const viewVector = this.camera.position
            .clone()
            .sub(this.monitorWorldPosition)
            .normalize();
        const facing = Math.max(0, normal.dot(viewVector));
        const distance = this.camera.position.distanceTo(this.monitorWorldPosition);
        const angleDim = THREE.MathUtils.clamp((0.82 - facing) / 0.78, 0, 1);
        const distanceDim = THREE.MathUtils.clamp((distance - 2.3) / 4.2, 0, 1);
        const dimOpacity = THREE.MathUtils.clamp(
            angleDim * 0.82 + distanceDim * 0.16,
            0,
            0.94
        );
        const screenActive = this.roomGroup.visible && this.state !== 'entry-door';
        const angleVisibility = smootherStep(
            THREE.MathUtils.clamp(
                (facing - MONITOR_SIDE_HIDE_FACING) /
                    (MONITOR_SIDE_FULL_FACING - MONITOR_SIDE_HIDE_FACING),
                0,
                1
            )
        );
        const doorFade =
            this.state === 'door-opening'
                ? THREE.MathUtils.clamp(
                      (this.doorTravelProgress - THRESHOLD_SCREEN_FADE_PROGRESS) /
                          (1 - THRESHOLD_SCREEN_FADE_PROGRESS),
                      0,
                      1
                  )
                : 1;
        const screenReveal = screenActive ? smootherStep(doorFade) : 0;
        const contentOpacity = screenReveal * angleVisibility;
        const blackScreenOpacity =
            screenReveal * (1 - angleVisibility) * MONITOR_SIDE_BLACK_OPACITY;
        const compositorWarmupOpacity = this.state === 'door-opening' ? 0.001 : 0;
        const cssOpacity = Math.max(contentOpacity, compositorWarmupOpacity);

        if (this.monitorGlassMaterial) {
            this.monitorGlassMaterial.opacity = contentOpacity * 0.045;
        }
        this.monitorDimmingMaterial.opacity = Math.max(
            contentOpacity * dimOpacity,
            blackScreenOpacity
        );
        this.monitorElement.style.opacity = cssOpacity.toFixed(3);
    }

    private renderPortalSurface() {
        if (this.shouldRenderRoomFullscreenInPortalVolume()) {
            this.renderPortalFullscreen();
            return true;
        }

        if (!this.portalStencil.visible || this.portalReleased) return false;

        const previousAutoClear = this.renderer.autoClear;
        const previousRoomVisibility = this.roomGroup.visible;
        const previousDoorVisibility = this.entryDoorRoot.visible;
        const previousPortalStencilVisibility = this.portalStencil.visible;
        const previousDoorFloorPoolVisibility = this.doorFloorPoolMesh?.visible;
        const previousDoorBakedShadowVisibility =
            this.doorBakedShadowMesh?.visible;

        this.renderer.autoClear = true;

        this.roomGroup.visible = false;
        this.portalStencil.visible = false;
        // Reserve the contact shadow for the final composite so it lands once
        // across both the room floor and the exterior side of the threshold.
        if (this.doorBakedShadowMesh) this.doorBakedShadowMesh.visible = false;
        this.renderer.render(this.scene, this.camera);

        this.renderer.autoClear = false;
        this.entryDoorRoot.visible = false;
        this.roomGroup.visible = false;
        this.portalStencil.visible = true;
        this.renderer.render(this.scene, this.camera);

        this.renderer.clearDepth();
        this.portalStencil.visible = false;
        this.roomGroup.visible = true;
        this.setRoomPortalMode(true);
        this.renderer.render(this.scene, this.camera);
        this.setRoomPortalMode(false);

        this.renderer.clearDepth();
        this.entryDoorRoot.visible = true;
        this.roomGroup.visible = false;
        this.portalStencil.visible = false;
        // The floor pool was already composited by the first pass. Keep it out
        // of the door redraw, but restore the shadow so it bridges the portal
        // cut instead of disappearing or becoming a one-sided dark stripe.
        if (this.doorFloorPoolMesh) this.doorFloorPoolMesh.visible = false;
        const showCastShadow = this.castShadow?.visible;
        if (this.castShadow) this.castShadow.visible = false;
        if (
            this.doorBakedShadowMesh &&
            previousDoorBakedShadowVisibility !== undefined
        ) {
            this.doorBakedShadowMesh.visible =
                previousDoorBakedShadowVisibility;
        }
        this.renderer.render(this.scene, this.camera);
        if (
            this.doorFloorPoolMesh &&
            previousDoorFloorPoolVisibility !== undefined
        ) {
            this.doorFloorPoolMesh.visible = previousDoorFloorPoolVisibility;
        }
        if (this.castShadow) this.castShadow.visible = Boolean(showCastShadow);

        this.renderer.autoClear = previousAutoClear;
        this.roomGroup.visible = previousRoomVisibility;
        this.entryDoorRoot.visible = previousDoorVisibility;
        this.portalStencil.visible = previousPortalStencilVisibility;

        return true;
    }

    private renderPortalFullscreen() {
        // Inside the frame there is no need for the stencil passes.
        const previous = this.portalStencil.visible;
        this.portalStencil.visible = false;
        this.renderer.render(this.scene, this.camera);
        this.portalStencil.visible = previous;
    }

    private shouldRenderRoomFullscreenInPortalVolume() {
        if (this.portalReleased || this.state !== 'door-opening') return false;

        const localX = this.camera.position.x - PORTAL_SOURCE_POSITION.x;
        const localY = this.camera.position.y - PORTAL_SOURCE_POSITION.y;
        const localZ = this.camera.position.z - PORTAL_SOURCE_POSITION.z;
        const withinDoor =
            Math.abs(localX) <= PORTAL_PLANE_WIDTH / 2 + PORTAL_VOLUME_PADDING &&
            Math.abs(localY) <= PORTAL_PLANE_HEIGHT / 2 + PORTAL_VOLUME_PADDING;

        return withinDoor && Math.abs(localZ) <= PORTAL_VOLUME_HALF_DEPTH;
    }

    private animate = () => {
        if (this.fallback) return;
        this.animationFrame = window.requestAnimationFrame(this.animate);
        // A focused screen is native DOM. Stop redrawing millions of 3D
        // vertices behind it until the camera, viewport or lighting changes.
        const still = this.state === 'focus-computer' ||
            (this.state === 'entry-door' && this.doorReady && (this.entrySettled || REDUCED_MOTION));
        if (still && !this.dirty && !this.cameraTween && !TWEEN.getAll().length) return;
        this.dirty = false;
        TWEEN.update();
        this.updateEntryParallax();
        this.updateRoomOrbit();
        this.updateHover();

        // Gate on orbitControls.enabled, not just freeOrbitEnabled: during
        // the fly-to-overview tween the controls are disabled and still hold
        // the previous target, so letting them drive the camera here would
        // yank the view off the tweened path (visible snap at tween end).
        if (this.freeOrbitEnabled && this.orbitControls.enabled) {
            this.updateFreeOrbitTarget();
            this.orbitControls.update();
            this.cameraTarget.copy(this.orbitControls.target);
        }
        this.camera.lookAt(this.cameraTarget);
        this.camera.updateMatrixWorld(true);
        this.updateMonitorScreen();
        this.cssRenderer.render(this.scene, this.camera);
        this.updateMonitorProjection();
        if (!this.renderPortalSurface()) {
            this.renderer.render(this.scene, this.camera);
        }
    };

    private fitModelToBox(
        object: THREE.Object3D,
        options: {
            center: THREE.Vector3;
            maxSize: THREE.Vector3;
            stretch?: THREE.Vector3;
        }
    ) {
        object.updateMatrixWorld(true);
        const originalBox = new THREE.Box3().setFromObject(object);
        const originalSize = originalBox.getSize(new THREE.Vector3());
        const scale = Math.min(
            options.maxSize.x / originalSize.x,
            options.maxSize.y / originalSize.y,
            options.maxSize.z / originalSize.z
        );

        object.scale.multiplyScalar(scale);
        if (options.stretch) {
            object.scale.multiply(options.stretch);
        }
        object.updateMatrixWorld(true);

        const fittedBox = new THREE.Box3().setFromObject(object);
        const fittedCenter = fittedBox.getCenter(new THREE.Vector3());
        object.position.x += options.center.x - fittedCenter.x;
        object.position.y += options.center.y - fittedBox.min.y;
        object.position.z += options.center.z - fittedCenter.z;
    }

    private makeVignetteBackgroundTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 1024;
        const context = canvas.getContext('2d');
        if (!context) return null;

        const image = context.createImageData(canvas.width, canvas.height);
        const center = { x: 0.5, y: 0.53 };
        const inner = [241, 241, 238];
        const outer = [190, 192, 194];
        const lower = [238, 236, 231];

        const smoothstep = (edge0: number, edge1: number, value: number) => {
            const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
            return t * t * (3 - 2 * t);
        };

        // Hoist the vertical ramp and avoid allocating colour arrays per pixel.
        for (let y = 0; y < canvas.height; y++) {
            const v = y / (canvas.height - 1);
            const dy = (v - center.y) / 0.82;
            const topWeight = smoothstep(0.44, 0.0, v) * 0.3;
            const bottomBlend = smoothstep(0.62, 0.9, v);
            const base = inner.map((channel, index) =>
                channel * (1 - bottomBlend) + lower[index] * bottomBlend
            );
            for (let x = 0; x < canvas.width; x++) {
                const dx = (x / (canvas.width - 1) - center.x) / 0.72;
                const vignette = smoothstep(0.42, 1.18, Math.sqrt(dx * dx + dy * dy));
                const shade = Math.min(1, vignette * 0.5 + topWeight);
                const grain = ((((x * 73856093) ^ (y * 19349663)) & 255) / 255 - 0.5)
                    * (3.2 + vignette * 2.2);
                const offset = (y * canvas.width + x) * 4;
                for (let channel = 0; channel < 3; channel++) {
                    image.data[offset + channel] =
                        Math.round(base[channel] * (1 - shade) + outer[channel] * shade) + grain;
                }
                image.data[offset + 3] = 255;
            }
        }

        context.putImageData(image, 0, 0);

        const texture = new THREE.CanvasTexture(canvas);
        texture.encoding = THREE.sRGBEncoding;
        texture.magFilter = THREE.LinearFilter;
        texture.minFilter = THREE.LinearFilter;
        return texture;
    }
}
