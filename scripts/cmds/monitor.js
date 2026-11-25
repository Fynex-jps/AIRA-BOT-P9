const { createCanvas } = require("canvas");
const os = require("os");
const fs = require("fs");
const path = require("path");

const PAGES = ["overview", "performance", "network", "storage", "settings"];

let lastCPU = null;

function getCPU() {
  const cpus = os.cpus();

  let idle = 0;
  let total = 0;

  for (const cpu of cpus) {
    for (const t of Object.values(cpu.times)) total += t;
    idle += cpu.times.idle;
  }

  const current = { idle, total };

  if (!lastCPU) {
    lastCPU = current;
    return 0;
  }

  const idleDiff = current.idle - lastCPU.idle;
  const totalDiff = current.total - lastCPU.total;

  lastCPU = current;

  if (!totalDiff) return 0;

  return Math.max(
    0,
    Math.min(100, Math.round(100 - idleDiff / totalDiff * 100))
  );
}

function getRAM() {
  const total = os.totalmem();
  const free = os.freemem();

  return {
    total: (total / 1024 ** 3).toFixed(2),
    used: ((total - free) / 1024 ** 3).toFixed(2),
    percent: Math.round((total - free) / total * 100)
  };
}

function getDisk() {
  try {
    if (os.platform() !== "linux") {
      return { total: "N/A", used: "N/A", percent: 0 };
    }

    const { execFileSync } = require("child_process");

    const output = execFileSync("df", ["-k", "/"], {
      encoding: "utf8"
    });

    const line = output.trim().split("\n")[1];
    const p = line.trim().split(/\s+/);

    const total = Number(p[1]);
    const used = Number(p[2]);

    return {
      total: (total / 1024 / 1024).toFixed(2),
      used: (used / 1024 / 1024).toFixed(2),
      percent: Number(p[4].replace("%", ""))
    };
  } catch {
    return { total: "N/A", used: "N/A", percent: 0 };
  }
}

function getNetwork() {
  const interfaces = os.networkInterfaces();
  const list = [];

  for (const name of Object.keys(interfaces)) {
    for (const item of interfaces[name] || []) {
      if (!item.internal && item.family === "IPv4") {
        list.push({
          name,
          address: item.address
        });
      }
    }
  }

  return list;
}

function getUptime() {
  const sec = os.uptime();

  const days = Math.floor(sec / 86400);
  const hours = Math.floor(sec % 86400 / 3600);
  const mins = Math.floor(sec % 3600 / 60);

  return `${days}d ${hours}h ${mins}m`;
}

function getData() {
  return {
    cpu: getCPU(),
    ram: getRAM(),
    disk: getDisk(),
    network: getNetwork(),
    uptime: getUptime(),
    hostname: os.hostname(),
    platform: os.platform(),
    arch: os.arch(),
    cores: os.cpus().length,
    processor: os.cpus()[0]?.model || "Unknown",
    version: process.version
  };
}

const COLORS = {
  dark: {
    bg: "#07111f",
    card: "#101d30",
    text: "#f1f5f9",
    sub: "#94a3b8",
    accent: "#38bdf8",
    green: "#34d399",
    orange: "#fbbf24",
    pink: "#f472b6",
    border: "#26364d"
  },
  light: {
    bg: "#eff6ff",
    card: "#ffffff",
    text: "#0f172a",
    sub: "#475569",
    accent: "#0284c7",
    green: "#059669",
    orange: "#d97706",
    pink: "#db2777",
    border: "#dbeafe"
  }
};

function rounded(ctx, x, y, w, h, radius = 16) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
}

function card(ctx, x, y, w, h, color) {
  rounded(ctx, x, y, w, h);

  ctx.fillStyle = color.card;
  ctx.fill();

  ctx.strokeStyle = color.border;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color, bold = false) {
  ctx.font = `${bold ? "bold " : ""}${size}px Arial`;
  ctx.fillStyle = color;
  ctx.fillText(String(value), x, y);
}

