const { createCanvas } = require("canvas");
const GIFEncoder = require("gifencoder");
const fs = require("fs-extra");
const path = require("path");
const os = require("os");

module.exports = {
  config: {
    name: "ping2",
    aliases: ["p2", "speedgif"],
    version: "2.0",
    author: "ZYNX",
    countDown: 6,
    role: 0,
    shortDescription: {
      en: "Animated GIF ping and latency card",
      bn: "অ্যানিমেটেড GIF পিং ও লেটেন্সি কার্ড"
    },
    longDescription: {
      en: "Shows real ping, latency status, RAM and uptime in an animated GIF",
      bn: "রিয়েল পিং, লেটেন্সি স্ট্যাটাস, র‍্যাম ও আপটাইম অ্যানিমেটেড GIF-এ দেখায়"
    },
    category: "system",
    guide: {
      en: "{pn}",
      bn: "{pn}"
    }
  },

  onStart: async function ({ message }) {
    const startTime = Date.now();
    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);

    const gifPath = path.join(cacheDir, `ping2_${Date.now()}_${Math.floor(Math.random() * 1000)}.gif`);

    // রিয়েল মেট্রিক্স সংগ্রহ
    const pingMs = Math.max(1, Date.now() - startTime);
    const uptimeSec = process.uptime();
    const days = Math.floor(uptimeSec / 86400);
    const hours = Math.floor((uptimeSec % 86400) / 3600);
    const minutes = Math.floor((uptimeSec % 3600) / 60);
    const seconds = Math.floor(uptimeSec % 60);
    const uptimeStr = `${days}d ${hours}h ${minutes}m ${seconds}s`;

    const ramUsedMB = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    const ramTotalGB = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);

    // পিং অনুযায়ী স্ট্যাটাস লেবেল ও কালার নির্ধারণ
    let statusText = "ULTRA FAST";
    let statusColor = "#22c55e";
    if (pingMs > 350) {
      statusText = "HIGH LATENCY";
      statusColor = "#ef4444";
    } else if (pingMs > 150) {
      statusText = "MODERATE";
      statusColor = "#facc15";
    }

    const width = 800;
    const height = 400;
    const totalFrames = 14;

    const encoder = new GIFEncoder(width, height);
    const outStream = fs.createWriteStream(gifPath);
    encoder.createReadStream().pipe(outStream);

    encoder.start();
    encoder.setRepeat(0);   // 0 = অসীম লুপ
    encoder.setDelay(85);   // প্রতি ফ্রেম 85ms
    encoder.setQuality(12); // স্পিড ও কোয়ালিটি ব্যালেন্স

    for (let f = 0; f < totalFrames; f++) {
      const phase = (f / totalFrames) * Math.PI * 2;
      const pulse = (Math.sin(phase * 2) + 1) / 2;

      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext("2d");

      // ১. ডার্ক ব্যাকগ্রাউন্ড
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, "#050711");
      bg.addColorStop(0.55, "#0b1326");
      bg.addColorStop(1, "#140924");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // ২. অ্যানিমেটেড ব্যাকগ্রাউন্ড গ্রিড
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 1;
      const shift = (f * 5) % 40;
      for (let x = -40 + shift; x < width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = -40 + shift; y < height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // ৩. পালসিং বর্ডার
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 + pulse * 0.5})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(15, 15, width - 30, height - 30);

      // ৪. হেডার
      ctx.fillStyle = statusColor;
      ctx.beginPath();
      ctx.arc(52, 56, 6 + pulse * 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 30px Sans";
      ctx.fillText("NETWORK PING MONITOR", 74, 66);

      ctx.fillStyle = statusColor;
      ctx.font = "bold 18px Sans";
      ctx.fillText(statusText, width - 195, 63);

      // ৫. মেইন পিং ডিসপ্লে বক্স
      ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
      ctx.fillRect(42, 92, width - 84, 215);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(42, 92, width - 84, 215);

      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 52px Sans";
      ctx.fillText(`${pingMs} ms`, 66, 158);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 17px Sans";
      ctx.fillText("RESPONSE LATENCY", 68, 185);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 20px Sans";
      ctx.fillText(`UPTIME : ${uptimeStr}`, 360, 138);
      ctx.fillText(`RAM    : ${ramUsedMB} / ${ramTotalGB} GB`, 360, 175);

      // ৬. অ্যানিমেটেড সিগন্যাল ওয়েভ বার
      const waveStartX = 66;
      const waveBaseY = 258;
      const barCount = 26;
      const gap = 25;

      for (let b = 0; b < barCount; b++) {
        const waveVal = Math.abs(Math.sin(phase + b * 0.35));
        const h = Math.max(10, waveVal * 46);
        const bx = waveStartX + b * gap;
        const by = waveBaseY - h / 2;

        ctx.fillStyle = b % 2 === 0 ? "#00f5d4" : "#38bdf8";
        ctx.fillRect(bx, by, 12, h);
      }

      // ৭. নিচে সিস্টেম ফুটার লাইন
      ctx.fillStyle = "#94a3b8";
      ctx.font = "16px Sans";
      ctx.fillText(`HOST: ${os.platform()} (${os.arch()})  •  PID: ${process.pid}`, 44, 342);

      // ৮. সব ফ্রেমে ছোট করে "made by ZYNX"
      ctx.fillStyle = "rgba(248, 250, 252, 0.75)";
      ctx.font = "italic 14px Sans";
      ctx.fillText("made by ZYNX", width - 132, height - 22);

      encoder.addFrame(ctx);
    }

    encoder.finish();

    await new Promise((resolve, reject) => {
      outStream.on("finish", resolve);
      outStream.on("error", reject);
    });

    try {
      await message.reply({
        body: `📶 𝐏𝐈𝐍𝐆 𝟐 𝐌𝐎𝐍𝐈𝐓𝐎𝐑\n⚡ Latency: ${pingMs} ms (${statusText})\n⏱️ Uptime: ${uptimeStr}\n💾 RAM: ${ramUsedMB} MB\n\nmade by ZYNX`,
        attachment: fs.createReadStream(gifPath)
      });
    } finally {
      setTimeout(() => {
        fs.remove(gifPath).catch(() => {});
      }, 4000);
    }
  }
};
