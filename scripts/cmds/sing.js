const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const yts = require("yt-search");
const ytdl = require("ytdl-core");
const { createCanvas, loadImage, registerFont } = require("canvas");

module.exports = {
  config: {
    name: "sing",
    aliases: ["song", "music", "play"],
    version: "2.0",
    author: "ZYNX",
    countDown: 10,
    role: 0,
    shortDescription: "Search song & play voice",
    longDescription: "Song search kore canvas card e 10 ta list dibe, select korle voice pathabe",
    category: "music",
    guide: "{pn} <song name>\nExample: {pn} tum se hi"
  },

  onStart: async function ({ api, event, args, message }) {
    if (!args.length) return message.reply("🎵 Song er nam dao!\nExample: !sing tum se hi");

    const query = args.join(" ");
    const searchMsg = await message.reply(`🔍 Searching: ${query}...`);

    try {
      const search = await yts(query);
      const results = search.videos.slice(0, 10);
      if (!results.length) return message.reply("❌ Song pawa jay nai!");

      // ===== CANVAS PREMIUM CARD =====
      const width = 800, height = 1050;
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext("2d");

      // Background - Premium Dark
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#0f0f1e");
      grad.addColorStop(1, "#1a0b2e");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Top Border Glow
      ctx.fillStyle = "#a855f7";
      ctx.fillRect(0, 0, width, 6);

      // Title
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 42px Arial";
      ctx.fillText("🤖 ZYNX AI MUSIC", 30, 65);
      ctx.fillStyle = "#a855f7";
      ctx.font = "24px Arial";
      ctx.fillText(`Search: ${query.slice(0, 35)}`, 30, 105);

      // Line
      ctx.fillStyle = "#2d2d44";
      ctx.fillRect(30, 125, width - 60, 2);

      // List - 10 ta song
      let y = 175;
      for (let i = 0; i < results.length; i++) {
        const v = results[i];
        // Card BG
        ctx.fillStyle = i % 2 === 0 ? "#1e1e35" : "#252542";
        ctx.fillRect(30, y - 35, width - 60, 72);

        // Number Circle
        ctx.fillStyle = "#a855f7";
        ctx.beginPath();
        ctx.arc(70, y, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "bold 26px Arial";
        ctx.textAlign = "center";
        ctx.fillText(`${i + 1}`, 70, y + 9);
        ctx.textAlign = "left";

        // Title - choto kore
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 26px Arial";
        let title = v.title.length > 42 ? v.title.slice(0, 42) + "..." : v.title;
        ctx.fillText(title, 115, y - 2);

        // Channel + Duration
        ctx.fillStyle = "#a0a0b8";
        ctx.font = "20px Arial";
        ctx.fillText(`${v.author.name.slice(0, 30)} • ${v.timestamp}`, 115, y + 24);

        y += 88;
      }

      // Footer
      ctx.fillStyle = "#a855f7";
      ctx.font = "bold 22px Arial";
      ctx.textAlign = "center";
      ctx.fillText("Reply with number (1-10) to play song 🎵", width / 2, height - 20);

      const imgPath = path.join(__dirname, "cache", `sing_${event.senderID}.png`);
      await fs.ensureDir(path.join(__dirname, "cache"));
      fs.writeFileSync(imgPath, canvas.toBuffer("image/png"));

      api.unsendMessage(searchMsg.messageID);

      return message.reply({
        body: `🎵 𝐙𝐘𝐍𝐗 𝐀𝐈 𝐌𝐔𝐒𝐈𝐂\n━━━━━━━━━━━━\n🔍 Search: ${query}\n\nReply koro 1-10 er moddhe number diye!\nExample: 1`,
        attachment: fs.createReadStream(imgPath)
      }, (err, info) => {
        // Reply handle er jonno save
        global.GoatBot.onReply.set(info.messageID, {
          commandName: "sing",
          messageID: info.messageID,
          author: event.senderID,
          results: results
        });
        // Image delete
        setTimeout(() => fs.unlinkSync(imgPath), 5000);
      });

    } catch (e) {
      console.log(e);
      return message.reply("❌ Error hoise! Abar try koro!");
    }
  },

  onReply: async function ({ api, event, Reply, message }) {
    const { results, author } = Reply;
    if (event.senderID !== author) return;

    const num = parseInt(event.body.trim());
    if (isNaN(num) || num < 1 || num > 10) {
      return message.reply("❌ 1-10 er moddhe number dao!");
    }

    const video = results[num - 1];
    const wait = await message.reply(`🎵 Downloading: ${video.title}...\nEktu wait koro! ⏳`);

    try {
      const audioPath = path.join(__dirname, "cache", `song_${event.senderID}.mp3`);
      const stream = ytdl(video.url, { filter: "audioonly", quality: "highestaudio" });
      const write = fs.createWriteStream(audioPath);
      stream.pipe(write);

      write.on("finish", async () => {
        api.unsendMessage(wait.messageID);
        await message.reply({
          body: `🎵 𝐍𝐨𝐰 𝐏𝐥𝐚𝐲𝐢𝐧𝐠\n\n🎶 Title: ${video.title}\n👤 Channel: ${video.author.name}\n⏱️ Duration: ${video.timestamp}\n\n🤖 Powered by ZYNX AI`,
          attachment: fs.createReadStream(audioPath)
        });
        setTimeout(() => fs.unlinkSync(audioPath), 10000);
      });

    } catch (e) {
      console.log(e);
      return message.reply("❌ Song download hoy nai! Abar try koro!");
    }
  }
};
