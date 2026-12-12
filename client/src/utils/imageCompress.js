/**
 * 上传前图片压缩工具。
 *
 * 目的：把超过大小上限的图片在浏览器端缩小/降质后再上传，
 * 避免后端 multer 直接返回 "File too large"。
 *
 * 依赖浏览器环境（Image / canvas）。纯计算部分已抽出并导出，便于单测。
 */

// 后端上限 5MB，压缩目标留出余量
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const TARGET_BYTES = 4 * 1024 * 1024;
// 输出图片最长边
export const MAX_DIMENSION = 1920;

const SUPPORTED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp",
];

/**
 * 是否需要压缩：仅对受支持的图片、且超过目标体积时处理。
 * @param {{ size?: number, type?: string } | null} file
 * @param {number} targetBytes
 * @returns {boolean}
 */
export function shouldCompress(file, targetBytes = TARGET_BYTES) {
  if (!file) return false;
  if (!SUPPORTED_TYPES.includes(String(file.type || "").toLowerCase()))
    return false;
  return Number(file.size || 0) > targetBytes;
}

/**
 * 计算等比缩放后的尺寸（最长边不超过 maxDimension）。
 * @param {number} width
 * @param {number} height
 * @param {number} maxDimension
 * @returns {{ width: number, height: number }}
 */
export function fitDimensions(width, height, maxDimension = MAX_DIMENSION) {
  const w = Math.max(1, Math.round(Number(width) || 0));
  const h = Math.max(1, Math.round(Number(height) || 0));
  const longest = Math.max(w, h);
  if (longest <= maxDimension) return { width: w, height: h };
  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

/**
 * 下一轮压缩参数：先降质量，降到下限后缩小尺寸。
 * @param {{ quality: number, width: number, height: number, round: number }}
 * @returns {{ quality: number, width: number, height: number }}
 */
export function nextAttempt({ quality, width, height, round }) {
  const q = Math.max(0.4, Number((quality - 0.15).toFixed(2)));
  if (round < 3 || quality <= 0.4) {
    return { quality: q, width, height };
  }
  return {
    quality: q,
    width: Math.max(1, Math.round(width * 0.8)),
    height: Math.max(1, Math.round(height * 0.8)),
  };
}

/**
 * 压缩后的文件名：统一扩展名与 MIME 保持一致。
 * @param {string} name
 * @param {string} mime
 * @returns {string}
 */
export function compressedFilename(name, mime) {
  const base = String(name || "image")
    .replace(/\.[^./\\]+$/, "")
    .slice(0, 80);
  const ext = mime === "image/webp" ? ".webp" : ".jpg";
  return `${base || "image"}${ext}`;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== "function") return resolve(null);
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

function supportsWebp() {
  try {
    const c = document.createElement("canvas");
    return c.toDataURL("image/webp").startsWith("data:image/webp");
  } catch (_) {
    return false;
  }
}

/**
 * 压缩图片到目标体积以内。
 * 不需要压缩时原样返回；压缩失败也原样返回（由后端兜底校验）。
 * @param {File} file
 * @param {{ targetBytes?: number, maxDimension?: number, quality?: number }} options
 * @returns {Promise<{ file: File, compressed: boolean, originalSize: number, size: number }>}
 */
export async function compressImage(file, options = {}) {
  const {
    targetBytes = TARGET_BYTES,
    maxDimension = MAX_DIMENSION,
    quality: initialQuality = 0.85,
  } = options;

  const originalSize = Number(file?.size || 0);
  if (!shouldCompress(file, targetBytes)) {
    return { file, compressed: false, originalSize, size: originalSize };
  }

  try {
    const img = await loadImage(file);
    const fitted = fitDimensions(img.naturalWidth, img.naturalHeight, maxDimension);
    const mime = supportsWebp() ? "image/webp" : "image/jpeg";

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    let width = fitted.width;
    let height = fitted.height;
    let quality = initialQuality;
    let blob = null;

    for (let round = 0; round <= 6; round++) {
      canvas.width = width;
      canvas.height = height;
      // jpeg 无透明通道，先铺白底避免出现黑底
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      blob = await canvasToBlob(canvas, mime, quality);
      if (blob && blob.size <= targetBytes) break;

      const next = nextAttempt({ quality, width, height, round });
      // 尺寸不再变化且质量已到底 → 继续也没有意义
      if (
        next.quality === quality &&
        next.width === width &&
        next.height === height
      )
        break;
      quality = next.quality;
      width = next.width;
      height = next.height;
    }

    if (!blob || blob.size >= originalSize) {
      return { file, compressed: false, originalSize, size: originalSize };
    }

    const out = new File([blob], compressedFilename(file.name, mime), {
      type: mime,
      lastModified: Date.now(),
    });
    return { file: out, compressed: true, originalSize, size: out.size };
  } catch (_) {
    return { file, compressed: false, originalSize, size: originalSize };
  }
}

/**
 * 人类可读的大小，用于提示文案。
 * @param {number} bytes
 * @returns {string}
 */
export function formatSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}
