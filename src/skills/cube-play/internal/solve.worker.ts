import { solveFullCube } from "./fullSolver";
self.onmessage = ({data}) => {
  try { self.postMessage(solveFullCube(data)); }
  catch { self.postMessage(null); }
};
