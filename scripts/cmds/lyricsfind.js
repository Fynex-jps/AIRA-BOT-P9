const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);
const cacheDir = path.join(__dirname, "cache");

async function hasBinary(cmd) {
  try {
    await execFileAsync(cmd, ["-version"], { timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

function splitMessage(text, maxLen = 1900) {
  if (text.length <= maxLen) return [text];
  const chunks = [];
  let remaining = text;
  while (remaining.length > maxLen) {
    let splitIdx = remaining.lastIndexOf("\n", maxLen);
    if (splitIdx < maxLen * 0.5) splitIdx = remaining.lastIndexOf(" ", maxLen);
    if (splitIdx <= 0) splitIdx = maxLen;
    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

function resolveRepliedMedia(event) {
  const attachments = event.messageReply?.attachments || [];
  const mediaAtt = attachments.find((att) => {
    const t = (att.type || "").toLowerCase();
    const u = (att.url || "").toLowerCase();
    return (
      t === "audio" ||
      t === "video" ||
      /\.(mp3|m4a|wav|ogg|aac|opus|mp4|mkv|webm|mov)(\?|$)/i.test(u)
    );
  });
  return mediaAtt || null;
}

async function downloadMediaBuffer(url, outPath) {
  const res = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 30000,
    maxContentLength: 40 * 1024 * 1024,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  if (!res.data || res.data.byteLength < 500) {
    throw new Error("Downloaded media stream is empty.");
  }
  await fs.outputFile(outPath, Buffer.from(res.data));
}

async function extractAudioSample(inputMediaPath, sampleMp3Path) {
  const ffmpegAvailable = await hasBinary("ffmpeg");
  if (!ffmpegAvailable) {
    throw new Error("`ffmpeg` is required on the server to extract audio from video/audio.");
  }

  // ২০ সেকেন্ডের কম্প্যাক্ট MP3 অডিও ক্লিপ তৈরি করা (দ্রুত আপলোড ও প্রসেসিংয়ের জন্য)
  await execFileAsync(
    "ffmpeg",
    [
      "-y",
      "-ss",
      "4",
      "-t",
      "20",
      "-i",
      inputMediaPath,
      "-vn",
      "-ac",
      "1",
      "-ar",
      "16000",
      "-b:a",
      "64k",
      sampleMp3Path
    ],
    { timeout: 30000 }
  );

  if (!(await fs.pathExists(sampleMp3Path))) {
    throw new Error("Audio sample extraction failed.");
  }
}

// ১. Keyless Pollinations OpenAI-Audio দিয়ে সরাসরি অডিও ক্লিপ শুনে গান শনাক্ত করা
async function identifySongViaPollinationsAudio(sampleMp3Path) {
  try {
    const audioBase64 = (await fs.readFile(sampleMp3Path)).toString("base64");

    const res = await axios.post(
      "https://text.pollinations.ai/openai",
      {
        model: "openai-audio",
        messages: [
          {
            role: "system",
            content:
              "You are a music recognition and lyric transcription engine. Listen to the audio clip, identify the exact song title and artist, and transcribe the sung lyrics lines you hear. Reply ONLY with a raw JSON object: {\"title\":\"Song Name\",\"artist\":\"Artist Name\",\"heard_lyrics\":\"transcribed lyrics lines\"}. If unsure of title, set title to null."
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Identify this song and transcribe the lyrics heard in this audio clip."
              },
              {
                type: "input_audio",
                input_audio: {
                  data: audioBase64,
                  format: "mp3"
                }
              }
            ]
          }
        ],
        temperature: 0.1
      },
      {
        headers: { "Content-Type": "application/json" },
        timeout: 30000
      }
    );

    const raw =
      res.data?.choices?.[0]?.message?.content ||
      (typeof res.data === "string" ? res.data : JSON.stringify(res.data));

    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;

    const parsed = JSON.parse(match[0]);
    return {
      title: parsed.title && parsed.title !== "null" ? String(parsed.title).trim() : null,
      artist: parsed.artist && parsed.artist !== "null" ? String(parsed.artist).trim() : "",
      heardLyrics: parsed.heard_lyrics ? String(parsed.heard_lyrics).trim() : ""
    };
  } catch {
    return null;
  }
}

// ২. Fallback: Keyless Hugging Face Whisper-large-v3-turbo দিয়ে ভোকাল ট্রান্সক্রাইব করা
async function transcribeViaKeylessWhisper(sampleMp3Path) {
  try {
    const audioBytes = await fs.readFile(sampleMp3Path);
    const res = await axios.post(
      "https://api-inference.huggingface.co/models/openai/whisper-large-v3-turbo",
      audioBytes,
      {
        headers: {
          "Content-Type": "audio/mpeg"
        },
        timeout: 25000
      }
    );

    const text = (res.data?.text || "").trim();
    return text.length > 4 ? text : null;
  } catch {
    return null;
  }
}

// ৩. Keyless Pollinations Text AI দিয়ে ট্রান্সক্রাইব করা গানের লাইন থেকে টাইটেল ও আর্টিস্ট বের করা
async function guessSongFromLinesKeyless(lyricsLines) {
  if (!lyricsLines) return null;
  try {
    const res = await axios.post(
      "https://text.pollinations.ai/openai",
      {
        model: "openai",
        messages: [
          {
            role: "system",
            content:
              "Identify the song title and artist from these lyrics lines. Reply ONLY in raw JSON: {\"title\":\"...\",\"artist\":\"...\"} or {\"title\":null,\"artist\":null}."
          },
          { role: "user", content: lyricsLines.slice(0, 600) }
        ],
        temperature: 0.1
      },
      {
        headers: { "Content-Type": "application/json" },
        timeout: 15000
      }
    );

    const raw =
      res.data?.choices?.[0]?.message?.content ||
      (typeof res.data === "string" ? res.data : "");
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;

    const parsed = JSON.parse(match[0]);
    if (parsed?.title && parsed.title !== "null") {
      return {
        title: String(parsed.title).trim(),
        artist: parsed.artist && parsed.artist !== "null" ? String(parsed.artist).trim() : ""
      };
    }
  } catch {}
  return null;
}

function cleanLyricsText(raw) {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return cleaned.length > 10 ? cleaned : null;
}

// ৪. LRCLIB ও Lyrics.ovh থেকে ফুল লিরিক্স আনা (টাইটেল বা গানের লাইন দিয়েও খোঁজে)
async function fetchLyricsFromDatabases({ title = "", artist = "", snippet = "" }) {
  // ক. টাইটেল + আর্টিস্ট দিয়ে LRCLIB সার্চ
  if (title) {
    try {
      const qTitle = encodeURIComponent(title.trim());
      const qArtist = encodeURIComponent(artist.trim());
      const lrclibUrl = artist
        ? `https://lrclib.net/api/search?track_name=${qTitle}&artist_name=${qArtist}`
        : `https://lrclib.net/api/search?q=${qTitle}`;

      const res = await axios.get(lrclibUrl, {
        timeout: 12000,
        headers: { "User-Agent": "ZYNX-GoatBot-LyricsFind/2.0" }
      });

      if (Array.isArray(res.data) && res.data.length > 0) {
        const best = res.data.find((item) => item.plainLyrics || item.syncedLyrics) || res.data[0];
        const plain = cleanLyricsText(
          best.plainLyrics ||
            (best.syncedLyrics ? best.syncedLyrics.replace(/\[\d{2}:\d{2}\.\d{2,3}\]\s*/g, "") : "")
        );

        if (plain) {
          return {
            title: best.trackName || title,
            artist: best.artistName || artist || "Unknown Artist",
            lyrics: plain,
            source: "LRCLIB"
          };
        }
      }
    } catch {}

    // খ. Lyrics.ovh fallback
    if (artist) {
      try {
        const ovhUrl = `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`;
        const res = await axios.get(ovhUrl, { timeout: 12000 });
        const lyrics = cleanLyricsText(res.data?.lyrics);
        if (lyrics) {
          return {
            title,
            artist,
            lyrics,
            source: "Lyrics.ovh"
          };
        }
      } catch {}
    }
  }

  // গ. সরাসরি শোনা গানের লাইন দিয়ে LRCLIB ফুল-টেক্সট সার্চ
  if (snippet && snippet.length >= 8) {
    try {
      const qSnippet = encodeURIComponent(snippet.slice(0, 120));
      const res = await axios.get(`https://lrclib.net/api/search?q=${qSnippet}`, {
        timeout: 12000,
        headers: { "User-Agent": "ZYNX-GoatBot-LyricsFind/2.0" }
      });

      if (Array.isArray(res.data) && res.data.length > 0) {
        const best = res.data.find((item) => item.plainLyrics || item.syncedLyrics) || res.data[0];
        const plain = cleanLyricsText(
          best.plainLyrics ||
            (best.syncedLyrics ? best.syncedLyrics.replace(/\[\d{2}:\d{2}\.\d{2,3}\]\s*/g, "") : "")
        );

        if (plain) {
          return {
            title: best.trackName || "Matched Track",
            artist: best.artistName || "Unknown Artist",
            lyrics: plain,
            source: "LRCLIB Lyric-Line Match"
          };
        }
      }
    } catch {}
  }

  return null;
}

module.exports = {
  config: {
    name: "lyricsfind",
    aliases: ["findsong", "songlyrics", "whosong"],
    version: "2.0",
    author: "ZYNX",
    countDown: 6,
    role: 0,
    shortDescription: {
      en: "Keyless song & lyrics finder from replied audio/video or song name",
      bn: "কোনো API Key ছাড়াই অডিও/ভিডিও বা গানের নাম থেকে গান ও লিরিক্স বের করে"
    },
    longDescription: {
      en: "Extracts audio from replied video/audio, recognizes vocals using keyless AI, and fetches full song lyrics",
      bn: "রিপ্লাই করা ভিডিও বা অডিও থেকে সাউন্ড নিয়ে Keyless AI দিয়ে গান শনাক্ত করে ও ফুল লিরিক্স বের করে"
    },
    category: "media",
    guide: {
      en:
        "Reply to an audio or video message with {pn} — extract audio, identify song & fetch lyrics (No API Key needed)\n" +
        "{pn} <song name or artist - title> — search lyrics directly by song name",
      bn:
        "অডিও বা ভিডিও মেসেজে রিপ্লাই দিয়ে {pn} লিখুন (কোনো API Key লাগবে না)\n" +
        "{pn} <গানের_নাম বা আর্টিস্ট - গান> — সরাসরি গানের নাম দিয়ে লিরিক্স খুঁজুন"
    }
  },

  onStart: async function ({ event, args, message }) {
    const queryText = args.join(" ").trim();
    const mediaAtt = resolveRepliedMedia(event);

    if (!mediaAtt && !queryText) {
      return message.reply(
        "Reply to an audio/video message with `lyricsfind`, or provide a song name.\n" +
        "Example: lyricsfind Shape of You Ed Sheeran"
      );
    }

    await fs.ensureDir(cacheDir);
    const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const rawMediaPath = path.join(cacheDir, `lf_src_${stamp}`);
    const sampleMp3Path = path.join(cacheDir, `lf_sample_${stamp}.mp3`);

    try {
      let songTitle = "";
      let songArtist = "";
      let detectedFrom = "";
      let heardLines = "";

      if (mediaAtt && mediaAtt.url) {
        await downloadMediaBuffer(mediaAtt.url, rawMediaPath);
        await extractAudioSample(rawMediaPath, sampleMp3Path);

        // ধাপ ১: Keyless Pollinations Audio AI দিয়ে সরাসরি গান ও লিরিক্স শোনা
        const audioInfo = await identifySongViaPollinationsAudio(sampleMp3Path);
        if (audioInfo?.title) {
          songTitle = audioInfo.title;
          songArtist = audioInfo.artist;
          heardLines = audioInfo.heardLyrics;
          detectedFrom = "Keyless Audio AI";
        } else {
          // ধাপ ২: Keyless Whisper দিয়ে ভোকাল ট্রান্সক্রাইব + AI অনুমান
          const whisperText =
            audioInfo?.heardLyrics || (await transcribeViaKeylessWhisper(sampleMp3Path));
          heardLines = whisperText || "";

          const guessed = await guessSongFromLinesKeyless(heardLines || queryText);
          if (guessed?.title) {
            songTitle = guessed.title;
            songArtist = guessed.artist;
            detectedFrom = "Keyless Whisper + Lyric AI";
          } else if (queryText) {
            songTitle = queryText;
            detectedFrom = "User Hint";
          }
        }
      } else {
        // সরাসরি গানের নাম দিয়ে সার্চ
        const dashParts = queryText.split(/\s*[-–—]\s*/);
        if (dashParts.length >= 2) {
          songArtist = dashParts[0].trim();
          songTitle = dashParts.slice(1).join(" - ").trim();
        } else {
          songTitle = queryText;
        }
        detectedFrom = "Direct Query";
      }

      const lyricData = await fetchLyricsFromDatabases({
        title: songTitle,
        artist: songArtist,
        snippet: heardLines
      });

      if (!lyricData || !lyricData.lyrics) {
        const heardNote = heardLines
          ? `\n🎙️ Transcribed lines:\n"${heardLines.slice(0, 350)}"`
          : "";
        return message.reply(
          `Could not match full lyrics in the database for this clip${heardNote}.`
        );
      }

      const header =
        `🎵 𝐒𝐎𝐍𝐆 & 𝐋𝐘𝐑𝐈𝐂𝐒\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🎶 Title  : ${lyricData.title}\n` +
        `🎤 Artist : ${lyricData.artist}\n` +
        `🔍 Match  : ${detectedFrom || lyricData.source}\n` +
        `━━━━━━━━━━━━━━━━━━━━\n\n`;

      const chunks = splitMessage(header + lyricData.lyrics, 1900);
      for (const chunk of chunks) {
        await message.reply(chunk);
      }
    } catch (err) {
      const reason = err?.message ? `: ${err.message}` : "";
      return message.reply(`Failed to extract song or lyrics${reason}.`);
    } finally {
      setTimeout(() => {
        fs.remove(rawMediaPath).catch(() => {});
        fs.remove(sampleMp3Path).catch(() => {});
      }, 6000);
    }
  }
};
