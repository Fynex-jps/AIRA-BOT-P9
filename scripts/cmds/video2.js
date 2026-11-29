const axios = require("axios");
const yts = require("yt-search");

const BASE_API_CONFIG_URL =
  "https://raw.githubusercontent.com/Mostakim0978/D1PT0/refs/heads/main/baseApiUrl.json";

async function resolveDiptoApi() {
  if (global.apis?.diptoApi) {
    return global.apis.diptoApi;
  }
  const res = await axios.get(BASE_API_CONFIG_URL, { timeout: 15000 });
  const apiUrl = res.data?.api;
  if (!apiUrl) {
    throw new Error("Could not resolve base API URL.");
  }
  global.apis = {
    ...global.apis,
    diptoApi: apiUrl.replace(/\/+$/, "")
  };
  return global.apis.diptoApi;
}

async function getStreamFromURL(url, pathName) {
  const response = await axios.get(url, {
    responseType: "stream",
    timeout: 30000
  });
  response.data.path = pathName;
  return response.data;
}

global.utils = {
  ...global.utils,
  getStreamFromURL: global.utils?.getStreamFromURL || getStreamFromURL
};

function getVideoID(url) {
  if (!url) return null;
  const regex =
    /^(?:https?:\/\/)?(?:m\.|www\.)?(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})(?:\S+)?$/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

const config = {
  name: "video2",
  author: "ZYNX",
  version: "1.0.1",
  role: 0,
  countDown: 5,
  shortDescription: {
    en: "Search or download YouTube video"
  },
  longDescription: {
    en: "Search YouTube by keyword or provide a YouTube link to download video."
  },
  category: "media",
  guide: {
    en: "{pn} <song name or YouTube URL>"
  }
};

async function onStart({ api, args, event, message }) {
  let waitMsg = null;

  try {
    if (!args || args.length === 0) {
      return message.reply("❌ Please enter a song name or YouTube URL.");
    }

    let videoID = null;
    const firstArg = args[0];

    if (firstArg.includes("youtube.com") || firstArg.includes("youtu.be")) {
      videoID = getVideoID(firstArg);
      if (!videoID) {
        return message.reply("❌ Invalid YouTube URL.");
      }
    } else {
      const songName = args.join(" ").trim();
      waitMsg = await message.reply(`🔍 Searching video "${songName}"...`);

      const searchResult = await yts(songName);
      const videos = Array.isArray(searchResult?.videos)
        ? searchResult.videos.slice(0, 20)
        : [];

      if (videos.length === 0) {
        if (waitMsg?.messageID) {
          api.unsendMessage(waitMsg.messageID, () => {});
        }
        return message.reply("❌ No videos found for your query.");
      }

      const videoData = videos[Math.floor(Math.random() * videos.length)];
      videoID = videoData.videoId;
    }

    const diptoApi = await resolveDiptoApi();
    const dlRes = await axios.get(
      `${diptoApi}/ytDl3?link=${encodeURIComponent(videoID)}&format=mp4`,
      { timeout: 25000 }
    );

    const { title, quality, downloadLink } = dlRes.data || {};
    if (!downloadLink) {
      if (waitMsg?.messageID) {
        api.unsendMessage(waitMsg.messageID, () => {});
      }
      return message.reply("❌ Could not get a valid download link.");
    }

    if (waitMsg?.messageID) {
      api.unsendMessage(waitMsg.messageID, () => {});
      waitMsg = null;
    }

    let shortenedLink = downloadLink;
    try {
      const tinyRes = await axios.get(
        `https://tinyurl.com/api-create.php?url=${encodeURIComponent(downloadLink)}`,
        { timeout: 10000 }
      );
      if (typeof tinyRes.data === "string" && tinyRes.data.startsWith("http")) {
        shortenedLink = tinyRes.data.trim();
      }
    } catch (_) {}

    const safeTitle = (title || "video").replace(/[\\/:*?"<>|]/g, "_");
    const stream = await global.utils.getStreamFromURL(
      downloadLink,
      `${safeTitle}.mp4`
    );

    await message.reply({
      body: `🔖 - 𝚃𝚒𝚝𝚕𝚎: ${title || "Unknown"}\n✨ - 𝚀𝚞𝚊𝚕𝚒𝚝𝚢: ${quality || "N/A"}\n\n📥 - 𝙳𝚘𝚠𝚗𝚕𝚘𝚊𝚍 𝙻𝚒𝚗𝚔: ${shortenedLink}`,
      attachment: stream
    });
  } catch (e) {
    if (waitMsg?.messageID) {
      try {
        api.unsendMessage(waitMsg.messageID, () => {});
      } catch (_) {}
    }
    console.error("video2 error:", e.message || e);
    await message.reply(e.message || "❌ An error occurred.");
  }
}

module.exports = {
  config,
  onStart,
  run: onStart
};
