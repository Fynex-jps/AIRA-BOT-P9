const fs = require("fs");
const path = require("path");
const Canvas = require("canvas");

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

module.exports = {
  config: {
    name: "up",
    aliases: ["uptime", "upt"],
    version: "1.8",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Bot Status"
    },
    longDescription: {
      en: "Background card with clean spacing showing live bot uptime and stats."
    },
    category: "system",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ message, api, event }) {
    const startTime = Date.now();
    let filePath = null;

    try {
      if (event?.messageID) {
        api.setMessageReaction("⏳", event.messageID, () => {}, true);
      }

      const uptime = process.uptime();
      const h = Math.floor(uptime / 3600);
      const m = Math.floor((uptime % 3600) / 60);
      const s = Math.floor(uptime % 60);
      const uptimeStr = `${h}h ${m}m ${s}s`;

      const ping = Math.max(1, Date.now() - startTime);
      const memUsedNum = process.memoryUsage().heapUsed / 1024 / 1024;
      const memTotalNum = Math.max(1, process.memoryUsage().heapTotal / 1024 / 1024);
      const memUsed = memUsedNum.toFixed(2);
      const memTotal = memTotalNum.toFixed(2);
      const memPercent = Number(((memUsedNum / memTotalNum) * 100).toFixed(1));

      const cpuUsage = Math.min(
        ((process.cpuUsage().user + process.cpuUsage().system) / 1000000) % 100,
        100
      );

      const nodeVersion = process.version;

      const canvas = Canvas.createCanvas(1400, 900);
      const ctx = canvas.getContext("2d");

      const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      bg.addColorStop(0, "#000428");
      bg.addColorStop(1, "#004e92");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const containerX = 30;
      const containerY = 30;
      const containerW = canvas.width - 60;
      const containerH = canvas.height - 60;

      ctx.fillStyle = "rgba(255,255,255,0.07)";
      roundRectPath(ctx, containerX, containerY, containerW, containerH, 45);
      ctx.fill();

      ctx.fillStyle = "rgba(0,0,0,0.35)";
      roundRectPath(ctx, containerX, containerY, containerW, 150, 45);
      ctx.fill();

      ctx.font = "bold 78px 'Segoe UI', Arial, sans-serif";
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.fillText("📉 BOT STATUS DASHBOARD", canvas.width / 2, containerY + 95);

      ctx.font = "italic 30px 'Segoe UI', Arial, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.fillText("All systems running smoothly", canvas.width / 2, containerY + 130);

      const stats = [
        {
          icon: "⏰",
          title: "SYSTEM UPTIME",
          value: uptimeStr,
          sub: "Running Time",
          color: "#FFD700",
          bar: Math.min((uptime / 3600) * 4.1667, 100)
        },
        {
          icon: "📡",
          title: "NETWORK PING",
          value: `${ping} ms`,
          sub: "Latency",
          color: "#00FFAA",
          bar: Math.min(ping / 10, 100)
        },
        {
          icon: "💾",
          title: "MEMORY USAGE",
          value: `${memUsed} MB`,
          sub: `${memPercent}% of ${memTotal}MB`,
          color: "#00FF00",
          bar: memPercent
        },
        {
          icon: "📊",
          title: "CPU LOAD",
          value: `${cpuUsage.toFixed(1)}%`,
          sub: "Processor",
          color: "#FFAA00",
          bar: cpuUsage
        },
        {
          icon: "⚒️",
          title: "NODE VERSION",
          value: nodeVersion,
          sub: "Runtime",
          color: "#9D4EDD",
          bar: 100
        },
        {
          icon: "👑",
          title: "BOT OWNER",
          value: "ZYNX",
          sub: "Administrator",
          color: "#FFA500",
          bar: 100
        }
      ];

      const boxW = (containerW - 120) / 2;
      const boxH = 190;
      const startX = containerX + 40;
      const startY = containerY + 180;

      stats.forEach((s, i) => {
        const row = Math.floor(i / 2);
        const col = i % 2;
        const x = startX + col * (boxW + 40);
        const y = startY + row * (boxH + 30);

        ctx.textAlign = "left";
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        roundRectPath(ctx, x, y, boxW, boxH, 28);
        ctx.fill();

        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.font = "bold 58px 'Segoe UI', Arial, sans-serif";
        ctx.fillStyle = s.color;
        ctx.fillText(s.icon, x + 35, y + 75);

        ctx.font = "bold 28px 'Segoe UI', Arial, sans-serif";
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(s.title, x + 200, y + 55);

        ctx.font = "18px 'Segoe UI', Arial, sans-serif";
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.fillText(s.sub, x + 150, y + 90);

        ctx.font = "bold 42px 'Segoe UI', Arial, sans-serif";
        ctx.fillStyle = s.color;
        ctx.textAlign = "right";
        ctx.fillText(s.value, x + boxW - 35, y + 145);
        ctx.textAlign = "left";

        const barY = y + boxH - 30;
        const barW = boxW - 70;
        const clampedBar = Math.max(0, Math.min(Number(s.bar) || 0, 100));

        ctx.fillStyle = "rgba(255,255,255,0.15)";
        roundRectPath(ctx, x + 35, barY, barW, 12, 6);
        ctx.fill();

        ctx.fillStyle = s.color;
        roundRectPath(ctx, x + 35, barY, (barW * clampedBar) / 100, 12, 6);
        ctx.fill();

        ctx.font = "bold 16px 'Segoe UI', Arial, sans-serif";
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.fillText(`${clampedBar.toFixed(1)}%`, x + 35 + barW / 2, barY - 12);
        ctx.textAlign = "left";
      });

      filePath = path.join(__dirname, `uptime-${Date.now()}.png`);
      fs.writeFileSync(filePath, canvas.toBuffer("image/png"));

      if (event?.messageID) {
        api.setMessageReaction("✅", event.messageID, () => {}, true);
      }

      await message.reply({
        body: "◢◤━━━━━━━━━━━━━━━━◥◣\n      𝐙𝐘𝐍𝐗 𝐀𝐈 𝐔𝐏𝐓𝐈𝐌𝐄\n          𝗢𝗪𝗡𝗘𝗥:- 𝐙𝐘𝐍𝐗\n◥◣━━━━━━━━━━━━━━━━◢◤",
        attachment: fs.createReadStream(filePath)
      });
    } catch (err) {
      console.error("Uptime error:", err);
      if (event?.messageID) {
        api.setMessageReaction("❌", event.messageID, () => {}, true);
      }
      await message.reply("❌ Dashboard generate problem.");
    } finally {
      if (filePath) {
        setTimeout(() => {
          try {
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          } catch (_) {}
        }, 3000);
      }
    }
  }
};
