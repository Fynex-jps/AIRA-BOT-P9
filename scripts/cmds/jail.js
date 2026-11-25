const { createCanvas, loadImage } = require("canvas");
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

async function fetchAvatarBuffer(uid, api) {
  // ১. Facebook Graph API দিয়ে হাই-রেজোলিউশন প্রোফাইল ছবি আনার চেষ্টা
  const graphUrl = `https://graph.facebook.com/${uid}/picture?width=720&height=720&access_token=6628568379%7Cc1e620fa708a1d5696fb991c1bde5662`;
  try {
    const res = await axios.get(graphUrl, {
      responseType: "arraybuffer",
      timeout: 12000
    });
    if (res.data && res.data.byteLength > 1000) {
      return Buffer.from(res.data);
    }
  } catch {}

  // ২. ব্যাকআপ হিসেবে GoatBot-এর api.getUserInfo ব্যবহার
  if (api && typeof api.getUserInfo === "function") {
    try {
      const info = await api.getUserInfo(uid);
      const userObj = info?.[uid];
      const thumbUrl = userObj?.thumbSrc || userObj?.profileUrl;
      if (thumbUrl) {
        const res = await axios.get(thumbUrl, {
          responseType: "arraybuffer",
          timeout: 12000
        });
        if (res.data) return Buffer.from(res.data);
      }
    } catch {}
  }

  throw new Error("Could not fetch user profile picture");
}

async function resolveTargetName(uid, event, api, usersData) {
  if (event.mentions && event.mentions[uid]) {
    return event.mentions[uid].replace(/^@/, "").trim();
  }
  if (usersData && typeof usersData.getName === "function") {
    try {
      const name = await usersData.getName(uid);
      if (name) return name;
    } catch {}
  }
  if (api && typeof api.getUserInfo === "function") {
    try {
      const info = await api.getUserInfo(uid);
      if (info?.[uid]?.name) return info[uid].name;
    } catch {}
  }
  return `Prisoner #${uid.slice(-6)}`;
}

