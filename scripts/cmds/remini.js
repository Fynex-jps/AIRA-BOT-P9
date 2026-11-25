const { createCanvas, loadImage } = require("canvas");
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);
const cacheDir = path.join(__dirname, "cache");

async function hasFfmpeg() {
  try {
    await execFileAsync("ffmpeg", ["-version"], { timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

async function fetchImageBuffer(url) {
  const res = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 20000,
    maxContentLength: 25 * 1024 * 1024,
    headers: {
      "User-Agent": "Mozilla/5.0"
    }
  });
  if (!res.data || res.data.byteLength < 500) {
    throw new Error("Downloaded image data is empty or corrupted.");
  }
  return Buffer.from(res.data);
}

async function fetchAvatarBuffer(uid, api) {
  const graphUrl = `https://graph.facebook.com/${uid}/picture?width=1024&height=1024&access_token=6628568379%7Cc1e620fa708a1d5696fb991c1bde5662`;
  try {
    return await fetchImageBuffer(graphUrl);
  } catch {}

  if (api && typeof api.getUserInfo === "function") {
    const info = await api.getUserInfo(uid);
    const thumbUrl = info?.[uid]?.thumbSrc || info?.[uid]?.profileUrl;
    if (thumbUrl) {
      return await fetchImageBuffer(thumbUrl);
    }
  }

  throw new Error("Could not fetch user profile picture.");
}

async function resolveTargetSource(event, args, api) {
  // ১. রিপ্লাই করা মেসেজে ইমেজ অ্যাটাচমেন্ট থাকলে
  const replyAttachments = event.messageReply?.attachments || [];
  const imgAtt = replyAttachments.find(
    (att) => att.type === "photo" || att.type === "image" || /\.(jpe?g|png|webp)$/i.test(att.url || "")
  );
  if (imgAtt && imgAtt.url) {
    const buf = await fetchImageBuffer(imgAtt.url);
    return { buffer: buf, label: "Replied Image" };
  }

  // ২. আর্গুমেন্টে সরাসরি কোনো ইমেজ URL দেওয়া থাকলে
  const urlArg = args.find((a) => /^https?:\/\/.+/i.test(a));
  if (urlArg) {
    const buf = await fetchImageBuffer(urlArg);
    return { buffer: buf, label: "Image URL" };
  }

  // ৩. মেনশন করা ইউজার থাকলে তার প্রোফাইল ছবি
  const mentions = event.mentions ? Object.keys(event.mentions) : [];
  if (mentions.length > 0) {
    const uid = String(mentions[0]);
    const buf = await fetchAvatarBuffer(uid, api);
    return { buffer: buf, label: `Avatar (${uid})` };
  }

  // ৪. রিপ্লাই করা ইউজারের মেসেজ (যদি ছবির বদলে ইউজারের রিপ্লাই হয়)
  if (event.messageReply?.senderID) {
    const uid = String(event.messageReply.senderID);
    const buf = await fetchAvatarBuffer(uid, api);
    return { buffer: buf, label: `Avatar (${uid})` };
  }

  throw new Error("Reply to an image, mention a user, or provide an image URL.");
}

// Canvas Convolution Sharpen Fallback (যদি ffmpeg না থাকে)
async function enhanceWithCanvas(inputBuffer, outputPath, scaleFactor = 2) {
  const img = await loadImage(inputBuffer);
  const maxDim = 2048;
  let targetW = Math.round(img.width * scaleFactor);
  let targetH = Math.round(img.height * scaleFactor);

  if (targetW > maxDim || targetH > maxDim) {
    const ratio = Math.min(maxDim / targetW, maxDim / targetH);
    targetW = Math.round(targetW * ratio);
    targetH = Math.round(targetH * ratio);
  }

  const canvas = createCanvas(targetW, targetH);
  const ctx = canvas.getContext("2d");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // হালকা 3x3 Sharpen Kernel
  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  const src = imgData.data;
  const copy = new Uint8ClampedArray(src);

  const weights = [
    0, -0.6, 0,
    -0.6, 3.4, -0.6,
    0, -0.6, 0
  ];

  for (let y = 1; y < targetH - 1; y++) {
    for (let x = 1; x < targetW - 1; x++) {
      let r = 0, g = 0, b = 0;
      let idx = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const p = ((y + ky) * targetW + (x + kx)) * 4;
          const w = weights[idx++];
          r += copy[p] * w;
          g += copy[p + 1] * w;
          b += copy[p + 2] * w;
        }
      }
      const outIdx = (y * targetW + x) * 4;
      src[outIdx] = Math.min(255, Math.max(0, r));
      src[outIdx + 1] = Math.min(255, Math.max(0, g));
      src[outIdx + 2] = Math.min(255, Math.max(0, b));
    }
  }

  ctx.putImageData(imgData, 0, 0);
  await fs.outputFile(outputPath, canvas.toBuffer("image/png"));

  return {
    width: targetW,
    height: targetH,
    engine: "Canvas HD Upscale + Sharpen"
  };
}

