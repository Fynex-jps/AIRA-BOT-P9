const { monitorEventLoopDelay } = require("perf_hooks");
const process = require("process");

function nsToMs(ns) {
  if (!Number.isFinite(ns) || ns < 0) return "0.00";
  return (ns / 1e6).toFixed(2);
}

function bytesToMB(bytes) {
  return (bytes / 1024 / 1024).toFixed(1);
}

module.exports = {
  config: {
    name: "evloop",
    aliases: ["eventloop", "loopmon"],
    version: "1.0",
    author: "ZYNX",
    countDown: 5,
    role: 2,
    shortDescription: {
      en: "Monitor Node.js event loop delay, handles & heap",
      bn: "Node.js ইভেন্ট লুপ ডিলে, হ্যান্ডেল ও হিপ মেমোরি মনিটর করে"
    },
    longDescription: {
      en: "Samples event loop latency (min, mean, max, p99), active handles/requests, and V8 heap usage",
      bn: "ইভেন্ট লুপ ল্যাটেন্সি, অ্যাক্টিভ হ্যান্ডেল/রিকোয়েস্ট এবং V8 হিপ মেমোরি মেপে স্ট্যাটাস দেখায়"
    },
    category: "system",
    guide: {
      en: "{pn} [sample_ms] — sample event loop for e.g. 500ms to 2000ms (default: 600ms)",
      bn: "{pn} [sample_ms] — যেমন 500 থেকে 2000 ms পর্যন্ত ইভেন্ট লুপ স্যাম্পল করুন (ডিফল্ট: 600ms)"
    }
  },

  onStart: async function ({ args, message }) {
    const rawSample = parseInt(args[0], 10);
    const sampleMs = Number.isFinite(rawSample)
      ? Math.min(2500, Math.max(200, rawSample))
      : 600;

    const histogram = monitorEventLoopDelay({ resolution: 10 });
    histogram.enable();

    await new Promise((resolve) => setTimeout(resolve, sampleMs));

    histogram.disable();

    const minMs = nsToMs(histogram.min);
    const meanMs = nsToMs(histogram.mean);
    const maxMs = nsToMs(histogram.max);
    const p99Ms = nsToMs(histogram.percentile(99));

    const meanNum = parseFloat(meanMs);
    const p99Num = parseFloat(p99Ms);

    let health = "OPTIMAL (SMOOTH)";
    if (p99Num > 120 || meanNum > 40) {
      health = "CONGESTED (LAG)";
    } else if (p99Num > 45 || meanNum > 15) {
      health = "ELEVATED (MODERATE)";
    }

    const mem = process.memoryUsage();
    const activeHandles =
      typeof process._getActiveHandles === "function"
        ? process._getActiveHandles().length
        : "N/A";
    const activeRequests =
      typeof process._getActiveRequests === "function"
        ? process._getActiveRequests().length
        : "N/A";

    const replyText =
      `⚙️ 𝐄𝐕𝐄𝐍𝐓 𝐋𝐎𝐎𝐏 𝐌𝐎𝐍𝐈𝐓𝐎𝐑\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `🩺 𝐒𝐭𝐚𝐭𝐮𝐬   : ${health}\n` +
      `⏱️ 𝐒𝐚𝐦𝐩𝐥𝐞   : ${sampleMs} ms\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `📉 𝐌𝐢𝐧      : ${minMs} ms\n` +
      `📊 𝐌𝐞𝐚𝐧     : ${meanMs} ms\n` +
      `📌 𝐏𝟗𝟗      : ${p99Ms} ms\n` +
      `🔺 𝐌𝐚𝐱      : ${maxMs} ms\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `🧠 𝐇𝐞𝐚𝐩     : ${bytesToMB(mem.heapUsed)} / ${bytesToMB(mem.heapTotal)} MB\n` +
      `📦 𝐑𝐒𝐒      : ${bytesToMB(mem.rss)} MB\n` +
      `🔌 𝐇𝐚𝐧𝐝𝐥𝐞𝐬  : ${activeHandles}   |   𝐑𝐞𝐪𝐬 : ${activeRequests}\n` +
      `🟢 𝐍𝐨𝐝𝐞     : ${process.version}`;

    return message.reply(replyText);
  }
};
