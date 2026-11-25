const { createCanvas } = require("canvas");
const fs = require("fs-extra");
const path = require("path");

const cacheDir = path.join(__dirname, "cache");

const COMMON_TZ = {
  bd: "Asia/Dhaka",
  dhaka: "Asia/Dhaka",
  utc: "UTC",
  gmt: "Etc/GMT",
  ist: "Asia/Kolkata",
  india: "Asia/Kolkata",
  tokyo: "Asia/Tokyo",
  jst: "Asia/Tokyo",
  london: "Europe/London",
  ny: "America/New_York",
  est: "America/New_York",
  la: "America/Los_Angeles",
  pst: "America/Los_Angeles",
  dubai: "Asia/Dubai"
};

function resolveTimeZone(input) {
  if (!input) return "Asia/Dhaka";
  const key = input.trim().toLowerCase();
  if (COMMON_TZ[key]) return COMMON_TZ[key];

  try {
    Intl.DateTimeFormat("en-US", { timeZone: input.trim() });
    return input.trim();
  } catch {
    return "Asia/Dhaka";
  }
}

function getZonedParts(dateObj, timeZone) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "long",
    hour12: true
  });

  const parts = {};
  for (const p of dtf.formatToParts(dateObj)) {
    if (p.type !== "literal") parts[p.type] = p.value;
  }

  const h24Formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
  const [h24, minStr, secStr] = h24Formatter.format(dateObj).split(":");

  const monthLong = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "long"
  }).format(dateObj);

  return {
    year: parseInt(parts.year, 10),
    month: parseInt(parts.month, 10),
    monthLong,
    day: parseInt(parts.day, 10),
    weekday: parts.weekday,
    hour12: parts.hour,
    hour24: parseInt(h24, 10),
    minute: parts.minute,
    second: parts.second,
    dayPeriod: (parts.dayPeriod || "AM").toUpperCase()
  };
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

function drawAnalogClock(ctx, cx, cy, radius, hour24, minute, second) {
  // আউটার রিং গ্লো
  const ringGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  ringGrad.addColorStop(0, "#38bdf8");
  ringGrad.addColorStop(0.5, "#a855f7");
  ringGrad.addColorStop(1, "#22d3ee");

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(8, 13, 26, 0.92)";
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = ringGrad;
  ctx.stroke();

  // ১২টা আওয়ার টিক মার্ক
  for (let i = 0; i < 12; i++) {
    const angle = (i * 30 * Math.PI) / 180;
    const isMajor = i % 3 === 0;
    const innerR = radius - (isMajor ? 18 : 12);
    const outerR = radius - 6;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
    ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
    ctx.strokeStyle = isMajor ? "#f8fafc" : "rgba(148, 163, 184, 0.45)";
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.stroke();
  }

  const secVal = parseInt(second, 10) || 0;
  const minVal = parseInt(minute, 10) || 0;
  const hrVal = (hour24 % 12) + minVal / 60 + secVal / 3600;

  // Hour Hand
  const hrAngle = ((hrVal * 30 - 90) * Math.PI) / 180;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(hrAngle) * (radius * 0.48), cy + Math.sin(hrAngle) * (radius * 0.48));
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.stroke();

  // Minute Hand
  const minAngle = (((minVal + secVal / 60) * 6 - 90) * Math.PI) / 180;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(minAngle) * (radius * 0.72), cy + Math.sin(minAngle) * (radius * 0.72));
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.stroke();

  // Second Hand
  const secAngle = ((secVal * 6 - 90) * Math.PI) / 180;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(secAngle) * 14, cy - Math.sin(secAngle) * 14);
  ctx.lineTo(cx + Math.cos(secAngle) * (radius * 0.82), cy + Math.sin(secAngle) * (radius * 0.82));
  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.stroke();

  // সেন্টার পিন
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = "#38bdf8";
  ctx.fill();

  ctx.restore();
}

