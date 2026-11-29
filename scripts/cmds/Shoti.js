const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const API_LIST_URL = "https://raw.githubusercontent.com/shaonproject/Shaon/main/api.json";

module.exports = {
  config: {
    name: "shoti",
    version: "1.0.3",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Send a random shoti video"
    },
    longDescription: {
      en: "Fetch and send a random TikTok short (shoti) video with details."
    },
    category: "media",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ message }) {
    const cacheDir = path.join(__dirname, "cache");
    const filePath = path.join(cacheDir, `shoti_${Date.now()}_${Math.floor(Math.random() * 1000)}.mp4`);

    try {
      await fs.ensureDir(cacheDir);

      const apisRes = await axios.get(API_LIST_URL, { timeout: 15000 });
      const baseUrl = apisRes.data?.alldl;
      if (!baseUrl) {
        return message.reply("❌ Could not retrieve the base API endpoint.");
      }

      const shotiRes = await axios.get(`${baseUrl.replace(/\/+$/, "")}/api/shoti`, { timeout: 20000 });
      let data = shotiRes.data?.data || shotiRes.data;

      if (Array.isArray(data)) {
        if (data.length === 0) {
          return message.reply("❌ No shoti videos were found.");
        }
        data = data[Math.floor(Math.random() * data.length)];
      }

      const videoUrl = data?.shotiurl || data?.url || data?.videoUrl || data?.play;
      if (!videoUrl) {
        return message.reply("❌ The API did not return a valid video URL.");
      }

      const caption =
        `🎬 𝗧𝗶𝘁𝗹𝗲: ${data.title || "N/A"}\n` +
        `👤 𝗨𝘀𝗲𝗿: @${data.username || "N/A"}\n` +
        `📛 𝗡𝗶𝗰𝗸𝗻𝗮𝗺𝗲: ${data.nickname || "N/A"}\n` +
        `🌍 𝗥𝗲𝗴𝗶𝗼𝗻: ${data.region || "N/A"}\n` +
        `⏱️ 𝗗𝘂𝗿𝗮𝘁𝗶𝗼𝗻: ${data.duration || "N/A"} sec\n` +
        `👑 𝗢𝗽𝗲𝗿𝗮𝘁𝗼𝗿: ${data.operator || "N/A"}`;

      const videoRes = await axios.get(videoUrl, {
        responseType: "stream",
        timeout: 30000
      });

      const writer = fs.createWriteStream(filePath);
      videoRes.data.pipe(writer);

      await new Promise((resolve, reject) => {
        writer.on("finish", resolve);
        writer.on("error", reject);
        videoRes.data.on("error", reject);
      });

      await message.reply({
        body: caption,
        attachment: fs.createReadStream(filePath)
      });
    } catch (err) {
      console.error("Shoti command error:", err.message || err);
      await message.reply("❌ Failed to fetch or send the shoti video. Please try again later.");
    } finally {
      try {
        if (await fs.pathExists(filePath)) {
          await fs.unlink(filePath);
        }
      } catch (_) {}
    }
  }
};
