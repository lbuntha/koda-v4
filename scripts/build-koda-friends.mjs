// node scripts/build-koda-friends.mjs — shared animal rig in Three.js coordinates.
import { writeFile } from "node:fs/promises";
import { Group, Mesh, MeshStandardMaterial, SphereGeometry, PlaneGeometry, Color, Float32BufferAttribute } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

const friends = {
  bear: ["#9847cd", "#8235ba", "#ca7bea", "#f092ba"],
  bunny: ["#53c7b8", "#38aa9e", "#b8f4dc", "#ff9eae"],
  fox: ["#ff7824", "#e96321", "#fff1dd", "#532432"],
  penguin: ["#273673", "#1c2957", "#fffaff", "#ffac19"],
  owl: ["#b17bdc", "#8c52b9", "#ffca74", "#d89af5"],
};
const sphere = new SphereGeometry(1, 32, 20);
const cream = "#fff0d9";
const gold = "#ffac16";

function part(parent, name, x, y, z, color, w, h, d, geometry = sphere) {
  const node = color ? new Mesh(geometry, new MeshStandardMaterial({
    color, roughness: name.startsWith("Pupil") ? 0.25 : 0.83,
    vertexColors: !!geometry.attributes.color,
  })) : new Group();
  node.name = name;
  node.position.set(x,y,z);
  if (color) node.scale.set(w,h,d);
  parent.add(node);
  return node;
}

// Shape a shared rounded volume into pointed ears, feathers or a folded ear.
function shape(deform) {
  const geo = sphere.clone();
  const p = geo.attributes.position;
  for (let i=0; i<p.count; i++) p.setXYZ(i, ...deform(p.getX(i), p.getY(i), p.getZ(i)));
  geo.computeVertexNormals();
  // UV spheres leave one unused vertex at each pole.
  const normals = geo.attributes.normal;
  normals.copyAt(0,normals,1);
  normals.copyAt(32,normals,31);
  normals.copyAt(p.count-33,normals,p.count-32);
  normals.copyAt(p.count-1,normals,p.count-2);
  return geo;
}
const point = shape((x,y,z) => [x*(1-0.59*y),y,z*(1-0.41*y)]);
// Bend the ear along an arc, keeping each cross-section perpendicular to it.
function bentEar(thickness) {
  return shape((x,y,z) => {
    const angle = 1.48*y + 0.14;
    const radius = 1.21 - thickness*x;
    return [radius*Math.sin(angle),radius*Math.cos(angle),z+0.85*y];
  });
}
const fold = bentEar(0.65);
const foldLining = bentEar(0.37);
const front = (x,y) => 0.70*Math.sqrt(Math.max(0,1-(x/0.98)**2-(y/0.84)**2));

// A radial mesh conforms to the head even in profile. Speech uses the same
// vertex order for the resting smile and the open mouth.
function patch(parent,name,color,depth,outline,speaks=false) {
  const geo = new PlaneGeometry(1,1,64,14);
  function positions(open) {
    const p = geo.attributes.position.clone();
    for (let i=0; i<p.count; i++) {
      const a = (i%65)*Math.PI/32, r = Math.floor(i/65)/14;
      const [x,y] = outline(r*Math.cos(a), r*Math.sin(a), open);
      p.setXYZ(i,x,y,front(x,y)+depth);
    }
    return p;
  }
  geo.setAttribute("position",positions(0));
  if (speaks) geo.morphAttributes.position = [positions(1)];
  // The radial grid duplicates its centre and seam. Analytic normals
  // keep the face smooth there, including while the mouth is moving.
  const normals = geo.attributes.normal;
  const p = geo.attributes.position;
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i);
    normals.setXYZ(i,x/0.98**2,y/0.84**2,front(x,y)/0.70**2);
  }
  geo.normalizeNormals();
  return part(parent,name,0,0,0,color,1,1,1,geo);
}

