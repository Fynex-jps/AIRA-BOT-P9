const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

function detectLanguage(text) {
  const hasBangla = /[\u0980-\u09FF]/.test(text);
  return hasBangla ? "bn" : "en";
}

async function downloadRawTts(text, lang, outputPath) {
  const safeText = text.slice(0, 220);
  const url =
    `https://translate.google.com/translate_tts?ie=UTF-8` +
    `&q=${encodeURIComponent(safeText)}` +
    `&tl=${encodeURIComponent(lang)}` +
    `&client=tw-ob`;

  const response = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 15000,
    headers: {
      "User-Agent": "Mozilla/5.0"
    }
  });

  await fs.outputFile(outputPath, Buffer.from(response.data));
}

async function hasFfmpeg() {
  try {
    await execFileAsync("ffmpeg", ["-version"], { timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

async function applyVoiceStyle(inputPath, outputPath, style) {
  const ffmpegAvailable = await hasFfmpeg();
  if (!ffmpegAvailable) {
    await fs.copy(inputPath, outputPath);
    return;
  }

  // Anime: একটু উঁচু পিচ ও হালকা ফাস্ট/এনার্জেটিক ভাইব
  // Realistic: ন্যাচারাল পিচ ও ক্লিন ব্যালেন্সড টেম্পো
  const filterChain =
    style === "realistic"
      ? "asetrate=24000*0.96,aresample=24000,atempo=1.02,highpass=f=70,lowpass=f=14000"
      : "asetrate=24000*1.22,aresample=24000,atempo=1.04,highpass=f=120,lowpass=f=15000";

  await execFileAsync(
    "ffmpeg",
    ["-y", "-i", inputPath, "-af", filterChain, "-ar", "44100", "-ac", "1", outputPath],
    { timeout: 15000 }
  );
}

module.exports = {
  config: {
    name: "say",
    aliases: ["tts", "voice", "speak"],
    version: "4.0",
    author: "Custom",
    countDown: 3,
    role: 0,
    shortDescription: {
      en: "Send anime or realistic voice messages",
      bn: "অ্যানিমে বা রিয়ালিস্টিক ভয়েস মেসেজ পাঠায়"
    },
    longDescription: {
      en: "Converts text into anime-styled or realistic voice audio with English error messages",
      bn: "টেক্সটকে অ্যানিমে বা রিয়ালিস্টিক ভয়েসে রূপান্তর করে পাঠায় (এরর মেসেজ ইংলিশে)"
    },
    category: "media",
    guide: {
      en:
        "{pn} <text> — anime voice (default)\n" +
        "{pn} --anime <text> — anime style voice\n" +
        "{pn} --real <text> — realistic voice\n" +
        "{pn} --real --lang en <text> — realistic voice with forced language",
      bn:
        "{pn} <টেক্সট> — অ্যানিমে ভয়েস (ডিফল্ট)\n" +
        "{pn} --anime <টেক্সট> — অ্যানিমে স্টাইল ভয়েস\n" +
        "{pn} --real <টেক্সট> — রিয়ালিস্টিক ভয়েস\n" +
        "{pn} --real --lang en <টেক্সট> — নির্দিষ্ট ভাষায় রিয়ালিস্টিক ভয়েস"
    }
  },

  onStart: async function ({ api, event, args, message }) {
    const { threadID, messageID } = event;

    if (api.unsendMessage) {
      api.unsendMessage(messageID).catch(() => {});
    }

    let style = "anime"; // "anime" | "realistic"
    let forcedLang = null;
    const textParts = [];

    for (let i = 0; i < args.length; i++) {
      const token = args[i];
      const low = token.toLowerCase();

      if (low === "--real" || low === "--realistic" || low === "-r") {
        style = "realistic";
      } else if (low === "--anime" || low === "-a") {
        style = "anime";
      } else if ((low === "--lang" || low === "-l") && args[i + 1]) {
        forcedLang = args[i + 1].toLowerCase();
        i++;
      } else {
        textParts.push(token);
      }
    }

    const text = textParts.join(" ").trim();
    if (!text) {
      return message.reply(
        "Please provide text to speak. Example: say --real Hello there or say --anime Ohayou!"
      );
    }

    const lang = forcedLang || detectLanguage(text);
    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);

    const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const rawPath = path.join(cacheDir, `say_raw_${stamp}.mp3`);
    const styledPath = path.join(cacheDir, `say_${style}_${stamp}.mp3`);

    try {
      await downloadRawTts(text, lang, rawPath);
      await applyVoiceStyle(rawPath, styledPath, style);

      const replyToId = event.messageReply?.messageID || undefined;
      await api.sendMessage(
        {
          attachment: fs.createReadStream(styledPath)
        },
        threadID,
        replyToId
      );
    } catch (err) {
      const reason = err?.message ? `: ${err.message}` : "";
      return message.reply(`Failed to generate voice message${reason}.`);
    } finally {
      setTimeout(() => {
        fs.remove(rawPath).catch(() => {});
        fs.remove(styledPath).catch(() => {});
      }, 5000);
    }
  }
};
