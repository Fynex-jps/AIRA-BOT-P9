const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");

const categories = [
"anime","funny","sad","happy","angry","love","cute","kiss","hug","cry",
"laugh","dance","sleep","shock","surprise","wow","smile","facepalm","bruh","gaming",
"free fire","minecraft","roblox","fortnite","valorant","pubg","gta","meme","cat","dog",
"animal","bird","fox","wolf","lion","tiger","panda","monkey","food","pizza",
"burger","coffee","tea","cake","ice cream","cooking","eat","hungry","car","bike",
"motorcycle","truck","race","drift","speed","plane","train","football","soccer","basketball",
"cricket","tennis","boxing","sports","goal","win","movie","cinema","action","horror",
"scary","ghost","zombie","monster","music","sing","guitar","piano","concert","rock",
"rap","nature","sunset","sunrise","rain","snow","storm","fire","water","ocean",
"beach","space","moon","star","galaxy","planet","astronaut","alien","technology","computer",
"keyboard","mouse","robot","AI","coding","programming","reaction","no","yes","ok",
"thumbs up","thumbs down","clap","applause","respect","friend","birthday","party","celebration","gift",
"school","student","teacher","study","exam","office","work","meeting","travel","vacation",
"tour","airport","road trip","adventure","camping","hiking","swimming","naruto","one piece","dragon ball",
"demon slayer","jujutsu kaisen","attack on titan","bleach","pokemon","gojo","monday","weekend","holiday","morning",
"night","good night","good morning","tired","troll","prank","joke","sarcasm","awkward","embarrassed",
"confused","thinking","idea","evil","dark","villain","hero","power","magic","wizard",
"superhero","batman","heart","broken heart","flower","rose","rainbow","sparkle","fireworks","aesthetic",
"fitness","gym","running","walking","exercise","yoga","motivation","fashion","style","cool",
"sunglasses","beauty","money","rich","shopping","cash","phone","mobile","android","iphone",
"camera","photo","selfie","video","internet","wifi","gaming rage","gaming victory","gaming fail","game over",
"level up","gg","lag","noob","anime fight","anime rage","anime smile","anime cry","anime laugh","anime dance",
"anime love","anime cool","anime wow","anime sad","saitama","vegeta","goku","luffy","zoro","itachi",
"funny cat","funny dog","sleeping cat","angry cat","cute cat","cute dog","sad dog","baby","baby laugh","baby cry",
"reaction meme","sigma","chill","relax","peace","hello","goodbye","bye","welcome","thank you",
"sorry","please","what","why","how","really","seriously","huh","hmm","bruh moment",
"face reaction","laughing hard","crying hard","happy dance","sad reaction","angry reaction","shock reaction","love reaction","cute reaction","funny reaction",
"anime meme","anime wallpaper","anime girl","anime boy","cartoon","disney","marvel","spiderman","iron man","avengers",
"super sonic","sonic","kirby","mario","zelda","pokemon pikachu","among us","minecraft meme","roblox meme","fortnite meme",
"gaming meme","pc gamer","computer meme","keyboard meme","mouse meme","internet meme","discord","discord meme","server","bot",
"developer","coding meme","programmer","javascript","nodejs","terminal","linux","windows","blue screen","error",
"fail","success","victory","defeat","mission complete","mission failed","loading","loading meme","sleep","dream",
"nightmare","coffee meme","food meme","pizza meme","burger meme","water","drink","thirsty","hungry meme","fitness meme",
"gym meme","sports meme","football meme","cricket meme","basketball meme","car meme","drifting","racing","bike meme","travel meme",
"holiday meme","beach meme","rain meme","weather meme","sun meme","moon meme","star meme","space meme","alien meme","science meme",
"school meme","teacher meme","exam meme","student meme","office meme","work meme","boss meme","meeting meme","family meme","friend meme",
"bro meme","sister meme","birthday meme","party meme","wedding meme","celebration meme","gift meme","money meme","rich meme","poor meme",
"shopping meme","fashion meme","style meme","beauty meme","selfie meme","camera meme","phone meme","android meme","iphone meme","wifi meme",
"lag meme","noob meme","pro gamer","headshot","gaming","free fire meme","pubg meme","valorant meme","gta meme","minecraft",
"roblox","anime","manga","comic","cartoon meme","movie meme","horror meme","ghost meme","zombie meme","monster meme"
];