function drawCalendarPanel(ctx, x, y, w, h, calYear, calMonth, todayYear, todayMonth, todayDay) {
  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const monthTitle = `${monthNames[calMonth - 1]} ${calYear}`;

  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 24px Sans";
  ctx.fillText(monthTitle, x + 28, y + 42);

  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 14px Sans";
  const calTag = "CALENDAR";
  const calTagW = ctx.measureText(calTag).width;
  ctx.fillText(calTag, x + w - 28 - calTagW, y + 40);

  // বারের হেডার (Sun - Sat)
  const daysOfWeek = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const gridLeft = x + 24;
  const gridW = w - 48;
  const colW = gridW / 7;
  const weekHeaderY = y + 78;

  daysOfWeek.forEach((dName, idx) => {
    const cx = gridLeft + idx * colW + colW / 2;
    ctx.fillStyle = idx === 5 ? "#f43f5e" : idx === 0 ? "#fbbf24" : "#94a3b8";
    ctx.font = "bold 13px Sans";
    const tw = ctx.measureText(dName).width;
    ctx.fillText(dName, cx - tw / 2, weekHeaderY);
  });

  // ডিভাইডার
  ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(gridLeft, weekHeaderY + 14);
  ctx.lineTo(gridLeft + gridW, weekHeaderY + 14);
  ctx.stroke();

  // মাসের প্রথম দিন ও মোট দিন বের করা
  const firstDayIndex = new Date(Date.UTC(calYear, calMonth - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(Date.UTC(calYear, calMonth, 0)).getUTCDate();

  const startY = weekHeaderY + 46;
  const rowStep = (h - (startY - y) - 18) / 6;

  let currentDay = 1;
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 7; col++) {
      const cellIndex = row * 7 + col;
      if (cellIndex < firstDayIndex || currentDay > daysInMonth) continue;

      const dayNum = currentDay;
      const cx = gridLeft + col * colW + colW / 2;
      const cy = startY + row * rowStep;

      const isToday =
        dayNum === todayDay && calMonth === todayMonth && calYear === todayYear;

      if (isToday) {
        ctx.beginPath();
        ctx.arc(cx, cy - 5, 19, 0, Math.PI * 2);
        const todayGrad = ctx.createLinearGradient(cx - 19, cy - 24, cx + 19, cy + 14);
        todayGrad.addColorStop(0, "#38bdf8");
        todayGrad.addColorStop(1, "#a855f7");
        ctx.fillStyle = todayGrad;
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 18px Sans";
      } else {
        ctx.fillStyle = col === 5 ? "#fb7185" : col === 0 ? "#fcd34d" : "#e2e8f0";
        ctx.font = "bold 17px Sans";
      }

      const numStr = String(dayNum);
      const nw = ctx.measureText(numStr).width;
      ctx.fillText(numStr, cx - nw / 2, cy + 1);

      currentDay++;
    }
  }
}

async function renderTimeCalendarCard({ nowParts, calYear, calMonth, timeZone, outputPath }) {
  const width = 1040;
  const height = 540;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  // ব্যাকগ্রাউন্ড গ্রেডিয়েন্ট
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#060a13");
  bg.addColorStop(0.55, "#0c1324");
  bg.addColorStop(1, "#070b14");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // ডেকোরেটিভ গ্লো অরব
  const orb1 = ctx.createRadialGradient(220, 140, 10, 220, 140, 240);
  orb1.addColorStop(0, "rgba(56, 189, 248, 0.16)");
  orb1.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, width, height);

  const orb2 = ctx.createRadialGradient(820, 360, 10, 820, 360, 260);
  orb2.addColorStop(0, "rgba(168, 85, 247, 0.15)");
  orb2.addColorStop(1, "rgba(168, 85, 247, 0)");
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, width, height);

  // আউটার ফ্রেম বর্ডার
  drawRoundedRect(ctx, 16, 16, width - 32, height - 32, 24);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // বাম প্যানেল: Time + Date + Year + Analog Clock
  const leftX = 38;
  const leftY = 38;
  const leftW = 505;
  const leftH = 445;

  drawRoundedRect(ctx, leftX, leftY, leftW, leftH, 20);
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Timezone ব্যাজ
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 14px Sans";
  ctx.fillText(`TIMEZONE  •  ${timeZone.toUpperCase()}`, leftX + 26, leftY + 38);

  // বড় ডিজিটাল সময়
  const timeMain = `${nowParts.hour12}:${nowParts.minute}:${nowParts.second}`;
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 54px Sans";
  ctx.fillText(timeMain, leftX + 26, leftY + 102);
  const timeMainW = ctx.measureText(timeMain).width;

  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 24px Sans";
  ctx.fillText(nowParts.dayPeriod, leftX + 38 + timeMainW, leftY + 102);

  // দিন, তারিখ ও বছর
  const fullDateStr = `${nowParts.monthLong} ${nowParts.day}, ${nowParts.year}`;
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "bold 23px Sans";
  ctx.fillText(fullDateStr, leftX + 26, leftY + 144);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "18px Sans";
  ctx.fillText(`${nowParts.weekday}  •  Year ${nowParts.year}`, leftX + 26, leftY + 174);

  // অ্যানালগ ক্লক (বাম প্যানেলের নিচের অংশে)
  drawAnalogClock(
    ctx,
    leftX + 125,
    leftY + 312,
    86,
    nowParts.hour24,
    nowParts.minute,
    nowParts.second
  );

  // অ্যানালগ ক্লকের পাশে স্ট্যাটাস ইনফো কার্ড
  const infoBoxX = leftX + 242;
  const infoBoxY = leftY + 232;
  const infoBoxW = 235;
  const infoBoxH = 160;

  drawRoundedRect(ctx, infoBoxX, infoBoxY, infoBoxW, infoBoxH, 16);
  ctx.fillStyle = "rgba(8, 13, 26, 0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.2)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = "#64748b";
  ctx.font = "bold 12px Sans";
  ctx.fillText("YEAR", infoBoxX + 18, infoBoxY + 32);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 24px Sans";
  ctx.fillText(String(nowParts.year), infoBoxX + 18, infoBoxY + 58);

  ctx.fillStyle = "#64748b";
  ctx.font = "bold 12px Sans";
  ctx.fillText("TODAY", infoBoxX + 18, infoBoxY + 94);
  ctx.fillStyle = "#a855f7";
  ctx.font = "bold 20px Sans";
  ctx.fillText(`${nowParts.monthLong.slice(0, 3)} ${nowParts.day}`, infoBoxX + 18, infoBoxY + 118);

  ctx.fillStyle = "#64748b";
  ctx.font = "bold 12px Sans";
  ctx.fillText("24H CLOCK", infoBoxX + 18, infoBoxY + 144);
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 15px Sans";
  ctx.fillText(
    `${String(nowParts.hour24).padStart(2, "0")}:${nowParts.minute}:${nowParts.second}`,
    infoBoxX + 105,
    infoBoxY + 144
  );

  // ডান প্যানেল: Monthly Calendar
  const calX = 563;
  const calY = 38;
  const calW = 439;
  const calH = 445;

  drawCalendarPanel(
    ctx,
    calX,
    calY,
    calW,
    calH,
    calYear,
    calMonth,
    nowParts.year,
    nowParts.month,
    nowParts.day
  );

  // ফুটারে "made by ZYNX"
  const credit = "made by ZYNX";
  ctx.fillStyle = "rgba(148, 163, 184, 0.8)";
  ctx.font = "bold 15px Sans";
  const creditW = ctx.measureText(credit).width;
  ctx.fillText(credit, width - 38 - creditW, height - 28);

  ctx.fillStyle = "#64748b";
  ctx.font = "14px Sans";
  ctx.fillText("LIVE CLOCK & CALENDAR SYSTEM", 38, height - 28);

  await fs.outputFile(outputPath, canvas.toBuffer("image/png"));
}