// FFmpeg Lanczos 2x Upscale + Unsharp Mask + Clarity Enhance
async function enhanceWithFfmpeg(inputPath, outputPath, scaleFactor = 2) {
  // আউটপুট রেজোলিউশন সর্বোচ্চ 2048px-এর মধ্যে রাখা
  const vfFilter =
    `scale=iw*${scaleFactor}:ih*${scaleFactor}:flags=lanczos,` +
    `scale='min(2048,iw)':'min(2048,ih)':force_original_aspect_ratio=decrease:flags=lanczos,` +
    `unsharp=5:5:1.15:5:5:0.0,` +
    `eq=contrast=1.06:saturation=1.08:brightness=0.01`;

  await execFileAsync(
    "ffmpeg",
    ["-y", "-i", inputPath, "-vf", vfFilter, "-q:v", "2", outputPath],
    { timeout: 35000 }
  );

  const outImg = await loadImage(outputPath);
  return {
    width: outImg.width,
    height: outImg.height,
    engine: "FFmpeg Lanczos + Unsharp HD"
  };
}

module.exports = {
  config: {
    name: "remini",
    aliases: ["enhance", "hd", "upscale"],
    version: "1.0",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Enhance and upscale an image to sharper HD quality",
      bn: "ছবি এনহ্যান্স ও আপস্কেল করে আরও শার্প HD কোয়ালিটিতে রূপান্তর করে"
    },
    longDescription: {
      en: "Enhances clarity, sharpness, and resolution of a replied image, image URL, or user avatar",
      bn: "রিপ্লাই করা ছবি, ইমেজ লিংক বা প্রোফাইল ছবির শার্পনেস, ক্ল্যারিটি ও রেজোলিউশন বাড়ায়"
    },
    category: "media",
    guide: {
      en:
        "Reply to an image with {pn} — enhance the replied photo\n" +
        "{pn} @mention — enhance a user's profile picture\n" +
        "{pn} <image_url> — enhance an image from a direct URL",
      bn:
        "ছবির মেসেজে রিপ্লাই দিয়ে {pn} লিখুন\n" +
        "{pn} @মেনশন — ইউজারের প্রোফাইল ছবি এনহ্যান্স করুন\n" +
        "{pn} <image_url> — সরাসরি ইমেজ লিংক দিয়ে এনহ্যান্স করুন"
    }
  },

  onStart: async function ({ api, event, args, message }) {
    await fs.ensureDir(cacheDir);
    const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const inputPath = path.join(cacheDir, `remini_in_${stamp}.png`);
    const outputPath = path.join(cacheDir, `remini_out_${stamp}.png`);

    try {
      const source = await resolveTargetSource(event, args, api);
      await fs.outputFile(inputPath, source.buffer);

      const origImg = await loadImage(source.buffer);
      let resultInfo;

      if (await hasFfmpeg()) {
        resultInfo = await enhanceWithFfmpeg(inputPath, outputPath, 2);
      } else {
        resultInfo = await enhanceWithCanvas(source.buffer, outputPath, 2);
      }

      const sizeKB = ((await fs.stat(outputPath)).size / 1024).toFixed(1);

      await message.reply({
        body:
          `✨ 𝐑𝐄𝐌𝐈𝐍𝐈 𝐄𝐍𝐇𝐀𝐍𝐂𝐄𝐃\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `📐 Resolution : ${origImg.width}x${origImg.height} ➔ ${resultInfo.width}x${resultInfo.height}\n` +
          `⚙️ Engine     : ${resultInfo.engine}\n` +
          `📦 Size       : ${sizeKB} KB`,
        attachment: fs.createReadStream(outputPath)
      });
    } catch (err) {
      const reason = err?.message ? `: ${err.message}` : "";
      return message.reply(`Failed to enhance image${reason}.`);
    } finally {
      setTimeout(() => {
        fs.remove(inputPath).catch(() => {});
        fs.remove(outputPath).catch(() => {});
      }, 6000);
    }
  }
};
