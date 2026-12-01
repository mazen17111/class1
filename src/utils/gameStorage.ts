import { ClassroomGame } from '../types';

const CUSTOM_GAMES_STORAGE_KEY = 'wael_classroom_custom_games_v1';

export function loadLocalClassroomGames(): Record<string, ClassroomGame> {
  try {
    const raw = localStorage.getItem(CUSTOM_GAMES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, ClassroomGame>;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveLocalClassroomGame(game: ClassroomGame): void {
  try {
    const current = loadLocalClassroomGames();
    current[game.id] = game;
    localStorage.setItem(CUSTOM_GAMES_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota overflow cleanly
  }
}

export function saveAllLocalClassroomGames(games: ClassroomGame[]): void {
  try {
    const map: Record<string, ClassroomGame> = {};
    for (const g of games) {
      map[g.id] = g;
    }
    localStorage.setItem(CUSTOM_GAMES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function deleteLocalClassroomGame(gameId: string): void {
  try {
    const current = loadLocalClassroomGames();
    delete current[gameId];
    localStorage.setItem(CUSTOM_GAMES_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

export function parseArabicOrEnglishInt(raw: string): number | null {
  const normalized = raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[^0-9]/g, '');
  if (!normalized) return null;
  const val = Number.parseInt(normalized, 10);
  return Number.isFinite(val) ? val : null;
}

export function compressGameImageFile(
  file: File,
  maxDim = 560,
  maxChars = 90000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth || maxDim;
        let h = img.naturalHeight || maxDim;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        let out = canvas.toDataURL('image/jpeg', 0.8);
        if (out.length > maxChars) {
          out = canvas.toDataURL('image/jpeg', 0.62);
        }
        if (out.length > maxChars) {
          out = canvas.toDataURL('image/jpeg', 0.45);
        }
        resolve(out);
      };
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

export function compressDataUrlForGame(
  dataUrl: string,
  maxDim = 420,
  maxChars = 75000
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/') || dataUrl.length <= maxChars) {
    return Promise.resolve(dataUrl);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let w = img.naturalWidth || maxDim;
      let h = img.naturalHeight || maxDim;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.max(1, Math.round(w * ratio));
        h = Math.max(1, Math.round(h * ratio));
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl.slice(0, 120000));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      let out = canvas.toDataURL('image/jpeg', 0.72);
      if (out.length > maxChars) {
        out = canvas.toDataURL('image/jpeg', 0.5);
      }
      resolve(out);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
