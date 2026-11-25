const { createCanvas } = require("canvas");
const fs = require("fs-extra");
const path = require("path");

const cacheDir = path.join(__dirname, "cache");
const usageFile = path.join(cacheDir, "cmd_usage.json");

function loadUsageData() {
  fs.ensureFileSync(usageFile);
  try {
    const raw = fs.readFileSync(usageFile, "utf8").trim();
    if (!raw) {
      const init = { totalExecutions: 0, counts: {} };
      fs.writeFileSync(usageFile, JSON.stringify(init, null, 2));
      return init;
    }
    const parsed = JSON.parse(raw);
    return {
      totalExecutions: Number(parsed.totalExecutions) || 0,
      counts: parsed.counts && typeof parsed.counts === "object" ? parsed.counts : {}
    };
  } catch {
    return { totalExecutions: 0, counts: {} };
  }
}

function saveUsageData(data) {
  fs.ensureFileSync(usageFile);
  fs.writeFileSync(usageFile, JSON.stringify(data, null, 2));
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function renderCmdRankCanvas(rankedList, totalExecutions, uniqueCount, outputPath) {
  const width = 960;
  const headerH = 165;
  const rowH = 68;
  const rowGap = 14;
  const footerH = 60;
  const rowsCount = Math.max(rankedList.length, 1);
  const height = headerH + rowsCount * (rowH + rowGap) + footerH;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  // ১. ডিপ স্পেস / সাইবার ডার্ক ব্যাকগ্রাউন্ড গ্রেডিয়েন্ট
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#080c14");
  bgGrad.addColorStop(0.5, "#0d1424");
  bgGrad.addColorStop(1, "#070a11");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // সূক্ষ্ম ব্যাকগ্রাউন্ড গ্রিড লাইন
  ctx.strokeStyle = "rgba(56, 189, 248, 0.045)";
  ctx.lineWidth = 1;
  for (let gx = 0; gx < width; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 0; gy < height; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // আউটার নিয়ন বর্ডার ফ্রেম
  drawRoundedRect(ctx, 18, 18, width - 36, height - 36, 22);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // ২. হেডার সেকশন
  const padX = 48;
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 16px Sans";
  ctx.fillText("SYSTEM ANALYTICS  •  LIVE TELEMETRY", padX, 62);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 36px Sans";
  ctx.fillText("TOP COMMAND LEADERBOARD", padX, 106);

  // ডানপাশে সামারি পিল ব্যাজ (Total Runs & Tracked Cmds)
  const pillW = 275;
  const pillH = 64;
  const pillX = width - padX - pillW;
  const pillY = 48;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 14);
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 14px Sans";
  ctx.fillText("TOTAL RUNS", pillX + 20, pillY + 24);
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 24px Sans";
  ctx.fillText(totalExecutions.toLocaleString(), pillX + 20, pillY + 51);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 14px Sans";
  ctx.fillText("ACTIVE CMDS", pillX + 152, pillY + 24);
  ctx.fillStyle = "#a855f7";
  ctx.font = "bold 24px Sans";
  ctx.fillText(String(uniqueCount), pillX + 152, pillY + 51);

  // হেডার ডিভাইডার লাইন
  const divGrad = ctx.createLinearGradient(padX, 0, width - padX, 0);
  divGrad.addColorStop(0, "rgba(56, 189, 248, 0.6)");
  divGrad.addColorStop(0.5, "rgba(168, 85, 247, 0.5)");
  divGrad.addColorStop(1, "rgba(56, 189, 248, 0.08)");
  ctx.strokeStyle = divGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, 134);
  ctx.lineTo(width - padX, 134);
  ctx.stroke();

  // ৩. র‍্যাংকিং লিস্ট রো রেন্ডারিং
  if (rankedList.length === 0) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "24px Sans";
    ctx.fillText("No command usage recorded yet. Run some commands first!", padX, headerH + 45);
  } else {
    const maxCount = rankedList[0].count || 1;
    const cardW = width - padX * 2;

    rankedList.forEach((item, index) => {
      const rank = index + 1;
      const y = headerH + index * (rowH + rowGap);

      // র‍্যাংক অনুযায়ী থিম কালার
      let accent = "#38bdf8";
      let badgeBg = "rgba(56, 189, 248, 0.16)";
      let rowBg = "rgba(15, 23, 42, 0.72)";
      let rowBorder = "rgba(148, 163, 184, 0.14)";

      if (rank === 1) {
        accent = "#fbbf24"; // Gold
        badgeBg = "rgba(251, 191, 36, 0.2)";
        rowBg = "rgba(251, 191, 36, 0.07)";
        rowBorder = "rgba(251, 191, 36, 0.45)";
      } else if (rank === 2) {
        accent = "#e2e8f0"; // Silver
        badgeBg = "rgba(226, 232, 240, 0.18)";
        rowBorder = "rgba(226, 232, 240, 0.32)";
      } else if (rank === 3) {
        accent = "#fb923c"; // Bronze
        badgeBg = "rgba(251, 146, 60, 0.18)";
        rowBorder = "rgba(251, 146, 60, 0.32)";
      }

      // রো কার্ড ব্যাকগ্রাউন্ড
      drawRoundedRect(ctx, padX, y, cardW, rowH, 14);
      ctx.fillStyle = rowBg;
      ctx.fill();
      ctx.strokeStyle = rowBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // র‍্যাংক ব্যাজ (#1, #2, ...)
      const badgeW = 54;
      const badgeH = 42;
      const badgeX = padX + 14;
      const badgeY = y + (rowH - badgeH) / 2;

      drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 10);
      ctx.fillStyle = badgeBg;
      ctx.fill();

      ctx.fillStyle = accent;
      ctx.font = "bold 21px Sans";
      const rankLabel = `#${rank}`;
      const rankTextW = ctx.measureText(rankLabel).width;
      ctx.fillText(rankLabel, badgeX + (badgeW - rankTextW) / 2, badgeY + 28);

      // কমান্ড নাম ও অথর
      const nameX = badgeX + badgeW + 20;
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 24px Sans";
      ctx.fillText(item.name, nameX, y + 32);

      ctx.fillStyle = "#64748b";
      ctx.font = "15px Sans";
      ctx.fillText(`author: ${item.author}`, nameX, y + 54);

      // প্রোগ্রেস বার (মাঝখানে)
      const barX = padX + 345;
      const barW = 320;
      const barH = 14;
      const barY = y + (rowH - barH) / 2;

      drawRoundedRect(ctx, barX, barY, barW, barH, 7);
      ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
      ctx.fill();

      const ratio = Math.max(0.06, Math.min(1, item.count / maxCount));
      const fillW = Math.round(barW * ratio);
      const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      if (rank === 1) {
        barGrad.addColorStop(0, "#f59e0b");
        barGrad.addColorStop(1, "#fde047");
      } else {
        barGrad.addColorStop(0, "#0284c7");
        barGrad.addColorStop(1, "#a855f7");
      }

      drawRoundedRect(ctx, barX, barY, fillW, barH, 7);
      ctx.fillStyle = barGrad;
      ctx.fill();

      // ডানপাশে ইউসেজ কাউন্ট ও পার্সেন্টেজ
      const sharePct = totalExecutions > 0 ? ((item.count / totalExecutions) * 100).toFixed(1) : "0.0";
      const countText = `${item.count.toLocaleString()} uses`;
      ctx.fillStyle = accent;
      ctx.font = "bold 22px Sans";
      const countW = ctx.measureText(countText).width;
      ctx.fillText(countText, padX + cardW - 22 - countW, y + 33);

      const pctText = `${sharePct}% share`;
      ctx.fillStyle = "#94a3b8";
      ctx.font = "14px Sans";
      const pctW = ctx.measureText(pctText).width;
      ctx.fillText(pctText, padX + cardW - 22 - pctW, y + 53);
    });
  }

  // ৪. ফুটার এবং সাইডে ছোট করে "made by ZYNX" ওয়াটারমার্ক
  const footerY = height - 30;
  ctx.fillStyle = "#475569";
  ctx.font = "14px Sans";
  ctx.fillText(`Generated: ${new Date().toLocaleString("en-US", { hour12: true })}`, padX, footerY);

  const creditText = "made by ZYNX";
  ctx.fillStyle = "rgba(148, 163, 184, 0.75)";
  ctx.font = "bold 15px Sans";
  const creditW = ctx.measureText(creditText).width;
  ctx.fillText(creditText, width - padX - creditW, footerY);

  await fs.outputFile(outputPath, canvas.toBuffer("image/png"));
}

