import zlib from 'node:zlib';
import { nativeImage, type NativeImage } from 'electron';

/**
 * Generates a crisp 16x16 pixel-art golden Swarm Bee PNG purely in memory
 * for the Windows System Tray & window icon (zero native dependencies).
 */
const PIXEL_MAP = [
  '.....Y.Y.Y......',
  '....YYYYYYY.....',
  '.....OOOOOO..WW.',
  '...OOyyyyyOOWWW.',
  '..OyyyOyyyOOyWW.',
  '.OyyWByyyOyyOOB.',
  '.OyyBByyyOyyOOB.',
  '.OpyyyyyyOyyOOB.',
  '.OyyyyyyyOyyOOB.',
  '..OyyyyyOyyyOOB.',
  '..OaaaaaOaaaOO..',
  '...OOOOOOOOOO...',
  '....OOOOOOOO....',
  '................',
  '................',
  '................',
];

const PALETTE: Record<string, [number, number, number, number]> = {
  '.': [0, 0, 0, 0],
  O: [69, 28, 30, 255], // #451c1e Swarm outline
  y: [248, 224, 129, 255], // #f8e081 golden body
  a: [233, 195, 73, 255], // #e9c349 warm amber shadow
  Y: [255, 233, 166, 255], // #ffe9a6 crown highlight
  W: [220, 234, 252, 235], // wing highlight
  B: [34, 17, 22, 255], // eye & stripe dark
  p: [255, 134, 156, 220], // blush pink
};

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodeRgbaPng(width: number, height: number, rgba: Buffer): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function createBeeTrayIcon(): NativeImage {
  const scale = 2; // 32x32 crisp icon for HiDPI Windows tray
  const srcH = PIXEL_MAP.length;
  const srcW = PIXEL_MAP[0].length;
  const w = srcW * scale;
  const h = srcH * scale;
  const rgba = Buffer.alloc(w * h * 4);

  for (let y = 0; y < srcH; y++) {
    const row = PIXEL_MAP[y];
    for (let x = 0; x < srcW; x++) {
      const [r, g, b, a] = PALETTE[row[x]] ?? [0, 0, 0, 0];
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const idx = ((y * scale + dy) * w + (x * scale + dx)) * 4;
          rgba[idx] = r;
          rgba[idx + 1] = g;
          rgba[idx + 2] = b;
          rgba[idx + 3] = a;
        }
      }
    }
  }

  return nativeImage.createFromBuffer(encodeRgbaPng(w, h, rgba));
}
