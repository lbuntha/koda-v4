import { face, type Cube } from "../cube";

/* Cube maths only: the solver runs in a worker, and any wording imported here
   would bring every lesson in the app into it. Words live in ./notation. */

// Fixed orientation even when the child rotates the camera.
const letters = "RLDUFB";
export function parseMoves(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).flatMap(token => {
    const id = letters.indexOf(token[0])+1;
    if (!id) throw new Error("Unknown cube face");
    return token.endsWith("2") ? [id,id] : [token.endsWith("'") ? -id : id];
  });
}

export function facelets(cube: Cube) {
  const result = Array<string>(54);
  for (const {position:p, colour} of cube) {
    const [x,y,z] = p;
    const f = face(p);
    const [right, down] = [[-z,y],[z,y],[x,-z],[x,z],[x,y],[-x,y]][f];
    const offset = "URFDLB".indexOf(letters[f])*9;
    result[offset + 4 + (right + 3*down)/2] = letters[colour];
  }
  return result.join("");
}
