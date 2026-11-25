const { createCanvas, registerFont } = require("canvas");
const os = require("os");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const fontDir = path.join(__dirname, "fonts");

function ensureFont(filename, url) {
  const fp = path.join(fontDir, filename);
  if (!fs.existsSync(fp)) {
    try {
      fs.mkdirSync(fontDir, { recursive: true });
      execSync(`curl -L -o "${fp}" "${url}"`, { stdio: "pipe" });
    } catch {}
  }
  return fp;
}

ensureFont(
  "NotoColorEmoji.ttf",
  "https://github.com/googlefonts/noto-emoji/raw/main/fonts/NotoColorEmoji.ttf"
);

try {
  registerFont(path.join(fontDir, "CourierPrime-Regular.ttf"), { family: "UI" });
  registerFont(path.join(fontDir, "CourierPrime-Bold.ttf"), { family: "UI", weight: "bold" });
  registerFont(path.join(fontDir, "NotoColorEmoji.ttf"), { family: "Emoji" });
} catch {}

const PAGES = ["overview", "performance", "network", "storage", "settings"];

const THEMES = {
  dark: {
    bg0: "#05070e",
    bg1: "#0b1120",
    bg2: "#080c18",
    gridLine: "rgba(56, 189, 248, 0.045)",
    headerBg: "rgba(15, 23, 42, 0.85)",
    headerBorder: "rgba(56, 189, 248, 0.22)",
    cardBg: "rgba(15, 23, 42, 0.72)",
    cardInner: "rgba(30, 41, 59, 0.45)",
    cardBorder: "rgba(148, 163, 184, 0.14)",
    cardShadow: "rgba(0, 0, 0, 0.65)",
    tabBg: "rgba(30, 41, 59, 0.6)",
    tabActiveBg: "#0284c7",
    tabActiveText: "#ffffff",
    tabInactiveText: "#94a3b8",
    titleText: "#f8fafc",
    subText: "#94a3b8",
    mutedText: "#64748b",
    valueText: "#f1f5f9",
    trackBg: "rgba(148, 163, 184, 0.14)",
    rowStripe: "rgba(255, 255, 255, 0.025)",
    accentPrimary: "#38bdf8",
    accentSecondary: "#818cf8",
    accentSuccess: "#34d399",
    accentWarning: "#fbbf24",
    accentDanger: "#f87171",
    accentPink: "#f472b6",
    footerBg: "rgba(9, 13, 24, 0.92)"
  },
  light: {
    bg0: "#f1f5f9",
    bg1: "#e2e8f0",
    bg2: "#f8fafc",
    gridLine: "rgba(15, 23, 42, 0.04)",
    headerBg: "rgba(255, 255, 255, 0.92)",
    headerBorder: "rgba(14, 165, 233, 0.25)",
    cardBg: "rgba(255, 255, 255, 0.88)",
    cardInner: "rgba(241, 245, 249, 0.85)",
    cardBorder: "rgba(15, 23, 42, 0.09)",
    cardShadow: "rgba(15, 23, 42, 0.08)",
    tabBg: "rgba(226, 232, 240, 0.8)",
    tabActiveBg: "#0284c7",
    tabActiveText: "#ffffff",
    tabInactiveText: "#475569",
    titleText: "#0f172a",
    subText: "#475569",
    mutedText: "#64748b",
    valueText: "#0f172a",
    trackBg: "rgba(15, 23, 42, 0.09)",
    rowStripe: "rgba(15, 23, 42, 0.03)",
    accentPrimary: "#0284c7",
    accentSecondary: "#6366f1",
    accentSuccess: "#059669",
    accentWarning: "#d97706",
    accentDanger: "#dc2626",
    accentPink: "#db2777",
    footerBg: "rgba(255, 255, 255, 0.95)"
  }
};

let prevCpu = null;

const getCPU = () => {
  let idle = 0, total = 0;
  for (const c of os.cpus()) {
    for (const t in c.times) total += c.times[t];
    idle += c.times.idle;
  }
  const cur = { idle, total };
  if (!prevCpu) {
    prevCpu = cur;
    return Math.min(99, Math.max(1, Math.round(os.loadavg()[0] * 10) || 14));
  }
  const di = cur.idle - prevCpu.idle;
  const dt = cur.total - prevCpu.total;
  prevCpu = cur;
  return dt ? Math.max(0, Math.min(100, Math.round(100 - (100 * di) / dt))) : 0;
};

const getDiskInfo = () => {
  try {
    const lines = execSync("df -k /", { stdio: "pipe" }).toString().trim().split("\n");
    const parts = lines[1].trim().split(/\s+/);
    const totalKB = parseInt(parts[1], 10);
    const usedKB  = parseInt(parts[2], 10);
    const pct = totalKB ? Math.round((usedKB / totalKB) * 100) : 45;
    return {
      disk: pct,
      diskTotal: (totalKB / 1024 / 1024).toFixed(1),
      diskUsed: (usedKB / 1024 / 1024).toFixed(1)
    };
  } catch {
    return { disk: 45, diskTotal: "128.0", diskUsed: "57.6" };
  }
};

const getNetworkIPs = () => {
  try {
    const ifaces = os.networkInterfaces();
    const result = [];
    for (const name in ifaces) {
      for (const a of ifaces[name]) {
        if (!a.internal && a.family === "IPv4") {
          result.push({ name, address: a.address, netmask: a.netmask });
        }
      }
    }
    return result;
  } catch {
    return [];
  }
};

