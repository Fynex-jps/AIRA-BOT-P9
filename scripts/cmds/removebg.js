const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFile } = require("child_process");

module.exports = {
  config: {
    name: "removebg",
    aliases: ["rbg", "nobg"],
    version: "1.0",
    author: "Zynx",
    countDown: 10,
    role: 0,
    description: "Remove image background locally",
    category: "media",
    guide: "{pn} (reply to image)"
  },

  onStart: async function ({ message, event }) {
    const attachment =
      event.messageReply?.attachments?.find(a =>
        ["photo", "image"].includes(a.type)
      ) ||
      event.attachments?.find(a =>
        ["photo", "image"].includes(a.type)
      );

    if (!attachment)
      return message.reply("🖼️ Reply to an image first.");

    if (!attachment.url)
      return message.reply("❌ Image URL unavailable.");

    const input = path.join(os.tmpdir(), `rbg_in_${Date.now()}.jpg`);
    const output = path.join(os.tmpdir(), `rbg_out_${Date.now()}.png`);

    try {
      const res = await axios.get(attachment.url, {
        responseType: "arraybuffer",
        timeout: 30000
      });

      fs.writeFileSync(input, res.data);

      await new Promise((resolve, reject) => {
        execFile(
          "python",
          ["-m", "rembg", "i", input, output],
          { timeout: 120000 },
          (err) => err ? reject(err) : resolve()
        );
      });

      if (!fs.existsSync(output))
        throw new Error("Output image missing");

      await message.reply({
        body: "✨ BACKGROUND REMOVED\n👑 Zynx",
        attachment: fs.createReadStream(output)
      });

    } catch (err) {
      console.error(err);
      message.reply(
        "❌ Background removal failed.\n" +
        "Check Python, rembg installation and server memory."
      );
    } finally {
      for (const file of [input, output]) {
        try {
          if (fs.existsSync(file)) fs.unlinkSync(file);
        } catch (_) {}
      }
    }
  }
};