module.exports = {
  config: {
    name: "time",
    aliases: ["clock", "date", "calendar", "cal"],
    version: "1.0",
    author: "ZYNX",
    countDown: 3,
    role: 0,
    shortDescription: {
      en: "Show date, time, year, and calendar on an advanced Canvas card",
      bn: "অ্যাডভান্সড Canvas কার্ডে সময়, তারিখ, বছর ও ক্যালেন্ডার দেখায়"
    },
    longDescription: {
      en: "Renders an advanced dark-neon Canvas dashboard displaying live digital & analog time, date, year, and monthly calendar",
      bn: "ডিজিটাল ও অ্যানালগ ঘড়ি, তারিখ, বছর এবং পুরো মাসের ক্যালেন্ডারসহ Canvas কার্ড তৈরি করে"
    },
    category: "utility",
    guide: {
      en:
        "{pn} — show current time, date, year & calendar\n" +
        "{pn} <timezone> — show time for a timezone (e.g. {pn} UTC, {pn} Tokyo)\n" +
        "{pn} <year> <month> — view calendar for a specific year & month (e.g. {pn} 2026 12)",
      bn:
        "{pn} — বর্তমান সময়, তারিখ, বছর ও ক্যালেন্ডার দেখুন\n" +
        "{pn} <timezone> — নির্দিষ্ট টাইমজোনের সময় দেখুন (যেমন: {pn} UTC)\n" +
        "{pn} <year> <month> — নির্দিষ্ট মাস ও বছরের ক্যালেন্ডার দেখুন (যেমন: {pn} 2026 12)"
    }
  },

  onStart: async function ({ args, message }) {
    const nowDate = new Date();
    let timeZone = "Asia/Dhaka";

    const arg0 = (args[0] || "").trim();
    const arg1 = (args[1] || "").trim();

    let calYear = null;
    let calMonth = null;

    if (/^\d{4}$/.test(arg0)) {
      calYear = parseInt(arg0, 10);
      if (/^\d{1,2}$/.test(arg1)) {
        const m = parseInt(arg1, 10);
        if (m >= 1 && m <= 12) calMonth = m;
      }
      if (args[2]) {
        timeZone = resolveTimeZone(args.slice(2).join(" "));
      }
    } else if (arg0) {
      timeZone = resolveTimeZone(args.join(" "));
    }

    const nowParts = getZonedParts(nowDate, timeZone);
    const targetYear = calYear || nowParts.year;
    const targetMonth = calMonth || nowParts.month;

    await fs.ensureDir(cacheDir);
    const outPath = path.join(cacheDir, `time_${Date.now()}.png`);

    try {
      await renderTimeCalendarCard({
        nowParts,
        calYear: targetYear,
        calMonth: targetMonth,
        timeZone,
        outputPath: outPath
      });

      await message.reply({
        attachment: fs.createReadStream(outPath)
      });
    } catch (err) {
      return message.reply(`Failed to render time & calendar card: ${err.message}`);
    } finally {
      setTimeout(() => {
        fs.remove(outPath).catch(() => {});
      }, 6000);
    }
  }
};
