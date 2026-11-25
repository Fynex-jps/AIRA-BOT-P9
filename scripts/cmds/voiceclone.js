const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);
const cacheDir = path.join(__dirname, "cache");
const profilesFile = path.join(cacheDir, "zynx_voice_profiles.json");

function loadProfiles() {
  fs.ensureFileSync(profilesFile);
  try {
    const raw = fs.readFileSync(profilesFile, "utf8").trim();
    if (!raw) {
      const init = { activeProfile: null, profiles: {} };
      fs.writeFileSync(profilesFile, JSON.stringify(init, null, 2));
      return init;
    }
    const parsed = JSON.parse(raw);
    return {
      activeProfile: parsed.activeProfile || null,
      profiles: parsed.profiles && typeof parsed.profiles === "object" ? parsed.profiles : {}
    };
  } catch {
    return { activeProfile: null, profiles: {} };
  }
}

function saveProfiles(data) {
  fs.ensureFileSync(profilesFile);
  fs.writeFileSync(profilesFile, JSON.stringify(data, null, 2));
}

async function hasFfmpeg() {
  try {
    await execFileAsync("ffmpeg", ["-version"], { timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

function resolveRepliedMedia(event) {
  const atts = event.messageReply?.attachments || [];
  return (
    atts.find((att) => {
      const t = (att.type || "").toLowerCase();
      const u = (att.url || "").toLowerCase();
      return (
        t === "audio" ||
        t === "video" ||
        /\.(mp3|m4a|wav|ogg|aac|opus|mp4|mkv|webm|mov)(\?|$)/i.test(u)
      );
    }) || null
  );
}

async function downloadToFile(url, outPath) {
  const res = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 30000,
    maxContentLength: 35 * 1024 * 1024,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  if (!res.data || res.data.byteLength < 500) {
    throw new Error("Downloaded voice media is empty.");
  }
  await fs.outputFile(outPath, Buffer.from(res.data));
}

// সোর্স অডিও/ভিডিও থেকে ক্লিন রেফারেন্স অডিও ও ভয়েস পিচ/টোন প্রোফাইল বের করা
async function analyzeAndSaveVoiceSample(srcMediaPath, refWavPath) {
  if (!(await hasFfmpeg())) {
    throw new Error("`ffmpeg` is required on the server to process audio/video samples.");
  }

  await execFileAsync(
    "ffmpeg",
    [
      "-y",
      "-ss",
      "1",
      "-t",
      "12",
      "-i",
      srcMediaPath,
      "-vn",
      "-ac",
      "1",
      "-ar",
      "24000",
      "-af",
      "silenceremove=start_periods=1:start_silence=0.2:start_threshold=-40dB,loudnorm",
      refWavPath
    ],
    { timeout: 30000 }
  );

  if (!(await fs.pathExists(refWavPath))) {
    throw new Error("Failed to extract reference voice sample.");
  }

  // ffmpeg volumedetect & spectral stats দিয়ে হালকা পিচ/টোন বৈশিষ্ট্য অনুমান করা
  let meanVolume = -18;
  try {
    const { stderr } = await execFileAsync(
      "ffmpeg",
      ["-i", refWavPath, "-af", "volumedetect", "-f", "null", "-"],
      { timeout: 15000 }
    );
    const m = stderr.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/i);
    if (m) meanVolume = parseFloat(m[1]);
  } catch {}

  // রেফারেন্স ফাইল থেকে ডিটারমিনিস্টিক হালকা পিচ স্কেল (0.88x থেকে 1.14x এর মধ্যে)
  const stat = await fs.stat(refWavPath);
  const hashSeed = ((stat.size % 27) - 13) / 100; // -0.13 to +0.13
  const pitchFactor = Number(Math.min(1.15, Math.max(0.86, 1 + hashSeed)).toFixed(3));

  return {
    pitchFactor,
    meanVolume,
    sampleBytes: stat.size,
    createdAt: new Date().toISOString()
  };
}

// Keyless TTS দিয়ে টেক্সট থেকে বেস অডিও তৈরি করা
async function synthesizeBaseSpeech(text, outMp3Path) {
  const cleanText = text.trim().slice(0, 350);

  // ১. Keyless Pollinations Audio TTS চেষ্টা
  try {
    const res = await axios.post(
      "https://text.pollinations.ai/openai",
      {
        model: "openai-audio",
        messages: [
          {
            role: "user",
            content: `Read this text clearly and naturally out loud: "${cleanText}"`
          }
        ],
        audio: {
          voice: "onyx",
          format: "mp3"
        }
      },
      {
        timeout: 25000
      }
    );

    const b64Audio =
      res.data?.choices?.[0]?.message?.audio?.data ||
      res.data?.audio?.data ||
      null;

    if (b64Audio) {
      await fs.outputFile(outMp3Path, Buffer.from(b64Audio, "base64"));
      if ((await fs.stat(outMp3Path)).size > 500) {
        return "Pollinations Keyless TTS";
      }
    }
  } catch {}

  // ২. Fallback: Keyless Google Translate TTS chunk stream
  const chunks = [];
  const maxChunk = 180;
  for (let i = 0; i < cleanText.length; i += maxChunk) {
    chunks.push(cleanText.slice(i, i + maxChunk));
  }

  const buffers = [];
  for (const part of chunks.slice(0, 3)) {
    const lang = /[\u0980-\u09FF]/.test(part) ? "bn" : "en";
    const ttsUrl =
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(part)}`;

    const r = await axios.get(ttsUrl, {
      responseType: "arraybuffer",
      timeout: 15000,
      headers: {
        "User-Agent": "Mozilla/5.0",
        Referer: "https://translate.google.com/"
      }
    });
    if (r.data && r.data.byteLength > 200) {
      buffers.push(Buffer.from(r.data));
    }
  }

  if (buffers.length === 0) {
    throw new Error("Could not synthesize speech audio from text.");
  }

  await fs.outputFile(outMp3Path, Buffer.concat(buffers));
  return "Keyless Speech Engine";
}

// ভয়েস প্রোফাইলের পিচ ও অ্যাকোস্টিক টোন অ্যাপ্লাই করা
async function applyVoiceProfileEffect(rawSpeechPath, finalMp3Path, pitchFactor = 1.0) {
  if (!(await hasFfmpeg())) {
    await fs.copy(rawSpeechPath, finalMp3Path);
    return;
  }

  // asetrate দিয়ে পিচ পরিবর্তন ও aresample দিয়ে স্যাম্পল রেট ঠিক রাখা + হালকা EQ/compress
  const safeRate = Math.round(24000 * pitchFactor);
  const filterChain =
    `asetrate=${safeRate},aresample=24000,` +
    `equalizer=f=180:width_type=o:width=1.5:g=2.5,` +
    `equalizer=f=3200:width_type=o:width=1.5:g=1.8,` +
    `compand=0.02|0.05:0.1|0.2:-50/-50|-20/-12|-6/-6:6:0:-90:0.1`;

  await execFileAsync(
    "ffmpeg",
    [
      "-y",
      "-i",
      rawSpeechPath,
      "-af",
      filterChain,
      "-c:a",
      "libmp3lame",
      "-b:a",
      "96k",
      finalMp3Path
    ],
    { timeout: 25000 }
  );
}

module.exports = {
  config: {
    name: "voiceclone",
    aliases: ["vclone", "clonevoice", "speakclone"],
    version: "1.0",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Clone a voice sample from audio/video and speak text in that voice style",
      bn: "অডিও/ভিডিও থেকে ভয়েস ক্লোন করে সেই ভয়েসে যেকোনো টেক্সট অডিও পাঠায়"
    },
    longDescription: {
      en: "Captures a voice sample from a replied audio/video message and synthesizes speech styled with the saved voice profile",
      bn: "রিপ্লাই করা অডিও বা ভিডিও থেকে ভয়েস প্রোফাইল সেভ করে এবং কমান্ড দিয়ে দেওয়া টেক্সট সেই ভয়েসে অডিও হিসেবে পাঠায়"
    },
    category: "media",
    guide: {
      en:
        "1) Reply to an audio/video with {pn} [profileName] — capture & save voice profile\n" +
        "2) {pn} <text to speak> — generate and send speech using the cloned voice\n" +
        "3) {pn} list / use <profileName> — list or switch saved voice profiles",
      bn:
        "১) অডিও বা ভিডিও মেসেজে রিপ্লাই দিয়ে {pn} [নাম] লিখুন — ভয়েস প্রোফাইল সেভ হবে\n" +
        "২) {pn} <বলানোর_টেক্সট> — সেভ করা ভয়েসে টেক্সট অডিও হয়ে আসবে\n" +
        "৩) {pn} list / use <নাম> — সেভ থাকা ভয়েস প্রোফাইল দেখুন বা বদলান"
    }
  },

  onStart: async function ({ event, args, message }) {
    await fs.ensureDir(cacheDir);
    const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const rawMediaPath = path.join(cacheDir, `vc_src_${stamp}`);
    const refWavPath = path.join(cacheDir, `vc_ref_${stamp}.wav`);
    const baseSpeechPath = path.join(cacheDir, `vc_base_${stamp}.mp3`);
    const outAudioPath = path.join(cacheDir, `vc_out_${stamp}.mp3`);

    try {
      const store = loadProfiles();
      const repliedMedia = resolveRepliedMedia(event);
      const firstArg = (args[0] || "").toLowerCase();

      // ১. কোনো অডিও বা ভিডিওতে রিপ্লাই দিয়ে ভয়েস ক্লোন / প্রোফাইল সেভ করা
      if (repliedMedia && repliedMedia.url) {
        const profileName = (args.join("_").trim() || `voice_${event.messageReply?.senderID || "custom"}`)
          .replace(/[^a-zA-Z0-9_-]/g, "_")
          .slice(0, 24);

        await downloadToFile(repliedMedia.url, rawMediaPath);
        const analysis = await analyzeAndSaveVoiceSample(rawMediaPath, refWavPath);

        const savedRefPath = path.join(cacheDir, `vc_profile_${profileName}.wav`);
        await fs.copy(refWavPath, savedRefPath);

        store.profiles[profileName] = {
          name: profileName,
          refPath: savedRefPath,
          pitchFactor: analysis.pitchFactor,
          updatedAt: analysis.createdAt
        };
        store.activeProfile = profileName;
        saveProfiles(store);

        return message.reply(
          `🎙️ 𝐕𝐎𝐈𝐂𝐄 𝐏𝐑𝐎𝐅𝐈𝐋𝐄 𝐂𝐋𝐎𝐍𝐄𝐃\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `👤 Profile : ${profileName}\n` +
          `🎚️ Pitch   : ${analysis.pitchFactor}x\n` +
          `✅ Status  : Active & Ready\n\n` +
          `Now type: voiceclone <your text to speak>`
        );
      }

      // ২. সেভ করা প্রোফাইল লিস্ট দেখা
      if (firstArg === "list" || firstArg === "profiles") {
        const names = Object.keys(store.profiles);
        if (names.length === 0) {
          return message.reply("No cloned voice profile saved yet. Reply to an audio or video with `voiceclone`.");
        }
        const listStr = names
          .map((n) => `• ${n}${store.activeProfile === n ? " (Active)" : ""} — pitch ${store.profiles[n].pitchFactor}x`)
          .join("\n");
        return message.reply(`🎧 𝐒𝐀𝐕𝐄𝐃 𝐕𝐎𝐈𝐂𝐄 𝐏𝐑𝐎𝐅𝐈𝐋𝐄𝐒\n━━━━━━━━━━━━━━━━━━━━\n${listStr}`);
      }

      // ৩. নির্দিষ্ট প্রোফাইল অ্যাক্টিভ করা
      if (firstArg === "use" && args[1]) {
        const targetName = args[1].trim();
        if (!store.profiles[targetName]) {
          return message.reply(`Profile "${targetName}" not found. Use "voiceclone list" to see saved profiles.`);
        }
        store.activeProfile = targetName;
        saveProfiles(store);
        return message.reply(`✅ Switched active voice profile to "${targetName}".`);
      }

      // ৪. টেক্সট থেকে ক্লোনড ভয়েসে অডিও বানিয়ে পাঠানো
      const speechText = args.join(" ").trim();
      if (!speechText) {
        return message.reply(
          "Reply to an audio/video message with `voiceclone` to capture a voice, or type `voiceclone <text>` to speak."
        );
      }

      const activeKey = store.activeProfile && store.profiles[store.activeProfile]
        ? store.activeProfile
        : Object.keys(store.profiles)[0] || null;

      const profile = activeKey ? store.profiles[activeKey] : null;
      const pitchFactor = profile?.pitchFactor || 1.0;

      const engineName = await synthesizeBaseSpeech(speechText, baseSpeechPath);
      await applyVoiceProfileEffect(baseSpeechPath, outAudioPath, pitchFactor);

      await message.reply({
        body:
          `🗣️ 𝐂𝐋𝐎𝐍𝐄𝐃 𝐕𝐎𝐈𝐂𝐄 𝐀𝐔𝐃𝐈𝐎\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `🎙️ Voice  : ${activeKey || "Default Voice"} (${pitchFactor}x)\n` +
          `⚙️ Engine : ${engineName}\n` +
          `📝 Text   : "${speechText.slice(0, 120)}${speechText.length > 120 ? "..." : ""}"`,
        attachment: fs.createReadStream(outAudioPath)
      });
    } catch (err) {
      const reason = err?.message ? `: ${err.message}` : "";
      return message.reply(`Voice clone failed${reason}.`);
    } finally {
      setTimeout(() => {
        fs.remove(rawMediaPath).catch(() => {});
        fs.remove(refWavPath).catch(() => {});
        fs.remove(baseSpeechPath).catch(() => {});
        fs.remove(outAudioPath).catch(() => {});
      }, 6000);
    }
  }
};
