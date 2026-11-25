const axios = require("axios");
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");
const os = require("os");

module.exports = {
  config: {
    name: "sticker",
    aliases: ["st"],
    version: "1.0",
    author: "Zynx",
    countDown: 5,
    role: 0,
    description: "Convert image to WebP",
    category: "media",
    guide: "{pn} (reply to image)"
  },

  onStart: async function ({ message, event }) {
    let attachment =
      event.messageReply?.attachments?.find(a => a.type === "photo") ||
      event.messageReply?.attachments?.find(a => a.type === "image") ||
      event.attachments?.find(a => a.type === "photo") ||
      event.attachments?.find(a => a.type === "image");

    if (!attachment) {
      return message.reply("🖼️ Reply to an image to convert it into WebP.");
    }

    const url = attachment.url;
    if (!url) return message.reply("❌ Image URL unavailable.");

    const input = path.join(os.tmpdir(), `st_in_${Date.now()}.jpg`);
    const output = path.join(os.tmpdir(), `st_out_${Date.now()}.webp`);

    try {
      const res = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 30000
      });

      fs.writeFileSync(input, res.data);

      await sharp(input)
        .resize(512, 512, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .webp({ quality: 80 })
        .toFile(output);

      await message.reply({
        body: "✨ WEBP CONVERTER\n👑 Zynx",
        attachment: fs.createReadStream(output)
      });

    } catch (e) {
      console.error(e);
      message.reply("❌ Image conversion failed.");
    } finally {
      for (const file of [input, output]) {
        try {
          if (fs.existsSync(file)) fs.unlinkSync(file);
        } catch (_) {}
      }
    }
  }
};
