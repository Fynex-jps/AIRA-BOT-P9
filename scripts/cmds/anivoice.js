const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

module.exports = {
  config: {
    name: "anivoice",
    aliases: ["animevoice", "avoice", "anime", "aivoice"],
    version: "6.0",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: "Realistic Anime Voice",
    longDescription: "Real anime character er realistic voice e kotha bolo - No API Key!",
    category: "voice",
    guide: "{pn} list\n{pn} naruto ami hokage hobo\n{pn} girl ami cute"
  },

  onStart: async function ({ api, event, args, message }) {

    // ===== FULL REALISTIC CHARACTER LIST =====
    const CHARACTERS = {
      // Naruto
      "naruto":   { name: "Naruto Uzumaki 🍥", gender: "male", style: "young", emoji: "🍥" },
      "sasuke":   { name: "Sasuke Uchiha ⚡", gender: "male", style: "cool", emoji: "⚡" },
      "sakura":   { name: "Sakura Haruno 🌸", gender: "female", style: "cute", emoji: "🌸" },
      "kakashi":  { name: "Kakashi Hatake 👁️", gender: "male", style: "cool", emoji: "👁️" },
      "hinata":   { name: "Hinata Hyuga 💜", gender: "female", style: "shy", emoji: "💜" },
      "itachi":   { name: "Itachi Uchiha 🐦", gender: "male", style: "cool", emoji: "🐦" },
      // One Piece
      "luffy":    { name: "Monkey D. Luffy 🏴‍☠️", gender: "male", style: "young", emoji: "🏴‍☠️" },
      "zoro":     { name: "Roronoa Zoro ⚔️", gender: "male", style: "cool", emoji: "⚔️" },
      "nami":     { name: "Nami 🍊", gender: "female", style: "cute", emoji: "🍊" },
      "sanji":    { name: "Sanji 🍳", gender: "male", style: "cool", emoji: "🍳" },
      "chopper":  { name: "Chopper 🦌", gender: "male", style: "cute", emoji: "🦌" },
      // Dragon Ball
      "goku":     { name: "Goku 🐉", gender: "male", style: "young", emoji: "🐉" },
      "vegeta":   { name: "Vegeta 👑", gender: "male", style: "cool", emoji: "👑" },
      "gohan":    { name: "Gohan 📚", gender: "male", style: "young", emoji: "📚" },
      // Demon Slayer
      "tanjiro":  { name: "Tanjiro Kamado 🔥", gender: "male", style: "young", emoji: "🔥" },
      "nezuko":   { name: "Nezuko Chan 🎀", gender: "female", style: "cute", emoji: "🎀" },
      "zenitsu":  { name: "Zenitsu ⚡", gender: "male", style: "young", emoji: "⚡" },
      "inosuke":  { name: "Inosuke 🐗", gender: "male", style: "cool", emoji: "🐗" },
      // JJK
      "gojo":     { name: "Gojo Satoru 😎", gender: "male", style: "cool", emoji: "😎" },
      "yuji":     { name: "Yuji Itadori 👊", gender: "male", style: "young", emoji: "👊" },
      "megumi":   { name: "Megumi Fushiguro 🐺", gender: "male", style: "cool", emoji: "🐺" },
      "nobara":   { name: "Nobara Kugisaki 🔨", gender: "female", style: "cute", emoji: "🔨" },
      // AOT
      "eren":     { name: "Eren Yeager ⚔️", gender: "male", style: "cool", emoji: "⚔️" },
      "mikasa":   { name: "Mikasa Ackerman ❤️", gender: "female", style: "cool", emoji: "❤️" },
      "levi":     { name: "Levi Ackerman 🗡️", gender: "male", style: "cool", emoji: "🗡️" },
      "armin":    { name: "Armin Arlert 🧠", gender: "male", style: "young", emoji: "🧠" },
      // Death Note
      "light":    { name: "Light Yagami 📓", gender: "male", style: "cool", emoji: "📓" },
      "l":        { name: "L Lawliet 🍰", gender: "male", style: "cool", emoji: "🍰" },
      // Kawaii / Special
      "girl":     { name: "Anime Girl 👧", gender: "female", style: "cute", emoji: "👧" },
      "boy":      { name: "Anime Boy 👦", gender: "male", style: "young", emoji: "👦" },
      "loli":     { name: "Kawaii Loli 🎀", gender: "female", style: "cute", emoji: "🎀" },
      "maid":     { name: "Maid Chan 💖", gender: "female", style: "cute", emoji: "💖" },
      "senpai":   { name: "Senpai 💖", gender: "female", style: "shy", emoji: "💖" },
      "yandere":  { name: "Yandere 🔪", gender: "female", style: "cute", emoji: "🔪" },
      "tsundere": { name: "Tsundere 😤", gender: "female", style: "cute", emoji: "😤" },
      "villain":  { name: "Villain 😈", gender: "male", style: "cool", emoji: "😈" },
      "shinchan": { name: "Shinchan 😂", gender: "male", style: "young", emoji: "😂" },
      "doraemon": { name: "Doraemon 🔔", gender: "male", style: "cute", emoji: "🔔" },
      "pikachu":  { name: "Pikachu ⚡", gender: "female", style: "cute", emoji: "⚡" }
    };

    if (!args.length || args[0].toLowerCase() === "list") {
      return message.reply(
        "🎌 𝐀𝐍𝐈𝐕𝐎𝐈𝐂𝐄 - 𝐑𝐄𝐀𝐋𝐈𝐒𝐓𝐈𝐂 𝐀𝐍𝐈𝐌𝐄 𝐕𝐎𝐈𝐂𝐄\n\n" +
        "🍥 Naruto: !anivoice naruto ami hokage hobo\n" +
        "⚡ Sasuke: !anivoice sasuke ami avenger\n" +
        "🏴‍☠️ Luffy: !anivoice luffy ami pirate king hobo\n" +
        "🐉 Goku: !anivoice goku ami sobche strong\n" +
        "😎 Gojo: !anivoice gojo ami sobche strong\n" +
        "🔥 Tanjiro: !anivoice tanjiro gan ta suno\n" +
        "🎀 Nezuko: !anivoice nezuko hmm hmm\n" +
        "⚔️ Eren: !anivoice eren ami swadhin\n" +
        "📓 Light: !anivoice light ami kira\n" +
        "👧 Girl: !anivoice girl ami onek cute\n" +
        "👦 Boy: !anivoice boy ami hero\n" +
        "💖 Maid: !anivoice maid goshujin sama\n" +
        "🔪 Yandere: !anivoice yandere tumi sudhu amar\n" +
        "😈 Villain: !anivoice villain ami sob ses korbo\n" +
        "😂 Shinchan: !anivoice shinchan ami shinchan\n\n" +
        "Total 40+ Character! Full list er jonno sob character try koro!\nKono API Key lagbe na! 100% Free!"
      );
    }

    const charKey = args[0].toLowerCase();
    const char = CHARACTERS[charKey];
    if (!char) return message.reply(`❌ ${charKey} pailam na! List dekhte: !anivoice list`);

    const text = args.slice(1).join(" ");
    if (!text) return message.reply(`❌ Text dao!\nExample: !anivoice ${charKey} ami hero hobo`);
    if (text.length > 300) return message.reply("❌ Text 300 character er moddhe rakho!");

    const wait = await message.reply(`🎌 ${char.name} realistic voice banacchi... 5-10 sec lagbe! ⏳`);

    try {
      const audioPath = path.join(__dirname, "cache", `anivoice_${event.senderID}.mp3`);
      await fs.ensureDir(path.join(__dirname, "cache"));
      let success = false;

      // ===== VOICE SELECT - Realistic Neural Voice =====
      // Female Cute = Jenny / Aria / Nanami
      // Male Young = Guy / Keita
      // Male Cool = Guy / Daichi
      let seVoice = "en-US-JennyNeural";
      if (char.gender === "female" && char.style === "cute") seVoice = "en-US-JennyNeural";
      if (char.gender === "female" && char.style === "shy") seVoice = "en-US-AriaNeural";
      if (char.gender === "female" && char.style === "cool") seVoice = "en-US-JennyNeural";
      if (char.gender === "male" && char.style === "young") seVoice = "en-US-GuyNeural";
      if (char.gender === "male" && char.style === "cool") seVoice = "en-US-DavisNeural";
      if (char.gender === "male" && char.style === "cute") seVoice = "en-US-GuyNeural";

      // ===== WEB 1: StreamElements - REALISTIC - NO KEY! =====
      try {
        const url = `https://api.streamelements.com/kappa/v2/speech?voice=${seVoice}&text=${encodeURIComponent(text)}`;
        const res = await axios.get(url, { responseType: "arraybuffer", timeout: 20000 });
        if (res.data && res.data.length > 1000) {
          fs.writeFileSync(audioPath, Buffer.from(res.data, "binary"));
          success = true;
        }
      } catch (e) { console.log("SE fail"); }

      // ===== WEB 2: TTSMP3.COM - REALISTIC - NO KEY! =====
      if (!success) {
        try {
          const form = new URLSearchParams();
          form.append("msg", text);
          form.append("lang", "English");
          form.append("source", "ttsmp3");
          const res = await axios.post("https://www.ttsmp3.com/makemp3_new.php", form.toString(), {
            headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "Mozilla/5.0" },
            timeout: 20000
          });
          if (res.data && res.data.URL) {
            const audioRes = await axios.get(res.data.URL, { responseType: "arraybuffer" });
            fs.writeFileSync(audioPath, Buffer.from(audioRes.data, "binary"));
            success = true;
          }
        } catch (e) { console.log("TTSMP3 fail"); }
      }

      // ===== WEB 3: Google TTS Japanese - ANIME STYLE - NO KEY! =====
      if (!success) {
        const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=ja&client=tw-ob`;
        const res = await axios.get(ttsUrl, {
          responseType: "arraybuffer",
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        fs.writeFileSync(audioPath, Buffer.from(res.data, "binary"));
        success = true;
      }

      // ===== WEB 4: Google TTS English - BACKUP =====
      if (!success) {
        const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=en&client=tw-ob`;
        const res = await axios.get(ttsUrl, {
          responseType: "arraybuffer",
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        fs.writeFileSync(audioPath, Buffer.from(res.data, "binary"));
      }

      api.unsendMessage(wait.messageID);

      return message.reply({
        body: `🎌 𝐀𝐍𝐈𝐕𝐎𝐈𝐂𝐄 𝐃𝐎𝐍𝐄!\n\n${char.emoji} Character: ${char.name}\n💬 Text: ${text}\n🎙️ Voice: Realistic Neural Voice (No API Key)\n🌍 Web: StreamElements + TTSMaker\n\n🔊 Suno! Ekdom realistic na? 😱\n🤖 Powered by ZYNX AI`,
        attachment: fs.createReadStream(audioPath)
      }, () => fs.unlinkSync(audioPath));

    } catch (e) {
      console.log(e);
      try { api.unsendMessage(wait.messageID); } catch {}
      return message.reply("❌ Voice banate parlam na! Abar try koro! Text choto kore dao!");
    }
  }
};
