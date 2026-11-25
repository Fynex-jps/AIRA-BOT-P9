const axios = require("axios");

module.exports = {
  config: {
    name: "4k",
    version: "2.0",
    author: "Zynx",
    countDown: 10,
    role: 0,
    category: "AI",
    description: "Enhance or restore image quality using AI.",
    guide: {
      en: "{pn} [url] or reply with image"
    }
  },

  onStart: async function ({ message, event, args }) {
    let imgUrl;

    if (event.messageReply?.attachments?.[0]?.type === "photo") {
      imgUrl = event.messageReply.attachments[0].url;
    } else if (args[0]) {
      imgUrl = args.join(" ").trim();
    }

    if (!imgUrl) {
      return message.reply(
        "🖼️ Reply to an image or provide an image URL."
      );
    }

    if (!/^https?:\/\/\S+$/i.test(imgUrl)) {
      return message.reply("❌ Invalid image URL.");
    }

    const startTime = Date.now();
    let waitMsg;

    try {
      waitMsg = await message.reply(
        "⏳ | 𝐙𝐘𝐍𝐗 𝐈𝐌𝐀𝐆𝐄 𝐄𝐍𝐇𝐀𝐍𝐂𝐄𝐑\n\nProcessing your image..."
      );

      message.reaction("⏳", event.messageID);

      // Configure a compatible image-enhancement API here.
      const API_URL = "https://imageupscaler.tools/api/v1/upscale";

      const response = await axios.get(API_URL, {
        params: { url: imgUrl },
        responseType: "stream",
        timeout: 120000
      });

      if (waitMsg?.messageID) {
        message.unsend(waitMsg.messageID);
      }

      const processTime = (
        (Date.now() - startTime) / 1000
      ).toFixed(2);

      message.reaction("✅", event.messageID);

      return message.reply({
        body:
          `╭━━━━━━━━━━━━━━╮\n` +
          `   𝐙𝐘𝐍𝐗 𝐇𝐃 𝐄𝐍𝐇𝐀𝐍𝐂𝐄\n` +
          `╰━━━━━━━━━━━━━━╯\n\n` +
          `✅ Image processed successfully\n` +
          `⏱️ Time: ${processTime}s\n` +
          `✦ Author: Zynx`,
        attachment: response.data
      });

    } catch (error) {
      if (waitMsg?.messageID) {
        message.unsend(waitMsg.messageID);
      }

      message.reaction("❌", event.messageID);

      return message.reply(
        "❌ | Image enhancement failed.\n" +
        "The API may be unavailable or the image is unsupported."
      );
    }
  }
};
