const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { createCanvas, loadImage } = require("canvas");

module.exports = {
  config: {
    name: "stalk2",
    aliases: ["stalk", "secret", "info2"],
    version: "2.0",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: "Secret stalk report",
    longDescription: "Kaoke mention korle tar secret report ber korbe",
    category: "fun",
    guide: "{pn} @tag\n{pn} (reply diye)"
  },

  onStart: async function ({ api, event, message, usersData }) {
    let targetID;
    let targetName;

    // Mention / Reply / Nije
    if (event.mentions && Object.keys(event.mentions).length > 0) {
      targetID = Object.keys(event.mentions)[0];
      targetName = event.mentions[targetID].replace("@", "");
    } else if (event.messageReply) {
      targetID = event.messageReply.senderID;
    } else {
      targetID = event.senderID;
    }

    const info = await usersData.get(targetID);
    const name = info ? info.name : targetName || "Unknown";
    const wait = await message.reply(`🕵️ ${name} ke stalk kortesi... Secret ber hocche! 👀`);

    try {
      // Avatar
      const getAvatar = async (uid) => {
        const url = `https://graph.facebook.com/${uid}/picture?width=512&height=512&access_token=6628568379%7Cc1e620fa708a1d5696fb991c1bde566`;
        const res = await axios.get(url, { responseType: "arraybuffer" });
        return Buffer.from(res.data, "binary");
      };
      const avatar = await loadImage(await getAvatar(targetID));

      // ===== RANDOM SECRET DATA (Fun) =====
      const onlineTimes = ["Rat 2:47 AM", "Rat 3:15 AM", "Vor 5:00 AM", "Rat 1:30 AM", "Sokal 4:20 AM"];
      const crushCount = Math.floor(Math.random() * 5) + 1;
      const exCount = Math.floor(Math.random() * 4);
      const loyalty = Math.floor(Math.random() * 40) + 55; // 55-95
      const naughty = Math.floor(Math.random() * 60) + 30; // 30-90
      const smart = Math.floor(Math.random() * 40) + 50;
      const luck = Math.floor(Math.random() * 100);
      const msgs = Math.floor(Math.random() * 5000) + 1000;
      const secrets = [
        "Rat e ex er profile ghate! 😏",
        "5 ta meyer sathe ek sathe kotha bole!",
        "Crush ke dekheo na dekhar van kore!",
        "Ghum er moddheo phone tipay!",
        "Biyer sopno dekhe kintu kaoke bole na!",
        "Meme dekhe eka eka hase!",
        "Ex ke ekhono block kore nai!",
        "Prem e porle sob vule jay!"
      ];
      const secret = secrets[Math.floor(Math.random() * secrets.length)];
      const online = onlineTimes[Math.floor(Math.random() * onlineTimes.length)];
      const status = loyalty > 80 ? "Loyal Lover 💖" : loyalty > 65 ? "Ektu Chalu 😏" : "Danger! Playboy! 🚨";
      const mood = ["Single kintu mingle hote chay!", "Prem e dhoka khaise!", "Crush er ashay bose ache!", "Sobai ke friendzone kore!", "Relation e ache, lukay rakhe!"][Math.floor(Math.random() * 5)];

      // ===== CANVAS =====
      const W = 900, H = 1150;
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");

      // BG
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#0f0f1e");
      grad.addColorStop(1, "#2e1065");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Border
      ctx.strokeStyle = "#a855f7";
      ctx.lineWidth = 6;
      ctx.strokeRect(15, 15, W - 30, H - 30);

      // Title
      ctx.fillStyle = "#fff";
      ctx.font = "bold 42px Arial";
      ctx.textAlign = "center";
      ctx.fillText("🕵️ ZYNX AI STALK REPORT", W/2, 85);
      ctx.fillStyle = "#c084fc";
      ctx.font = "22px Arial";
      ctx.fillText("CONFIDENTIAL • DO NOT SHARE", W/2, 118);

      // Avatar Circle
      ctx.save();
      ctx.beginPath();
      ctx.arc(W/2, 280, 130, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(avatar, W/2 - 130, 150, 260, 260);
      ctx.restore();
      ctx.strokeStyle = "#a855f7";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(W/2, 280, 130, 0, Math.PI * 2);
      ctx.stroke();

      // Name
      ctx.fillStyle = "#fff";
      ctx.font = "bold 38px Arial";
      ctx.fillText(name.slice(0, 22), W/2, 465);
      ctx.fillStyle = "#a855f7";
      ctx.font = "24px Arial";
      ctx.fillText(`ID: ${targetID}  •  ${status}`, W/2, 500);

      // Stats Box
      const drawBar = (label, val, y, color) => {
        ctx.fillStyle = "#fff";
        ctx.font = "bold 24px Arial";
        ctx.textAlign = "left";
        ctx.fillText(label, 70, y);
        ctx.fillStyle = "#2d2d44";
        ctx.fillRect(70, y + 10, W - 140, 22);
        ctx.fillStyle = color;
        ctx.fillRect(70, y + 10, (W - 140) * (val/100), 22);
        ctx.fillStyle = "#fff";
        ctx.textAlign = "right";
        ctx.fillText(`${val}%`, W - 70, y);
      };

      drawBar("💖 Loyalty", loyalty, 560, "#ec4899");
      drawBar("😈 Naughty", naughty, 625, "#ef4444");
      drawBar("🧠 Smart", smart, 690, "#22c55e");
      drawBar("🍀 Luck", luck, 755, "#eab308");

      // Info Box
      ctx.fillStyle = "#1e1e35";
      ctx.fillRect(50, 820, W - 100, 260);
      ctx.fillStyle = "#fff";
      ctx.font = "24px Arial";
      ctx.textAlign = "left";
      ctx.fillText(`🌙 Last Online: ${online}`, 80, 865);
      ctx.fillText(`💌 Crush: ${crushCount} jon`, 80, 900);
      ctx.fillText(`💔 Ex: ${exCount} jon`, 80, 935);
      ctx.fillText(`💬 Total Msg: ${msgs}`, 80, 970);
      ctx.fillText(`💭 Mood: ${mood}`, 80, 1005);
      ctx.fillStyle = "#f472b6";
      ctx.font = "bold 24px Arial";
      ctx.fillText(`🔐 Secret: ${secret}`, 80, 1045);

      ctx.fillStyle = "#a855f7";
      ctx.font = "bold 20px Arial";
      ctx.textAlign = "center";
      ctx.fillText("🤖 Powered by ZYNX AI • Just For Fun!", W/2, 1120);

      const imgPath = path.join(__dirname, "cache", `stalk2_${targetID}.png`);
      await fs.ensureDir(path.join(__dirname, "cache"));
      fs.writeFileSync(imgPath, canvas.toBuffer("image/png"));
      api.unsendMessage(wait.messageID);

      return message.reply({
        body: `🕵️ 𝐒𝐓𝐀𝐋𝐊 𝐑𝐄𝐏𝐎𝐑𝐓 𝐎𝐔𝐓!\n\n👤 Name: ${name}\n${status}\n🌙 Last Online: ${online}\n💌 Crush: ${crushCount} jon | 💔 Ex: ${exCount} jon\n\n🔐 Secret: ${secret}\n\n😂 Eita sudhu moja korar jonno! Seriously nio na!\n🤖 ZYNX AI`,
        attachment: fs.createReadStream(imgPath),
        mentions: [{ tag: name, id: targetID }]
      }, () => fs.unlinkSync(imgPath));

    } catch (e) {
      console.log(e);
      return message.reply("❌ Stalk korte giye dhora kheye gelam! Abar try koro!");
    }
  }
};
