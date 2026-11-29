const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");
const { createCanvas, loadImage } = require("canvas");

const COW_BG_URL = "https://files.catbox.moe/ecebko.jpg";
const FB_TOKEN = "6628568379%7Cc1e620fa708a1d5696fb991c1bde5662";

module.exports = {
  config: {
    name: "goru",
    version: "2.4",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Expose someone as a Goru!"
    },
    longDescription: {
      en: "Puts the tagged or replied user's face onto a cow image."
    },
    category: "fun",
    guide: {
      en: "{pn} @mention or reply to someone"
    }
  },

  onStart: async function ({ event, message, api, usersData }) {
    const mentions =
      event.mentions && typeof event.mentions === "object"
        ? Object.keys(event.mentions)
        : [];
    const targetID =
      mentions[0] || (event.messageReply ? event.messageReply.senderID : null);

    if (!targetID) {
      return message.reply("❗ Tag or reply to someone to turn them into a goru!");
    }

    if (String(targetID) === String(event.senderID)) {
      return message.reply("❗ Bro, why would you cow yourself?");
    }

    const cacheDir = path.join(__dirname, "goru_cache");
    const outputPath = path.join(
      cacheDir,
      `goru_${targetID}_${Date.now()}.png`
    );
    let waitMsg = null;

    try {
      waitMsg = await message.reply("⌛️ Wait kor...");

      const fetchAvatar = async (uid) => {
        try {
          const avatarUrl = `https://graph.facebook.com/${uid}/picture?width=720&height=720&access_token=${FB_TOKEN}&t=${Date.now()}`;
          const response = await axios.get(avatarUrl, {
            responseType: "arraybuffer",
            timeout: 15000,
            headers: { "User-Agent": "Mozilla/5.0" }
          });

          if (!response.data || response.data.length < 1024) {
            throw new Error("Invalid image data");
          }

          return Buffer.from(response.data);
        } catch (error) {
          console.error("Avatar fetch error:", error.message);
          try {
            const fallbackUrl = await usersData.getAvatarUrl(uid);
            if (fallbackUrl) {
              const fallbackRes = await axios.get(fallbackUrl, {
                responseType: "arraybuffer",
                timeout: 15000
              });
              return Buffer.from(fallbackRes.data);
            }
          } catch {}
          throw new Error("Could not fetch profile picture");
        }
      };

      await fs.ensureDir(cacheDir);
      const bgPath = path.join(cacheDir, "cow_bg.jpg");

      let bgImage;
      if (await fs.pathExists(bgPath)) {
        const bgBuffer = await fs.readFile(bgPath);
        bgImage = await loadImage(bgBuffer);
      } else {
        const bgResponse = await axios.get(COW_BG_URL, {
          responseType: "arraybuffer",
          timeout: 20000
        });
        const bgBuffer = Buffer.from(bgResponse.data);
        await fs.writeFile(bgPath, bgBuffer);
        bgImage = await loadImage(bgBuffer);
      }

      const [avatarBuffer, rawName] = await Promise.all([
        fetchAvatar(targetID),
        usersData.getName(targetID).catch(async () => {
          const userInfo = await api.getUserInfo(targetID);
          return userInfo?.[targetID]?.name || "Someone";
        })
      ]);

      const avatarImage = await loadImage(avatarBuffer);
      const tagName = rawName || "Someone";
      const mentionTag = `@${tagName}`;

      const canvas = createCanvas(bgImage.width, bgImage.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bgImage, 0, 0);

      const avatarSize = 135;
      const headCenterX = 80 + avatarSize / 2;
      const headCenterY = 60 + avatarSize / 2;

      const avatarX = headCenterX - avatarSize / 2;
      const avatarY = headCenterY - avatarSize / 2;

      ctx.save();
      ctx.beginPath();
      ctx.arc(headCenterX, headCenterY, avatarSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      ctx.shadowColor = "rgba(0,0,0,0.3)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;

      ctx.drawImage(avatarImage, avatarX, avatarY, avatarSize, avatarSize);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(headCenterX, headCenterY, avatarSize / 2 + 1, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = "bold 20px Arial";
      ctx.fillStyle = "white";
      ctx.textAlign = "left";
      ctx.shadowColor = "black";
      ctx.shadowBlur = 5;
      ctx.fillText("Kire chdna", 40, 50);

      const buffer = canvas.toBuffer("image/png");
      await fs.writeFile(outputPath, buffer);

      await message.reply({
        body: `🤣😹\n${mentionTag} একদম আসল গরু হয়েছে বিদেশী গরু! 🐮✨`,
        mentions: [{ tag: mentionTag, id: targetID }],
        attachment: fs.createReadStream(outputPath)
      });

      if (waitMsg?.messageID) {
        api.unsendMessage(waitMsg.messageID, () => {});
      }
    } catch (err) {
      console.error("❌ Goru Command Error:", err);
      return message.reply("⚠️ something wrong, trying again 🙂");
    } finally {
      try {
        if (await fs.pathExists(outputPath)) {
          await fs.unlink(outputPath);
        }
      } catch (_) {}
    }
  }
};
