const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { createCanvas, loadImage } = require("canvas");

const TEMPLATE_URL = "https://i.imgur.com/FQXrVsu.jpeg";
const FB_TOKEN = "6628568379|c1e620fa708a1d5696fb991c1bde5662";

const REF_W = 1774;
const REF_H = 887;

const LEFT = { x: 407, y: 391, rx: 211, ry: 199, cut: 548 };
const RIGHT = { x: 1387, y: 399, rx: 224, ry: 199, cut: 545 };

const FOCUS_Y = 0.35;
const CREDIT = "ZYNX";

const CAPTIONS = [
  "⚡ সেরা বন্ধুত্ব দূরত্ব বা সময় মানে না—হৃদয়ের সবচেয়ে কাছের জায়গাটুকু সবসময় একসাথেই থাকে।",
  "🌌 ঝগড়া, খুনসুটি আর হাজারটা হাসির মাঝে লুকিয়ে থাকা আসল ভরসার নামই হলো বেস্টু বন্ড।",
  "🔥 ভিড়ের মাঝেও আলাদা করে চিনে নেওয়ার মতো সম্পর্ক খুব কমই হয়—তুমি তার মধ্যে অন্যতম।",
  "💎 বাস্তবতা যতই বদলাক, মন খুলে কথা বলার মানুষটা পাশে থাকলে সবকিছুই সহজ লাগে।",
  "🌙 রাতের আড্ডা থেকে শুরু করে কঠিন সময়ের সাপোর্ট—সবকিছুর এক নাম বেস্টু।",
  "✨ পুরনো স্মৃতিগুলো নতুন করে জীবন্ত হয়ে ওঠে যখন একসাথে থাকি।",
  "🚀 একে অপরের সবচেয়ে বড় সাপোর্ট সিস্টেম হয়ে পাশে থাকার নামই সত্যিকারের বন্ধুত্ব।",
  "🖤 শব্দ কম, অনুভূতি বেশি—এমন কিছু সম্পর্ক কখনোই পুরনো হয় না।"
];

function buildReplyBody(tag1, tag2, caption) {
  return (
    `⚡ 𝐁𝐄𝐒𝐓𝐔 × 𝐁𝐄𝐒𝐓𝐈 𝐂𝐎𝐍𝐍𝐄𝐂𝐓\n` +
    `────────────────────\n` +
    `▸ 𝐁𝐞𝐬𝐭𝐮 : ${tag1}\n` +
    `▸ 𝐁𝐞𝐬𝐭𝐢 : ${tag2}\n` +
    `────────────────────\n` +
    `${caption}\n` +
    `────────────────────\n` +
    `✦ 𝐀𝐮𝐭𝐡𝐨𝐫 : ${CREDIT}`
  );
}

