const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { createCanvas, loadImage } = require("canvas");

module.exports = {
  config: {
    name: "idcard",
    aliases: ["id", "nid", "funid", "card"],
    version: "2.0",
    author: "ZYNX AI",
    countDown: 5,
    role: 0,
    shortDescription: "Fun ID Card banaw",
    longDescription: "Facebook Name + ID + Profile pic diye Fun ID Card",
    category: "fun",
    guide: "{pn}\n{pn} @Rahim\n{pn} @Rahim pagol"
  },

  onStart: async function ({ api, event, args, message, usersData }) {
    const targetID = event.mentions && Object.keys(event.mentions)[0] ? Object.keys(event.mentions)[0] : event.senderID;

    const wait = await message.reply("🪪 ID Card banacchi... Profile pic nicchi! ⏳");

    try {
      // ===== 1. Facebook Info Newa =====
      let userInfo = await api.getUserInfo(targetID);
      let user = userInfo[targetID];
      let name = user.name || "Unknown";
      let fbID = targetID;

      // Custom title jodi dey - !idcard @Rahim Pagol
      let title = args.filter(a => !a.includes("@")).join(" ") || "VIP MEMBER";
      if (!args.length) title = "VIP MEMBER";
      // Mention thakle args e @ thake, tai clean
      if (event.mentions && Object.keys(event.mentions).length > 0) {
        title = args.filter(a => !a.startsWith("@")).join(" ") || "VIP MEMBER";
      } else {
        title = args.join(" ") || "VIP MEMBER";
      }

      // Random Fun Info
      const bloods = ["A+", "B+", "O+", "AB+", "A-", "B-"];
      const blood = bloods[Math.floor(Math.random() * bloods.length)];
      const serial = `ZYNX-${Math.floor(100000 + Math.random() * 900000)}`;
      const dob = `0${Math.floor(1 + Math.random() * 9)}/0${Math.floor(1 + Math.random() * 9)}/20${Math.floor(2 + Math.random() * 5)}${Math.floor(0 + Math.random() * 9)}`;
      const address = ["Badalgachi, Naogaon", "Rajshahi", "Dhaka", "Chittagong", "Khulna"][Math.floor(Math.random() * 5)];

      // ===== 2. Profile Pic Download =====
      const avatarUrl = `https://graph.facebook.com/${targetID}/picture?width=512&height=512&access_token=6628568379%7Cc1e620fa708a1d5696fb991c1bde5666`;
      const avatarPath = path.join(__dirname, "cache", `id_avatar_${targetID}.jpg`);
      await fs.ensureDir(path.join(__dirname, "cache"));
      try {
        const res = await axios.get(avatarUrl, { responseType: "arraybuffer" });
        fs.writeFileSync(avatarPath, Buffer.from(res.data, "binary"));
      } catch (e) {
        // Fallback - jodi pic na ase
        const res = await axios.get(`https://i.imgur.com/2qQZz0L.png`, { responseType: "arraybuffer" });
        fs.writeFileSync(avatarPath, Buffer.from(res.data, "binary"));
      }

      // ===== 3. Canvas - Realistic ID Card =====
      const W = 850, H = 520;
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");

      // Background - White + Gradient
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(1, "#e8f0ff");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Top Bar - Blue
      ctx.fillStyle = "#0b3d91";
      ctx.fillRect(0, 0, W, 78);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 32px Arial";
      ctx.fillText("ZYNX  •  FUN ID CARD", 30, 50);
      ctx.font = "16px Arial";
      ctx.fillStyle = "#ffd700";
      ctx.fillText("MEMBER IDENTITY", 30, 68);

      // Right Top - FUN Badge
      ctx.fillStyle = "#ff4757";
      ctx.beginPath();
      ctx.roundRect(W - 180, 15, 150, 48, 10);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 18px Arial";
      ctx.fillText("FUN • NOT REAL", W - 168, 45);

      // Profile Pic - Rounded + Border
      const avatar = await loadImage(avatarPath);
      const ax = 35, ay = 105, aw = 210, ah = 260;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(ax, ay, aw, ah, 18);
      ctx.clip();
      ctx.drawImage(avatar, ax, ay, aw, ah);
      ctx.restore();
      ctx.strokeStyle = "#0b3d91";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(ax, ay, aw, ah, 18);
      ctx.stroke();

      // Name + Info
      ctx.fillStyle = "#111";
      ctx.font = "bold 34px Arial";
      // Nam boro hole choto koro
      let displayName = name.length > 20 ? name.slice(0, 20) + ".." : name;
      ctx.fillText(displayName, 280, 145);

      ctx.fillStyle = "#0b3d91";
      ctx.font = "bold 20px Arial";
      ctx.fillText(title.toUpperCase(), 280, 175);

      ctx.fillStyle = "#333";
      ctx.font = "20px Arial";
      ctx.fillText(`Facebook ID : ${fbID}`, 280, 215);
      ctx.fillText(`Card No : ${serial}`, 280, 248);
      ctx.fillText(`Blood Group : ${blood}`, 280, 281);
      ctx.fillText(`DOB : ${dob}`, 280, 314);
      ctx.fillText(`Address : ${address}, BD`, 280, 347);

      // Signature Line
      ctx.strokeStyle = "#999";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(280, 395);
      ctx.lineTo(520, 395);
      ctx.stroke();
      ctx.fillStyle = "#777";
      ctx.font = "italic 16px Arial";
      ctx.fillText("Signature", 280, 415);

      // QR Style Box - Fake
      ctx.fillStyle = "#111";
      ctx.fillRect(W - 170, 380, 130, 110);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 12px Arial";
      ctx.fillText("SCAN ME", W - 145, 435);
      ctx.font = "10px Arial";
      ctx.fillText(serial, W - 158, 455);

      // Bottom Bar
      ctx.fillStyle = "#0b3d91";
      ctx.fillRect(0, H - 38, W, 38);
      ctx.fillStyle = "#fff";
      ctx.font = "15px Arial";
      ctx.fillText("This is a FUN ID made by ZYNX AI Bot  •  Not a Government ID  •  Just for Fun", 22, H - 14);

      // Save
      const outPath = path.join(__dirname, "cache", `idcard_${targetID}.png`);
      fs.writeFileSync(outPath, canvas.toBuffer("image/png"));

      api.unsendMessage(wait.messageID);

      return message.reply({
        body: `🪪 𝐈𝐃 𝐂𝐀𝐑𝐃 𝐃𝐎𝐍𝐄!\n\n👤 Name: ${name}\n🆔 Facebook ID: ${fbID}\n💳 Card No: ${serial}\n🩸 Blood: ${blood}\n🏠 Address: ${address}\n🎖️ Title: ${title}\n\n😱 Dekho! Ekdom realistic na?\n⚠️ Eita sudhu Fun er jonno! Asol ID na!\n🤖 ZYNX AI`,
        attachment: fs.createReadStream(outPath)
      }, () => {
        try { fs.unlinkSync(outPath); fs.unlinkSync(avatarPath); } catch {}
      });

    } catch (e) {
      console.log(e);
      return message.reply("❌ ID Card banate parlam na! Abar try koro!");
    }
  }
};
