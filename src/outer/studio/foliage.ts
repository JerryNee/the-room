import * as T from 'three';

type Point = [number, number, number];
const V = T.Vector3;
const pi = Math.PI;

// Four growth stages on one sheet. Colour follows the ribs outward, while
// a second, linear tile keeps the raised veins independent of pigmentation.
function leafSurface() {
    const material = new T.MeshStandardMaterial({
        name: 'PothosLeaf', side: T.DoubleSide, roughness: .42,
        envMapIntensity: .32, bumpScale: .00043,
    });
    if (typeof document === 'undefined') return material;
    const canvas = document.createElement('canvas');
    const size = 256;
    canvas.width = canvas.height = 2 * size;
    const ctx = canvas.getContext('2d')!;
    let seed = 1369;
    const random = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
    const field = Float32Array.from({length: 128*128},random);
    const cell = (x:number,y:number) => field[(x&127) + 128*(y&127)];
    const noise = (x:number,y:number) => {
        const a = Math.floor(x), b = Math.floor(y);
        const u = x-a, v=y-b;
        return (1-v)*((1-u)*cell(a,b) + u*cell(a+1,b)) + v*((1-u)*cell(a,b+1) + u*cell(a+1,b+1));
    };
    const palette = [[58,116,57], [78,135,55], [103,151,61], [141,177,77]];
    palette.forEach(([r,g,b],index) => {
        const im = ctx.createImageData(size,size);
        for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
            const i = 4*(y*size+x), s = x/128-1, t = y/256;
            const v = t - Math.abs(s)*(.17-.074*t);
            const ox = 23*index + 3*s, oy = v*10;
            const wash = .62*noise(ox,oy) + .26*noise(ox*3,oy*3) + .12*noise(ox*11,oy*11);
            const fleck = Math.max(0, wash-(index===2 ? .57 : .69));
            const pigment = (wash-.5)*55 + 10*(random()-.5) + 17*Math.abs(s) - 21*Math.exp(-10*Math.abs(s));
            im.data[i] = r + pigment + 280*fleck;
            im.data[i+1] = g + pigment + 170*fleck;
            im.data[i+2] = b + .54*pigment + 52*fleck;
            im.data[i+3] = 255;
        }
        ctx.putImageData(im, size*(index%2),size*(index>>1));
    });
    const colour = new T.CanvasTexture(canvas);
    colour.encoding = T.sRGBEncoding;
    colour.anisotropy = 4;
    material.map = colour;
    const relief = document.createElement('canvas');
    relief.width = relief.height = canvas.width;
    const height = relief.getContext('2d')!;
    height.fillStyle = '#888';
    height.fillRect(0,0,512,512);
    for(let i=0;i<4;i++){
        for (const c of [ctx,height]) {
            c.setTransform(1,0,0,1,128+256*(i%2),256*(i>>1));
            c.save();
            c.beginPath();
            c.rect(-128,0,256,256);
            c.clip();
            const pigment = c===ctx;
            // The secondaries lose contrast as they split into finer veins
            // near the margin. Stagger the branches on either side of the rib.
            const vein = c.createLinearGradient(-126,0,126,0);
            vein.addColorStop(0, '#d1e58d05');
            vein.addColorStop(.29, '#ddec8940');
            vein.addColorStop(.5, '#e9f39554');
            vein.addColorStop(.71, '#ddec8940');
            vein.addColorStop(1, '#d1e58d05');
            for (const side of [-1,1]) for(let j=0;j<8;j++){
                const y = 15 + 30*j + side*(5+4*Math.sin(j+4*i)) + 6*Math.sin(5*i+2*j+side);
                const sweep = 34-11*j/7 + 7*Math.sin(3*j+i+side);
                c.beginPath();
                c.moveTo(0,y);
                c.bezierCurveTo(53*side,y+10+4*Math.cos(j+i),85*side,y+sweep,127*side,y+sweep+9);
                c.lineWidth=4;
                c.strokeStyle=pigment?'#213c2817':'#626262';
                c.stroke();
                c.lineWidth=1.65-.09*j;
                c.strokeStyle=pigment?vein:'#bcbcbc';
                c.stroke();
            }
            c.beginPath();
            c.moveTo(-3,0);
            c.lineTo(.1,256);
            c.lineTo(3,0);
            c.fillStyle=pigment?'#e1ef9269':'#e1e1e1';
            c.fill();
            c.restore();
        }
    }
    material.bumpMap = new T.CanvasTexture(relief);
    return material;
}

