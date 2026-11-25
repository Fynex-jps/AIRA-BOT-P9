const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");

const API_KEY = "YOUR_TENOR_API_KEY";
const CLIENT_KEY = "Zynx_Anigif";
const LIMIT = 8;

const categories = [
"anime","funny","sad","happy","angry","love","romantic","cute","kiss","hug",
"cry","laugh","dance","sleep","shock","surprise","wow","smile","facepalm","bruh",
"gaming","gamer","free fire","minecraft","roblox","fortnite","valorant","pubg","gta","meme",
"cat","dog","animal","bird","fox","wolf","lion","tiger","panda","monkey",
"food","pizza","burger","coffee","tea","cake","ice cream","cooking","eat","hungry",
"car","bike","motorcycle","truck","race","drift","speed","crash","plane","train",
"football","soccer","basketball","cricket","tennis","boxing","wrestling","sports","goal","win",
"movie","cinema","actor","action","horror","scary","ghost","zombie","monster","vampire",
"music","sing","song","guitar","piano","drum","concert","rock","rap","dj",
"nature","sunset","sunrise","rain","snow","storm","fire","water","ocean","beach",
"space","moon","star","galaxy","planet","astronaut","universe","meteor","alien","science",
"technology","computer","pc","keyboard","mouse","robot","AI","coding","programming","hacker",
"reaction","no","yes","ok","thumbs up","thumbs down","clap","applause","congratulations","respect",
"friend","best friend","family","brother","sister","birthday","party","celebration","gift","wedding",
"school","student","teacher","study","exam","books","office","work","meeting","business",
"travel","vacation","tour","hotel","airport","road trip","adventure","camping","hiking","swimming",
"anime fight","anime rage","anime smile","anime cry","anime laugh","anime dance","anime love","anime cool","anime wow","anime sad",
"naruto","one piece","dragon ball","demon slayer","jujutsu kaisen","attack on titan","bleach","pokemon","saitama","gojo",
"monday","weekend","holiday","morning","night","good night","good morning","good evening","sleepy","tired",
"troll","prank","joke","sarcasm","irony","awkward","embarrassed","confused","thinking","idea",
"evil","dark","villain","hero","power","magic","wizard","superhero","superman","batman",
"heart","broken heart","flower","rose","rainbow","sparkle","fireworks","stars","aesthetic","vibe",
"fitness","gym","running","walking","exercise","yoga","health","sport","energy","motivation",
"fashion","style","cool","sunglasses","hat","clothes","shoes","look","beauty","glow",
"money","rich","poor","shopping","sale","cash","coin","wallet","bank","businessman",
"phone","mobile","android","iphone","camera","photo","selfie","video","internet","wifi",
"gaming rage","gaming victory","gaming fail","gaming reaction","gaming meme","game over","level up","gg","lag","noob"
];

module.exports = {
  config: {
    name: "anigif",
    aliases: ["gifsearch", "gif"],
    version: "2.0",
    author: "Zynx",
    countDown: 5,
    role: 0,
    description: "Search GIFs using 200+ preset categories or custom keywords",
    category: "media",
    guide: "{pn} anime | {pn} funny | {pn} <keyword> | {pn} cat"
  },

  onStart: async function ({ message, args, event, commandName }) {
    try {
      if (!API_KEY || API_KEY === "YOUR_TENOR_API_KEY") {
        return message.reply("❌ Tenor API key set koro first!");
      }

      let query = args.join(" ").trim();

      if (!query) {
        return message.reply(
          "🎞️ ANIGIF SEARCH\n\n" +
          "Usage: anigif <keyword>\n" +
          "Example: anigif anime\n" +
          "Example: anigif funny\n" +
          "Example: anigif cat\n\n" +
          `📚 Available categories: ${categories.length}+`
        );
      }

      if (query.toLowerCase() === "cat") {
        const list = categories.slice(0, 200);
        return message.reply(
          "📚 GIF CATEGORY LIST\n\n" +
          list.map((x, i) => `${i + 1}. ${x}`).join("\n") +
          "\n\n🔎 Search: anigif <category>"
        );
      }

      const response = await axios.get(
        "https://tenor.googleapis.com/v2/search",
        {
          params: {
            q: query,
            key: API_KEY,
            client_key: CLIENT_KEY,
            limit: 20,
            media_filter: "gif",
            contentfilter: "high"
          },
          timeout: 20000
        }
      );

      const results = response.data.results || [];

      if (!results.length)
        return message.reply("❌ No GIF found for: " + query);

      const urls = results
        .map(x => x.media_formats?.gif?.url)
        .filter(Boolean);

      if (!urls.length)
        return message.reply("❌ GIF links unavailable.");

      let index = 0;

      async function sendPage() {
        const current = urls[index];
        const tempFile = path.join(os.tmpdir(), `anigif_${Date.now()}.gif`);

        try {
          const gif = await axios.get(current, {
            responseType: "arraybuffer",
            timeout: 30000
          });

          fs.writeFileSync(tempFile, gif.data);

          return await message.reply({
            body:
              `🎞️ ANIGIF SEARCH\n` +
              `🔎 Keyword: ${query}\n` +
              `📄 GIF: ${index + 1}/${urls.length}\n` +
              `👑 Creator: Zynx\n\n` +
              `↩️ Reply "next" or "back"`,
            attachment: fs.createReadStream(tempFile)
          });
        } finally {
          setTimeout(() => {
            try {
              if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
            } catch (e) {}
          }, 30000);
        }
      }

      const first = await sendPage();

      global.GoatBot.onReply.set(first.messageID, {
        commandName,
        author: event.senderID,
        urls,
        query,
        index: 0
      });

    } catch (err) {
      console.error(err);
      return message.reply("❌ GIF search failed. API or network error.");
    }
  },

  onReply: async function ({ message, event, Reply }) {
    if (event.senderID !== Reply.author)
      return message.reply("⛔ Only the search user can control this.");

    const input = (event.body || "").toLowerCase().trim();

    if (input === "next" || input === "n") {
      Reply.index = (Reply.index + 1) % Reply.urls.length;
    } else if (input === "back" || input === "b") {
      Reply.index = (Reply.index - 1 + Reply.urls.length) % Reply.urls.length;
    } else {
      return message.reply('↩️ Reply "next" or "back"');
    }

    const current = Reply.urls[Reply.index];
    const tempFile = path.join(os.tmpdir(), `anigif_${Date.now()}.gif`);

    try {
      const gif = await axios.get(current, {
        responseType: "arraybuffer",
        timeout: 30000
      });

      fs.writeFileSync(tempFile, gif.data);

      const sent = await message.reply({
        body:
          `🎞️ ANIGIF SEARCH\n` +
          `🔎 Keyword: ${Reply.query}\n` +
          `📄 GIF: ${Reply.index + 1}/${Reply.urls.length}\n` +
          `👑 Creator: Zynx\n\n` +
          `↩️ Reply "next" or "back"`,
        attachment: fs.createReadStream(tempFile)
      });

      global.GoatBot.onReply.set(sent.messageID, {
        commandName: this.config.name,
        author: Reply.author,
        urls: Reply.urls,
        query: Reply.query,
        index: Reply.index
      });

    } catch (err) {
      console.error(err);
      return message.reply("❌ GIF loading error.");
    } finally {
      setTimeout(() => {
        try {
          if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
        } catch (e) {}
      }, 30000);
    }
  }
};
