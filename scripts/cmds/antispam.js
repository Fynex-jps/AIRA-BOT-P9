const fs = require("fs-extra");
const path = require("path");

const dataPath = path.join(__dirname, "cache", "antispam_data.json");

// মেমোরিতে লাইভ স্প্যাম ট্র্যাকার (প্রতি ইউজারের কমান্ড টাইমস্ট্যাম্প)
const hitMap = new Map();

function loadConfig() {
  fs.ensureFileSync(dataPath);
  try {
    const raw = fs.readFileSync(dataPath, "utf8").trim();
    if (!raw) {
      const defaults = {
        enabled: true,
        windowSec: 10,      // কত সেকেন্ডের উইন্ডোতে কমান্ড গোনা হবে
        maxHits: 6,         // ওই সময়ে সর্বোচ্চ কতগুলো কমান্ড অনুমোদিত
        blockSec: 60,       // সীমা ছাড়ালে কত সেকেন্ড টেম্পোরারি ব্লক হবে
        blockedUsers: {}    // { [userID]: { until: timestamp, count: number, reason: string } }
      };
      fs.writeFileSync(dataPath, JSON.stringify(defaults, null, 2));
      return defaults;
    }
    return JSON.parse(raw);
  } catch (err) {
    return {
      enabled: true,
      windowSec: 10,
      maxHits: 6,
      blockSec: 60,
      blockedUsers: {}
    };
  }
}

function saveConfig(cfg) {
  fs.ensureFileSync(dataPath);
  fs.writeFileSync(dataPath, JSON.stringify(cfg, null, 2));
}