module.exports = {
  config: {
    name: "cmdrank",
    aliases: ["topcmd", "cmdstats", "mostused"],
    version: "1.0",
    author: "ZYNX",
    countDown: 4,
    role: 0,
    shortDescription: {
      en: "Render a high-level Canvas leaderboard of the most used bot commands",
      bn: "সবচেয়ে বেশি ব্যবহৃত কমান্ডগুলোর হাই-লেভেল Canvas র‍্যাংকিং কার্ড দেখায়"
    },
    longDescription: {
      en: "Automatically tracks command executions across the bot and renders a sleek dark-neon Canvas leaderboard",
      bn: "বটের সব কমান্ড ব্যবহার অটো ট্র্যাক করে ডার্ক-নিয়ন Canvas কার্ডে টপ কমান্ড লিস্ট দেখায়"
    },
    category: "info",
    guide: {
      en:
        "{pn} — show top 10 most used commands on a Canvas card\n" +
        "{pn} reset — reset command usage statistics (Bot Admin)",
      bn:
        "{pn} — টপ ১০ কমান্ডের Canvas র‍্যাংকিং কার্ড দেখুন\n" +
        "{pn} reset — কমান্ড ইউসেজ ডাটা রিসেট করুন (বট অ্যাডমিন)"
    }
  },

  // বটের যেকোনো কমান্ড চালানো হলেই অটোমেটিক কাউন্ট ট্র্যাক করবে
  onChat: async function ({ event, threadsData }) {
    try {
      const body = (event.body || "").trim();
      if (!body) return;

      const threadPrefix =
        (await threadsData?.get?.(event.threadID, "data.prefix")) ||
        global.GoatBot?.config?.prefix ||
        "";

      let content = body;
      if (threadPrefix && content.startsWith(threadPrefix)) {
        content = content.slice(threadPrefix.length).trim();
      } else if (!threadPrefix) {
        // প্রিফিক্স ছাড়া কমান্ড চালানোর ক্ষেত্রে প্রথম শব্দ নেওয়া
      } else {
        return;
      }

      const firstWord = content.split(/\s+/)[0]?.toLowerCase();
      if (!firstWord) return;

      const commandsMap = global.GoatBot?.commands;
      const aliasesMap = global.GoatBot?.aliases;
      if (!commandsMap) return;

      let resolvedCmdName = null;
      if (commandsMap.has(firstWord)) {
        resolvedCmdName = firstWord;
      } else if (aliasesMap?.has(firstWord)) {
        resolvedCmdName = aliasesMap.get(firstWord);
      }

      if (!resolvedCmdName) return;

      const store = loadUsageData();
      store.totalExecutions += 1;
      store.counts[resolvedCmdName] = (store.counts[resolvedCmdName] || 0) + 1;
      saveUsageData(store);
    } catch {}
  },

  onStart: async function ({ args, message, role }) {
    const sub = (args[0] || "").toLowerCase();

    if (sub === "reset" || sub === "clear") {
      if (role < 2) {
        return message.reply("⛔ Access Denied: Only Bot Admin can reset command usage stats.");
      }
      saveUsageData({ totalExecutions: 0, counts: {} });
      return message.reply("🧹 Command usage statistics have been reset.");
    }

    const store = loadUsageData();
    const commandsMap = global.GoatBot?.commands;

    const entries = Object.entries(store.counts)
      .filter(([, count]) => count > 0)
      .map(([name, count]) => {
        const mod = commandsMap?.get(name);
        return {
          name,
          count,
          author: mod?.config?.author || "ZYNX"
        };
      })
      .sort((a, b) => b.count - a.count);

    const top10 = entries.slice(0, 10);

    await fs.ensureDir(cacheDir);
    const outPath = path.join(cacheDir, `cmdrank_${Date.now()}.png`);

    try {
      await renderCmdRankCanvas(top10, store.totalExecutions, entries.length, outPath);
      await message.reply({
        attachment: fs.createReadStream(outPath)
      });
    } catch (err) {
      return message.reply(`Failed to render cmdrank card: ${err.message}`);
    } finally {
      setTimeout(() => {
        fs.remove(outPath).catch(() => {});
      }, 6000);
    }
  }
};
