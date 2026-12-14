// Rebuild with Node and cwebp. This is a static coating on the panel, so
// neither the browser nor the GPU needs to generate noise on each frame.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const w = 1536, h = 864;
let seed = 4047;
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const field = Float32Array.from({length: 256 * 256},rand);
const mix = (a,b,t) => a + t*(b-a);
function noise(x,y) {
    const i = Math.floor(x), j = Math.floor(y);
    const at = (x,y) => field[(x & 255) + 256*(y & 255)];
    return mix(mix(at(i,j),at(i+1,j),x-i), mix(at(i,j+1),at(i+1,j+1),x-i),y-j);
}

function bake(name, width, height, pixel) {
    const pixels = Buffer.alloc(width * height * 4);
    for (let y=0;y<height;y++) for (let x=0;x<width;x++) pixels.set(pixel(x,y),4*(y*width+x));
    const header = Buffer.from(`P7\nWIDTH ${width}\nHEIGHT ${height}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`);
    const data = execFileSync('cwebp', ['-quiet','-m','6','-q','85','-o','-','--','-'],
        {input:Buffer.concat([header,pixels]),maxBuffer:4*1024*1024});
    writeFileSync(new URL('../src/os/assets/'+name+'.webp',import.meta.url),data);
    console.log(name, data.length, 'bytes');
}

// A few broken, elliptical contact marks, mainly near places a hand would
// steady the display. No source photographs or actual prints are used.
const film = new Float32Array(w*h);
for (const [cx,cy,r,angle,strength] of [
    [73,146,34,.5,.78],[113,83,24,.44,.41],[320,66,35,-.27,.58],
    [1415,213,44,-.45,.85],[1483,262,24,-.49,.51],[1280,775,31,.73,.55],
    [152,737,39,.67,.62],[406,828,22,.29,.36],[967,53,30,.73,.42],
]) {
    for (let y=Math.max(0,cy-2*r); y<Math.min(cy+2*r,h); y++) {
        for (let x=Math.max(0,cx-2*r); x<Math.min(cx+2*r,w); x++) {
            const u=((x-cx)*Math.cos(angle)+(y-cy)*Math.sin(angle))/r;
            const v=((y-cy)*Math.cos(angle)-(x-cx)*Math.sin(angle))/(r*1.38);
            const d=Math.hypot(u,v);
            const wear=noise(x/11,y/10)+.35*noise(x/3,y/3);
            const ridge=Math.hypot(u+.14*v*v,v+.15+.16*u);
            const rings=Math.sin(.86*r*ridge + 1.6*noise(x/12,y/9));
            const rim=Math.max(0,1-d*d);
            film[y*w+x]+=strength*rim*Math.max(0,wear-.32)*(.22+.78*rings*rings)*(.3+rand());
        }
    }
}

bake('glass',w,h,(x,y)=>{
    // Cloth fibres follow broad curved passes across the face of the glass.
    const v=y+.00013*(x-820)**2-.07*x+1.8*Math.sin(x/135+y/42);
    const streak=noise(x/175,v*.64)+.38*noise(x/73,v/6);
    const patch=noise(x/138,y/94)*noise(x/46,y/32);
    const wipe=Math.max(0,streak-.66)*patch*.43;
    const dust=rand()<.006 ? .1+rand()**4*.78 : 0;
    const a=film[y*w+x]+wipe+dust;
    return [241,249,250,Math.min(255,Math.round(a*30)*8)];
});

bake('diffusion',144,144,()=>{
    const c=rand()>.5 ? 255 : 0;
    return [c,c,c,Math.floor(rand()*5)*4];
});
