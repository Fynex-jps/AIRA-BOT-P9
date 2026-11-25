const os = require("os");
const { createCanvas } = require("canvas");

module.exports = {
  config: {
    name: "bothealth",
    aliases: ["health", "healthcheck"],
    version: "2.0",
    author: "Zynx",
    countDown: 5,
    role: 0,
    category: "system",
    description: "Canvas bot health dashboard"
  },

  onStart: async function ({ message }) {
    try {
      const canvas = createCanvas(1200, 800);
      const ctx = canvas.getContext("2d");

      const W = 1200, H = 800;

      const formatBytes = (bytes) => {
        if (bytes >= 1024 ** 3)
          return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
        return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
      };

      const formatTime = (sec) => {
        sec = Math.floor(sec);
        const d = Math.floor(sec / 86400);
        const h = Math.floor((sec % 86400) / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        return `${d}d ${h}h ${m}m ${s}s`;
      };

      const totalRAM = os.totalmem();
      const freeRAM = os.freemem();
      const usedRAM = totalRAM - freeRAM;
      const ramPercent = Math.min(100, (usedRAM / totalRAM) * 100);

      const proc = process.memoryUsage();
      const cpu = os.cpus();
      const load = os.loadavg();

      // Background
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#090b18");
      bg.addColorStop(0.5, "#15102a");
      bg.addColorStop(1, "#080812");

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Decorative circles
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        ctx.arc(100 + i * 100, 50, 2, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(168,85,247,0.3)";
        ctx.fill();
      }

      // Helpers
      function roundedRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
      }

      function card(x, y, w, h) {
        roundedRect(x, y, w, h, 24);
        ctx.fillStyle = "#17172a";
        ctx.fill();

        ctx.strokeStyle = "rgba(168,85,247,0.30)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      function text(txt, x, y, size, color = "#ffffff", weight = "bold") {
        ctx.font = `${weight} ${size}px Sans`;
        ctx.fillStyle = color;
        ctx.fillText(txt, x, y);
      }

      function bar(x, y, w, percent) {
        roundedRect(x, y, w, 18, 9);
        ctx.fillStyle = "#303047";
        ctx.fill();

        const p = Math.max(0, Math.min(100, percent));
        const fillW = w * p / 100;

        if (fillW > 0) {
          roundedRect(x, y, Math.max(fillW, 10), 18, 9);

          const grad = ctx.createLinearGradient(x, y, x + w, y);
          grad.addColorStop(0, "#9333ea");
          grad.addColorStop(1, "#c084fc");

          ctx.fillStyle = grad;
          ctx.fill();
        }
      }

      // Header
      text("GOATBOT PRO", 60, 95, 48, "#ffffff");
      text("SYSTEM HEALTH DASHBOARD", 60, 140, 22, "#c084fc");

      roundedRect(920, 65, 220, 55, 18);
      ctx.fillStyle = "#123c2a";
      ctx.fill();

      text("● ONLINE", 960, 100, 26, "#4ade80");

      // RAM card
      card(60, 190, 520, 250);

      text("RAM USAGE", 95, 240, 28, "#c084fc");
      text(`${ramPercent.toFixed(1)}%`, 95, 300, 55);

      bar(95, 325, 440, ramPercent);

      text(`USED  ${formatBytes(usedRAM)}`, 95, 380, 22);
      text(`TOTAL  ${formatBytes(totalRAM)}`, 95, 415, 20, "#a1a1aa");

      // Process card
      card(620, 190, 520, 250);

      text("BOT PROCESS MEMORY", 655, 240, 28, "#c084fc");

      text("RSS", 655, 290, 22, "#a1a1aa");
      text(formatBytes(proc.rss), 850, 290, 30);

      text("HEAP USED", 655, 345, 22, "#a1a1aa");
      text(formatBytes(proc.heapUsed), 850, 345, 30);

      text("HEAP TOTAL", 655, 400, 22, "#a1a1aa");
      text(formatBytes(proc.heapTotal), 850, 400, 30);

      // CPU card
      card(60, 470, 520, 220);

      text("CPU INFORMATION", 95, 525, 28, "#c084fc");

      text(
        cpu[0]?.model?.slice(0, 45) || "Unknown CPU",
        95, 575, 20
      );

      text(`CORES: ${cpu.length}`, 95, 620, 23);
      text(`LOAD 1M: ${load[0].toFixed(2)}`, 95, 660, 22, "#a1a1aa");

      // System card
      card(620, 470, 520, 220);

      text("SYSTEM INFORMATION", 655, 525, 28, "#c084fc");

      text(`OS: ${os.platform()}`, 655, 575, 22);
      text(`NODE: ${process.version}`, 655, 615, 22);
      text(`BOT UP: ${formatTime(process.uptime())}`, 655, 655, 22);

      // Footer
      ctx.strokeStyle = "#8b5cf6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(60, 735);
      ctx.lineTo(1140, 735);
      ctx.stroke();

      text("GOATBOT PRO 7.1", 60, 770, 22, "#c084fc");
      text("POWERED BY ZYNX", 870, 770, 22, "#ffffff");

      const buffer = canvas.toBuffer("image/png");

      return message.reply({
        body: "⚡ GOATBOT HEALTH DASHBOARD",
        attachment: buffer
      });

    } catch (err) {
      console.error(err);
      return message.reply("❌ Canvas health card failed.");
    }
  }
};
