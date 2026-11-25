const { createCanvas } = require("canvas");
const GIFEncoder = require("gifencoder");
const fs = require("fs-extra");
const path = require("path");
const os = require("os");

module.exports = {
  config: {
    name: "uptime2",
    aliases: ["upt2", "animupt"],
    version: "2.0",
    author: "ZYNX",
    countDown: 8,
    role: 0,
    shortDescription: {
      en: "Animated GIF uptime card",
      bn: "অ্যানিমেটেড GIF আপটাইম কার্ড"
    },
    longDescription: {
      en: "Generates a multi-animation real uptime GIF card",
      bn: "রিয়েল আপটাইম ও একাধিক অ্যানিমেশনসহ GIF কার্ড তৈরি করে"
    },
    category: "system",
    guide: {
      en: "{pn}",
      bn: "{pn}"
    }
  },

  onStart: async function ({ message }) {
    const startExec = Date.now();
    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);

    const gifPath = path.join(cacheDir, `uptime2_${Date.now()}_${Math.floor(Math.random() * 1000)}.gif`);

    // রিয়েল সিস্টেম ডেটা সংগ্রহ
    const uptimeSec = process.uptime();
    const days = Math.floor(uptimeSec / 86400);
    const hours = Math.floor((uptimeSec % 86400) / 3600);
    const minutes = Math.floor((uptimeSec % 3600) / 60);
    const seconds = Math.floor(uptimeSec % 60);

    const uptimeStr = `${days}d ${hours}h ${minutes}m ${seconds}s`;
    const ramUsedMB = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    const ramTotalGB = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
    const ramPercent = Math.min(100, Math.round((process.memoryUsage().rss / os.totalmem()) * 100));
    const load1m = os.loadavg()[0] ? os.loadavg()[0].toFixed(2) : "0.00";
    const ping = Date.now() - startExec;

    const width = 800;
    const height = 420;
    const totalFrames = 16;

    // ভাসমান পার্টিকেলগুলোর প্রাথমিক পজিশন
    const particles = Array.from({ length: 28 }, (_, idx) => ({
      x: ((idx * 97) % (width - 60)) + 30,
      y: ((idx * 61) % (height - 60)) + 30,
      r: (idx % 3) + 1.5,
      vx: ((idx % 2 === 0 ? 1 : -1) * (0.8 + (idx % 4) * 0.35)),
      vy: ((idx % 3 === 0 ? -1 : 1) * (0.6 + (idx % 3) * 0.3))
    }));

    const encoder = new GIFEncoder(width, height);
    const outStream = fs.createWriteStream(gifPath);
    encoder.createReadStream().pipe(outStream);

    encoder.start();
    encoder.setRepeat(0);   // 0 = অসীম লুপ
    encoder.setDelay(90);   // প্রতি ফ্রেম 90ms (~11 fps)
    encoder.setQuality(12); // স্পিড ও কোয়ালিটির ব্যালেন্স

    for (let f = 0; f < totalFrames; f++) {
      const progress = f / totalFrames;
      const wave = Math.sin(progress * Math.PI * 2);
      const pulse = (Math.sin(progress * Math.PI * 4) + 1) / 2;

      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext("2d");

      // ১. ডার্ক সাইবার গ্রেডিয়েন্ট ব্যাকগ্রাউন্ড
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, "#050814");
      bgGrad.addColorStop(0.5, "#0c1428");
      bgGrad.addColorStop(1, "#120824");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // ২. মুভিং গ্রিড লাইন
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 1;
      const gridOffset = (f * 6) % 40;
      for (let gx = -40 + gridOffset; gx < width; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = -40 + gridOffset; gy < height; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // ৩. অ্যানিমেটেড পার্টিকেল ও কানেক্টিং লাইন
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const px = (((p.x + p.vx * f * 3) % (width - 40)) + (width - 40)) % (width - 40) + 20;
        const py = (((p.y + p.vy * f * 3) % (height - 40)) + (height - 40)) % (height - 40) + 20;

        ctx.fillStyle = i % 2 === 0 ? `rgba(0, 245, 212, ${0.45 + pulse * 0.4})` : `rgba(168, 85, 247, ${0.45 + (1 - pulse) * 0.4})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // ৪. পালসিং নিয়নের বর্ডার
      const borderGrad = ctx.createLinearGradient(0, 0, width, height);
      borderGrad.addColorStop(0, `rgba(0, 245, 212, ${0.5 + pulse * 0.5})`);
      borderGrad.addColorStop(0.5, `rgba(56, 189, 248, ${0.5 + (1 - pulse) * 0.5})`);
      borderGrad.addColorStop(1, `rgba(236, 72, 153, ${0.5 + pulse * 0.5})`);

      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = 4;
      ctx.strokeRect(16, 16, width - 32, height - 32);

      // ৫. স্ক্যানলাইন অ্যানিমেশন
      const scanY = 24 + ((f / totalFrames) * (height - 48));
      const scanGrad = ctx.createLinearGradient(0, scanY - 12, 0, scanY + 12);
      scanGrad.addColorStop(0, "rgba(0, 245, 212, 0)");
      scanGrad.addColorStop(0.5, "rgba(0, 245, 212, 0.16)");
      scanGrad.addColorStop(1, "rgba(0, 245, 212, 0)");
      ctx.fillStyle = scanGrad;
      ctx.fillRect(20, scanY - 12, width - 40, 24);

      // ৬. হেডার ও লাইভ ইন্ডিকেটর ডট
      const dotRadius = 6 + pulse * 3;
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.arc(54, 62, dotRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 32px Sans";
      ctx.fillText("SYSTEM LIVE TELEMETRY", 76, 72);

      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 18px Sans";
      ctx.fillText(`ONLINE • ${os.platform().toUpperCase()}`, width - 235, 68);

      // ৭. রিয়েল আপটাইম ও মেট্রিক্স কার্ড
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.fillRect(42, 98, width - 84, 235);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(42, 98, width - 84, 235);

      ctx.fillStyle = "#00f5d4";
      ctx.font = "bold 30px Sans";
      ctx.fillText(`UPTIME : ${uptimeStr}`, 65, 148);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 23px Sans";
      ctx.fillText(`RAM    : ${ramUsedMB} MB / ${ramTotalGB} GB (${ramPercent}%)`, 65, 195);
      ctx.fillText(`PING   : ${ping} ms   |   LOAD : ${load1m}`, 65, 235);

      // ৮. অ্যানিমেটেড ওয়েভ/প্রোগ্রেস বার
      const barX = 65;
      const barY = 268;
      const barW = width - 130;
      const barH = 18;

      ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
      ctx.fillRect(barX, barY, barW, barH);

      const activeW = Math.max(40, Math.min(barW, ((ramPercent + 15 + wave * 6) / 100) * barW));
      const barGrad = ctx.createLinearGradient(barX, 0, barX + activeW, 0);
      barGrad.addColorStop(0, "#00f5d4");
      barGrad.addColorStop(1, "#a855f7");
      ctx.fillStyle = barGrad;
      ctx.fillRect(barX, barY, activeW, barH);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "16px Sans";
      ctx.fillText(`CORE PULSE: ${Math.round(50 + pulse * 50)}%   |   PID: ${process.pid}`, 65, 314);

      // ৯. সব ফ্রেমে ছোট করে "made by ZYNX"
      ctx.fillStyle = "rgba(248, 250, 252, 0.75)";
      ctx.font = "italic 14px Sans";
      ctx.fillText("made by ZYNX", width - 132, height - 24);

      encoder.addFrame(ctx);
    }

    encoder.finish();

    await new Promise((resolve, reject) => {
      outStream.on("finish", resolve);
      outStream.on("error", reject);
    });

    try {
      await message.reply({
        body: `⚡ 𝐔𝐏𝐓𝐈𝐌𝐄 𝟐 (𝐀𝐍𝐈𝐌𝐀𝐓𝐄𝐃 𝐆𝐈𝐅)\n⏱️ ${uptimeStr}\n💾 RAM: ${ramUsedMB} MB | 📶 Ping: ${ping}ms\n\nmade by ZYNX`,
        attachment: fs.createReadStream(gifPath)
      });
    } finally {
      // সেন্ড হওয়ার পর টেম্পোরারি GIF ফাইল মুছে ফেলা যাতে স্টোরেজ না ভরে
      setTimeout(() => {
        fs.remove(gifPath).catch(() => {});
      }, 4000);
    }
  }
};