const getTemperature = () => {
  try {
    if (os.platform() === "linux") {
      const raw = fs.readFileSync("/sys/class/thermal/thermal_zone0/temp", "utf8").trim();
      return Math.round(parseInt(raw, 10) / 1000);
    }
  } catch {}
  return 44;
};

const formatUptime = (sec) => {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

const getDhakaTime = () => {
  const now = new Date();
  const fullStr = now.toLocaleString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Dhaka"
  }) + " BDT";
  return { fullStr };
};

function collectSysData(pingMs = 12, themeName = "dark") {
  const totalMem = os.totalmem();
  const freeMem  = os.freemem();
  const usedMem  = totalMem - freeMem;
  const ram      = Math.round((usedMem / totalMem) * 100);
  const ramGB    = (totalMem / 1024 / 1024 / 1024).toFixed(1);
  const usedGB   = (usedMem / 1024 / 1024 / 1024).toFixed(1);

  const cpu      = getCPU();
  const { disk, diskTotal, diskUsed } = getDiskInfo();
  const netIPs   = getNetworkIPs();
  const network  = netIPs.length;
  const temp     = getTemperature();
  const cpus     = os.cpus();
  const threads  = cpus.length || 1;
  const cpuModel = (cpus[0]?.model || "Unknown Processor").replace(/\s+/g, " ").trim();
  const load     = os.loadavg()[0].toFixed(2);
  const uptime   = formatUptime(os.uptime());

  const pingLabel  = pingMs < 80 ? "OPTIMAL" : pingMs < 200 ? "STABLE" : "HIGH";
  const pingAccent = pingMs < 80 ? "#34d399" : pingMs < 200 ? "#38bdf8" : "#f87171";

  const highLoad = cpu > 85 || ram > 90;
  const sysStatus = highLoad ? "STRESSED" : "ONLINE";
  const sysStatusColor = highLoad ? "#fbbf24" : "#34d399";

  return {
    cpu,
    ram,
    disk,
    diskTotal,
    diskUsed,
    network,
    netIPs,
    temp,
    threads,
    platform: os.platform(),
    arch: os.arch(),
    hostname: os.hostname(),
    load,
    cpuModel,
    ramGB,
    usedGB,
    uptime,
    ping: pingMs,
    pingLabel,
    pingAccent,
    sysStatus,
    sysStatusColor,
    themeName
  };
}

function roundRect(ctx, x, y, w, h, r) {
  const tl = Array.isArray(r) ? r[0] : r;
  const tr = Array.isArray(r) ? r[1] : r;
  const br = Array.isArray(r) ? r[2] : r;
  const bl = Array.isArray(r) ? r[3] : r;
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function clipText(ctx, text, maxW) {
  let t = String(text);
  while (ctx.measureText(t).width > maxW && t.length > 1) t = t.slice(0, -1);
  if (t !== String(text)) t = t.slice(0, -1) + "..";
  return t;
}

// নতুন Cyber-HUD কার্ড ডিজাইন (বাম পাশে অ্যাকসেন্ট স্ট্রিপ + কর্নার ট্যাগ + গ্লো)
function hudCard(ctx, x, y, w, h, accent, th, opts = {}) {
  const r = opts.radius || 16;

  ctx.save();
  ctx.shadowColor = th.cardShadow;
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = th.cardBg;
  ctx.fill();
  ctx.restore();

  // কার্ড বর্ডার
  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = th.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (accent) {
    // উপরে টপ গ্লো লাইন
    const topGrad = ctx.createLinearGradient(x, y, x + w, y);
    topGrad.addColorStop(0, accent);
    topGrad.addColorStop(0.5, accent + "66");
    topGrad.addColorStop(1, "rgba(0,0,0,0)");
    roundRect(ctx, x + 16, y, w - 32, 3, 2);
    ctx.fillStyle = topGrad;
    ctx.fill();

    // বাম পাশে ভার্টিক্যাল অ্যাকসেন্ট বার
    roundRect(ctx, x + 6, y + 18, 4, Math.min(44, h - 36), 2);
    ctx.fillStyle = accent;
    ctx.fill();
  }
}

// সেগমেন্টেড মডার্ন প্রোগ্রেস বার
function hudSegmentedBar(ctx, x, y, w, value, color1, color2, label, rightText, th) {
  ctx.font = "bold 22px 'UI'";
  ctx.fillStyle = th.titleText;
  ctx.textAlign = "left";
  ctx.fillText(label, x, y - 12);

  ctx.font = "bold 22px 'UI'";
  ctx.fillStyle = color2;
  ctx.textAlign = "right";
  ctx.fillText(rightText, x + w, y - 12);

  const h = 14;
  roundRect(ctx, x, y, w, h, 7);
  ctx.fillStyle = th.trackBg;
  ctx.fill();

  if (value > 0) {
    const fw = Math.max((Math.min(100, value) / 100) * w, h);
    const g = ctx.createLinearGradient(x, y, x + fw, y);
    g.addColorStop(0, color1);
    g.addColorStop(1, color2);

    ctx.save();
    ctx.shadowColor = color2;
    ctx.shadowBlur = 10;
    roundRect(ctx, x, y, fw, h, 7);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }

  // সেগমেন্ট ডিভাইডার
  const steps = 10;
  ctx.fillStyle = th.bg1;
  for (let i = 1; i < steps; i++) {
    const sx = x + (w / steps) * i;
    ctx.fillRect(sx - 1, y, 2, h);
  }
  ctx.textAlign = "left";
}

// সার্কুলার HUD ডায়াল কার্ড
function hudDialCard(ctx, x, y, w, h, title, value, sub, c1, c2, th) {
  hudCard(ctx, x, y, w, h, c2, th);

  const cx = x + w / 2;
  const cy = y + 128;
  const radius = 78;

  // আউটার ড্যাশড রিং
  ctx.save();
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 14, 0, Math.PI * 2);
  ctx.strokeStyle = c2 + "44";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // ব্যাকগ্রাউন্ড ট্র্যাক
  ctx.beginPath();
  ctx.arc(cx, cy, radius, -Math.PI * 0.5, Math.PI * 1.5);
  ctx.strokeStyle = th.trackBg;
  ctx.lineWidth = 14;
  ctx.stroke();

  // প্রোগ্রেস আর্ক
  const startA = -Math.PI * 0.5;
  const endA = startA + (Math.min(100, value) / 100) * Math.PI * 2;
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);

  ctx.save();
  ctx.shadowColor = c2;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startA, endA);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();

  // মাঝের টেক্সট
  ctx.font = "bold 44px 'UI'";
  ctx.fillStyle = th.titleText;
  ctx.textAlign = "center";
  ctx.fillText(`${value}%`, cx, cy + 14);

  ctx.font = "bold 25px 'UI'";
  ctx.fillStyle = c2;
  ctx.fillText(title, cx, y + h - 52);

  ctx.font = "18px 'UI'";
  ctx.fillStyle = th.subText;
  ctx.fillText(sub, cx, y + h - 22);
  ctx.textAlign = "left";
}

