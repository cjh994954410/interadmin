const fs = require("node:fs");
const path = require("node:path");

// 加载生产代码（模块内使用浏览器 API，但纯计算函数可在 node 中直接测试）
async function loadCompress() {
  const file = path.join(__dirname, "../../client/src/utils/imageCompress.js");
  const src = fs.readFileSync(file, "utf8");
  const url =
    "data:text/javascript;base64," + Buffer.from(src, "utf8").toString("base64");
  return import(url);
}

const MB = 1024 * 1024;

describe("上传前图片压缩 - 纯计算部分", () => {
  let shouldCompress;
  let fitDimensions;
  let nextAttempt;
  let compressedFilename;
  let formatSize;
  let TARGET_BYTES;

  beforeAll(async () => {
    ({ shouldCompress, fitDimensions, nextAttempt, compressedFilename, formatSize, TARGET_BYTES } =
      await loadCompress());
  });

  it("超过目标体积的受支持图片需要压缩", () => {
    expect(shouldCompress({ size: 6 * MB, type: "image/png" })).toBe(true);
    expect(shouldCompress({ size: 6 * MB, type: "image/jpeg" })).toBe(true);
    expect(shouldCompress({ size: 6 * MB, type: "image/webp" })).toBe(true);
  });

  it("未超过目标体积的图片不压缩", () => {
    expect(shouldCompress({ size: 1 * MB, type: "image/png" })).toBe(false);
    expect(shouldCompress({ size: TARGET_BYTES, type: "image/png" })).toBe(false);
  });

  it("非图片或不支持的类型不处理", () => {
    expect(shouldCompress({ size: 9 * MB, type: "application/pdf" })).toBe(false);
    expect(shouldCompress({ size: 9 * MB, type: "image/svg+xml" })).toBe(false);
    expect(shouldCompress(null)).toBe(false);
    expect(shouldCompress({ size: 9 * MB, type: "" })).toBe(false);
  });

  it("等比缩放到最长边上限", () => {
    expect(fitDimensions(4000, 3000, 1920)).toEqual({ width: 1920, height: 1440 });
    expect(fitDimensions(3000, 4000, 1920)).toEqual({ width: 1440, height: 1920 });
    expect(fitDimensions(800, 600, 1920)).toEqual({ width: 800, height: 600 });
  });

  it("缩放后不会出现 0 像素", () => {
    expect(fitDimensions(1, 10000, 1920).width).toBe(1);
    expect(fitDimensions(1, 10000, 1920).height).toBe(1920);
  });

  it("降质量的下一轮参数正确（前期只降质量）", () => {
    const next = nextAttempt({ quality: 0.85, width: 1920, height: 1080, round: 0 });
    expect(next.quality).toBeCloseTo(0.7, 5);
    expect(next.width).toBe(1920);
  });

  it("质量为 0.4 时不再继续降低", () => {
    const next = nextAttempt({ quality: 0.4, width: 1920, height: 1080, round: 2 });
    expect(next.quality).toBe(0.4);
  });

  it("后期同时缩小尺寸", () => {
    const next = nextAttempt({ quality: 0.7, width: 1000, height: 500, round: 3 });
    expect(next.width).toBe(800);
    expect(next.height).toBe(400);
  });

  it("压缩后文件名扩展名与输出 MIME 一致", () => {
    expect(compressedFilename("照片.PNG", "image/webp")).toBe("照片.webp");
    expect(compressedFilename("a.b.jpg", "image/jpeg")).toBe("a.b.jpg");
    expect(compressedFilename("noext", "image/jpeg")).toBe("noext.jpg");
    expect(compressedFilename("", "image/jpeg")).toBe("image.jpg");
  });

  it("体积格式化", () => {
    expect(formatSize(512)).toBe("512 B");
    expect(formatSize(2048)).toBe("2.0 KB");
    expect(formatSize(5 * MB)).toBe("5.00 MB");
    expect(formatSize(0)).toBe("0 B");
  });
});
