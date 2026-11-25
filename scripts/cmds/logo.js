const { createCanvas } = require("canvas");

module.exports = {
  config: {
    name: "logo",
    aliases: ["textlogo", "logomaker"],
    version: "1.0.0",
    author: "Zynx",
    role: 0,
    countDown: 5,
    category: "image",
    description: "Create high quality text logo",
    guide: "{pn} <text>"
  },

  onStart: async function ({ message, args }) {
    try {
      const text = args.join(" ").trim();

      if (!text)
        return message.reply("⚠️ Usage: logo <your text>");

      if (text.length > 30)
        return message.reply("⚠️ Maximum 30 characters.");

      const canvas = createCanvas(1200, 500);
      const ctx = canvas.getContext("2d");

      // Background
      const bg = ctx.createLinearGradient(0, 0, 1200, 500);
      bg.addColorStop(0, "#080012");
      bg.addColorStop(0.5, "#15002e");
      bg.addColorStop(1, "#050510");

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1200, 500);

      // Glow
      ctx.shadowColor = "#b000ff";
      ctx.shadowBlur = 50;

      // Border
      ctx.strokeStyle = "#a855f7";
      ctx.lineWidth = 4;
      ctx.strokeRect(25, 25, 1150, 450);

      // Main text
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      let fontSize = 120;
      ctx.font = `bold ${fontSize}px Sans`;

      while (ctx.measureText(text).width > 1000 && fontSize > 30) {
        fontSize -= 5;
        ctx.font = `bold ${fontSize}px Sans`;
      }

      const gradient = ctx.createLinearGradient(200, 200, 1000, 300);
      gradient.addColorStop(0, "#ffffff");
      gradient.addColorStop(0.5, "#d8b4fe");
      gradient.addColorStop(1, "#9333ea");

      ctx.fillStyle = gradient;
      ctx.shadowColor = "#a855f7";
      ctx.shadowBlur = 35;

      ctx.fillText(text, 600, 240);

      // Text outline
      ctx.strokeStyle = "#6b21a8";
      ctx.lineWidth = 3;
      ctx.strokeText(text, 600, 240);

      // Subtitle
      ctx.shadowBlur = 10;
      ctx.shadowColor = "#9333ea";
      ctx.fillStyle = "#c084fc";
      ctx.font = "bold 34px Sans";
      ctx.fillText("POWERED BY ZYNX", 600, 390);

      // Footer
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffff";
      ctx.font = "24px Sans";
      ctx.fillText("PREMIUM TEXT LOGO", 600, 440);

      const buffer = canvas.toBuffer("image/png");

      return message.reply({
        body: `✨ LOGO CREATED\n👑 Creator: Zynx`,
        attachment: buffer
      });

    } catch (err) {
      console.error(err);
      return message.reply("❌ Logo creation failed.");
    }
  }
};