function drawShell(c, W, H, activePage, sysData, th) {
  // ব্যাকগ্রাউন্ড গ্রেডিয়েন্ট
  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, th.bg0);
  bg.addColorStop(0.5, th.bg1);
  bg.addColorStop(1, th.bg2);
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  // সাইবার গ্রিড প্যাটার্ন
  c.strokeStyle = th.gridLine;
  c.lineWidth = 1;
  const step = 45;
  for (let gx = 0; gx < W; gx += step) {
    c.beginPath();
    c.moveTo(gx, 0);
    c.lineTo(gx, H);
    c.stroke();
  }
  for (let gy = 0; gy < H; gy += step) {
    c.beginPath();
    c.moveTo(0, gy);
    c.lineTo(W, gy);
    c.stroke();
  }

  // কর্নার অ্যাম্বিয়েন্ট গ্লো
  const addGlow = (gx, gy, gr, col) => {
    const rg = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    rg.addColorStop(0, col);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = rg;
    c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  };
  addGlow(150, 120, 420, "rgba(56, 189, 248, 0.14)");
  addGlow(W - 180, H - 150, 460, "rgba(129, 140, 248, 0.12)");

  // টপ হেডার বার (নতুন লেআউট — সাইডবারের বদলে টপ নেভিগেশন)
  const PAD = 44;
  const HDR_Y = 32;
  const HDR_H = 88;
  const INNER_W = W - PAD * 2;

  roundRect(c, PAD, HDR_Y, INNER_W, HDR_H, 18);
  c.fillStyle = th.headerBg;
  c.fill();
  c.strokeStyle = th.headerBorder;
  c.lineWidth = 1.5;
  c.stroke();

  // ব্র্যান্ড আইকন ও টাইটেল
  roundRect(c, PAD + 18, HDR_Y + 18, 52, 52, 12);
  const logoGrad = c.createLinearGradient(PAD + 18, HDR_Y + 18, PAD + 70, HDR_Y + 70);
  logoGrad.addColorStop(0, "#0284c7");
  logoGrad.addColorStop(1, "#6366f1");
  c.fillStyle = logoGrad;
  c.fill();

  c.font = "bold 28px 'UI'";
  c.fillStyle = "#ffffff";
  c.textAlign = "center";
  c.fillText("Z", PAD + 44, HDR_Y + 54);

  c.textAlign = "left";
  c.font = "bold 28px 'UI'";
  c.fillStyle = th.titleText;
  c.fillText("ZYNX SYSTEM HUD", PAD + 86, HDR_Y + 42);

  c.font = "17px 'UI'";
  c.fillStyle = th.subText;
  c.fillText(`v3.0  •  Author: Zynx  •  ${sysData.hostname}`, PAD + 86, HDR_Y + 68);

  // টপ নেভিগেশন পিল ট্যাবস
  const tabLabels = ["Overview", "Performance", "Network", "Storage", "Settings"];
  const tabW = 148;
  const tabH = 44;
  const tabsTotalW = tabLabels.length * tabW + (tabLabels.length - 1) * 10;
  const tabsStartX = PAD + INNER_W - tabsTotalW - 22;
  const tabsY = HDR_Y + (HDR_H - tabH) / 2;

  tabLabels.forEach((lbl, idx) => {
    const tx = tabsStartX + idx * (tabW + 10);
    const isAct = lbl.toLowerCase() === activePage;
    roundRect(c, tx, tabsY, tabW, tabH, 11);
    c.fillStyle = isAct ? th.tabActiveBg : th.tabBg;
    c.fill();
    if (isAct) {
      c.save();
      c.shadowColor = th.tabActiveBg;
      c.shadowBlur = 12;
      roundRect(c, tx, tabsY, tabW, tabH, 11);
      c.fill();
      c.restore();
    }
    c.font = "bold 18px 'UI'";
    c.fillStyle = isAct ? th.tabActiveText : th.tabInactiveText;
    c.textAlign = "center";
    c.fillText(lbl, tx + tabW / 2, tabsY + 28);
  });
  c.textAlign = "left";

  // বটম স্ট্যাটাস ফুটার বার
  const FTR_H = 54;
  const FTR_Y = H - FTR_H - 24;
  roundRect(c, PAD, FTR_Y, INNER_W, FTR_H, 14);
  c.fillStyle = th.footerBg;
  c.fill();
  c.strokeStyle = th.cardBorder;
  c.lineWidth = 1;
  c.stroke();

  // স্ট্যাটাস ডট
  c.beginPath();
  c.arc(PAD + 26, FTR_Y + FTR_H / 2, 6, 0, Math.PI * 2);
  c.fillStyle = sysData.sysStatusColor;
  c.fill();

  c.font = "bold 18px 'UI'";
  c.fillStyle = sysData.sysStatusColor;
  c.fillText(`STATUS: ${sysData.sysStatus}`, PAD + 44, FTR_Y + 33);

  c.font = "18px 'UI'";
  c.fillStyle = th.subText;
  c.fillText(`Theme: ${sysData.themeName.toUpperCase()}  |  Ping: ${sysData.ping}ms (${sysData.pingLabel})`, PAD + 260, FTR_Y + 33);

  c.textAlign = "right";
  c.fillStyle = th.titleText;
  c.font = "bold 18px 'UI'";
  c.fillText(getDhakaTime().fullStr, PAD + INNER_W - 22, FTR_Y + 33);
  c.textAlign = "left";

  return {
    MX: PAD,
    MY: HDR_Y + HDR_H + 24,
    MCW: INNER_W,
    MCH: FTR_Y - (HDR_Y + HDR_H + 24) - 20
  };
}

