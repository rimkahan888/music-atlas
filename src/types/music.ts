export type ClusterId =
  | 'home-base'
  | 'jazz-bossa'
  | 'instrumental-groove'
  | 'city-pop'
  | 'retro-soul'
  | 'french-disco'
  | 'dreamy-indie'
  | 'mpb'
  | 'new-jazz'
  | 'afro-groove'
  | 'jazz-rap'
  | 'neo-soul'
  | 'ambient'
  | 'downtempo'
  | 'folk';

export type Mood =
  | 'sunny'
  | 'late-night'
  | 'instrumental'
  | 'jazzy'
  | 'upbeat'
  | 'cozy'
  | 'dreamy'
  | 'nostalgic';

export type Level = 1 | 2 | 3 | 4 | 5;

export interface Track {
  id: string;
  title: string;
  youtubeId: string; // Verified YouTube video ID for in-dashboard playback
  duration?: string; // e.g. "3:42"
  vibeNote?: string; // Short 1-line note on why this track is a great entry point
  /** Performing artist, when it differs from the node (genre anchors like "90s Pop"). */
  artist?: string;
}

export interface ArtistNode {
  id: string;
  name: string;
  cluster: ClusterId;
  /** Cluster a Home Base anchor sits beside and leads into. */
  leadsInto?: Exclude<ClusterId, 'home-base'>;
  genres: string[];
  moods: Mood[];
  energy: Level;
  lightness: Level;
  isHomeBase?: boolean;
  isCustom?: boolean;
  blurb: string; // 1-2 crisp sentences
  tracks: Track[];
  initialPos?: { x: number; y: number }; // Seed position (node centre) for clean cluster layout
}

export interface BridgeEdge {
  id: string;
  source: string; // ArtistNode.id
  target: string; // ArtistNode.id
  reason: string; // Why these two artists connect musically
  short?: string; // Floating pill text, e.g. "warm vocals → bossa swing"
  distance: 1 | 2 | 3; // 1 = close neighbor, 2 = genre bridge, 3 = bold leap
  isCustom?: boolean;
}

export interface DiscoveryRoute {
  id: string;
  name: string;
  nodeIds: string[];
  edges: BridgeEdge[];
  createdAt: number;
}

export type ThemeName = 'dark' | 'light';
export type ViewName = 'map' | 'grid' | 'compass' | 'passport';
export type Wander = 'close' | 'balanced' | 'wild';

export interface UserState {
  version: number;
  favorites: string[]; // artist ids
  favoriteTracks: string[]; // track ids
  heard: string[]; // artist ids
  savedRoutes: DiscoveryRoute[];
  customArtists: ArtistNode[];
  customBridges: BridgeEdge[];
  theme: ThemeName;
  view: ViewName;
  /** Recently played tracks, newest first (v2). */
  history: HistoryItem[];
  /** Home bases chosen on the welcome screen; null keeps the curator's four (v3). */
  homeBases: string[] | null;
  /** The welcome has been seen (or skipped). Saves from before v3 count as welcomed (v3). */
  welcomed: boolean;
  /** Routes played to the last stop (v3). */
  walked: number;
  /** The radio, restored paused after a reload (v3). */
  radio: RadioState | null;
}

export interface RadioState {
  kind: 'spot' | 'artist' | 'territory';
  label: string;
  pool: string[];
  onlyNew: boolean;
  /** Played this cycle, oldest first; the current artist is last. */
  played: string[];
  current: string | null;
  upNext: string[];
}

export interface HistoryItem {
  trackId: string;
  artistId: string;
  at: number;
}