function drawBar(ctx, x, y, w, value, color, th) {
  rounded(ctx, x, y, w, 14, 7);
  ctx.fillStyle = th.border;
  ctx.fill();

  const width = Math.max(0, Math.min(w, w * value / 100));

  if (width > 0) {
    rounded(ctx, x, y, width, 14, 7);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function render(page, theme, data) {
  const W = 1100;
  const H = 850;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const th = COLORS[theme];

  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, W, H);

  // Header
  card(ctx, 35, 30, 1030, 100, th);

  text(ctx, "ZYNX SYSTEM MONITOR", 60, 75, 30, th.accent, true);
  text(ctx, `NODE ${data.version}  |  ${data.hostname}`, 60, 105, 16, th.sub);

  // Page heading
  text(ctx, page.toUpperCase(), 45, 175, 28, th.text, true);

  // Four cards
  const metrics = [
    ["CPU", `${data.cpu}%`, th.accent],
    ["RAM", `${data.ram.percent}%`, th.green],
    ["DISK", `${data.disk.percent}%`, th.pink],
    ["UPTIME", data.uptime, th.orange]
  ];

  const cardW = 245;
  const gap = 20;

  metrics.forEach((m, i) => {
    const x = 35 + i * (cardW + gap);

    card(ctx, x, 200, cardW, 125, th);
    text(ctx, m[0], x + 20, 235, 18, th.sub, true);
    text(ctx, m[1], x + 20, 285, 30, m[2], true);
  });

  // Page content
  card(ctx, 35, 350, 1030, 420, th);

  if (page === "overview") {
    text(ctx, "SYSTEM OVERVIEW", 65, 395, 24, th.text, true);

    text(ctx, `CPU: ${data.processor}`, 65, 450, 19, th.sub);
    text(ctx, `CPU Cores: ${data.cores}`, 65, 490, 19, th.sub);
    text(ctx, `RAM: ${data.ram.used} / ${data.ram.total} GB`, 65, 530, 19, th.sub);
    text(ctx, `Disk: ${data.disk.used} / ${data.disk.total} GB`, 65, 570, 19, th.sub);
    text(ctx, `Platform: ${data.platform} ${data.arch}`, 65, 610, 19, th.sub);
    text(ctx, `Hostname: ${data.hostname}`, 65, 650, 19, th.sub);
    text(ctx, `Node.js: ${data.version}`, 65, 690, 19, th.sub);
  }

  else if (page === "performance") {
    text(ctx, "RESOURCE USAGE", 65, 395, 24, th.text, true);

    text(ctx, `CPU ${data.cpu}%`, 65, 455, 20, th.accent, true);
    drawBar(ctx, 65, 470, 900, data.cpu, th.accent, th);

    text(ctx, `RAM ${data.ram.percent}%`, 65, 530, 20, th.green, true);
    drawBar(ctx, 65, 545, 900, data.ram.percent, th.green, th);

    text(ctx, `DISK ${data.disk.percent}%`, 65, 605, 20, th.pink, true);
    drawBar(ctx, 65, 620, 900, data.disk.percent, th.pink, th);

    text(ctx, `CPU Model: ${data.processor}`, 65, 700, 17, th.sub);
  }

  else if (page === "network") {
    text(ctx, "NETWORK INTERFACES", 65, 395, 24, th.text, true);

    if (!data.network.length) {
      text(ctx, "No active IPv4 interfaces found.", 65, 450, 19, th.sub);
    }

    data.network.slice(0, 10).forEach((net, i) => {
      const y = 450 + i * 45;

      text(ctx, `${net.name}  |  ${net.address}`, 65, y, 19, th.accent);
    });
  }

  else if (page === "storage") {
    text(ctx, "STORAGE INFORMATION", 65, 395, 24, th.text, true);

    text(ctx, `Total: ${data.disk.total} GB`, 65, 460, 22, th.sub);
    text(ctx, `Used: ${data.disk.used} GB`, 65, 510, 22, th.pink);
    text(ctx, `Usage: ${data.disk.percent}%`, 65, 560, 22, th.orange);

    drawBar(ctx, 65, 590, 900, data.disk.percent, th.pink, th);

    text(ctx, "Filesystem: /", 65, 680, 19, th.sub);
  }

  else if (page === "settings") {
    text(ctx, "SYSTEM INFORMATION", 65, 395, 24, th.text, true);

    text(ctx, `OS: ${data.platform}`, 65, 450, 19, th.sub);
    text(ctx, `Architecture: ${data.arch}`, 65, 490, 19, th.sub);
    text(ctx, `Processor: ${data.processor}`, 65, 530, 19, th.sub);
    text(ctx, `Threads: ${data.cores}`, 65, 570, 19, th.sub);
    text(ctx, `Node: ${data.version}`, 65, 610, 19, th.sub);
    text(ctx, `Theme: ${theme}`, 65, 650, 19, th.sub);
    text(ctx, "Author: Zynx", 65, 690, 19, th.accent);
  }

  // Footer
  text(ctx, "ZYNX HUD  |  SYSTEM TELEMETRY", 45, 810, 16, th.sub);

  return canvas.toBuffer("image/png");
}

function resolvePage(input) {
  const value = String(input || "").toLowerCase().trim();

  if (PAGES.includes(value)) return value;

  const n = Number(value);

  if (n >= 1 && n <= 5) return PAGES[n - 1];

  return null;
}

async function sendMonitor(message, page, theme) {
  const data = getData();
  const buffer = render(page, theme, data);

  const tempFile = path.join(
    os.tmpdir(),
    `monitor_${Date.now()}_${Math.random().toString(36).slice(2)}.png`
  );

  fs.writeFileSync(tempFile, buffer);

  const stream = fs.createReadStream(tempFile);

  stream.once("close", () => {
    try {
      fs.unlinkSync(tempFile);
    } catch {}
  });

  try {
    return await message.reply({
      body: `SYSTEM MONITOR\nPage: ${page.toUpperCase()}\nTheme: ${theme.toUpperCase()}\n\nReply with 1-5 or a page name to change page.\nReply dark/light to change theme.`,
      attachment: stream
    });
  } catch (err) {
    stream.destroy();

    try {
      fs.unlinkSync(tempFile);
    } catch {}

    throw err;
  }
}

module.exports = {
  config: {
    name: "monitor",
    version: "3.1.0",
    author: "Zynx",
    countDown: 5,
    role: 0,
    shortDescription: "System HUD Monitor",
    description: "Display system resource information",
    category: "system",
    guide: "{pn} [overview|performance|network|storage|settings] [dark|light]"
  },

  onStart: async function ({ args, message }) {
    let page = "overview";
    let theme = "dark";

    for (const arg of args) {
      const val = arg.toLowerCase();

      if (val === "dark" || val === "light") {
        theme = val;
      } else {
        const p = resolvePage(val);
        if (p) page = p;
      }
    }

    try {
      const sent = await sendMonitor(message, page, theme);

      if (sent?.messageID && global.GoatBot?.onReply) {
        global.GoatBot.onReply.set(sent.messageID, {
          commandName: this.config.name,
          page,
          theme
        });
      }
    } catch (err) {
      console.error(err);
      message.reply("Failed to generate monitor image.");
    }
  },

  onReply: async function ({ event, Reply, message }) {
    const input = (event.body || "").trim().toLowerCase();

    let page = Reply.page || "overview";
    let theme = Reply.theme || "dark";

    if (input === "dark" || input === "light") {
      theme = input;
    } else {
      const p = resolvePage(input);

      if (!p) {
        return message.reply(
          "Reply: overview, performance, network, storage, settings, 1-5, dark or light."
        );
      }

      page = p;
    }

    try {
      const sent = await sendMonitor(message, page, theme);

      if (sent?.messageID && global.GoatBot?.onReply) {
        global.GoatBot.onReply.set(sent.messageID, {
          commandName: this.config.name,
          page,
          theme
        });
      }
    } catch (err) {
      console.error(err);
      message.reply("Failed to update monitor.");
    }
  }
};
