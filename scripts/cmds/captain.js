const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const CAPTIONS = [
  "=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n🐰🍒শী্ঁত্ঁ শী্ঁত্ঁ ভা্ঁব্ঁ কি্ঁসে্ঁর্ঁ জা্ঁনি্ঁ এ্ঁক্ঁটা্ঁ অ্ঁভা্ঁব্ঁ_🙊🙈\n\n✢━━━━━━━━━━━━━━━✢\n𝐂𝐫𝐞𝐚𝐭𝐨𝐫 : 𝐙𝐘𝐍𝐗(✷‿✷)",
  "=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n--ღღ🦋🖤✨-\n\n--𝐋𝐨𝐯𝐞 𝐢'𝐬 𝐁𝐞𝐚𝐮𝐭𝐢𝐟𝐮𝐥 __☺️🦋\n\n--𝐥𝐟 𝐭𝐡𝐞 𝐥𝐨𝐯𝐞𝐝 𝐨𝐧𝐞 𝐢𝐬 𝐫𝐢𝐠𝐡𝐭..!🦋🍁\n\n-ভালোবাসা সুন্দর ___,🖤🦋\n\n- যদি প্রিয় মানুষটি সঠিক হয়....!☺️🖤🙂\n\n✢━━━━━━━━━━━━━━━✢\n\n𝐎𝐖𝐍𝐄𝐑:- 𝐙𝐘𝐍𝐗(✷‿✷)",
  "___=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n❥◎⃝! শূন্যতায় ভাসি🙃 \n\n❥কখনো হাসি -😁💚_আবার কাঁদি!-😅\n\n❥বেলা শেষে 🌌শূন্যতায় জড়িয়ে ও পূর্ণতা খুঁজি😊❤\n\n✢━━━━━━━━━━━━━━━✢\n\n𝐎𝐖𝐍𝐄𝐑:- 𝐙𝐘𝐍𝐗(✷‿✷)",
  "=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n ❥»̶̶͓͓͓̽̽̽⑅⃝✺❥᭄❥\n\n___💚__পৃথিবীটা আজ...\n\nমিথ্যে মায়াতে ভরা...!💚🌺\n\n____🥀_তাই তো পৃথীবীর মানুষ আজ....!\n\nঅভিনয়ের সেরা...👎🥀\n\n✢━━━━━━━━━━━━━━━✢\n\n𝐎𝐖𝐍𝐄𝐑:- 𝐙𝐘𝐍𝐗(✷‿✷)",
  "=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n💜🔐 ___\n\n- 𝗧𝗵𝗶𝘀 𝗮𝗯𝗼𝘂𝘁 𝗹𝗶𝗻𝗲-!! 😽🧡\n\n🍁_সবাই তো খুশি চায়_আর আমি প্রতিটা খুশিতে তোমাকে চাই⚜️— -!!-) 😊🖤\n\n___💜🔐\n\n✢━━━━━━━━━━━━━━━✢\n\n𝐎𝐖𝐍𝐄𝐑:- 𝐙𝐘𝐍𝐗(✷‿✷)",
  "=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n>🐰✨𝑻𝒉𝒊𝒔 𝒍𝒊𝒏𝒆 𝒊𝒔 𝒇𝒐𝒓 𝒚𝒐𝒖🖤🌸\n\n___চোখের দেখায় নয়,মনের দেখায় ভালবাসি!!😇✨\n\n- কাছে থাকো কিংবা দূরে,তোমাকে ভেবেই হাসি!!🖤🐰\n\n💖🦋\n\n✢━━━━━━━━━━━━━━━✢\n\n𝐎𝐖𝐍𝐄𝐑:- 𝐙𝐘𝐍𝐗(✷‿✷)",
  "=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n:༅༎💙🦋\n༆𝐓𝐡𝐢𝐬 𝐚𝐛𝐨𝐮𝐭 𝐥𝐢𝐧𝐞_⚠︎🙅🏻‍♂️✨\n\n😽︵۵মানুষ! হচ্ছে!বৃষ্টির!মতো!Life a ! অনেক মানুষ !আসবে!অনেক মানুষ !যাবে!💔🥰\n\n:༅༎💙🦋 সঠিক!মানুষটা!ঠিকই!ছায়া!হয়ে!পাশে!থাকবে -/ ఌ︵💚🌻\n\n✢━━━━━━━━━━━━━━━✢\n\n𝐎𝐖𝐍𝐄𝐑:- 𝐙𝐘𝐍𝐗(✷‿✷)",
  "=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n:(-𝙄 𝙖𝙢 𝘼𝙙𝙙𝙞𝙘𝙩𝙚𝙙 𝙏𝙤👀🙈\n\n_')𝙈𝙮 𝙁𝙖𝙫𝙤𝙧𝙞𝙩𝙚 𝙋𝙚𝙧𝙨𝙤𝙣..!\n\n🐰🦋 -(^আমি আমার প্রিয় মানুষটার প্রতি আসক্ত >!💖🔐)\n\n✢━━━━━━━━━━━━━━━✢\n\n𝐎𝐖𝐍𝐄𝐑:- 𝐙𝐘𝐍𝐗(✷‿✷)",
  "=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n𝙗𝙚𝙡𝙞𝙚𝙫𝙚 𝙩𝙝𝙞𝙨 𝙡𝙞𝙣𝙚-!!🦋🐭\n\n🐰' —'পারফেক্ট' কাউকে পাবার থেকে'কাউকে' পারফেক্ট' বানিয়ে নিতে পারাটা' বড় অর্জন'--)🌼💜\n\n___🍒🖇️✨___\n\n✢━━━━━━━━━━━━━━━✢\n\n𝐎𝐖𝐍𝐄𝐑:- 𝐙𝐘𝐍𝐗(✷‿✷)",
  "=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n°🐹💙\n\n_𝗧𝗿𝘂𝘀𝘁 𝗺e 🔐💚\n°\n\n__!!✨🌺আপনাকে পাওয়ার দাবি!আমি মৃত্যুর পরও ছাড়বো না,,🔐💚\n\n✢━━━━━━━━━━━━━━━✢\n\n𝐎𝐖𝐍𝐄𝐑:- 𝐙𝐘𝐍𝐗(✷‿✷)",
  "=== 「𝐏𝐑𝐄𝐅𝐈𝐗-𝐄𝐕𝐄𝐍𝐓」 ===\n  --❖-- 𝐙𝐘𝐍𝐗-𝐀𝐈(✷‿✷) --❖--\n✢━━━━━━━━━━━━━━━✢\n\n__𝗥𝗶𝗴𝗵𝘁 𝗽𝗲𝗼𝗽𝗹𝗲 𝗮𝗿𝗲 𝗮𝗹𝘄𝗮𝘆𝗲𝘀 𝗮𝗻𝗴𝗿𝘆 𝗯𝗲𝗰𝗮𝘂𝘀𝗲 𝘁𝗵𝗲𝘆 𝗰𝗮𝗻'𝘁 𝘀𝘁𝗮𝗻𝗱 𝘆𝗼𝘂 𝘄𝗶𝘁𝗵 𝗼𝘁𝗵𝗲𝗿𝘀🌸✨\n\n___সঠিক মানুষ সব সময়ই রাগি হয়'\n\nকারণ তারা অন্যের সাথে তোমাকে সহ্য করতে পারবে নাহ্!😌🫶🖤\n\n✢━━━━━━━━━━━━━━━✢\n\n𝐎𝐖𝐍𝐄𝐑:- 𝐙𝐘𝐍𝐗(✷‿✷)"
];

