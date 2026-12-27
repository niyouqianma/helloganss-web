declare module 'gifuct-js' {
  export interface ParsedGifFrame {
    dims: { width: number; height: number; top: number; left: number };
    delay: number;
    disposalType: number;
    patch: Uint8ClampedArray;
  }
  export interface ParsedGif {
    lsd: { width: number; height: number };
  }
  export function parseGIF(arrayBuffer: ArrayBuffer): ParsedGif;
  export function decompressFrames(gif: ParsedGif, buildPatch?: boolean): ParsedGifFrame[];
}