function drawSectionBanner(c, MX, MY, MCW, title, badgeText, badgeColor, th) {
  c.font = "bold 38px 'UI'";
  c.fillStyle = th.titleText;
  c.textAlign = "left";
  c.fillText(title.toUpperCase(), MX + 4, MY + 36);

  const titleW = c.measureText(title.toUpperCase()).width;
  const pillX = MX + titleW + 24;
  const pillW = c.measureText(badgeText).width + 38;

  roundRect(c, pillX, MY + 8, pillW, 34, 17);
  c.fillStyle = badgeColor + "22";
  c.fill();
  roundRect(c, pillX, MY + 8, pillW, 34, 17);
  c.strokeStyle = badgeColor + "77";
  c.lineWidth = 1.2;
  c.stroke();

  c.font = "bold 17px 'UI'";
  c.fillStyle = badgeColor;
  c.textAlign = "center";
  c.fillText(badgeText, pillX + pillW / 2, MY + 30);
  c.textAlign = "left";
}

async function renderPage(page, sysData, th) {
  const W = 1800, H = 1160;
  const cv = createCanvas(W, H);
  const c  = cv.getContext("2d");

  const { MX, MY, MCW } = drawShell(c, W, H, page, sysData, th);
  const gap = 22;

  const {
    cpu, ram, disk, network, temp, threads, platform, arch, hostname,
    load, cpuModel, ramGB, usedGB, uptime, ping, pingLabel, pingAccent,
    sysStatus, sysStatusColor, diskTotal, diskUsed, netIPs, themeName
  } = sysData;

  if (page === "overview") {
    drawSectionBanner(c, MX, MY, MCW, "System Overview", `${sysStatus} • ${uptime}`, sysStatusColor, th);

    // Row 1: 4 মেট্রিক হিরো কার্ড
    const R1Y = MY + 58;
    const R1H = 128;
    const C4W = (MCW - gap * 3) / 4;
    [
      { label: "HOST MACHINE", value: hostname,            sub: `${platform} (${arch})`, accent: th.accentPrimary   },
      { label: "PROCESSOR",    value: cpuModel,            sub: `${threads} Logical Cores`, accent: th.accentWarning  },
      { label: "UPTIME",       value: uptime,              sub: `Load Avg: ${load}`,     accent: th.accentSuccess   },
      { label: "LATENCY",      value: `${ping} ms`,        sub: `State: ${pingLabel}`,   accent: pingAccent         },
    ].forEach((item, i) => {
      const cx = MX + i * (C4W + gap);
      hudCard(c, cx, R1Y, C4W, R1H, item.accent, th);

      c.font = "bold 16px 'UI'";
      c.fillStyle = th.mutedText;
      c.fillText(item.label, cx + 24, R1Y + 32);

      c.font = "bold 28px 'UI'";
      c.fillStyle = item.accent;
      c.fillText(clipText(c, item.value, C4W - 44), cx + 24, R1Y + 74);

      c.font = "17px 'UI'";
      c.fillStyle = th.subText;
      c.fillText(clipText(c, item.sub, C4W - 44), cx + 24, R1Y + 106);
    });

    // Row 2: বাম পাশে ৩টি HUD ডায়াল + ডান পাশে সিস্টেম স্পেক কার্ড
    const R2Y = R1Y + R1H + gap;
    const R2H = 290;
    const dialW = Math.floor((MCW * 0.64 - gap * 2) / 3);

    hudDialCard(c, MX, R2Y, dialW, R2H, "CPU LOAD", cpu, `${threads} Cores • ${load}`, "#0284c7", th.accentPrimary, th);
    hudDialCard(c, MX + dialW + gap, R2Y, dialW, R2H, "MEMORY", ram, `${usedGB} / ${ramGB} GB`, "#4f46e5", th.accentSecondary, th);
    hudDialCard(c, MX + (dialW + gap) * 2, R2Y, dialW, R2H, "STORAGE", disk, `${diskUsed} / ${diskTotal} GB`, "#db2777", th.accentPink, th);

    const specX = MX + (dialW + gap) * 3;
    const specW = MCW - (dialW + gap) * 3;
    hudCard(c, specX, R2Y, specW, R2H, th.accentSecondary, th);

    c.font = "bold 22px 'UI'";
    c.fillStyle = th.titleText;
    c.fillText("HARDWARE & RUNTIME", specX + 24, R2Y + 38);

    const specs = [
      { k: "Runtime",    v: `Node.js ${process.version}` },
      { k: "CPU Temp",   v: `${temp}°C (${temp > 70 ? "Warm" : "Normal"})` },
      { k: "Interfaces", v: `${network} Active IPv4` },
      { k: "OS Kernel",  v: `${platform} ${arch}` },
      { k: "Author",     v: "Zynx" },
    ];
    specs.forEach((row, i) => {
      const ry = R2Y + 72 + i * 40;
      if (i % 2 === 0) {
        roundRect(c, specX + 16, ry - 20, specW - 32, 34, 8);
        c.fillStyle = th.rowStripe;
        c.fill();
      }
      c.font = "18px 'UI'";
      c.fillStyle = th.subText;
      c.textAlign = "left";
      c.fillText(row.k, specX + 26, ry + 3);

      c.font = "bold 18px 'UI'";
      c.fillStyle = th.valueText;
      c.textAlign = "right";
      c.fillText(row.v, specX + specW - 26, ry + 3);
    });
    c.textAlign = "left";

    // Row 3: সেগমেন্টেড রিসোর্স বার কার্ড
    const R3Y = R2Y + R2H + gap;
    const R3H = 210;
    hudCard(c, MX, R3Y, MCW, R3H, th.accentPrimary, th);

    c.font = "bold 22px 'UI'";
    c.fillStyle = th.titleText;
    c.fillText("LIVE RESOURCE TELEMETRY", MX + 24, R3Y + 38);

    const barW = (MCW - 48 - gap * 2) / 3;
    hudSegmentedBar(c, MX + 24, R3Y + 104, barW, cpu, "#0284c7", th.accentPrimary, "CPU Utilization", `${cpu}%`, th);
    hudSegmentedBar(c, MX + 24 + barW + gap, R3Y + 104, barW, ram, "#4f46e5", th.accentSecondary, "RAM Allocation", `${ram}%`, th);
    hudSegmentedBar(c, MX + 24 + (barW + gap) * 2, R3Y + 104, barW, disk, "#db2777", th.accentPink, "Root Disk Usage", `${disk}%`, th);

    c.font = "17px 'UI'";
    c.fillStyle = th.mutedText;
    c.fillText(`Threads: ${threads} | Load: ${load}`, MX + 24, R3Y + 154);
    c.fillText(`Used: ${usedGB} GB / Free: ${(parseFloat(ramGB) - parseFloat(usedGB)).toFixed(1)} GB`, MX + 24 + barW + gap, R3Y + 154);
    c.fillText(`Used: ${diskUsed} GB / Total: ${diskTotal} GB`, MX + 24 + (barW + gap) * 2, R3Y + 154);

  } else if (page === "performance") {
    drawSectionBanner(c, MX, MY, MCW, "Performance Metrics", "REAL-TIME TELEMETRY", th.accentPrimary, th);

    const cpuCol  = cpu > 80 ? th.accentDanger : cpu > 50 ? th.accentWarning : th.accentPrimary;
    const ramCol  = ram > 80 ? th.accentDanger : ram > 50 ? th.accentWarning : th.accentSecondary;
    const diskCol = disk > 80 ? th.accentDanger : disk > 50 ? th.accentWarning : th.accentPink;
    const tempCol = temp > 70 ? th.accentDanger : temp > 50 ? th.accentWarning : th.accentSuccess;

    const R1Y = MY + 58;
    const R1H = 310;
    const RW = (MCW - gap * 3) / 4;

    hudDialCard(c, MX, R1Y, RW, R1H, "CPU", cpu, `${threads} Cores • ${load}`, "#0284c7", cpuCol, th);
    hudDialCard(c, MX + (RW + gap), R1Y, RW, R1H, "MEMORY", ram, `${usedGB} / ${ramGB} GB`, "#4f46e5", ramCol, th);
    hudDialCard(c, MX + (RW + gap) * 2, R1Y, RW, R1H, "DISK", disk, `${diskUsed} / ${diskTotal} GB`, "#db2777", diskCol, th);
    hudDialCard(c, MX + (RW + gap) * 3, R1Y, RW, R1H, "THERMAL", Math.min(99, temp), `${temp}°C Sensor`, "#d97706", tempCol, th);

    const R2Y = R1Y + R1H + gap;
    const R2H = 190;
    hudCard(c, MX, R2Y, MCW, R2H, th.accentSecondary, th);
    c.font = "bold 22px 'UI'";
    c.fillStyle = th.titleText;
    c.fillText("DETAILED LOAD DISTRIBUTION", MX + 24, R2Y + 38);

    const bW = (MCW - 48 - gap * 2) / 3;
    hudSegmentedBar(c, MX + 24, R2Y + 104, bW, cpu, "#0284c7", cpuCol, "Compute Load", `${cpu}%`, th);
    hudSegmentedBar(c, MX + 24 + bW + gap, R2Y + 104, bW, ram, "#4f46e5", ramCol, "Memory Pressure", `${ram}%`, th);
    hudSegmentedBar(c, MX + 24 + (bW + gap) * 2, R2Y + 104, bW, disk, "#db2777", diskCol, "I/O Capacity", `${disk}%`, th);

    const R3Y = R2Y + R2H + gap;
    const R3H = 150;
    const P4W = (MCW - gap * 3) / 4;
    [
      { k: "CPU ARCHITECTURE", v: clipText(c, cpuModel, P4W - 44), col: th.accentPrimary   },
      { k: "NODE ENGINE",      v: process.version,                col: th.accentSuccess   },
      { k: "SYSTEM TARGET",    v: `${platform} • ${arch}`,        col: th.accentSecondary },
      { k: "LOAD AVERAGES",    v: os.loadavg().map(l => l.toFixed(2)).join(" / "), col: th.accentWarning }
    ].forEach((box, i) => {
      const bx = MX + i * (P4W + gap);
      hudCard(c, bx, R3Y, P4W, R3H, box.col, th);
      c.font = "bold 16px 'UI'";
      c.fillStyle = th.mutedText;
      c.fillText(box.k, bx + 22, R3Y + 38);
      c.font = "bold 24px 'UI'";
      c.fillStyle = box.col;
      c.fillText(box.v, bx + 22, R3Y + 86);
    });

  } else if (page === "network") {
    drawSectionBanner(c, MX, MY, MCW, "Network Interfaces", `${network} ACTIVE IPv4`, th.accentSuccess, th);

    const R1Y = MY + 58;
    const R1H = 140;
    const C3W = (MCW - gap * 2) / 3;
    [
      { label: "ACTIVE INTERFACES", value: `${network}`,       sub: "IPv4 Endpoints",   accent: th.accentSuccess },
      { label: "NODE HOSTNAME",     value: hostname,           sub: `${platform} stack`, accent: th.accentPrimary },
      { label: "BOT LATENCY",       value: `${ping} ms`,       sub: pingLabel,           accent: pingAccent       }
    ].forEach((card, i) => {
      const cx = MX + i * (C3W + gap);
      hudCard(c, cx, R1Y, C3W, R1H, card.accent, th);
      c.font = "bold 17px 'UI'";
      c.fillStyle = th.mutedText;
      c.fillText(card.label, cx + 24, R1Y + 34);
      c.font = "bold 38px 'UI'";
      c.fillStyle = card.accent;
      c.fillText(clipText(c, card.value, C3W - 48), cx + 24, R1Y + 84);
      c.font = "17px 'UI'";
      c.fillStyle = th.subText;
      c.fillText(card.sub, cx + 24, R1Y + 116);
    });

    const R2Y = R1Y + R1H + gap;
    const R2H = 380;
    hudCard(c, MX, R2Y, MCW, R2H, th.accentPrimary, th);
    c.font = "bold 22px 'UI'";
    c.fillStyle = th.titleText;
    c.fillText("ADAPTER TOPOLOGY", MX + 24, R2Y + 40);

    const IPs = (netIPs.length > 0 ? netIPs : [{ name: "lo0", address: "127.0.0.1", netmask: "255.0.0.0" }]).slice(0, 4);
    IPs.forEach((iface, i) => {
      const iy = R2Y + 64 + i * 74;
      roundRect(c, MX + 24, iy, MCW - 48, 60, 12);
      c.fillStyle = th.cardInner;
      c.fill();
      c.strokeStyle = th.cardBorder;
      c.lineWidth = 1;
      c.stroke();

      c.font = "bold 22px 'UI'";
      c.fillStyle = th.accentPrimary;
      c.fillText(iface.name, MX + 46, iy + 37);

      c.font = "bold 20px 'UI'";
      c.fillStyle = th.valueText;
      c.fillText(`IPv4: ${iface.address}`, MX + 260, iy + 37);

      c.font = "19px 'UI'";
      c.fillStyle = th.subText;
      c.fillText(`Mask: ${iface.netmask}`, MX + 680, iy + 37);

      c.beginPath();
      c.arc(MX + MCW - 180, iy + 30, 6, 0, Math.PI * 2);
      c.fillStyle = th.accentSuccess;
      c.fill();

      c.font = "bold 18px 'UI'";
      c.fillStyle = th.accentSuccess;
      c.fillText("CONNECTED", MX + MCW - 162, iy + 37);
    });

    const R3Y = R2Y + R2H + gap;
    const R3H = 120;
    hudCard(c, MX, R3Y, MCW, R3H, th.accentSecondary, th);
    c.font = "bold 20px 'UI'";
    c.fillStyle = th.titleText;
    c.fillText("GATEWAY & DNS DIAGNOSTICS", MX + 24, R3Y + 36);
    c.font = "19px 'UI'";
    c.fillStyle = th.subText;
    c.fillText(`Host: ${os.hostname()}   •   Stack: ${platform} (${arch})   •   DNS: Operational   •   Response: ${ping}ms`, MX + 24, R3Y + 78);

  } else if (page === "storage") {
    drawSectionBanner(c, MX, MY, MCW, "Storage Volumes", "ROOT FILESYSTEM", th.accentPink, th);

    const freeGB = Math.max(0, parseFloat(diskTotal) - parseFloat(diskUsed)).toFixed(1);
    const R1Y = MY + 58;
    const R1H = 140;
    const C3W = (MCW - gap * 2) / 3;
    [
      { label: "TOTAL CAPACITY", value: `${diskTotal} GB`, sub: "Mounted at /",     accent: th.accentPink    },
      { label: "ALLOCATED USED", value: `${diskUsed} GB`,  sub: `${disk}% Occupied`, accent: disk > 80 ? th.accentDanger : th.accentWarning },
      { label: "AVAILABLE FREE", value: `${freeGB} GB`,    sub: `${100 - disk}% Free`, accent: th.accentSuccess }
    ].forEach((card, i) => {
      const cx = MX + i * (C3W + gap);
      hudCard(c, cx, R1Y, C3W, R1H, card.accent, th);
      c.font = "bold 17px 'UI'";
      c.fillStyle = th.mutedText;
      c.fillText(card.label, cx + 24, R1Y + 34);
      c.font = "bold 38px 'UI'";
      c.fillStyle = card.accent;
      c.fillText(card.value, cx + 24, R1Y + 84);
      c.font = "17px 'UI'";
      c.fillStyle = th.subText;
      c.fillText(card.sub, cx + 24, R1Y + 116);
    });

    const R2Y = R1Y + R1H + gap;
    const R2H = 175;
    hudCard(c, MX, R2Y, MCW, R2H, th.accentPink, th);
    c.font = "bold 22px 'UI'";
    c.fillStyle = th.titleText;
    c.fillText("VOLUME UTILIZATION", MX + 24, R2Y + 38);
    hudSegmentedBar(c, MX + 24, R2Y + 104, MCW - 48, disk, "#db2777", th.accentPink, "Primary Partition (/)", `${diskUsed} GB / ${diskTotal} GB (${disk}%)`, th);

    const R3Y = R2Y + R2H + gap;
    const R3H = 320;
    hudCard(c, MX, R3Y, MCW, R3H, th.accentPrimary, th);
    c.font = "bold 22px 'UI'";
    c.fillStyle = th.titleText;
    c.fillText("PARTITION METADATA", MX + 24, R3Y + 40);

    const rows = [
      { k: "Mount Point",      v: "/" },
      { k: "Total Blocks",     v: `${diskTotal} GB` },
      { k: "Used Blocks",      v: `${diskUsed} GB` },
      { k: "Free Blocks",      v: `${freeGB} GB` },
      { k: "Usage Percentage", v: `${disk}%` },
      { k: "Thermal State",    v: `${temp}°C` }
    ];
    rows.forEach((r, i) => {
      const ry = R3Y + 72 + i * 38;
      if (i % 2 === 0) {
        roundRect(c, MX + 20, ry - 20, MCW - 40, 32, 8);
        c.fillStyle = th.rowStripe;
        c.fill();
      }
      c.font = "19px 'UI'";
      c.fillStyle = th.subText;
      c.textAlign = "left";
      c.fillText(r.k, MX + 34, ry + 3);

      c.font = "bold 19px 'UI'";
      c.fillStyle = th.accentPink;
      c.textAlign = "right";
      c.fillText(r.v, MX + MCW - 34, ry + 3);
    });
    c.textAlign = "left";

  } else if (page === "settings") {
    drawSectionBanner(c, MX, MY, MCW, "System Configuration", "ENVIRONMENT & AUTHOR", th.accentSecondary, th);

    const items = [
      { label: "COMMAND AUTHOR",  value: "Zynx",                     accent: th.accentPrimary   },
      { label: "HUD VERSION",     value: "v3.0 Cyber-HUD",           accent: th.accentSecondary },
      { label: "ACTIVE THEME",    value: themeName.toUpperCase(),    accent: th.accentSuccess   },
      { label: "NODE RUNTIME",    value: process.version,            accent: th.accentSuccess   },
      { label: "OS PLATFORM",     value: `${platform} (${arch})`,    accent: th.accentPrimary   },
      { label: "PROCESSOR",       value: cpuModel,                   accent: th.accentWarning   },
      { label: "HOST IDENTIFIER", value: os.hostname(),              accent: th.accentSecondary },
      { label: "TOTAL MEMORY",    value: `${ramGB} GB`,              accent: th.accentPink      },
      { label: "CPU THREADS",     value: `${threads} Threads`,       accent: th.accentPrimary   },
      { label: "SYSTEM TIMEZONE", value: "Asia/Dhaka (BDT)",         accent: th.accentSuccess   }
    ];

    const R1Y = MY + 58;
    const IW = (MCW - gap) / 2;
    const IH = 114;

    items.forEach((item, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const ix = MX + col * (IW + gap);
      const iy = R1Y + row * (IH + 16);

      hudCard(c, ix, iy, IW, IH, item.accent, th);
      c.font = "bold 16px 'UI'";
      c.fillStyle = th.mutedText;
      c.fillText(item.label, ix + 24, iy + 34);

      c.font = "bold 25px 'UI'";
      c.fillStyle = item.accent;
      c.fillText(clipText(c, item.value, IW - 48), ix + 24, iy + 78);
    });
  }

  return cv.toBuffer("image/png");
}

