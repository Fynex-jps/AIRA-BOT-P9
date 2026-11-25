const fs = require("fs-extra");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

const MAX_SEND_BYTES = 25 * 1024 * 1024; // 25 MB strict limit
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

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "Unknown";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}h ${mins}m ${secs}s`;
  }
  return `${mins}m ${secs}s`;
}

async function resolveFullVideoTarget(queryOrUrl) {
  const trimmed = queryOrUrl.trim();
  if (isYouTubeUrl(trimmed)) {
    return {
      url: trimmed,
      title: "YouTube Full Video",
      durationSec: null,
      uploader: null
    };
  }

  const hasYtDlp = await hasBinary("yt-dlp");
  if (!hasYtDlp) {
    throw new Error("`yt-dlp` is not installed on the server.");
  }

  const { stdout } = await execFileAsync(
    "yt-dlp",
    [
      "--dump-json",
      "--no-playlist",
      "--no-warnings",
      `ytsearch3:${trimmed}`
    ],
    { timeout: 25000, maxBuffer: 15 * 1024 * 1024 }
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

  const fullPick =
    entries.find((e) => typeof e.duration === "number" && e.duration > 60) || entries[0];

  const videoUrl =
    fullPick.webpage_url ||
    (fullPick.id ? `https://www.youtube.com/watch?v=${fullPick.id}` : fullPick.url);

  return {
    url: videoUrl,
    title: fullPick.title || trimmed,
    durationSec: fullPick.duration || null,
    uploader: fullPick.uploader || fullPick.channel || null
  };
}

async function runYtDlpDownload(videoUrl, outBasePath, formatSelector) {
  const args = [
    "--no-playlist",
    "--no-warnings",
    "--max-filesize",
    "25M",
    "-f",
    formatSelector,
    "--merge-output-format",
    "mp4",
    "-o",
    `${outBasePath}.%(ext)s`,
    videoUrl
  ];

  await execFileAsync("yt-dlp", args, { timeout: 180000 });

  const files = await fs.readdir(path.dirname(outBasePath));
  const baseName = path.basename(outBasePath);
  const matched = files.find((f) => f.startsWith(baseName + ".") && !f.endsWith(".part"));

  if (!matched) return null;

  const fullPath = path.join(path.dirname(outBasePath), matched);
  const stat = await fs.stat(fullPath);

  if (stat.size > MAX_SEND_BYTES) {
    await fs.remove(fullPath).catch(() => {});
    return null;
  }

  return {
    filePath: fullPath,
    sizeBytes: stat.size,
    sizeMB: (stat.size / 1024 / 1024).toFixed(2)
  };
}

async function downloadFullVideoUnder25MB(videoUrl, outBasePath) {
  const hasYtDlp = await hasBinary("yt-dlp");
  if (!hasYtDlp) {
    throw new Error("`yt-dlp` is not available on this environment.");
  }

  // ১. প্রথমে ২৫ MB-এর নিচে সর্বোচ্চ কোয়ালিটির MP4 ফরম্যাট খোঁজা
  const primarySelector =
    `bestvideo[ext=mp4][filesize<${MAX_SEND_BYTES}]+bestaudio[ext=m4a]/` +
    `best[ext=mp4][filesize<${MAX_SEND_BYTES}]/` +
    `best[ext=mp4][filesize_approx<${MAX_SEND_BYTES}]/` +
    `best[filesize<${MAX_SEND_BYTES}]`;

  const primaryResult = await runYtDlpDownload(videoUrl, outBasePath, primarySelector);
  if (primaryResult) {
    return { ...primaryResult, qualityNote: "Best Under 25MB" };
  }

  // ২. ব্যাকআপ হিসেবে লোয়ার রেজোলিউশন MP4 দিয়ে ২৫ MB-এর ভেতর আনার চেষ্টা
  const fallbackSelector = "worst[ext=mp4]/worst";
  const fallbackResult = await runYtDlpDownload(videoUrl, outBasePath, fallbackSelector);
  if (fallbackResult) {
    return { ...fallbackResult, qualityNote: "Compact MP4" };
  }

  throw new Error("Full video exceeds the 25MB limit even at lower quality.");
}

module.exports = {
  config: {
    name: "ytv-f",
    aliases: ["ytfull", "ytvf", "fullvideo"],
    version: "1.1",
    author: "ZYNX",
    countDown: 8,
    role: 0,
    shortDescription: {
      en: "Download a full YouTube video strictly under 25MB",
      bn: "কিওয়ার্ড বা লিংক দিয়ে ২৫ MB-এর নিচে YouTube-এর ফুল ভিডিও ডাউনলোড করে"
    },
    longDescription: {
      en: "Searches or resolves a YouTube URL and downloads the full video strictly under 25MB in MP4 format",
      bn: "YouTube থেকে কিওয়ার্ড বা লিংক অনুযায়ী ২৫ MB-এর ভেতরে ফুল ভিডিও MP4 ফরম্যাটে ডাউনলোড করে পাঠায়"
    },
    category: "media",
    guide: {
      en:
        "{pn} <keyword> — search & download a full YouTube video under 25MB\n" +
        "{pn} <youtube_url> — download full video under 25MB from a link",
      bn:
        "{pn} <কিওয়ার্ড> — ২৫ MB-এর নিচে ফুল ভিডিও খুঁজে ডাউনলোড করুন\n" +
        "{pn} <youtube_লিংক> — নির্দিষ্ট লিংক থেকে ২৫ MB-এর নিচে ফুল ভিডিও ডাউনলোড করুন"
    }
  },

  onStart: async function ({ args, message }) {
    const query = args.join(" ").trim();
    if (!query) {
      return message.reply("Please provide a search keyword or YouTube URL. Example: ytv-f goku ultra instinct");
    }

    await fs.ensureDir(cacheDir);
    const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const outBase = path.join(cacheDir, `ytvf_${stamp}`);
    let downloadedFile = null;

    try {
      const target = await resolveFullVideoTarget(query);
      const result = await downloadFullVideoUnder25MB(target.url, outBase);
      downloadedFile = result.filePath;

      const durationStr = formatDuration(target.durationSec);
      const channelStr = target.uploader ? `\n📺 Channel : ${target.uploader}` : "";

      await message.reply({
        body:
          `🎬 ${target.title}${channelStr}\n` +
          `⏱️ Duration: ${durationStr}\n` +
          `📦 Size    : ${result.sizeMB} MB (${result.qualityNote})`,
        attachment: fs.createReadStream(downloadedFile)
      });
    } catch (err) {
      const reason = err?.message ? `: ${err.message}` : "";
      return message.reply(`Failed to download full YouTube video under 25MB${reason}.`);
    } finally {
      if (downloadedFile) {
        setTimeout(() => {
          fs.remove(downloadedFile).catch(() => {});
        }, 8000);
      }
    }
  }
};