const VIDEO_LINKS = [
  "https://drive.google.com/uc?export=download&id=1Z-6qll7ACq8Ka1pKpnC3guGcXU0gNvoL",
  "https://drive.google.com/uc?export=download&id=1YHm_oC7xItLokbt_MCWu-VdMGavvx-G4",
  "https://drive.google.com/uc?export=download&id=1YvDanPpMZKK4s547h9Bsf0uL719AvVEG",
  "https://drive.google.com/uc?export=download&id=1YemK-RQH3gUX_I9ThgNJLC89yPF-VtEY",
  "https://drive.google.com/uc?export=download&id=1YN25UGQQCpZvN29Y5a84ZCYlL-rc_JL_",
  "https://drive.google.com/uc?export=download&id=1YXbox7CyKc6Gu-56WAtAPlxSTs51Yo9n",
  "https://drive.google.com/uc?export=download&id=1YNVe1cEM0JM3lj7sU49tuJn4-8ASYVd8",
  "https://drive.google.com/uc?export=download&id=1ZDjeuPfIyUkovgmJCRsE7vE67aOe0Sp2",
  "https://drive.google.com/uc?export=download&id=1YcJciCtidcUxRGihUyx2uDgDg3cBYUE5",
  "https://drive.google.com/uc?export=download&id=1ZIE6xPwXg6_oxG0K7xCWKS04MNyag3QL",
  "https://drive.google.com/uc?export=download&id=1ZF9cOD_fj26rpWDf6WOjUQNz8QuRJhkv",
  "https://drive.google.com/uc?export=download&id=1ZAXQwA5BsnN555FrWii2bb-kdLaoMxLP",
  "https://drive.google.com/uc?export=download&id=1YvWRk-wQ_I8kuJzOuw2Mx7Q-Rrgbw6CT",
  "https://drive.google.com/uc?export=download&id=1Z8vKgEBUkKbwgMPvv_6K_lvVsrBca_X8",
  "https://drive.google.com/uc?export=download&id=1ZG-BJq7pP4oh93U6tHIKuYvZ8XiidlCV"
];

module.exports = {
  config: {
    name: "captain",
    version: "2.1.0",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Sad video sender"
    },
    longDescription: {
      en: "Sends a random sad video with emotional captions."
    },
    category: "media",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ message }) {
    const caption = CAPTIONS[Math.floor(Math.random() * CAPTIONS.length)];
    const link = VIDEO_LINKS[Math.floor(Math.random() * VIDEO_LINKS.length)];

    const cacheDir = path.join(__dirname, "cache");
    const cachePath = path.join(
      cacheDir,
      `captain_${Date.now()}_${Math.floor(Math.random() * 1000)}.mp4`
    );

    try {
      await fs.ensureDir(cacheDir);

      const response = await axios.get(link, {
        responseType: "stream",
        timeout: 30000
      });

      const writer = fs.createWriteStream(cachePath);
      response.data.pipe(writer);

      await new Promise((resolve, reject) => {
        writer.on("finish", resolve);
        writer.on("error", reject);
        response.data.on("error", reject);
      });

      await message.reply({
        body: `「 ${caption} 」`,
        attachment: fs.createReadStream(cachePath)
      });
    } catch (error) {
      console.error("Captain command error:", error.message || error);
      await message.reply("❌ Something went wrong while fetching the video.");
    } finally {
      try {
        if (await fs.pathExists(cachePath)) {
          await fs.unlink(cachePath);
        }
      } catch (_) {}
    }
  }
};
