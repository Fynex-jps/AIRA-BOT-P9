const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { createCanvas, loadImage } = require("canvas");

module.exports = {
  config: {
    name: "marry",
    aliases: ["biye", "wedding"],
    version: "2.0",
    author: "ZYNX AI",
    countDown: 5,
    role: 0,
    shortDescription: "Marry someone",
    longDescription: "Kaoke mention kore biye koro, realistic card paba",
    category: "game",
    guide: "{pn} @tag"
  },

  onStart: async function ({ api, event, message, usersData }) {
    const { senderID, mentions, threadID } = event;
    
    // Mention na korle
    if (!mentions || Object.keys(mentions).length === 0) {
      return message.reply("💍 Kaoke mention koro biye korar jonno!\nExample: !marry @Karina");
    }

    const targetID = Object.keys(mentions)[0];
    const targetName = mentions[targetID].replace("@", "");

    if (targetID == senderID) {
      return message.reply("😂 Nije ke nije biye kora jay na pagol!");
    }

    // Nam nao
    const senderInfo = await usersData.get(senderID);
    const senderName = senderInfo.name;
    const targetInfo = await usersData.get(targetID);
    const targetNameFull = targetInfo ? targetInfo.name : targetName;

    // Random love %
    const love = Math.floor(Math.random() * 20) + 80; // 80-100%
    const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

    const wait = await message.reply("💍 Biye hocche... Card banacchi! 💒");

    try {
      // ===== AVATAR DOWNLOAD =====
      const getAvatar = async (uid) => {
        const url = `https://graph.facebook.com/${uid}/picture?width=512&height=512&access_token=6628568379%7Cc1e620fa708a1d5696fb991c1bde566`;
        const res = await axios.get(url, { responseType: "arraybuffer" });
        return Buffer.from(res.data, "binary");
      };

      const avatar1 = await loadImage(await getAvatar(senderID));
      const avatar2 = await loadImage(await getAvatar(targetID));

      // ===== CANVAS - REALISTIC CARD =====
      const W = 1000, H = 1200;
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");

      // Background - Premium Cream + Pink
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#fff5f5");
      grad.addColorStop(0.5, "#ffe4e6");
      grad.addColorStop(1, "#fecdd3");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Golden Border
      ctx.strokeStyle = "#d4af37";
      ctx.lineWidth = 12;
      ctx.strokeRect(20, 20, W - 40, H - 40);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 40, W - 80, H - 80);

      // Top - Title
      ctx.fillStyle = "#be123c";
      ctx.font = "bold 58px Arial";
      ctx.textAlign = "center";
      ctx.fillText("💍 WEDDING 💍", W/2, 135);
      ctx.fillStyle = "#881337";
      ctx.font = "28px Arial";
      ctx.fillText("— ZYNX AI Presents —", W/2, 175);

      // Decor Line
      ctx.fillStyle = "#d4af37";
      ctx.fillRect(W/2 - 150, 195, 300, 3);

      // ===== COUPLE CIRCLE IMAGE =====
      // Left - Groom
      ctx.save();
      ctx.beginPath();
      ctx.arc(290, 420, 155, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(avatar1, 135, 265, 310, 310);
      ctx.restore();
      // Golden Ring Border
      ctx.strokeStyle = "#d4af37";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(290, 420, 155, 0, Math.PI * 2);
      ctx.stroke();

      // Right - Bride
      ctx.save();
      ctx.beginPath();
      ctx.arc(710, 420, 155, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(avatar2, 555, 265, 310, 310);
      ctx.restore();
      ctx.strokeStyle = "#d4af37";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(710, 420, 155, 0, Math.PI * 2);
      ctx.stroke();

      // Heart Middle
      ctx.font = "90px Arial";
      ctx.fillText("❤️", W/2, 445);

      // Names
      ctx.fillStyle = "#1f2937";
      ctx.font = "bold 42px Arial";
      ctx.fillText(senderName.slice(0, 18), 290, 640);
      ctx.fillText(targetNameFull.slice(0, 18), 710, 640);

      // + Sign
      ctx.fillStyle = "#be123c";
      ctx.font = "bold 50px Arial";
      ctx.fillText("+", W/2, 640);

      // Love Bar
      ctx.fillStyle = "#e5e7eb";
      ctx.fillRect(150, 700, 700, 30);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(150, 700, 700 * (love/100), 30);
      ctx.fillStyle = "#881337";
      ctx.font = "bold 30px Arial";
      ctx.fillText(`LOVE: ${love}%`, W/2, 775);

      // Certificate Box
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(100, 820, 800, 250);
      ctx.strokeStyle = "#d4af37";
      ctx.lineWidth = 3;
      ctx.strokeRect(100, 820, 800, 250);

      ctx.fillStyle = "#1f2937";
      ctx.font = "bold 30px Arial";
      ctx.fillText("MARRIAGE CERTIFICATE", W/2, 875);
      ctx.font = "24px Arial";
      ctx.fillStyle = "#4b5563";
      ctx.fillText(`This is to certify that`, W/2, 915);
      ctx.fillStyle = "#be123c";
      ctx.font = "bold 28px Arial";
      ctx.fillText(`${senderName} ❤️ ${targetNameFull}`, W/2, 955);
      ctx.fillStyle = "#4b5563";
      ctx.font = "24px Arial";
      ctx.fillText(`are now officially married on`, W/2, 995);
      ctx.fillStyle = "#1f2937";
      ctx.font = "bold 26px Arial";
      ctx.fillText(date, W/2, 1030);

      // Footer
      ctx.fillStyle = "#881337";
      ctx.font = "bold 22px Arial";
      ctx.fillText("🤖 Powered by ZYNX AI  •  Made in Heaven  •  No Divorce! 😂", W/2, 1140);

      const imgPath = path.join(__dirname, "cache", `marry_${senderID}.png`);
      await fs.ensureDir(path.join(__dirname, "cache"));
      fs.writeFileSync(imgPath, canvas.toBuffer("image/png"));

      api.unsendMessage(wait.messageID);

      return message.reply({
        body: `💍 𝐁𝐈𝐘𝐄 𝐇𝐎𝐘𝐄 𝐆𝐄𝐋𝐎! 💍\n\n👰‍♀️ ${senderName}\n❤️+\n🤵 ${targetNameFull}\n\n💯 Love: ${love}%\n📅 Date: ${date}\n\n🎉 Sobai Congratulations dao! Dulha-Dulhan ke misti khawao! 🍬\n\n🤖 ZYNX AI er pokkho theke Happy Married Life!`,
        attachment: fs.createReadStream(imgPath),
        mentions: [{ tag: senderName, id: senderID }, { tag: targetNameFull, id: targetID }]
      }, () => fs.unlinkSync(imgPath));

    } catch (e) {
      console.log(e);
      return message.reply("❌ Card banate problem hoise! Abar try koro!");
    }
  }
};
