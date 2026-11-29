const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const STATE_FILE = path.join(__dirname, "cache", "emoji_voice_state.json");

// প্রতিটি ইমোজির জন্য audio এবং video লিংক (প্রয়োজন মতো নতুন ইমোজি ও লিংক যুক্ত করুন)
const emojiMediaMap = {
  "🥱": {
    audio: ["https://files.catbox.moe/9pou40.mp3"],
    video: []
  },
  "😁": {
    audio: ["https://files.catbox.moe/60cwcg.mp3"],
    video: []
  },
  "😆": {
    audio: ["https://files.catbox.moe/qg6hz1.mp3"],
    video: []
  },
  "😄": {
    audio: ["https://files.catbox.moe/qg6hz1.mp3"],
    video: []
  },
  "😌": {
    audio: ["https://files.catbox.moe/epqwbx.mp3"],
    video: []
  },
  "🥺": {
    audio: ["https://files.catbox.moe/wc17iq.mp3"],
    video: []
  },
  "🤭": {
    audio: ["https://files.catbox.moe/cu0mpy.mp3"],
    video: []
  },
  "😅": {
    audio: ["https://files.catbox.moe/jl3pzb.mp3"],
    video: []
  },
  "😏": {
    audio: ["https://files.catbox.moe/z9e52r.mp3"],
    video: []
  },
  "😞": {
    audio: ["https://files.catbox.moe/tdimtx.mp3"],
    video: []
  },
  "😐": {
    audio: ["https://files.catbox.moe/0uii99.mp3"],
    video: []
  },
  "🍼": {
    audio: ["https://files.catbox.moe/p6ht91.mp3"],
    video: []
  },
  "🤔": {
    audio: ["https://files.catbox.moe/hy6m6w.mp3"],
    video: []
  },
  "🥰": {
    audio: ["https://files.catbox.moe/zwl3z5.mp3"],
    video: []
  },
  "🤦": {
    audio: ["https://files.catbox.moe/ivlvoq.mp3"],
    video: []
  },
  "😘": {
    audio: ["https://files.catbox.moe/sbws0w.mp3"],
    video: []
  },
  "😙": {
    audio: ["https://files.catbox.moe/37dqpx.mp3"],
    video: []
  },
  "😑": {
    audio: ["https://files.catbox.moe/p78xfw.mp3"],
    video: []
  },
  "😢": {
    audio: ["https://files.catbox.moe/shxwj1.mp3"],
    video: []
  },
  "🙊": {
    audio: ["https://files.catbox.moe/3bejxv.mp3"],
    video: []
  },
  "🤨": {
    audio: ["https://files.catbox.moe/cccdel.mp3"],
    video: []
  },
  "😡": {
    audio: ["https://files.catbox.moe/4aci0r.mp3"],
    video: []
  },
  "😠": {
    audio: ["https://files.catbox.moe/h9ekli.mp3"],
    video: []
  },
  "🤬": {
    audio: ["https://files.catbox.moe/q0ndv6.mp3"],
    video: []
  },
  "😾": {
    audio: ["https://files.catbox.moe/h9ekli.mp3"],
    video: []
  },
  "😤": {
    audio: ["https://files.catbox.moe/h9ekli.mp3"],
    video: []
  },
  "🙈": {
    audio: ["https://files.catbox.moe/3qc90y.mp3"],
    video: []
  },
  "😍": {
    audio: ["https://files.catbox.moe/qjfk1b.mp3"],
    video: []
  },
  "😭": {
    audio: ["https://files.catbox.moe/itm4g0.mp3"],
    video: []
  },
  "😱": {
    audio: ["https://files.catbox.moe/mu0kka.mp3"],
    video: []
  },
  "😻": {
    audio: ["https://files.catbox.moe/y8ul2j.mp3"],
    video: []
  },
  "😿": {
    audio: ["https://files.catbox.moe/tqxemm.mp3"],
    video: []
  },
  "💔": {
    audio: ["https://files.catbox.moe/6yanv3.mp3"],
    video: []
  },
  "🤣": {
    audio: ["https://files.catbox.moe/2sweut.mp3"],
    video: []
  },
  "😔": {
    audio: ["https://files.catbox.moe/jl3pzb.mp3"],
    video: []
  },
  "🥹": {
    audio: ["https://files.catbox.moe/jf85xe.mp3"],
    video: []
  },
  "😩": {
    audio: ["https://files.catbox.moe/b4m5aj.mp3"],
    video: []
  },
  "🫣": {
    audio: ["https://files.catbox.moe/ttb6hi.mp3"],
    video: []
  },
  "🐸": {
    audio: ["https://files.catbox.moe/sg6ugl.mp3"],
    video: []
  },
  "🐍": {
    audio: ["https://files.catbox.moe/utl83s.mp3"],
    video: []
  },
  "💋": {
    audio: ["https://files.catbox.moe/37dqpx.mp3"],
    video: []
  },
  "🫦": {
    audio: ["https://files.catbox.moe/61w3i0.mp3"],
    video: []
  },
  "😴": {
    audio: ["https://files.catbox.moe/rm5ozj.mp3"],
    video: []
  },
  "🙏": {
    audio: ["https://files.catbox.moe/7avi7u.mp3"],
    video: []
  },
  "😼": {
    audio: ["https://files.catbox.moe/4oz916.mp3"],
    video: []
  },
  "🖕": {
    audio: ["https://files.catbox.moe/dtua60.mp3"],
    video: []
  },
  "🥵": {
    audio: ["https://files.catbox.moe/l90704.mp3"],
    video: []
  },
  "🙂": {
    audio: ["https://files.catbox.moe/4oks08.mp3"],
    video: []
  },
  "😒": {
    audio: ["https://files.catbox.moe/cccdel.mp3"],
    video: []
  },
  "😓": {
    audio: ["https://files.catbox.moe/zh3mdg.mp3"],
    video: []
  },
  "🤧": {
    audio: ["https://files.catbox.moe/zh3mdg.mp3"],
    video: []
  },
  "🙄": {
    audio: ["https://files.catbox.moe/vgzkeu.mp3"],
    video: []
  },
  "😂": {
    audio: ["https://files.catbox.moe/1p8ijx.mp3"],
    video: []
  },
  "😚": {
    audio: ["https://files.catbox.moe/fffxhp.mp3"],
    video: []
  },
  "😗": {
    audio: ["https://files.catbox.moe/fffxhp.mp3"],
    video: []
  },
  "🤫": {
    audio: ["https://files.catbox.moe/slywu4.mp3"],
    video: []
  },
  "🤲": {
    audio: ["https://files.catbox.moe/l8qym7.mp3"],
    video: []
  },
  "🫶": {
    audio: ["https://files.catbox.moe/egturw.mp3"],
    video: []
  },
  "👍": {
    audio: ["https://files.catbox.moe/f2qevj.mp3"],
    video: []
  }
};

