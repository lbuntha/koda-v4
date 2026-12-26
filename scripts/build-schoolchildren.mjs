// Build the school friends using the same shoulder and face landmarks as Ask Koda.
import { writeFile } from "node:fs/promises";
import { Group, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, CapsuleGeometry, TorusGeometry } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

async function build(id) {
  const boy = id === "rith" || id === "dara" || id === "ethan";
  const fullFringe = ["rith", "bopha", "sokha"].includes(id);
  const casual = fullFringe || id === "jutta" || id === "julliana" || id === "maya" || id === "ethan";
  const root = new Group();
  root.name = "Piko"; // Use the fitted shirt and lower body provided by this rig.
  const sphere = new SphereGeometry(1, 48, 32);
  function part(parent, name, x, y, z, color, w, h, d, geometry = sphere) {
    const obj = color ? new Mesh(geometry, new MeshStandardMaterial({color, roughness: 0.62})) : new Group();
    obj.name = name;
    obj.position.set(x,y,z);
    if (color) obj.scale.set(w,h,d);
    parent.add(obj);
    return obj;
  }
  const white = "#fffaf5", navy = "#202d54";
  const [skin, hair, shirt, iris] = {
    rith: ["#aa603e", "#251921", "#e67325", "#572918"],
    bopha: ["#da9568", "#30202c", "#da4270", "#61331f"],
    sokha: ["#bb734c", "#18182a", "#099882", "#492623"],
    srey: ["#be7750", "#211823", white, "#532d20"],
    dara: ["#b97148", "#211823", white, "#532d20"],
    jutta: ["#c18560", "#32202b", "#7962cb", "#70412b"],
    julliana: ["#c8875e", "#241b27", "#149a98", "#593523"],
    maya: ["#995839", "#321e25", "#b05391", "#783f22"],
    ethan: ["#f1b48a", "#874121", "#137eae", "#33718a"],
  }[id];
  const head = part(root,"Head",0,-0.025,0.018);
  head.userData.showBrows = true;
  if (fullFringe) head.userData.hatScale = 1.15;
  const torso = part(root,"Torso",0,-0.82,0);
  part(torso,"Suit",0,-0.46,0,shirt,0.55,0.62,0.4);
  part(torso,"Neck",0,0.06,0,skin,0.22,0.26,0.21);
  if (id === "srey") part(torso,"Tie",0,-0.3,0.393,navy,0.065,0.19,0.027);
  part(head,"Hair",0,0.075,-0.14,hair,0.81,0.84,0.75);
  part(head,"Face",0,-0.04,0.07,skin,0.74,0.765,0.655);
  part(head,"Nose",0,-0.165,0.695,skin,0.073,0.06,0.06);
  for (const s of [-1,1]) {
    const side = s < 0 ? "L" : "R";
    part(head,"Ear"+side,s*0.724,-0.15,0.04,skin,0.104,0.155,0.1);
    if (id === "srey") {
      part(head,"Pigtail"+side,s*0.77,-0.53,-0.29,hair,0.198,0.51,0.214).rotation.z=s*0.24;
      part(head,"Ribbon"+side,s*0.74,-0.275,-0.22,"#ed5675",0.184,0.078,0.192);
      part(head,"Fringe"+side,s*0.37,0.535,0.419,hair,0.47,0.219,0.25).rotation.z=-s*0.58;
    }
    part(head,"Lock"+side,s*0.679,0.247,0.226,hair,0.1,0.383,0.15).rotation.z=s*0.15;
    const eye=part(head,"Eye"+side,s*0.292,-0.059,0.663);
    eye.rotation.y=s*0.36;
    part(eye,"Lash"+side,0,0.012,0,"#321923",0.161,0.118,0.042);
    part(eye,"White"+side,0,0,0.009,white,0.155,0.112,0.043);
    part(eye,"Iris"+side,-s*0.012,0,0.04,iris,0.096,0.111,0.029);
    part(eye,"Pupil"+side,-s*0.012,0.012,0.06,casual ? "#201927" : hair,0.073,0.084,0.02);
    part(eye,"Light"+side,-0.039,0.049,0.079,white,0.027,0.027,0.009);
    const brow=part(head,"Brow"+side,s*0.3,0.145,0.65,hair,0.139,boy ? 0.032 : 0.024,0.02);
    brow.rotation.y=s*0.4;
    const arm=part(torso,"Arm"+side,s*0.424,-0.2,0);
    part(arm,"ArmSkin"+side,s*0.164,-0.354,0,skin,0.112,0.116,0.112,new CapsuleGeometry(1,4,8,16)).rotation.z=s*0.29;
    part(arm,"Sleeve"+side,s*0.073,-0.091,0,shirt,0.18,0.245,0.211).rotation.z=s*0.29;
    part(arm,"Glove"+side,s*0.243,-0.65,0.02,skin,0.132,0.176,0.121);
    part(arm,"Thumb"+side,s*0.149,-0.619,0.085,skin,0.063,0.098,0.058);
    if (!casual) part(torso,"Collar"+side,s*0.137,-0.17,0.347,white,0.168,0.108,0.057).rotation.z=s*0.54;
  }
  if (id === "jutta") {
    head.scale.set(0.93, 0.97, 0.95);
    part(head,"Fringe",0.15,0.56,0.435,hair,0.623,0.215,0.274).rotation.z=-0.42;
    part(head,"Part",-0.525,0.492,0.368,hair,0.327,0.184,0.254).rotation.z=0.79;
    for (const i of [0,1]) {
      part(head,"Barrette"+i,-0.59+i*0.055,0.337+i*0.08,0.564,"#ffca56",0.122,0.019,0.027).rotation.z=-0.59;
    }
    const braid=part(head,"Braid",0.716,-0.245,-0.085);
    for (let i=0;i<6;i++) {
      const sign=i%2 ? 1 : -1;
      const width=0.16-i*0.011;
      part(braid,"Plait"+i,sign*0.043,-i*0.131,i*0.056,hair,width,width*1.32,width).rotation.z=sign*0.57;
    }
    part(braid,"Band",0,-0.805,0.328,"#ffca56",0.109,0.055,0.12);
    part(braid,"Tip",0,-0.922,0.35,hair,0.099,0.107,0.105);
    const emblem=part(torso,"Atom",0,-0.43,0.406);
    for (let i=0;i<3;i++) {
      part(emblem,"Orbit"+i,0,0,0,white,0.186,0.076,0.1,new TorusGeometry(1,0.081,8,40)).rotation.z=i*Math.PI/3;
    }
    part(emblem,"Nucleus",0,0,0.02,"#ffca56",0.045,0.045,0.032);
  } else if (casual) {
    part(torso,"CrewNeck",0,-0.137,0.275,white,0.269,0.085,0.079);
    const emblem = part(torso,"Emblem",0,-0.42,0.397);
    part(emblem,"Sun",0,0,0,"#ffc54d",0.144,0.144,0.021);
    for (const side of [-1,1]) {
      part(emblem,"Peak"+side,side*0.056,-0.028,0.02,white,0.095,0.025,0.013).rotation.z=-side*0.74;
    }
    if (id === "rith") {
      for (let i = -3; i <= 3; i++) {
        part(head,"Curl"+i,i*0.193,0.59-0.017*i*i,0.51-0.024*i*i,hair,0.187,0.21+0.04*Math.cos(i*3),0.21);
      }
    } else if (id === "bopha") {
      part(head,"Bob",0,-0.17,-0.33,hair,0.855,0.76,0.57);
      for (const side of [-1,1]) {
        part(head,"Ends"+side,side*0.702,-0.32,0.04,hair,0.162,0.45,0.22);
      }
      for (let i = -2; i <= 2; i++) {
        part(head,"Fringe"+i,i*0.24,0.51,0.49-0.039*i*i,hair,0.203,0.235,0.21);
      }
    } else if (id === "sokha") {
      for (const side of [-1,1]) {
        part(head,"Sweep"+side,side*0.36,0.53,0.42,hair,0.47,0.21,0.26).rotation.z=-side*0.52;
        for (let i = 0; i < 5; i++) {
          const r = 0.153-i*0.014;
          part(head,"Plait"+side+"_"+i,side*(0.74+0.036*(i%2)),-0.265-i*0.147,0.09+i*0.048,hair,r,r*1.32,r).rotation.z=i%2?0.48:-0.48;
        }
      }
    } else if (boy) {
      part(head,"Crop",0,0.54,0.18,hair,0.747,0.392,0.545);
      for (let i=-2;i<=2;i++) {
        part(head,"Wave"+i,i*0.255,0.613-0.038*i*i,0.52-0.045*i*i,hair,0.243,0.193,0.21).rotation.z=0.53;
      }
      part(head,"Quiff",0.15,0.814,0.27,hair,0.388,0.131,0.19).rotation.z=0.34;
      for (const side of [-1,1]) {
        for (let i=0;i<3;i++) {
          const x=side*(0.315+i*0.064), y=i===1?-0.198:-0.226;
          const z=0.07+0.655*Math.sqrt(1-(x/0.74)**2-((y+0.04)/0.765)**2);
          part(head,"Freckle"+side+"_"+i,x,y,z,"#bc6944",0.016,0.014,0.009);
        }
      }
    } else if (id === "julliana") {
      part(head,"Bob",0,-0.19,-0.302,hair,0.85,0.82,0.55);
      for (const side of [-1,1]) {
        part(head,"SideHair"+side,side*0.68,-0.135,-0.075,hair,0.193,0.69,0.362).rotation.z=side*0.09;
        part(head,"Curl"+side,side*0.60,-0.657,-0.044,hair,0.246,0.228,0.304);
      }
      part(head,"Sweep",0.18,0.54,0.467,hair,0.624,0.212,0.254).rotation.z=-0.39;
      part(head,"Part",-0.522,0.487,0.371,hair,0.341,0.181,0.243).rotation.z=0.8;
      const flower=part(head,"Plumeria",-0.563,0.401,0.642);
      for (let i=0;i<5;i++) {
        const a=i*Math.PI*2/5;
        part(flower,"Petal"+i,0.085*Math.sin(a),0.085*Math.cos(a),0,"#ff7185",0.06,0.092,0.035).rotation.z=-a;
      }
      part(flower,"Pollen",0,0,0.039,"#ffdc60",0.057,0.057,0.033);
    } else {
      for (const side of [-1,1]) {
        const puff=part(head,"Puff"+side,side*0.714,0.525,-0.274);
        part(puff,"Bun"+side,0,0,0,hair,0.35,0.357,0.32);
        for (let i=0;i<9;i++) {
          const angle=i*Math.PI*2/9;
          part(puff,"Curl"+side+"_"+i,0.245*Math.cos(angle),0.245*Math.sin(angle),0.045,hair,0.14,0.14,0.18);
        }
        part(head,"Bangs"+side,side*0.35,0.534,0.416,hair,0.45,0.208,0.243).rotation.z=-side*0.48;
        part(head,"Clip"+side,side*0.592,0.373,0.552,"#ffc54d",0.033,0.132,0.035).rotation.z=side*0.61;
      }
    }
  } else if (boy) {
    part(head,"CrownHair",0,0.55,0.14,hair,0.73,0.41,0.59);
    part(head,"Sweep",-0.18,0.54,0.486,hair,0.58,0.205,0.25).rotation.z=0.32;
    part(head,"Part",0.504,0.511,0.389,hair,0.32,0.17,0.217).rotation.z=-0.76;
    part(head,"Tuft",-0.12,0.854,0.094,hair,0.32,0.101,0.19).rotation.z=-0.42;
    for (const y of [-0.27,-0.44,-0.61]) {
      part(torso,"Button"+y,0,y,0.394,navy,0.024,0.024,0.015);
    }
    part(torso,"Badge",0.255,-0.38,0.351,navy,0.076,0.087,0.019).rotation.y=0.38;
    part(torso,"BadgeStar",0.262,-0.37,0.367,"#ffca45",0.038,0.038,0.012);
  } else {
    const clip=part(head,"Jasmine",0.57,0.41,0.645);
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5;
      part(clip,"Petal"+i,0.09*Math.sin(a),0.09*Math.cos(a),0,white,0.055,0.09,0.038).rotation.z=-a;
    }
    part(clip,"Center",0,0,0.035,"#ffbb24",0.062,0.062,0.038);
  }
  for(const tongue of [false,true]){
    const geo=new PlaneGeometry(0.34,1,32,1);
    const pos=geo.attributes.position, open=pos.clone();
    for(let i=0;i<pos.count;i++){
      const t=pos.getX(i)/0.17, f=1-t*t, upper=pos.getY(i)>0;
      const y=-0.35+0.052*t*t+(upper?0.018:-0.018)*f;
      const z=0.077+0.655*Math.sqrt(1-(pos.getX(i)/0.74)**2-((y+0.04)/0.765)**2);
      pos.setXYZ(i,pos.getX(i),y,z);
      open.setXYZ(i,pos.getX(i),y+(upper?(tongue?-0.067:0.036):-0.095)*f,z);
    }
    geo.morphAttributes.position=[open];
    part(head,tongue?"Tongue":"Mouth",0,0,tongue?0.003:0,tongue?"#b64450":"#521e29",1,1,1,geo);
  }
  globalThis.FileReader = class {
    async readAsArrayBuffer(blob) {
      this.result = await blob.arrayBuffer();
      this.onloadend();
    }
  };
  await writeFile(`src/assets/models/koda-${id}.glb`,new Uint8Array(await new GLTFExporter().parseAsync(root,{binary:true,trs:true})));
}

await build("srey");
await build("dara");
await build("maya");
await build("ethan");
await build("julliana");
await build("jutta");
await build("rith");
await build("bopha");
await build("sokha");