for (const [id,[fur,suit,belly,lining]] of Object.entries(friends)) {
  const root = new Group();
  root.name = "Koda";
  const head = part(root,"Head",0,0.07,0);
  const torso = part(root,"Torso",0,-0.72,-0.04);
  part(torso,"Suit",0,-0.19,0,suit,0.65,0.31,0.43);
  part(torso,"Belly",0,-0.23,0.318,belly,0.43,0.245,0.18);
  part(head,"Hood",0,0,0,fur,0.98,0.84,0.70);
  // Short tufts follow the crown and stay below the brim of a fitted hat.
  if (id !== "penguin") {
    for (const i of [-1,0,1]) {
      part(head,"Tuft"+i,i*0.074,0.789,0.158,fur,0.079,0.116-0.022*Math.abs(i),0.082,point).rotation.z=-0.39+i*0.42;
    }
  }
  const bird = id==="owl" || id==="penguin";
  const dip = {bear:0.19,bunny:0.045,fox:0.29,penguin:0.16,owl:0.08}[id];
  patch(head,"Face",cream,0.018,(u,v)=>[
    u*(id==="fox"?0.78-0.15*v:0.82),
    -0.10+0.635*v-dip*Math.max(v,0)**2*Math.exp(-22*u*u),
  ]);
  for (const s of [-1,1]) {
    const side = s<0?"L":"R";
    const arm = part(torso,"Arm"+side,s*0.48,-0.091,0.075);
    part(arm,"Sleeve"+side,s*0.071,-0.109,0.013,fur,0.183,0.196,0.223).rotation.z=s*0.38;
    if (id==="penguin") part(torso,"Foot"+side,s*0.25,-0.47,0.20,gold,0.171,0.089,0.21);
    if (id==="bear") {
      part(head,"Ear"+side,s*0.686,0.636,-0.05,suit,0.334,0.344,0.22);
      part(head,"EarLining"+side,s*0.71,0.665,0.104,lining,0.222,0.226,0.092);
    } else if (id==="bunny" && s>0) {
      part(head,"EarBaseR",0.327,0.702,-0.116,fur,0.176,0.251,0.156).rotation.z=-0.36;
      part(head,"EarR",0.614,0.662,0.016,fur,0.271,0.292,0.192,fold);
      part(head,"EarLiningR",0.614,0.642,0.147,lining,0.251,0.271,0.089,foldLining);
    } else if (id==="bunny" || id==="fox") {
      const bunny = id==="bunny";
      const ear = part(head,"Ear"+side,s*(bunny?0.514:0.651),bunny?0.902:0.657,-0.06,fur,
        bunny?0.236:0.32,bunny?0.53:0.48,0.22,bunny?sphere:point);
      ear.rotation.z=-s*(bunny?0.48:0.33);
      part(ear,"EarLining"+side,0,0.065,0.66,lining,0.65,0.74,0.39,bunny?sphere:point);
    } else if (id==="owl") {
      for (let k=0;k<3;k++) {
        part(head,"Ear"+side+k,s*(0.56+0.106*k),0.716-0.067*k,-0.08,fur,0.147,0.30,0.15,point).rotation.z=-s*(0.39+0.24*k);
        part(arm,"Feather"+side+k,s*(0.06+0.062*k),-0.25-0.064*k,0.185,lining,0.085,0.185,0.063,point).rotation.z=2.7*s;
      }
    }
    const x = s*0.328;
    const eye = part(head,"Eye"+side,x,0.026,front(x,0.026)+0.035);
    eye.rotation.y=s*0.266;
    part(eye,"Lid"+side,0,0.012,0,"#451f30",0.185,0.184,0.055);
    part(eye,"White"+side,0,0,0.006,"#fffaf6",0.182,0.178,0.059);
    const iris = sphere.clone();
    const colors = [];
    for (let i=0;i<iris.attributes.position.count;i++) {
      const t = (1-iris.attributes.position.getY(i))/2;
      colors.push(...new Color("#210f20").lerp(new Color("#bc6223"),t**3).toArray());
    }
    iris.setAttribute("color",new Float32BufferAttribute(colors,3));
    part(eye,"Iris"+side,-s*0.017,0,0.041,"#ffffff",0.155,0.17,0.064,iris);
    part(eye,"Pupil"+side,-s*0.02,0.024,0.08,"#210f19",0.116,0.123,0.039);
    part(eye,"Catchlight"+side,-0.058,0.089,0.117,"#ffffff",0.038,0.038,0.012);
    part(eye,"BounceLight"+side,0.047,0.044,0.116,"#fff6ee",0.016,0.016,0.008);
    part(head,"Brow"+side,x,0.251,front(x,0.251)+0.028,"#552334",0.082,0.016,0.017).rotation.z=-s*0.18;
    const cheek = patch(head,"Cheek"+side,"#ffffff",0.026,(u,v)=>[s*0.55+0.138*u,-0.166+0.085*v]);
    const blush = [];
    for (let ring=0;ring<=14;ring++) {
      const tint = new Color("#ff818d").lerp(new Color(cream),(ring/14)**1.7);
      for (let i=0;i<=64;i++) blush.push(...tint.toArray());
    }
    cheek.geometry.setAttribute("color",new Float32BufferAttribute(blush,3));
    cheek.material.vertexColors = true;
    if (!bird) part(head,"Muzzle"+side,s*0.093,-0.169,0.695,cream,0.129,0.082,0.053);
    if (id==="bunny") part(head,"Tooth"+side,s*0.035,-0.252,0.698,"#ffffff",0.032,0.047,0.025);
  }
  part(head,"Nose",0,-0.114,0.742,bird?gold:id==="bunny"?"#ff7781":"#492329",bird?0.135:0.093,0.068,0.079,point).rotation.z=bird?0:Math.PI;
  patch(head,"Mouth","#5b1226",0.033,(u,v,o)=>[u*(0.181-0.02*o),-0.303-0.045*o+v*(0.105+0.07*o)+0.08*u*u],true);
  patch(head,"Tongue","#ff6577",0.039,(u,v,o)=>[u*0.091,-0.361-0.097*o+v*(0.039+0.014*o)+0.025*u*u],true);
  if (id==="fox") {
    const tail = part(torso,"Tail",0.81,-0.15,-0.44,fur,0.295,0.525,0.273);
    tail.rotation.z=-0.5;
    part(tail,"Tip",0,0.74,0,cream,0.84,0.55,0.85,point);
  }
  const bytes = await new GLTFExporter().parseAsync(root,{binary:true,trs:true});
  const file = id==="bear"?"koda":"koda-"+id;
  await writeFile(new URL("../src/assets/models/"+file+".glb",import.meta.url),new Uint8Array(bytes));
}
