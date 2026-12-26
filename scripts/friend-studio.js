import { Scene, WebGLRenderer, AmbientLight, DirectionalLight, PerspectiveCamera, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildLowerBody, fitUpperBody } from "../src/skills/kit/world3d/avatar/body";
import { bindAvatarRig } from "../src/skills/kit/world3d/avatar/rig";
import { AVATAR_CLOTHES } from "../src/skills/kit/world3d/avatar/clothes";

async function render() {
  const renderer = new WebGLRenderer({alpha:true, antialias:true});
  document.body.replaceChildren();
  for (const [id, data] of Object.entries(window.models)) {
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const {scene: model} = await new GLTFLoader().parseAsync(bytes.buffer, "");
    const scene = new Scene();
    scene.add(model, new AmbientLight(0xffede9, 1.25));
    for (const [x,y,z,intensity] of [[-3,5,6,2.4],[4,1,3,0.76],[2,4,-4,3.2]]) {
      const light = new DirectionalLight(0xffffff,intensity);
      light.position.set(x,y,z);
      scene.add(light);
    }
    const colors = AVATAR_CLOTHES[id];
    fitUpperBody(model,{});
    buildLowerBody(scene,colors,false)(0);
    const pose = bindAvatarRig(model,colors.suit,colors.sole);
    function photo(size,y,z,elevation=0.09) {
      const camera = new PerspectiveCamera(30,1,0.1,30);
      camera.position.set(0,y+elevation,z);
      camera.lookAt(0,y,0);
      renderer.setSize(size,size);
      renderer.render(scene,camera);
      document.body.append(renderer.domElement.toDataURL("image/webp",0.96)," ");
    }
    const idle = {stride:0, blink:0, delight:0, wave:0, landing:0};
    pose(idle);
    photo(384,1.07,4.52);
    // Isolate the head so even the chin is visible against transparency.
    const head = model.getObjectByName("Head");
    scene.attach(head);
    for (const child of scene.children) {
      if (!child.isLight && child !== head) child.visible = false;
    }
    head.rotation.z = {bear:0.13,bunny:0.09,fox:-0.12,penguin:0.14,owl:-0.06}[id];
    head.updateMatrixWorld(true);

    // Fit the silhouette inside round profile masks, including off-centre ears.
    const centerY = head.position.y + ({bear:0.10,bunny:0.17,fox:0.10,penguin:0,owl:0.08}[id]);
    const vertex = new Vector3();
    const slope = Math.tan(Math.PI / 12) * 0.94;
    let distance = 0;
    head.traverseVisible(node => {
      if (!node.isMesh) return;
      const positions = node.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        vertex.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld);
        const radius = Math.hypot(vertex.x, vertex.y - centerY);
        distance = Math.max(distance, vertex.z + radius / slope);
      }
    });
    photo(320,centerY,distance,0);
  }
}
render().catch(error => {document.body.innerText=error.stack;});