module.exports = {
  config: {
    name: "anigif",
    aliases: ["gifsearch", "gif"],
    version: "3.0",
    author: "Zynx",
    countDown: 5,
    role: 0,
    description: "Search GIF without API key",
    category: "media",
    guide: "{pn} <keyword> | {pn} cat"
  },

  onStart: async function ({ message, args, event, commandName }) {
    const query = args.join(" ").trim();

    if (!query)
      return message.reply("🎞️ Usage: anigif <keyword>\nExample: anigif anime");

    if (query.toLowerCase() === "cat") {
      return message.reply(
        "📚 ANIGIF CATEGORIES\n\n" +
        categories.slice(0, 200).map((c, i) => `${i + 1}. ${c}`).join("\n")
      );
    }

    try {
      const searchURL = `https://tenor.com/search/${encodeURIComponent(query)}-gifs`;

      const response = await axios.get(searchURL, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml"
        },
        timeout: 20000
      });

      const html = response.data;

      // Extract media.tenor.com GIF links from search HTML
      const matches = html.match(/https?:\/\/media\.tenor\.com\/[^"'\\\s<>]+?\.gif/gi) || [];

      const urls = [...new Set(matches.map(url =>
        url.replace(/&amp;/g, "&")
      ))];

      if (!urls.length)
        return message.reply("❌ GIF not found. Tenor may have changed its website.");

      let index = 0;

      const sendGIF = async (idx, replyTo) => {
        const tempFile = path.join(os.tmpdir(), `zynxgif_${Date.now()}.gif`);

        try {
          const gifData = await axios.get(urls[idx], {
            responseType: "arraybuffer",
            timeout: 30000
          });

          fs.writeFileSync(tempFile, gifData.data);

          const sent = await message.reply({
            body:
              `🎞️ ANIGIF SEARCH\n\n` +
              `🔎 Search: ${query}\n` +
              `📄 ${idx + 1}/${urls.length}\n` +
              `👑 Zynx\n\n` +
              `↩️ Reply next / back`,
            attachment: fs.createReadStream(tempFile)
          });

          global.GoatBot.onReply.set(sent.messageID, {
            commandName,
            author: event.senderID,
            urls,
            query,
            index: idx
          });

        } finally {
          setTimeout(() => {
            try {
              if (fs.existsSync(tempFile))
                fs.unlinkSync(tempFile);
            } catch (e) {}
          }, 30000);
        }
      };

      await sendGIF(index);

    } catch (error) {
      console.error(error);
      message.reply("❌ Search error. Tenor website is unavailable or blocked.");
    }
  },

  onReply: async function ({ message, event, Reply }) {
    if (event.senderID !== Reply.author)
      return message.reply("⛔ This GIF search belongs to another user.");

    const input = (event.body || "").trim().toLowerCase();

    if (input === "next" || input === "n") {
      Reply.index = (Reply.index + 1) % Reply.urls.length;
    } else if (input === "back" || input === "b") {
      Reply.index = (Reply.index - 1 + Reply.urls.length) % Reply.urls.length;
    } else {
      return message.reply("↩️ Reply next or back");
    }

    const tempFile = path.join(os.tmpdir(), `zynxgif_${Date.now()}.gif`);

    try {
      const data = await axios.get(Reply.urls[Reply.index], {
        responseType: "arraybuffer",
        timeout: 30000
      });

      fs.writeFileSync(tempFile, data.data);

      const sent = await message.reply({
        body:
          `🎞️ ANIGIF SEARCH\n\n` +
          `🔎 ${Reply.query}\n` +
          `📄 ${Reply.index + 1}/${Reply.urls.length}\n` +
          `👑 Zynx\n\n` +
          `↩️ Reply next / back`,
        attachment: fs.createReadStream(tempFile)
      });

      global.GoatBot.onReply.set(sent.messageID, {
        commandName: this.config.name,
        author: Reply.author,
        urls: Reply.urls,
        query: Reply.query,
        index: Reply.index
      });

    } catch (e) {
      console.error(e);
      message.reply("❌ GIF download error.");
    } finally {
      setTimeout(() => {
        try {
          if (fs.existsSync(tempFile))
            fs.unlinkSync(tempFile);
        } catch (e) {}
      }, 30000);
    }
  }
};
