/**
 * Standalone Windows x64 Portable Packager for PRTS · 罗德岛桌面蜂群协议
 *
 * Produces:
 *   - build/app-icon.ico                        (multi-size crisp pixel-art ICO rasterized from assets/sprites/app-icon.svg)
 *   - release/ArknightsBeePet-v<ver>-win-x64/   (zero-dependency portable Windows folder with ArknightsBeePet.exe)
 *   - release/ArknightsBeePet-v<ver>-win-x64.zip
 *
 * Reuses the locally installed Electron runtime (`node_modules/electron/dist`) so no redownload is required.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { rcedit } from 'rcedit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

const APP_EXE_NAME = 'ArknightsBeePet.exe';
const RELEASE_NAME = `ArknightsBeePet-v${PKG.version}-win-x64`;
const ELECTRON_DIST = path.join(ROOT, 'node_modules', 'electron', 'dist');
const BUILD_DIR = path.join(ROOT, 'build');
const ICO_PATH = path.join(BUILD_DIR, 'app-icon.ico');
const RELEASE_DIR = path.join(ROOT, 'release');
const STAGE_DIR = path.join(RELEASE_DIR, RELEASE_NAME);
const ZIP_PATH = path.join(RELEASE_DIR, `${RELEASE_NAME}.zip`);

const KEEP_LOCALES = new Set(['zh-CN.pak', 'zh-TW.pak', 'en-US.pak', 'en-GB.pak']);

// ============================================================
// 1. Crisp Pixel-Art SVG -> Multi-Size Windows ICO Generator
// ============================================================

function parseHexColor(hex) {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
      255,
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
      255,
    ];
  }
  if (clean.length === 8) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
      parseInt(clean.slice(6, 8), 16),
    ];
  }
  return [0, 0, 0, 0];
}

function parsePixelSvg(svgText) {
  const vbMatch = svgText.match(/viewBox="([^"]+)"/);
  const [vbX, vbY, vbW, vbH] = vbMatch
    ? vbMatch[1].trim().split(/[\s,]+/).map(Number)
    : [0, 0, 24, 24];

  const width = Math.round(vbW);
  const height = Math.round(vbH);
  const rgba = Buffer.alloc(width * height * 4);

  const rectRegex = /<rect\s+([^>]+?)\/?\s*>/gi;
  let match;
  while ((match = rectRegex.exec(svgText)) !== null) {
    const attrs = match[1];
    const getAttr = (name) => {
      const m = attrs.match(new RegExp(`${name}="([^"]+)"`, 'i'));
      return m ? m[1] : null;
    };
    const x = Number(getAttr('x') ?? 0) - vbX;
    const y = Number(getAttr('y') ?? 0) - vbY;
    const w = Number(getAttr('width') ?? 1);
    const h = Number(getAttr('height') ?? 1);
    const fill = getAttr('fill');
    if (!fill || fill === 'none') continue;
    const [r, g, b, a] = parseHexColor(fill);

    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(width, Math.ceil(x + w));
    const y1 = Math.min(height, Math.ceil(y + h));

    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const idx = (py * width + px) * 4;
        rgba[idx] = r;
        rgba[idx + 1] = g;
        rgba[idx + 2] = b;
        rgba[idx + 3] = a;
      }
    }
  }

  return { width, height, rgba };
}

function scaleNearestRgba(src, targetSize) {
  const dst = Buffer.alloc(targetSize * targetSize * 4);
  for (let y = 0; y < targetSize; y++) {
    const sy = Math.min(src.height - 1, Math.floor((y * src.height) / targetSize));
    for (let x = 0; x < targetSize; x++) {
      const sx = Math.min(src.width - 1, Math.floor((x * src.width) / targetSize));
      const sIdx = (sy * src.width + sx) * 4;
      const dIdx = (y * targetSize + x) * 4;
      dst[dIdx] = src.rgba[sIdx];
      dst[dIdx + 1] = src.rgba[sIdx + 1];
      dst[dIdx + 2] = src.rgba[sIdx + 2];
      dst[dIdx + 3] = src.rgba[sIdx + 3];
    }
  }
  return dst;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function generateIcoFromSvg(svgPath, outIcoPath) {
  const svgText = fs.readFileSync(svgPath, 'utf8');
  const src = parsePixelSvg(svgText);
  const sizes = [16, 32, 48, 64, 128, 256];
  const frames = sizes.map((size) => {
    const rgba = scaleNearestRgba(src, size);
    return { size, png: encodePng(size, size, rgba) };
  });

  // ICONDIR (6 bytes) + ICONDIRENTRY (16 bytes each) + PNG payloads
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(frames.length, 4);

  const dirEntries = [];
  let offset = 6 + frames.length * 16;
  for (const frame of frames) {
    const entry = Buffer.alloc(16);
    entry[0] = frame.size >= 256 ? 0 : frame.size;
    entry[1] = frame.size >= 256 ? 0 : frame.size;
    entry[2] = 0; // palette colors
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(frame.png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += frame.png.length;
  }

  const icoBuffer = Buffer.concat([header, ...dirEntries, ...frames.map((f) => f.png)]);
  fs.mkdirSync(path.dirname(outIcoPath), { recursive: true });
  fs.writeFileSync(outIcoPath, icoBuffer);
  return { sizes, bytes: icoBuffer.length };
}

// ============================================================
// 2. Copy & Assemble Portable Windows x64 Package
// ============================================================

function runBuild() {
  const res = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build.mjs')], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    throw new Error(`Build failed with exit code ${res.status}`);
  }
}

function copyElectronRuntime() {
  const electronExe = path.join(ELECTRON_DIST, 'electron.exe');
  if (!fs.existsSync(electronExe)) {
    throw new Error(
      `Electron binary not found at ${electronExe}. Run "node node_modules/electron/install.js" first.`,
    );
  }

  fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  fs.mkdirSync(STAGE_DIR, { recursive: true });

  for (const entry of fs.readdirSync(ELECTRON_DIST, { withFileTypes: true })) {
    const srcPath = path.join(ELECTRON_DIST, entry.name);
    if (entry.name === 'locales' && entry.isDirectory()) {
      const dstLocales = path.join(STAGE_DIR, 'locales');
      fs.mkdirSync(dstLocales, { recursive: true });
      for (const loc of fs.readdirSync(srcPath)) {
        if (KEEP_LOCALES.has(loc)) {
          fs.copyFileSync(path.join(srcPath, loc), path.join(dstLocales, loc));
        }
      }
      continue;
    }

    if (entry.name === 'resources' && entry.isDirectory()) {
      const dstResources = path.join(STAGE_DIR, 'resources');
      fs.mkdirSync(dstResources, { recursive: true });
      // Skip default_app.asar; we supply our own resources/app/
      for (const r of fs.readdirSync(srcPath, { withFileTypes: true })) {
        if (r.name === 'default_app.asar') continue;
        fs.cpSync(path.join(srcPath, r.name), path.join(dstResources, r.name), { recursive: true });
      }
      continue;
    }

    const dstName = entry.name === 'electron.exe' ? APP_EXE_NAME : entry.name;
    fs.cpSync(srcPath, path.join(STAGE_DIR, dstName), { recursive: true });
  }
}

function copyRuntimeAppFiles() {
  const appDir = path.join(STAGE_DIR, 'resources', 'app');
  fs.mkdirSync(appDir, { recursive: true });

  // Minimal runtime package.json (no devDependencies or scripts needed)
  const runtimePkg = {
    name: PKG.name,
    version: PKG.version,
    productName: 'ArknightsBeePet',
    description: PKG.description,
    private: true,
    main: 'dist/main/main.js',
  };
  fs.writeFileSync(path.join(appDir, 'package.json'), JSON.stringify(runtimePkg, null, 2) + '\n', 'utf8');

  // Copy compiled runtime bundles ONLY (no sourcemaps, no dist/test)
  const distFiles = [
    ['dist', 'main', 'main.js'],
    ['dist', 'main', 'preload.js'],
    ['dist', 'renderer', 'desktop.js'],
    ['dist', 'renderer', 'desktop.css'],
    ['dist', 'renderer', 'ui.js'],
    ['dist', 'renderer', 'ui.css'],
  ];
  for (const parts of distFiles) {
    const src = path.join(ROOT, ...parts);
    const dst = path.join(appDir, ...parts);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing built runtime file: ${src}`);
    }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }

  // Copy renderer HTML shells
  fs.cpSync(path.join(ROOT, 'renderer'), path.join(appDir, 'renderer'), { recursive: true });

  // Copy designer pixel-art assets
  fs.cpSync(path.join(ROOT, 'assets'), path.join(appDir, 'assets'), { recursive: true });
}

function writePortableExtras() {
  // Enable portable save mode (save/save.json next to ArknightsBeePet.exe)
  fs.writeFileSync(path.join(STAGE_DIR, 'portable.flag'), '', 'utf8');

  // Friendly Chinese guide with UTF-8 BOM + CRLF for Windows Notepad
  const guide = [
    '========================================================================',
    `  PRTS · 罗德岛桌面蜂群协议 v${PKG.version} (Arknights Bee Pet) — 游玩说明`,
    '  卫戍协议全盟约 × 装备锻造 × Ave Mujica 联动 × 传火受苦模式',
    '========================================================================',
    '',
    '献给合霜博士：本版本为 Windows 免环境绿色版，无需安装 Node.js！',
    '',
    '【快速开始】',
    '1. 将整个文件夹解压到任意位置（切勿直接在压缩包内双击运行）。',
    '2. 双击本目录内的 ArknightsBeePet.exe 即可启动！',
    '   - 桌面任务栏上方会出现透明桌宠层，小蜜蜂与桌面形象自由交互，空白桌面自动鼠标穿透。',
    '   - 关闭 PRTS 管理终端窗口不会退出游戏，小蜜蜂会继续留在桌面上采蜜。',
    '   - 双击右下角 Windows 系统托盘的金色小蜜蜂，或点击桌面右下角 PRTS 胶囊可随时重新打开终端。',
    '   - 彻底退出请右键系统托盘小蜜蜂 -> 「退出罗德岛蜂群协议」。',
    '',
    '【v2.1 体验打磨与彩蛋更新】',
    '- 复古战术 Web Audio 音效：抚摸、购买、解冻、脉冲解5冻结、精英化、合成、只狼弹反「铛！」、',
    '  传火篝火、Ave Mujica 哥特钢琴琶音、撒蜜糖与莫菲丝梦境风铃全套即时声效（顶栏可一键静音，设置可调音量）！',
    '- 12 步 PRTS 见习作战指令：顶栏实时进度条与可展开任务清单，一步步引导体验全部玩法并领取丰厚奖励。',
    '- 冰蜂巢全面减负（响应合霜反馈！）：基础寒速降低 35%，新增每 10 秒自动降温解冻最多 5 只蜜蜂的',
    '  「自动解5阀」，并配备 10 秒冷却的手动按钮「脉冲解冻 · 解5冻结」！',
    '- 桌面互动「源石蜜糖」：点击桌面胶囊「🍬 蜜糖」或 Shift+左键蜂箱/花朵/形象即可投放 15 秒黄金蜜糖，',
    '  周围小蜜蜂会主动飞来聚拢啃食并获得 +40% 极速与额外蜂蜜花粉！',
    '- 莫菲丝（Morpheus）联动彩蛋：新增桌面形象「莫菲丝 · 梦城堡主」与装备「梦境卡尔顿玩偶」',
    '  （环绕飞行的卡尔顿玩偶代为吸收 90% 寒霜，满能碎裂复活爆发 +350% 梦境产蜜并全箱降温！）。',
    '- 前期节奏优化 + 清爽桌面飘字模式（蜜蜂多时自动精简普通数字，保留暴击/冰蜜/解冻/弹反等爽感反馈）。',
    '',
    '【v2.0 核心系统】',
    '- 卫戍协议 7 大核心盟约（谢拉格 / 维多利亚 / 卡西米尔 / 炎 / 阿戈尔 / 拉特兰 / 颂乐人偶 Ave Mujica 2/5）',
    '  + 13 项次级特质盟约！凑齐 5 位 Ave Mujica 人偶蜂触发 15 秒 ×2.2 震冰 FEVER 狂潮！',
    '- 16 件装备与合成工坊（04 装备工坊）：三选一装备补给箱、2 合 1 进阶装备、5 件组合神话装',
    '  （加速重锤 / 炎熔暖盾 / 耀光狙击镜 / 黑刀·重力钢琴键 / 梦境卡尔顿玩偶）与 3 种消耗品（含睦头人的黄瓜！）。',
    '- 采购中心「卫戍干员刷牌区（3→4 选 1 抓牌 + 锁牌 + 蜂蜜刷新）」。',
    '- 桌面蜂场主形象定制：博士 / 黍（炎国农神）/ 丰川祥子 / 阿米娅 / 莫菲丝 或本地自定义图片上传。',
    '- 三档难度与魂系「传火受苦模式」（06 档案与设置 随时切换）：',
    '  * 摸鱼休闲 (0.85× 物价) / 卫戍标准 (1.50× 平衡物价) / 传火受苦 (2.40× 物价 + 1.30× 勇士收益)',
    '  * 传火模式含：可拖拽传火篝火（点击添薪）、原素蜜瓶（全箱解冻 + 10s 极速）、暗灵大黄蜂入侵',
    '    （桌面狂点弹反「铛！」赢取蜂蜜与装备，超时失落 15% 蜂蜜可 90 秒内跑尸捡魂）及 NG+ 传火周目！',
    '',
    '【常用桌面交互】',
    '- 左键点击飞行蜜蜂：正常抚摸掉蜂蜜；寒冷/冻成冰块时手动搓暖解冻！',
    '- 胶囊点击「🍬 蜜糖」或 Shift+左键蜂箱/花朵/形象：撒出源石蜜糖召唤周围蜜蜂过来聚餐！',
    '- 左键点击桌面形象（如 莫菲丝 / 黍 / 博士）：触发专属台词冒泡与祝福奖励；长按可拖拽位置。',
    '- 左键点击传火篝火：消耗蜂蜜添薪并补满原素蜜瓶；暗灵入侵时狂点暗灵即可弹反处决！',
    '- 左键单击谢拉格冰蜂巢：轻拍驱寒；双击任意桌面蜂箱直达 PRTS 4×3 编队棋盘。',
    '- 长按拖拽蜂箱 / 花朵 / 形象 / 篝火自由布局；托盘菜单可一键开启「鼠标穿透锁定」。',
    '',
    '【绿色便携存档与旧版无损继承】',
    '- 本目录内已附带 portable.flag，游戏存档会自动保存在同目录的 save\\save.json 中。',
    '- 如果此前玩过 v1.0.0 或 v2.0.0，只需把旧文件夹中的 save\\save.json 复制到本目录的 save\\ 文件夹中，',
    '  启动后会自动无损升级至最新存档，完整保留你的全部蜂蜜、蜂箱、蜜蜂、装备与科技进度！',
    '',
  ].join('\r\n');

  const bom = Buffer.from([0xef, 0xbb, 0xbf]);
  fs.writeFileSync(path.join(STAGE_DIR, '游玩说明.txt'), Buffer.concat([bom, Buffer.from(guide, 'utf8')]));
}

async function patchExeResources() {
  const exePath = path.join(STAGE_DIR, APP_EXE_NAME);
  await rcedit(exePath, {
    icon: ICO_PATH,
    'file-version': PKG.version,
    'product-version': PKG.version,
    'version-string': {
      ProductName: '罗德岛蜂群协议 · Arknights Bee Pet',
      FileDescription: `PRTS 罗德岛桌面蜂群协议 v${PKG.version} — 明日方舟卫戍协议×颂乐人偶×莫菲丝×传火受苦桌宠`,
      CompanyName: 'Rhodes Island Apiary Division',
      OriginalFilename: APP_EXE_NAME,
      InternalFilename: 'ArknightsBeePet',
      LegalCopyright: 'For Dr. Heshuang · Rhodes Island Apiary Protocol',
    },
  });
}

function createZipArchive() {
  if (fs.existsSync(ZIP_PATH)) {
    fs.rmSync(ZIP_PATH, { force: true });
  }
  const psScript = `
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory(
      '${STAGE_DIR.replace(/'/g, "''")}',
      '${ZIP_PATH.replace(/'/g, "''")}',
      [System.IO.Compression.CompressionLevel]::Optimal,
      $true
    )
  `;
  const res = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
    stdio: 'inherit',
  });
  if (res.status !== 0 || !fs.existsSync(ZIP_PATH)) {
    throw new Error(`Failed to create zip archive at ${ZIP_PATH}`);
  }
}

function getDirStats(dir) {
  let bytes = 0;
  let files = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = getDirStats(full);
      bytes += sub.bytes;
      files += sub.files;
    } else {
      bytes += fs.statSync(full).size;
      files += 1;
    }
  }
  return { bytes, files };
}

function formatMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function main() {
  const t0 = Date.now();
  console.log('[package] 1/6 Building production bundles...');
  runBuild();

  console.log('[package] 2/6 Generating crisp multi-size ICO from assets/sprites/app-icon.svg...');
  const icoInfo = generateIcoFromSvg(path.join(ROOT, 'assets', 'sprites', 'app-icon.svg'), ICO_PATH);
  console.log(`[package]     -> build/app-icon.ico (${icoInfo.sizes.join('/')}px, ${icoInfo.bytes} bytes)`);

  console.log('[package] 3/6 Copying local Electron x64 runtime (pruning extra locales & default_app)...');
  copyElectronRuntime();

  console.log('[package] 4/6 Copying runtime app files (dist/, renderer/, assets/, minimal package.json)...');
  copyRuntimeAppFiles();
  writePortableExtras();

  console.log('[package] 5/6 Stamping Swarm Bee icon & Windows metadata onto ArknightsBeePet.exe...');
  await patchExeResources();

  console.log(`[package] 6/6 Compressing release/${RELEASE_NAME}.zip...`);
  createZipArchive();

  const stageStats = getDirStats(STAGE_DIR);
  const zipSize = fs.statSync(ZIP_PATH).size;
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

  console.log('');
  console.log(`[package] DONE in ${elapsed}s`);
  console.log(`[package] Folder : ${STAGE_DIR} (${stageStats.files} files, ${formatMb(stageStats.bytes)})`);
  console.log(`[package] Zip    : ${ZIP_PATH} (${formatMb(zipSize)})`);
}

main().catch((err) => {
  console.error('[package] FAILED:', err);
  process.exit(1);
});
