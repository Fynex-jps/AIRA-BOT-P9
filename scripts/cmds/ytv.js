const fs = require("fs-extra");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB limit
const cacheDir = path.join(__dirname, "cache");

async function hasBinary(cmd) {
  try {
    await execFileAsync(cmd, ["--version"], { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

function isYouTubeUrl(input) {
  return /^(https?:\/\/)?(www\.)?(m\.)?(youtube\.com\/(watch\?v=|shorts\/|live\/)|youtu\.be\/)[\w-]+/i.test(
    input.trim()
  );
}

async function searchOrResolveTarget(queryOrUrl) {
  const trimmed = queryOrUrl.trim();
  if (isYouTubeUrl(trimmed)) {
    return {
      url: trimmed,
      title: "YouTube Video",
      durationSec: null
    };
  }

  const hasYtDlp = await hasBinary("yt-dlp");
  if (!hasYtDlp) {
    throw new Error("`yt-dlp` is not installed on the server for YouTube search/download.");
  }

  // প্রথম ৫টা রেজাল্ট থেকে শর্ট/হালকা ভিডিও (<= 180s) আগে খুঁজবে
  const { stdout } = await execFileAsync(
    "yt-dlp",
    [
      "--dump-json",
      "--no-playlist",
      "--no-warnings",
      `ytsearch5:${trimmed}`
    ],
    { timeout: 25000, maxBuffer: 10 * 1024 * 1024 }
  );

  const entries = stdout
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter((item) => item && (item.webpage_url || item.url || item.id));

  if (!entries.length) {
    throw new Error("No matching YouTube video found.");
  }

  // শর্ট/কুইক ভিডিও (3 মিনিটের কম) থাকলে সেটিকে অগ্রাধিকার দেওয়া
  const shortPick =
    entries.find((e) => typeof e.duration === "number" && e.duration > 0 && e.duration <= 180) ||
    entries[0];

  const videoUrl =
    shortPick.webpage_url ||
    (shortPick.id ? `https://www.youtube.com/watch?v=${shortPick.id}` : shortPick.url);

  return {
    url: videoUrl,
    title: shortPick.title || trimmed,
    durationSec: shortPick.duration || null
  };
}

async function downloadUnder25MB(videoUrl, outBasePath) {
  const hasYtDlp = await hasBinary("yt-dlp");
  if (!hasYtDlp) {
    throw new Error("`yt-dlp` is not available on this environment.");
  }

  // ২৫ MB-এর নিচের MP4 ফরম্যাট বেছে ডাউনলোড করা
  const formatSelector =
    `best[ext=mp4][filesize<${MAX_BYTES}]/` +
    `best[ext=mp4][filesize_approx<${MAX_BYTES}]/` +
    `best[filesize<${MAX_BYTES}]/` +
    `worst[ext=mp4]/worst`;

  const outputTemplate = `${outBasePath}.%(ext)s`;

  await execFileAsync(
    "yt-dlp",
    [
      "--no-playlist",
      "--no-warnings",
      "--max-filesize",
      "25M",
      "-f",
      formatSelector,
      "--merge-output-format",
      "mp4",
      "-o",
      outputTemplate,
      videoUrl
    ],
    { timeout: 60000 }
  );

  const files = await fs.readdir(path.dirname(outBasePath));
  const baseName = path.basename(outBasePath);
  const matched = files.find((f) => f.startsWith(baseName + ".") && !f.endsWith(".part"));

  if (!matched) {
    throw new Error("Video exceeded 25MB limit or could not be saved.");
  }

  const finalPath = path.join(path.dirname(outBasePath), matched);
  const stat = await fs.stat(finalPath);

  if (stat.size > MAX_BYTES) {
    await fs.remove(finalPath).catch(() => {});
    throw new Error(`Downloaded file size (${(stat.size / 1024 / 1024).toFixed(2)} MB) exceeds the 25MB limit.`);
  }

  return {
    filePath: finalPath,
    sizeMB: (stat.size / 1024 / 1024).toFixed(2)
  };
}

module.exports = {
  config: {
    name: "ytv",
    aliases: ["ytvideo", "ytshort", "ytdl"],
    version: "1.0",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Download a YouTube video under 25MB by keyword or link",
      bn: "কিওয়ার্ড বা লিংক দিয়ে ২৫ MB-এর নিচে YouTube ভিডিও ডাউনলোড করে"
    },
    longDescription: {
      en: "Searches or resolves a YouTube video/short and downloads a file strictly under 25MB",
      bn: "YouTube থেকে ভিডিও/শর্টস খুঁজে বা লিংক নিয়ে ২৫ MB-এর ভেতরে ফাইল ডাউনলোড করে পাঠায়"
    },
    category: "media",
    guide: {
      en:
        "{pn} <keyword> — search & download a short video under 25MB (e.g. {pn} goku)\n" +
        "{pn} <youtube_url> — download from a specific YouTube link",
      bn:
        "{pn} <কিওয়ার্ড> — ২৫ MB-এর নিচে ভিডিও খুঁজে ডাউনলোড করুন (যেমন: {pn} goku)\n" +
        "{pn} <youtube_লিংক> — নির্দিষ্ট লিংক থেকে ডাউনলোড করুন"
    }
  },

  onStart: async function ({ args, message }) {
    const query = args.join(" ").trim();
    if (!query) {
      return message.reply("Please provide a search keyword or YouTube link. Example: ytv goku");
    }

    await fs.ensureDir(cacheDir);
    const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const outBase = path.join(cacheDir, `ytv_${stamp}`);
    let downloadedFile = null;

    try {
      const target = await searchOrResolveTarget(query);
      const result = await downloadUnder25MB(target.url, outBase);
      downloadedFile = result.filePath;

      const durationText = target.durationSec ? ` (${target.durationSec}s)` : "";
      await message.reply({
        body: `🎬 ${target.title}${durationText}\n📦 Size: ${result.sizeMB} MB`,
        attachment: fs.createReadStream(downloadedFile)
      });
    } catch (err) {
      const reason = err?.message ? `: ${err.message}` : "";
      return message.reply(`Failed to download YouTube video under 25MB${reason}.`);
    } finally {
      if (downloadedFile) {
        setTimeout(() => {
          fs.remove(downloadedFile).catch(() => {});
        }, 5000);
      }
    }
  }
};
