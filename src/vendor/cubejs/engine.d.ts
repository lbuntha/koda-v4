export default class Engine {
  static initSolver(): void;
  static fromString(stickers: string): Engine;
  solve(): string;
}