function readStates() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return fs.readJsonSync(STATE_FILE);
    }
  } catch (_) {}
  return {};
}

function writeStates(states) {
  fs.ensureDirSync(path.dirname(STATE_FILE));
  fs.writeJsonSync(STATE_FILE, states, { spaces: 2 });
}

function isEnabledInThread(threadID) {
  const states = readStates();
  if (Object.prototype.hasOwnProperty.call(states, String(threadID))) {
    return Boolean(states[String(threadID)]);
  }
  return true;
}

function setEnabledInThread(threadID, enabled) {
  const states = readStates();
  states[String(threadID)] = Boolean(enabled);
  writeStates(states);
}

function pickRandom(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

async function downloadToFile(url, destPath) {
  const res = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 25000
  });
  await fs.writeFile(destPath, Buffer.from(res.data));
  return destPath;
}

module.exports = {
  config: {
    name: "emoji_voice",
    version: "3.0.0",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Emoji voice & video system (on/off)"
    },
    longDescription: {
      en: "Send random voice or video when an emoji is sent in chat, and toggle on/off per thread."
    },
    category: "media",
    guide: {
      en: "{pn} [on|off]"
    }
  },

  onStart: async function ({ args, event, message, prefix }) {
    const threadID = String(event.threadID);
    const option = (args[0] || "").toLowerCase();

    if (option === "on") {
      setEnabledInThread(threadID, true);
      return message.reply("✅ Emoji voice & video system is now **ON** in this chat.");
    }

    if (option === "off") {
      setEnabledInThread(threadID, false);
      return message.reply("🔇 Emoji voice & video system is now **OFF** in this chat.");
    }

    const current = isEnabledInThread(threadID) ? "ON" : "OFF";
    return message.reply(
      `🎛️ Emoji Voice & Video Status: **${current}**\nUse \`${prefix}emoji_voice on\` or \`${prefix}emoji_voice off\` to toggle.`
    );
  },

  onChat: async function ({ event, message }) {
    const threadID = String(event.threadID);
    if (!isEnabledInThread(threadID)) return;

    const rawBody = (event.body || "").trim();
    if (!rawBody) return;

    // স্ট্রিং থেকে ইমোজি কি খুঁজে বের করা
    const matchedKey = Object.keys(emojiMediaMap).find(
      key => rawBody === key || [...rawBody].includes(key)
    );
    if (!matchedKey) return;

    const entry = emojiMediaMap[matchedKey];
    const audioUrl = pickRandom(entry.audio);
    const videoUrl = pickRandom(entry.video);

    if (!audioUrl && !videoUrl) return;

    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);

    const stamp = `${encodeURIComponent(matchedKey)}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const audioPath = path.join(cacheDir, `${stamp}.mp3`);
    const videoPath = path.join(cacheDir, `${stamp}.mp4`);

    try {
      // audio ও video দুটোই থাকলে র‍্যান্ডমলি যেকোনো একটি অথবা দুটোই পাঠানো যাবে
      let chosenType = null;
      if (audioUrl && videoUrl) {
        chosenType = Math.random() < 0.5 ? "audio" : "video";
      } else if (videoUrl) {
        chosenType = "video";
      } else {
        chosenType = "audio";
      }

      if (chosenType === "video" && videoUrl) {
        await downloadToFile(videoUrl, videoPath);
        await message.reply({
          attachment: fs.createReadStream(videoPath)
        });
      } else if (audioUrl) {
        await downloadToFile(audioUrl, audioPath);
        await message.reply({
          attachment: fs.createReadStream(audioPath)
        });
      }
    } catch (err) {
      console.error("emoji_voice error:", err.message || err);
      await message.reply("ইমোজি দিয়ে লাভ নাই 😒\nযাও মুড়ি খাও জান 😘");
    } finally {
      for (const fp of [audioPath, videoPath]) {
        try {
          if (await fs.pathExists(fp)) {
            await fs.unlink(fp);
          }
        } catch (_) {}
      }
    }
  }
};
