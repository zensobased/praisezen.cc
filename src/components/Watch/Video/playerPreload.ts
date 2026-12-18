// Shared module-level preload for the player engines. Starting these imports
// as soon as the Watch chunk loads overlaps network time with episode/server
// fetches instead of waiting for the player mount effect. A failed import
// clears its cached promise so a later attempt can retry.

let artplayerPromise: Promise<typeof import('artplayer')> | null = null;
let hlsPromise: Promise<typeof import('hls.js')> | null = null;

function loadArtplayer(): Promise<typeof import('artplayer')> {
  if (!artplayerPromise) {
    artplayerPromise = import('artplayer').catch((error) => {
      artplayerPromise = null;
      throw error;
    });
  }
  return artplayerPromise;
}

function loadHls(): Promise<typeof import('hls.js')> {
  if (!hlsPromise) {
    hlsPromise = import('hls.js').catch((error) => {
      hlsPromise = null;
      throw error;
    });
  }
  return hlsPromise;
}

export function preloadPlayerModules(): void {
  void loadArtplayer().catch(() => {});
  void loadHls().catch(() => {});
}

export function getArtplayerModule(): Promise<typeof import('artplayer')> {
  return loadArtplayer();
}

export function getHlsModule(): Promise<typeof import('hls.js')> {
  return loadHls();
}