let bladeMaterial: T.MeshStandardMaterial;
export function pothosVines(parent:T.Group, seed:number) {
    bladeMaterial ??= leafSurface();
    const stem = new T.MeshStandardMaterial({color:0x6b873b,roughness:.56});
    const random = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
    function add(geo:T.BufferGeometry, mat:T.MeshStandardMaterial) {
        const mesh = new T.Mesh(geo,mat);
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }
    function stalk(points:T.Vector3[],radius:number,segments:number) {
        const path = new T.CatmullRomCurve3(points);
        const tube = new T.TubeGeometry(path,segments,radius,6,false);
        const p = tube.attributes.position;
        const v = new V(), centre = new V();
        for(let j=1;j<=segments;j++){
            path.getPointAt(j/segments,centre);
            for(let i=j*7;i<j*7+7;i++){
                v.fromBufferAttribute(p,i).lerp(centre,.41*j/segments);
                p.setXYZ(i,v.x,v.y,v.z);
            }
        }
        add(tube,stem);
        return path;
    }

    // A paired, cordate outline from the petiole notch to the drip tip.
    const outline = [
        new T.CubicBezierCurve(new T.Vector2(),new T.Vector2(.16,-.19),
            new T.Vector2(.39,-.09),new T.Vector2(.367,.182)),
        new T.CubicBezierCurve(new T.Vector2(.367,.182),new T.Vector2(.34,.502),
            new T.Vector2(.077,.68),new T.Vector2(0,1)),
    ];
    function blade(root:T.Vector3,tip:T.Vector3,facing:T.Vector3,length:number,variant:number,hero:boolean) {
        const axis = tip.normalize();
        const cross = axis.clone().cross(facing).normalize();
        const up = cross.clone().cross(axis);
        const twist = (random()-.5)*1.15;
        const breadth = .84+.27*random(), arch = .086+.083*random();
        const bend = .23*(random()-.5), phase=2*pi*random();
        const cols=hero?14:10, rows=hero?20:12;
        const geo = new T.PlaneGeometry(1,1,cols,rows);
        const {position,uv} = geo.attributes;
        const p = new V();
        for(let j=0;j<=rows;j++) {
            const t = j/rows;
            const edge = t<=.35 ? outline[0].getPoint(t/.35) : outline[1].getPoint((t-.35)/.65);
            const roll = twist*(t-.33);
            for(let i=0;i<=cols;i++) {
                const rim = i===0 || i===cols;
                const s = T.MathUtils.clamp((2*i-cols)/(cols-2),-1,1), a=Math.abs(s);
                const along = t + (edge.y-t)*a;
                const half = Math.max(.001,edge.x)*breadth;
                const width = s*half*(1+.065*s + .028*Math.sin(17*t+phase+s));
                const taper = Math.sin(pi*t);
                // A trough along the midrib, rounded shoulders, a rolled lip
                // and a final pair of vertices tucked under the blade edge.
                const fold = half * (.32*a-.26*a*a-.16*a**6+.046*a*Math.sin(18*t+phase+s));
                const height = fold - (rim ? .005*Math.max(.06,taper) : 0);
                const x = width*Math.cos(roll)-height*Math.sin(roll)+bend*taper;
                const z = width*Math.sin(roll)+height*Math.cos(roll)+arch*taper-.085*t**5;
                p.copy(axis).multiplyScalar(along).addScaledVector(cross,x).addScaledVector(up,z);
                const k = j*(cols+1)+i;
                position.setXYZ(k,p.x*length,p.y*length,p.z*length);
                uv.setXY(k,((variant%2)*256+128+s*124)/512,1-((variant>>1)*256+4+t*248)/512);
            }
        }
        geo.computeVertexNormals();
        add(geo,bladeMaterial).position.copy(root);
    }
    // Alternate the petioles along a continuous, tapering stem. The leaf
    // can turn towards the light independently of the direction of growth.
    function vine(points:Point[]) {
        const path = stalk(points.map(p=>new V(...p)),.0031,points.length*4);
        return (at:number,offset:Point,direction:Point,yaw:number,length:number,variant:number) => {
            const start = path.getPointAt(at);
            const root = start.clone().add(new V(...offset));
            const knee = start.clone().lerp(root,.48);
            knee.y += .011;
            knee.z += .006;
            stalk([start,knee,root],.0021,6);
            blade(root,new V(...direction),new V(Math.sin(yaw),.24,Math.cos(yaw)),length,variant,true);
        };
    }
    function crown(count:number,base:number,rise:number,spread:number,length:number) {
        for (let i=0;i<count;i++) {
            const a=i*2.399+random()*.24, h=(i+.4)/count;
            const radius=spread*(.98-.64*h+.26*random());
            const x=Math.sin(a)*radius, z=Math.cos(a)*radius;
            const root=new V(x,base+rise*(.41+.54*h+.14*random()),z);
            stalk([new V(x*.22,base,z*.22),new V(x*.44,base+(root.y-base)*.65,z*.46),root],.0028,9);
            const angle=a+.6*(random()-.5);
            const direction=new V(Math.sin(angle),1.45*h-.88,Math.cos(angle));
            const normal=new V(.34*(random()-.5),1,.36*(random()-.5));
            blade(root,direction,normal,length*(.76+.32*random()),i%4,false);
        }
    }
    return {vine,crown};
}
