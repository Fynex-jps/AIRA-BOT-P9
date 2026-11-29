const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const API_URL = "https://only-tik.vercel.app/kshitiz";

module.exports = {
  config: {
    name: "uff",
    aliases: [],
    author: "ZYNX",
    version: "1.1",
    countDown: 5,
    role: 2,
    shortDescription: {
      en: "18+ tiktok video"
    },
    longDescription: {
      en: "Fetch and send a TikTok short video."
    },
    category: "18+",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ message }) {
    const cacheDir = path.join(__dirname, "cache");
    const tempVideoPath = path.join(cacheDir, `uff_${Date.now()}_${Math.floor(Math.random() * 1000)}.mp4`);

    try {
      await fs.ensureDir(cacheDir);

      const response = await axios.get(API_URL, { timeout: 20000 });
      const { videoUrl, likes } = response.data || {};

      if (!videoUrl) {
        return message.reply("❌ No video URL returned by the API.");
      }

      const videoResponse = await axios.get(videoUrl, {
        responseType: "stream",
        timeout: 30000
      });

      const writer = fs.createWriteStream(tempVideoPath);
      videoResponse.data.pipe(writer);

      await new Promise((resolve, reject) => {
        writer.on("finish", resolve);
        writer.on("error", reject);
        videoResponse.data.on("error", reject);
      });

      await message.reply({
        body: likes !== undefined ? `❤️ Likes: ${likes}` : "",
        attachment: fs.createReadStream(tempVideoPath)
      });
    } catch (error) {
      console.error("Error fetching video:", error.message || error);
      await message.reply("Sorry, an error occurred while processing your request.");
    } finally {
      try {
        if (await fs.pathExists(tempVideoPath)) {
          await fs.unlink(tempVideoPath);
        }
      } catch (_) {}
    }
  }
};