function resolvePageInput(input) {
  if (!input) return "overview";
  const clean = String(input).trim().toLowerCase();
  if (PAGES.includes(clean)) return clean;
  const num = parseInt(clean, 10);
  if (num >= 1 && num <= PAGES.length) return PAGES[num - 1];
  return null;
}

module.exports = {
  config: {
    name: "monitor",
    version: "3.0.0",
    author: "Zynx",
    countDown: 5,
    role: 0,
    shortDescription: "Cyber-HUD System Monitor",
    longDescription: "Render a Cyber-HUD system monitor dashboard for Overview, Performance, Network, Storage, or Settings.",
    category: "system",
    guide: "{prefix}monitor [overview|performance|network|storage|settings] [dark|light]"
  },

  onStart: async function ({ args, message }) {
    const startTime = Date.now();
    let page = "overview";
    let themeName = "dark";

    for (const token of args) {
      const lower = token.toLowerCase();
      if (lower === "dark" || lower === "light") {
        themeName = lower;
      } else {
        const matchedPage = resolvePageInput(lower);
        if (matchedPage) page = matchedPage;
      }
    }

    const pingMs = Math.max(1, Date.now() - startTime);
    const sysData = collectSysData(pingMs, themeName);
    const buf = await renderPage(page, sysData, THEMES[themeName]);

    const tempFile = path.join(os.tmpdir(), `zynx_hud_${Date.now()}_${Math.random().toString(36).slice(2)}.png`);
    fs.writeFileSync(tempFile, buf);

    const sent = await message.reply({
      body: `⚡ ZYNX SYSTEM HUD — ${page.toUpperCase()} [${themeName.toUpperCase()}]\nReply 1-5 or page name to switch tab, or "light"/"dark" for theme. React 👍 to toggle theme.`,
      attachment: fs.createReadStream(tempFile)
    });

    try { fs.unlinkSync(tempFile); } catch {}

    if (sent?.messageID && global.GoatBot?.onReply) {
      global.GoatBot.onReply.set(sent.messageID, {
        commandName: this.config.name,
        messageID: sent.messageID,
        page,
        themeName
      });
    }
    if (sent?.messageID && global.GoatBot?.onReaction) {
      global.GoatBot.onReaction.set(sent.messageID, {
        commandName: this.config.name,
        messageID: sent.messageID,
        page,
        themeName
      });
    }
  },

  onReply: async function ({ event, Reply, message }) {
    const raw = (event.body || "").trim().toLowerCase();
    let nextPage = Reply.page || "overview";
    let nextTheme = Reply.themeName || "dark";

    if (raw === "dark" || raw === "light") {
      nextTheme = raw;
    } else {
      const matched = resolvePageInput(raw);
      if (!matched) {
        return message.reply("Invalid option. Reply with: overview, performance, network, storage, settings (or 1-5), or dark/light.");
      }
      nextPage = matched;
    }

    const sysData = collectSysData(10, nextTheme);
    const buf = await renderPage(nextPage, sysData, THEMES[nextTheme]);
    const tempFile = path.join(os.tmpdir(), `zynx_hud_${Date.now()}_${Math.random().toString(36).slice(2)}.png`);
    fs.writeFileSync(tempFile, buf);

    const sent = await message.reply({
      body: `⚡ ZYNX SYSTEM HUD — ${nextPage.toUpperCase()} [${nextTheme.toUpperCase()}]`,
      attachment: fs.createReadStream(tempFile)
    });

    try { fs.unlinkSync(tempFile); } catch {}

    if (sent?.messageID && global.GoatBot?.onReply) {
      global.GoatBot.onReply.set(sent.messageID, {
        commandName: this.config.name,
        messageID: sent.messageID,
        page: nextPage,
        themeName: nextTheme
      });
    }
  },

  onReaction: async function ({ Reaction, message }) {
    const nextTheme = Reaction.themeName === "dark" ? "light" : "dark";
    const page = Reaction.page || "overview";
    const sysData = collectSysData(8, nextTheme);
    const buf = await renderPage(page, sysData, THEMES[nextTheme]);
    const tempFile = path.join(os.tmpdir(), `zynx_hud_${Date.now()}_${Math.random().toString(36).slice(2)}.png`);
    fs.writeFileSync(tempFile, buf);

    await message.reply({
      body: `🎨 Theme switched to ${nextTheme.toUpperCase()} (${page.toUpperCase()})`,
      attachment: fs.createReadStream(tempFile)
    });

    try { fs.unlinkSync(tempFile); } catch {}
  }
};
