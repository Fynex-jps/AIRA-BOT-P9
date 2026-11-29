const axios = require("axios");

const API_BASE = "https://aminul-rest-api-three.vercel.app/quran/surah";

module.exports = {
  config: {
    name: "surah",
    aliases: ["quran", "sura"],
    version: "4.1",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Get Surah info + audio"
    },
    longDescription: {
      en: "Fetch Surah information with translation and recitation audio."
    },
    category: "religion",
    guide: {
      en: "{pn} <surah_number>\nExample: {pn} 103"
    }
  },

  onStart: async function ({ message, args, prefix }) {
    try {
      const rawNum = args[0];
      const surahNumber = Number(rawNum);

      if (!rawNum || !Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
        return message.reply(
          `📖 | Please provide a valid surah number (1-114).\nExample: ${prefix}surah 103`
        );
      }

      const apiURL = `${API_BASE}?number=${surahNumber}`;
      const res = await axios.get(apiURL, { timeout: 20000 });

      if (!res.data?.status || !res.data?.data) {
        return message.reply("⚠️ | Failed to fetch Surah data.");
      }

      const data = res.data.data;
      const surah = data.surah || {};
      const firstAyah = data.firstAyah || {};

      const reply =
        `📖 | ${surah.name || "Unknown"} (${surah.arabicName || ""})\n\n` +
        `🔢 Number: ${surah.number ?? surahNumber}\n` +
        `📜 Total Ayahs: ${surah.totalAyahs ?? "N/A"}\n` +
        `📌 Revelation: ${surah.revelationType || "N/A"}\n\n` +
        `🕌 First Ayah (Arabic):\n${firstAyah.arabic || "N/A"}\n\n` +
        `🌍 First Ayah (English):\n${firstAyah.english || "N/A"}\n\n` +
        `⚡ Powered by ZYNX`;

      await message.reply(reply);

      if (data.audio) {
        try {
          const audioStream = await global.utils.getStreamFromURL(
            data.audio,
            `surah_${surahNumber}.mp3`
          );
          await message.reply({
            attachment: audioStream
          });
        } catch (audioErr) {
          console.error("Surah audio stream error:", audioErr.message || audioErr);
          await message.reply("⚠️ | Surah info sent, but audio recitation could not be loaded.");
        }
      }
    } catch (err) {
      console.error("Surah command error:", err.message || err);
      return message.reply("⚠️ | Server error. Try again later.");
    }
  }
};