async function renderRealisticJailCard(avatarBuffer, targetName, uid, outputPath) {
  const width = 760;
  const height = 860;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  // ১. ডার্ক কনক্রিট প্রিজন ব্যাকগ্রাউন্ড
  const wallGrad = ctx.createLinearGradient(0, 0, 0, height);
  wallGrad.addColorStop(0, "#14171c");
  wallGrad.addColorStop(0.5, "#1f242c");
  wallGrad.addColorStop(1, "#0d0f13");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height);

  // সূক্ষ্ম কনক্রিট গ্রিড/হাইট লাইন (Mugshot wall style)
  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 1;
  for (let y = 130; y <= 690; y += 35) {
    ctx.beginPath();
    ctx.moveTo(45, y);
    ctx.lineTo(width - 45, y);
    ctx.stroke();
  }

  // ২. টপ প্রিজন হেডার ব্যানার
  ctx.fillStyle = "#b91c1c";
  ctx.fillRect(45, 34, width - 90, 68);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 36px Sans";
  ctx.textAlign = "center";
  ctx.fillText("MAXIMUM SECURITY PRISON", width / 2, 80);

  // ৩. প্রোফাইল ছবি ফ্রেম এরিয়া
  const frameX = 65;
  const frameY = 122;
  const frameW = width - 130;
  const frameH = 560;

  ctx.save();
  ctx.beginPath();
  ctx.rect(frameX, frameY, frameW, frameH);
  ctx.clip();

  // ইউজারের প্রোফাইল ছবি আঁকা (সেন্টার-ক্রপ করে)
  const avatarImg = await loadImage(avatarBuffer);
  const scale = Math.max(frameW / avatarImg.width, frameH / avatarImg.height);
  const drawW = avatarImg.width * scale;
  const drawH = avatarImg.height * scale;
  const drawX = frameX + (frameW - drawW) / 2;
  const drawY = frameY + (frameH - drawH) / 2;

  ctx.drawImage(avatarImg, drawX, drawY, drawW, drawH);

  // হালকা মুডি/ডিস্যাচুরেটেড প্রিজন লাইটিং ওভারলে
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.fillRect(frameX, frameY, frameW, frameH);

  // ভিনেট শ্যাডো (চারপাশে অন্ধকার ভাব)
  const vignette = ctx.createRadialGradient(
    width / 2,
    frameY + frameH / 2,
    frameW * 0.25,
    width / 2,
    frameY + frameH / 2,
    frameW * 0.72
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.65)");
  ctx.fillStyle = vignette;
  ctx.fillRect(frameX, frameY, frameW, frameH);

  // ৪. রিয়ালিস্টিক মেটালিক জেলের লোহার শিক (Vertical Iron Bars)
  const barCount = 7;
  const spacing = frameW / (barCount + 1);
  const barWidth = 22;

  for (let i = 1; i <= barCount; i++) {
    const bx = frameX + i * spacing - barWidth / 2;

    // শিকের পেছনের ডার্ক শ্যাডো (গভীরতা আনার জন্য)
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillRect(bx + 8, frameY, barWidth, frameH);

    // সিলিন্ড্রিক্যাল মেটাল গ্রেডিয়েন্ট
    const metalGrad = ctx.createLinearGradient(bx, 0, bx + barWidth, 0);
    metalGrad.addColorStop(0, "#18181b");
    metalGrad.addColorStop(0.25, "#71717a");
    metalGrad.addColorStop(0.45, "#d4d4d8");
    metalGrad.addColorStop(0.7, "#3f3f46");
    metalGrad.addColorStop(1, "#09090b");

    ctx.fillStyle = metalGrad;
    ctx.fillRect(bx, frameY, barWidth, frameH);

    // শিকের গায়ে হালকা মরিচা/স্ক্র্যাচ হাইলাইট
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(bx + 5, frameY, 2, frameH);
  }

  // ৫. আড়াআড়ি ২টি ভারী স্টিল ক্রসবার ও রিভেট (Bolts)
  const crossBarsY = [frameY + 125, frameY + frameH - 125];
  for (const cy of crossBarsY) {
    const crossGrad = ctx.createLinearGradient(0, cy, 0, cy + 28);
    crossGrad.addColorStop(0, "#52525b");
    crossGrad.addColorStop(0.4, "#27272a");
    crossGrad.addColorStop(1, "#09090b");

    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillRect(frameX, cy + 6, frameW, 28);

    ctx.fillStyle = crossGrad;
    ctx.fillRect(frameX, cy, frameW, 28);

    // প্রতিটা ভার্টিক্যাল বারে স্টিল রিভেট/বোল্ট
    for (let i = 1; i <= barCount; i++) {
      const rx = frameX + i * spacing;
      ctx.fillStyle = "#a1a1aa";
      ctx.beginPath();
      ctx.arc(rx, cy + 14, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ৬. কোণাকুণি "LOCKED UP" স্ট্যাম্প
  ctx.save();
  ctx.translate(width / 2, frameY + frameH - 72);
  ctx.rotate((-7 * Math.PI) / 180);
  ctx.strokeStyle = "rgba(239, 68, 68, 0.88)";
  ctx.lineWidth = 5;
  ctx.strokeRect(-145, -28, 290, 56);
  ctx.fillStyle = "rgba(239, 68, 68, 0.92)";
  ctx.font = "bold 32px Sans";
  ctx.textAlign = "center";
  ctx.fillText("LOCKED UP", 0, 11);
  ctx.restore();

  ctx.restore();

  // ফ্রেমের আউটার স্টিল বর্ডার
  ctx.strokeStyle = "#52525b";
  ctx.lineWidth = 6;
  ctx.strokeRect(frameX, frameY, frameW, frameH);

  // ৭. নিচের প্রিজনার ইনফো প্লেট (Mugshot Slate)
  const slateY = 702;
  ctx.fillStyle = "#090a0d";
  ctx.fillRect(65, slateY, frameW, 122);
  ctx.strokeStyle = "#3f3f46";
  ctx.lineWidth = 2;
  ctx.strokeRect(65, slateY, frameW, 122);

  const safeName = targetName.length > 26 ? `${targetName.slice(0, 24)}...` : targetName;
  const prisonerNo = `INMATE-${uid.slice(-8)}`;

  ctx.textAlign = "left";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 28px Sans";
  ctx.fillText(`NAME : ${safeName.toUpperCase()}`, 90, slateY + 48);

  ctx.fillStyle = "#f87171";
  ctx.font = "bold 22px Sans";
  ctx.fillText(`ID   : ${prisonerNo}   •   CELL: B-09`, 90, slateY + 90);

  const buffer = canvas.toBuffer("image/png");
  await fs.outputFile(outputPath, buffer);
}

module.exports = {
  config: {
    name: "jail",
    aliases: ["prison", "arrest", "lockup"],
    version: "1.0",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Put a user behind realistic prison bars",
      bn: "মেনশন বা রিপ্লাই করা ইউজারকে জেলের শিকের ভেতর পাঠায়"
    },
    longDescription: {
      en: "Generates a realistic prison cell card using the mentioned or replied user's profile picture",
      bn: "মেনশন বা রিপ্লাই করা ইউজারের প্রোফাইল ছবি দিয়ে রিয়ালিস্টিক জেল কার্ড তৈরি করে"
    },
    category: "fun",
    guide: {
      en:
        "{pn} @mention — jail the mentioned user\n" +
        "Reply to someone's message with {pn} — jail that user\n" +
        "{pn} <uid> — jail user by UID",
      bn:
        "{pn} @মেনশন — মেনশন করা ইউজারকে জেলে পাঠান\n" +
        "কারো মেসেজে রিপ্লাই দিয়ে {pn} লিখুন\n" +
        "{pn} <uid> — সরাসরি UID দিয়ে জেলে পাঠান"
    }
  },

  onStart: async function ({ api, event, args, message, usersData }) {
    let targetUid = null;

    // ১. রিপ্লাই চেক
    if (event.messageReply?.senderID) {
      targetUid = String(event.messageReply.senderID);
    }
    // ২. মেনশন চেক
    else if (event.mentions && Object.keys(event.mentions).length > 0) {
      targetUid = String(Object.keys(event.mentions)[0]);
    }
    // ৩. সরাসরি UID আর্গুমেন্ট চেক
    else if (args[0] && /^\d+$/.test(args[0])) {
      targetUid = String(args[0]);
    }

    if (!targetUid) {
      return message.reply("Please mention someone, reply to their message, or provide a valid user ID.");
    }

    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);

    const outPath = path.join(cacheDir, `jail_${targetUid}_${Date.now()}.png`);

    try {
      const [avatarBuffer, targetName] = await Promise.all([
        fetchAvatarBuffer(targetUid, api),
        resolveTargetName(targetUid, event, api, usersData)
      ]);

      await renderRealisticJailCard(avatarBuffer, targetName, targetUid, outPath);

      await message.reply({
        body: `🚔 ${targetName} has been locked behind bars!`,
        attachment: fs.createReadStream(outPath)
      });
    } catch (err) {
      const reason = err?.message ? `: ${err.message}` : "";
      return message.reply(`Failed to generate jail card${reason}.`);
    } finally {
      setTimeout(() => {
        fs.remove(outPath).catch(() => {});
      }, 5000);
    }
  }
};
