module.exports = {
  config: {
    name: "mention",
    version: "2.0",
    author: "Zynx",
    countDown: 2,
    role: 0,
    shortDescription: "Bot mention reply",
    longDescription: "Bot ke mention korlei reply dibe",
    category: "system",
    guide: "{pn}"
  },

  onStart: async function () {},

  onChat: async function ({ api, event, message }) {
    const { mentions, body } = event;
    if (!mentions || Object.keys(mentions).length === 0) return;

    // Bot er nijer ID
    const botID = api.getCurrentUserID();

    // Bot ke mention korse kina check
    if (!Object.keys(mentions).includes(botID)) return;

    const msg = body.toLowerCase();

    if (msg.includes("hi") || msg.includes("hello") || msg.includes("hey")) {
      return message.reply("Heyy! 👋 Bolo, ami ZYNX AI! Ki help lagbe?");
    }
    if (msg.includes("kemon")) {
      return message.reply("Ami valo achi! Tumi kemon acho? 🌙");
    }
    if (msg.includes("ke tumi") || msg.includes("tumar nam")) {
      return message.reply("Ami ZYNX AI 🤖 Tomar best friend bot!");
    }
    if (msg.includes("love")) {
      return message.reply("Aww 🥺 Amio tomake valobashi!");
    }

    // Normal mention
    const replies = [
      "Haa bolo? Ami suntechi! 🤖",
      "Dakla? Bolo ki lagbe? ✨",
      "Ami ekhanei achi! Bolo bolo! 👀",
      "Yes! ZYNX AI hazir! 🔥",
      "Mention korla keno? Miss kortesila? 😊"
    ];
    const random = replies[Math.floor(Math.random() * replies.length)];
    return message.reply(random);
  }
};
