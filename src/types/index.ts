export interface VideoInstance {
  id: string;
  url: string;
  file: File;
  position: { x: number; y: number };
  size: { width: number; height: number };
  rotation: number; // 0-360
  isPlaying: boolean;
  playbackRate: number;
  cellIndex?: number;
}

export type LayoutMode = 'selection' | 'custom' | 'grid-config' | 'grid';
export interface GridConfig {
    rows: number;
    cols: number;
}