module.exports = {
  config: {
    name: "bestu",
    version: "1.0.1",
    author: "ZYNX",
    countDown: 40,
    role: 0,
    shortDescription: {
      en: "Bestu & Besti banner with mentions and fresh reply style"
    },
    longDescription: {
      en: "Generate a Bestu & Besti banner image mentioning both users with a styled ZYNX reply."
    },
    category: "banner",
    guide: {
      en: "{pn} @mention or reply to a message"
    }
  },

  onStart: async function ({ event, api, message, usersData }) {
    const { senderID, mentions, messageReply } = event;

    const mentionKeys = mentions && typeof mentions === "object" ? Object.keys(mentions) : [];
    const targetID = mentionKeys[0] || (messageReply ? messageReply.senderID : null);

    if (!targetID) {
      return message.reply(
        "⚡ 𝐙𝐘𝐍𝐗 𝐁𝐄𝐒𝐓𝐔\n" +
        "────────────────────\n" +
        "কাউকে @mention করুন অথবা কারো মেসেজে reply দিন।\n" +
        "উদাহরণ: bestu @username"
      );
    }

    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);

    const imgPath = path.join(cacheDir, `bestu_${senderID}_${targetID}_${Date.now()}.png`);
    const templatePath = path.join(cacheDir, "bestu_template_v2.jpg");

    const getTemplate = async () => {
      if (!(await fs.pathExists(templatePath))) {
        try {
          const res = await axios.get(TEMPLATE_URL, {
            responseType: "arraybuffer",
            timeout: 30000,
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
              "Referer": "https://imgur.com/"
            }
          });
          await fs.writeFile(templatePath, Buffer.from(res.data));
        } catch (err) {
          throw new Error("TEMPLATE download failed: " + (err.response?.status || err.message));
        }
      }
      return loadImage(templatePath);
    };

    const getAvatar = async (uid) => {
      const url = `https://graph.facebook.com/${uid}/picture?width=720&height=720&access_token=${FB_TOKEN}`;
      try {
        const res = await axios.get(url, { responseType: "arraybuffer", timeout: 20000 });
        return loadImage(Buffer.from(res.data));
      } catch (err) {
        throw new Error("AVATAR download failed: " + (err.response?.status || err.message));
      }
    };

    try {
      const [template, avatar1, avatar2] = await Promise.all([
        getTemplate(),
        getAvatar(senderID),
        getAvatar(targetID)
      ]);

      const W = template.width;
      const H = template.height;
      const sx = W / REF_W;
      const sy = H / REF_H;

      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");

      ctx.drawImage(template, 0, 0, W, H);

      const trimBorders = (img) => {
        try {
          const tc = createCanvas(img.width, img.height);
          const tctx = tc.getContext("2d");
          tctx.drawImage(img, 0, 0);
          const { data } = tctx.getImageData(0, 0, img.width, img.height);
          const iw = img.width;
          const ih = img.height;

          const isBlank = (i) => {
            const a = data[i + 3];
            if (a < 20) return true;
            return data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235;
          };
          const colBlank = (x) => {
            let n = 0;
            for (let y = 0; y < ih; y++) if (isBlank((y * iw + x) * 4)) n++;
            return n / ih > 0.97;
          };
          const rowBlank = (y) => {
            let n = 0;
            for (let x = 0; x < iw; x++) if (isBlank((y * iw + x) * 4)) n++;
            return n / iw > 0.97;
          };

          let l = 0, r = iw - 1, t = 0, b = ih - 1;
          while (l < r && colBlank(l)) l++;
          while (r > l && colBlank(r)) r--;
          while (t < b && rowBlank(t)) t++;
          while (b > t && rowBlank(b)) b--;

          const w = r - l + 1;
          const h = b - t + 1;
          if (w < iw * 0.3 || h < ih * 0.3) return { sx: 0, sy: 0, sw: iw, sh: ih };
          return { sx: l, sy: t, sw: w, sh: h };
        } catch (_) {
          return { sx: 0, sy: 0, sw: img.width, sh: img.height };
        }
      };

      const drawAvatar = (img, c) => {
        const cx = c.x * sx;
        const cy = c.y * sy;
        const rx = c.rx * sx;
        const ry = c.ry * sy;

        const w = rx * 2;
        const h = ry * 2;

        const src = trimBorders(img);

        const scale = Math.max(w / src.sw, h / src.sh);
        const dw = src.sw * scale;
        const dh = src.sh * scale;
        const dx = cx - dw / 2;
        let dy = cy - ry - (dh - h) * FOCUS_Y;
        dy = Math.min(dy, cy - ry);
        dy = Math.max(dy, cy + ry - dh);

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        if (c.cut) {
          ctx.beginPath();
          ctx.rect(0, 0, W, c.cut * sy);
          ctx.clip();
        }
        ctx.drawImage(img, src.sx, src.sy, src.sw, src.sh, dx, dy, dw, dh);
        ctx.restore();
      };

      drawAvatar(avatar1, LEFT);
      drawAvatar(avatar2, RIGHT);

      await fs.writeFile(imgPath, canvas.toBuffer("image/png"));

      let senderName = "User";
      let targetName = "Friend";
      try {
        senderName = (await usersData.getName(senderID)) || senderName;
        targetName = (await usersData.getName(targetID)) || targetName;
      } catch (_) {
        try {
          const info = await api.getUserInfo([senderID, targetID]);
          senderName = info[senderID]?.name || senderName;
          targetName = info[targetID]?.name || targetName;
        } catch (_) {}
      }

      const tag1 = `@${senderName}`;
      const tag2 = `@${targetName}`;

      const caption = CAPTIONS.length
        ? CAPTIONS[Math.floor(Math.random() * CAPTIONS.length)]
        : "";

      const body = buildReplyBody(tag1, tag2, caption);

      await message.reply({
        body,
        mentions: [
          { tag: tag1, id: senderID },
          { tag: tag2, id: targetID }
        ],
        attachment: fs.createReadStream(imgPath)
      });
    } catch (e) {
      console.error("BESTU CMD ERROR:", e.response?.status, e.message);
      await message.reply(`⚠️ Error: ${e.response?.status || e.message}`);
    } finally {
      try {
        if (await fs.pathExists(imgPath)) {
          await fs.unlink(imgPath);
        }
      } catch (_) {}
    }
  }
};
