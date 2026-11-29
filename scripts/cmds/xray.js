const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");
const { loadImage, createCanvas } = require("canvas");

const XRAY_URL = "https://i.ibb.co.com/bRYqX9ms/Picsart-26-05-17-11-24-23-181.jpg";
const FB_TOKEN = "6628568379%7Cc1e620fa708a1d5696fb991c1bde5662";

module.exports = {
  config: {
    name: "xray",
    version: "1.0.1",
    author: "EryXenX",
    countDown: 5,
    role: 0,
    description: {
      en: "Show someone's xray",
      bn: "কারো xray দেখাও",
      hi: "Kisi ka xray dikhao",
      tl: "Ipakita ang xray ng isa",
      ar: "أظهر الأشعة السينية لشخص ما"
    },
    category: "fun",
    guide: { en: "{pn} @mention or reply to a message" }
  },

  langs: {
    en: { noMention: "❌ | Mention someone or reply to a message!", error: "❌ | Failed to generate. Try again." },
    bn: { noMention: "❌ | কাউকে mention করুন বা reply করুন!", error: "❌ | তৈরি করতে সমস্যা হয়েছে।" },
    hi: { noMention: "❌ | Kisi ko mention karein ya reply karein!", error: "❌ | Banana fail hua." },
    tl: { noMention: "❌ | Mag-mention ng isa o mag-reply!", error: "❌ | Hindi nagawa." },
    ar: { noMention: "❌ | أشر إلى شخص أو رد على رسالة!", error: "❌ | فشل الإنشاء." }
  },

  onStart: async function ({ event, message, getLang }) {
    const cacheDir = path.join(__dirname, "cache");
    const ts = Date.now();
    const basePath = path.join(cacheDir, `xray_base_${ts}.jpg`);
    const avatarPath = path.join(cacheDir, `xray_avt_${ts}.jpg`);
    const outputPath = path.join(cacheDir, `xray_out_${ts}.jpg`);

    try {
      const mentions = event.mentions && typeof event.mentions === "object" ? Object.keys(event.mentions) : [];
      const mentionID = mentions[0] || (event.messageReply ? event.messageReply.senderID : null);
      if (!mentionID) return message.reply(getLang("noMention"));

      await fs.ensureDir(cacheDir);

      const avatarUrl = `https://graph.facebook.com/${mentionID}/picture?height=1000&width=1000&access_token=${FB_TOKEN}`;

      const [baseRes, avatarRes] = await Promise.all([
        axios.get(XRAY_URL, { responseType: "arraybuffer", timeout: 15000 }),
        axios.get(avatarUrl, { responseType: "arraybuffer", timeout: 15000 })
      ]);

      await Promise.all([
        fs.writeFile(basePath, Buffer.from(baseRes.data)),
        fs.writeFile(avatarPath, Buffer.from(avatarRes.data))
      ]);

      const [baseImg, avatarImg] = await Promise.all([
        loadImage(basePath),
        loadImage(avatarPath)
      ]);

      const W = baseImg.width;
      const H = baseImg.height;
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");

      // ডান দিকের ফ্রেমে avatar বসানো (baseImg-এর সাইজ অনুযায়ী আনুপাতিক)
      const frameX = Math.round(W * 0.5);
      const frameY = 0;
      const frameW = Math.round(W * 0.5);
      const frameH = H;

      ctx.save();
      ctx.beginPath();
      ctx.rect(frameX, frameY, frameW, frameH);
      ctx.clip();

      // Avatar-কে ফ্রেমের ভেতর cover আকারে ফিট করা
      const scale = Math.max(frameW / avatarImg.width, frameH / avatarImg.height);
      const drawW = avatarImg.width * scale;
      const drawH = avatarImg.height * scale;
      const drawX = frameX + (frameW - drawW) / 2;
      const drawY = frameY + (frameH - drawH) / 2;
      ctx.drawImage(avatarImg, drawX, drawY, drawW, drawH);
      ctx.restore();

      // Base X-Ray ইমেজ ওভারলে করা
      ctx.drawImage(baseImg, 0, 0, W, H);

      const outBuffer = canvas.toBuffer("image/jpeg", { quality: 0.92 });
      await fs.writeFile(outputPath, outBuffer);

      await message.reply({
        body: "",
        attachment: fs.createReadStream(outputPath)
      });
    } catch (err) {
      console.error("XRay Error:", err);
      await message.reply(getLang("error"));
    } finally {
      for (const p of [basePath, avatarPath, outputPath]) {
        try {
          if (await fs.pathExists(p)) await fs.unlink(p);
        } catch (_) {}
      }
    }
  }
};