function formatDuration(ms) {
  const sec = Math.max(1, Math.ceil(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${min}m ${rem}s`;
}

module.exports = {
  config: {
    name: "antispam",
    aliases: ["as", "ratelimit"],
    version: "1.0",
    author: "Custom",
    countDown: 3,
    role: 2, // 2 = Bot Admin/Owner
    shortDescription: {
      en: "System anti-spam & rate-limit controller",
      bn: "সিস্টেম অ্যান্টি-স্প্যাম ও রেট-লিমিট কন্ট্রোলার"
    },
    longDescription: {
      en: "Controls command rate-limiting, temporary user blocks, and anti-spam status",
      bn: "কমান্ড স্প্যাম নিয়ন্ত্রণ, টেম্পোরারি ব্লক এবং অ্যান্টি-স্প্যাম স্ট্যাটাস পরিচালনা করে"
    },
    category: "system",
    guide: {
      en:
        "{pn} status — show anti-spam status & blocked users\n" +
        "{pn} on | off — enable or disable anti-spam\n" +
        "{pn} set <maxHits> <windowSec> <blockSec> — update limits\n" +
        "{pn} block <uid|reply|mention> [seconds] — temp block user\n" +
        "{pn} unblock <uid|reply|mention|all> — lift temp block",
      bn:
        "{pn} status — স্ট্যাটাস ও ব্লকড ইউজার লিস্ট দেখুন\n" +
        "{pn} on | off — চালু বা বন্ধ করুন\n" +
        "{pn} set <maxHits> <windowSec> <blockSec> — লিমিট সেট করুন\n" +
        "{pn} block <uid|reply|mention> [seconds] — টেম্পোরারি ব্লক করুন\n" +
        "{pn} unblock <uid|reply|mention|all> — ব্লক তুলে নিন"
    }
  },

  // কমান্ড চালানোর আগেই স্প্যাম ও টেম্পোরারি ব্লক চেক করবে
  onChat: async function ({ event, message }) {
    if (!event.body) return;

    const cfg = loadConfig();
    if (!cfg.enabled) return;

    const senderID = String(event.senderID);
    const now = Date.now();

    // মেয়াদ শেষ হওয়া ব্লক অটো ক্লিনআপ
    for (const [uid, info] of Object.entries(cfg.blockedUsers)) {
      if (info.until <= now) {
        delete cfg.blockedUsers[uid];
      }
    }

    // ইউজার বর্তমানে টেম্পোরারি ব্লকড কি না চেক
    if (cfg.blockedUsers[senderID] && cfg.blockedUsers[senderID].until > now) {
      const rem = formatDuration(cfg.blockedUsers[senderID].until - now);
      if (!cfg.blockedUsers[senderID].notified || now - cfg.blockedUsers[senderID].notified > 15000) {
        cfg.blockedUsers[senderID].notified = now;
        saveConfig(cfg);
        return message.reply(
          `🛡️ 𝐀𝐍𝐓𝐈-𝐒𝐏𝐀𝐌 𝐋𝐎𝐂𝐊\n` +
          `━━━━━━━━━━━━━━━━━━\n` +
          `⚠️ আপনি সাময়িক স্প্যাম-লক অবস্থায় আছেন।\n` +
          `⏳ বাকি সময়: ${rem}`
        );
      }
      return;
    }

    // শুধুমাত্র কমান্ড প্রিফিক্স বা কমান্ড কল ট্র্যাক করা
    const prefix = global.GoatBot?.config?.prefix || "/";
    const text = event.body.trim();
    if (!text.startsWith(prefix)) return;

    const windowMs = cfg.windowSec * 1000;
    const prevHits = hitMap.get(senderID) || [];
    const activeHits = prevHits.filter((ts) => now - ts <= windowMs);
    activeHits.push(now);
    hitMap.set(senderID, activeHits);

    if (activeHits.length > cfg.maxHits) {
      hitMap.set(senderID, []);
      const until = now + cfg.blockSec * 1000;
      cfg.blockedUsers[senderID] = {
        until,
        count: (cfg.blockedUsers[senderID]?.count || 0) + 1,
        reason: "Command flooding",
        notified: now
      };
      saveConfig(cfg);

      return message.reply(
        `🚨 𝐀𝐍𝐓𝐈-𝐒𝐏𝐀𝐌 𝐓𝐑𝐈𝐆𝐆𝐄𝐑𝐄𝐃\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `👤 User ID : ${senderID}\n` +
        `⚡ Limit   : ${cfg.maxHits} cmds / ${cfg.windowSec}s\n` +
        `🔒 Temp Lock: ${cfg.blockSec}s`
      );
    }

    saveConfig(cfg);
  },

  onStart: async function ({ args, event, message }) {
    const cfg = loadConfig();
    const now = Date.now();

    for (const [uid, info] of Object.entries(cfg.blockedUsers)) {
      if (info.until <= now) {
        delete cfg.blockedUsers[uid];
      }
    }
    saveConfig(cfg);

    const sub = (args[0] || "status").toLowerCase();

    const resolveTargetUid = (argVal) => {
      if (event.messageReply?.senderID) return String(event.messageReply.senderID);
      if (event.mentions && Object.keys(event.mentions).length > 0) {
        return String(Object.keys(event.mentions)[0]);
      }
      if (argVal && /^\d+$/.test(argVal)) return String(argVal);
      return null;
    };

    if (sub === "on" || sub === "off") {
      cfg.enabled = sub === "on";
      saveConfig(cfg);
      return message.reply(
        `🛡️ 𝐀𝐍𝐓𝐈-𝐒𝐏𝐀𝐌 ${cfg.enabled ? "𝐄𝐍𝐀𝐁𝐋𝐄𝐃 ✅" : "𝐃𝐈𝐒𝐀𝐁𝐋𝐄𝐃 ❌"}`
      );
    }

    if (sub === "set") {
      const maxHits = parseInt(args[1], 10);
      const windowSec = parseInt(args[2], 10);
      const blockSec = parseInt(args[3], 10);

      if (!maxHits || !windowSec || !blockSec || maxHits < 1 || windowSec < 1 || blockSec < 5) {
        return message.reply(
          `⚠️ সঠিক নিয়ম:\n` +
          `antispam set <maxHits> <windowSec> <blockSec>\n` +
          `উদাহরণ: antispam set 6 10 60`
        );
      }

      cfg.maxHits = maxHits;
      cfg.windowSec = windowSec;
      cfg.blockSec = blockSec;
      saveConfig(cfg);

      return message.reply(
        `⚙️ 𝐀𝐍𝐓𝐈-𝐒𝐏𝐀𝐌 𝐔𝐏𝐃𝐀𝐓𝐄𝐃\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `📊 Max Hits : ${maxHits} cmds\n` +
        `⏱️ Window   : ${windowSec}s\n` +
        `🔒 Block    : ${blockSec}s`
      );
    }

    if (sub === "block") {
      const targetUid = resolveTargetUid(args[1]);
      if (!targetUid) {
        return message.reply(`⚠️ UID দিন, কাউকে মেনশন করুন বা রিপ্লাই দিন।`);
      }
      const secArg = parseInt(args[2], 10) || parseInt(args[1], 10);
      const sec = secArg && secArg >= 5 && !/^\d{6,}$/.test(String(secArg)) ? secArg : cfg.blockSec;

      cfg.blockedUsers[targetUid] = {
        until: now + sec * 1000,
        count: (cfg.blockedUsers[targetUid]?.count || 0) + 1,
        reason: "Manual admin lock",
        notified: 0
      };
      saveConfig(cfg);

      return message.reply(
        `🔒 𝐔𝐒𝐄𝐑 𝐓𝐄𝐌𝐏-𝐁𝐋𝐎𝐂𝐊𝐄𝐃\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `👤 UID      : ${targetUid}\n` +
        `⏳ Duration : ${sec}s`
      );
    }

    if (sub === "unblock") {
      if (args[1] && args[1].toLowerCase() === "all") {
        cfg.blockedUsers = {};
        hitMap.clear();
        saveConfig(cfg);
        return message.reply(`🔓 সব স্প্যাম-লক ও হিট কাউন্টার রিসেট করা হয়েছে।`);
      }

      const targetUid = resolveTargetUid(args[1]);
      if (!targetUid || !cfg.blockedUsers[targetUid]) {
        return message.reply(`⚠️ ওই UID বর্তমানে স্প্যাম-লক অবস্থায় নেই।`);
      }

      delete cfg.blockedUsers[targetUid];
      hitMap.delete(targetUid);
      saveConfig(cfg);

      return message.reply(`🔓 UID ${targetUid} এর স্প্যাম-লক তুলে নেওয়া হয়েছে।`);
    }

    // ডিফল্ট: status
    const blockedEntries = Object.entries(cfg.blockedUsers);
    const blockedText = blockedEntries.length
      ? blockedEntries
          .map(([uid, info]) => `• ${uid} (${formatDuration(info.until - now)} left)`)
          .join("\n")
      : "• কোনো ইউজার লকড নেই";

    return message.reply(
      `🛡️ 𝐀𝐍𝐓𝐈-𝐒𝐏𝐀𝐌 𝐒𝐘𝐒𝐓𝐄𝐌 𝐒𝐓𝐀𝐓𝐔𝐒\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🔘 Status   : ${cfg.enabled ? "ACTIVE ✅" : "OFF ❌"}\n` +
      `⚡ Rate     : ${cfg.maxHits} cmds / ${cfg.windowSec}s\n` +
      `🔒 Lock Time: ${cfg.blockSec}s\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🚫 𝐀𝐜𝐭𝐢𝐯𝐞 𝐋𝐨𝐜𝐤𝐬 (${blockedEntries.length}):\n${blockedText}`
    );
  }
};
