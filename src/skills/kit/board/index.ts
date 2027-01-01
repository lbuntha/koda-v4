/** The work board: a picture, and a way to answer it by hand. Each grade brings its questions and its words. */
export { createAsker, type Asker } from "./ask";
export { createBoard, type BoardSkill } from "./Board";
export { createSheet } from "./sheet";
export * from "./question";
export { boardVoiceLines, kt } from "./words";
