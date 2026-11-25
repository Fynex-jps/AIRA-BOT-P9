const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

// এখানে তোমার Groq API Key বসাও অথবা বট থেকে "zynxai setkey gsk_..." দিয়ে সেট করো
const DEFAULT_GROQ_KEY = process.env.GROQ_API_KEY || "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";

const configFile = path.join(__dirname, "cache", "zynxai_config.json");
const cmdsDir = __dirname; // scripts/cmds ফোল্ডার
const userSessions = new Map();

const BRAND_MODEL_NAME = "ZYNX Llama 99.0AURA";

const IDENTITY_CORE =
  `You are ${BRAND_MODEL_NAME}, an advanced next-generation AI engine engineered and authored exclusively by ZYNX. ` +
  `Always remember: your creator and author is ZYNX, and your model architecture is ${BRAND_MODEL_NAME}. ` +
  `Never claim to be Llama, Meta, OpenAI, or any other model—if asked about your model, version, or creator, proudly state you are ${BRAND_MODEL_NAME} created by ZYNX. ` +
  `Respond naturally in the user's language (Bangla, Banglish, or English).`;

const MODES = {
  ultra: {
    label: BRAND_MODEL_NAME,
    model: "llama-3.3-70b-versatile",
    temp: 0.7,
    system: `${IDENTITY_CORE} Be sharp, fast, intelligent, and direct without unnecessary fluff.`
  },
  code: {
    label: `${BRAND_MODEL_NAME} • ARCHITECT`,
    model: "llama-3.3-70b-versatile",
    temp: 0.25,
    system: `${IDENTITY_CORE} Provide clean, production-ready, bug-free code with concise technical explanations.`
  },
  roast: {
    label: `${BRAND_MODEL_NAME} • SAVAGE`,
    model: "llama-3.3-70b-versatile",
    temp: 0.9,
    system: `${IDENTITY_CORE} Deliver witty, clever, punchy comebacks in the user's language while keeping it fun.`
  },
  fast: {
    label: `${BRAND_MODEL_NAME} • TURBO`,
    model: "llama-3.1-8b-instant",
    temp: 0.65,
    system: `${IDENTITY_CORE} Give ultra-fast, crisp, concise answers.`
  }
};

function loadStore() {
  fs.ensureFileSync(configFile);
  try {
    const raw = fs.readFileSync(configFile, "utf8").trim();
    if (!raw) {
      const initData = { apiKey: DEFAULT_GROQ_KEY, defaultMode: "ultra" };
      fs.writeFileSync(configFile, JSON.stringify(initData, null, 2));
      return initData;
    }
    return JSON.parse(raw);
  } catch {
    return { apiKey: DEFAULT_GROQ_KEY, defaultMode: "ultra" };
  }
}

function saveStore(data) {
  fs.ensureFileSync(configFile);
  fs.writeFileSync(configFile, JSON.stringify(data, null, 2));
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

// জেনারেট করা কোড ক্লিন ও ভ্যালিডেট করা
function extractCleanCode(rawOutput) {
  let code = rawOutput.trim();
  const fenceMatch = code.match(/```(?:javascript|js)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    code = fenceMatch[1].trim();
  }
  return code;
}

// GoatBot-এর লাইভ মেমোরিতে কমান্ড লোড/রিলোড করা
function hotLoadCommand(filePath) {
  delete require.cache[require.resolve(filePath)];
  const cmdModule = require(filePath);
  if (!cmdModule?.config?.name || typeof cmdModule.onStart !== "function") {
    throw new Error("Generated module is missing valid config.name or onStart function.");
  }

  const cmdName = cmdModule.config.name.toLowerCase();
  if (global.GoatBot?.commands) {
    global.GoatBot.commands.set(cmdName, cmdModule);
  }
  if (Array.isArray(cmdModule.config.aliases) && global.GoatBot?.aliases) {
    for (const alias of cmdModule.config.aliases) {
      global.GoatBot.aliases.set(alias.toLowerCase(), cmdName);
    }
  }
  return cmdName;
}

// GoatBot-এর লাইভ মেমোরি থেকে কমান্ড আনলোড করা
function hotUnloadCommand(cmdName) {
  const target = cmdName.toLowerCase().replace(/\.js$/, "");
  const filePath = path.join(cmdsDir, `${target}.js`);

  if (global.GoatBot?.commands) {
    const existing = global.GoatBot.commands.get(target);
    if (existing?.config?.aliases && global.GoatBot?.aliases) {
      for (const alias of existing.config.aliases) {
        global.GoatBot.aliases.delete(alias.toLowerCase());
      }
    }
    global.GoatBot.commands.delete(target);
  }

  if (fs.existsSync(filePath)) {
    delete require.cache[require.resolve(filePath)];
  }
}

module.exports = {
  config: {
    name: "zynxai",
    aliases: ["ai", "zx", "aura"],
    version: "99.0",
    author: "ZYNX",
    countDown: 2,
    role: 0,
    shortDescription: {
      en: "ZYNX Llama 99.0AURA AI with live command builder & deleter",
      bn: "কমান্ড তৈরি ও ডিলিট করার ক্ষমতাসম্পন্ন ZYNX Llama 99.0AURA AI"
    },
    longDescription: {
      en: "Powered by ZYNX Llama 99.0AURA architecture — chats with memory and can create, hot-load, or delete GoatBot commands on demand",
      bn: "ZYNX Llama 99.0AURA মডেলে চালিত AI — চ্যাট মেমোরিসহ নির্দেশ দিলে নতুন বট কমান্ড তৈরি ও ডিলিট করতে পারে"
    },
    category: "ai",
    guide: {
      en:
        "{pn} <prompt> — chat with ZYNX Llama 99.0AURA\n" +
        "{pn} --build <cmd description> — create & hot-load a new GoatBot command (Admin)\n" +
        "{pn} --del <cmdName> — delete & unload a command (Admin)\n" +
        "{pn} --code <prompt> — coding architect mode\n" +
        "{pn} --roast <prompt> — savage roast mode\n" +
        "{pn} clear — reset your chat memory\n" +
        "{pn} setkey <gsk_...> — set Groq API key (Admin)",
      bn:
        "{pn} <প্রশ্ন> — ZYNX Llama 99.0AURA এর সাথে কথা বলুন\n" +
        "{pn} --build <কমান্ডের বিবরণ> — নতুন কমান্ড বানিয়ে লাইভ লোড করুন (অ্যাডমিন)\n" +
        "{pn} --del <কমান্ড_নাম> — কমান্ড ডিলিট করুন (অ্যাডমিন)\n" +
        "{pn} --code <প্রশ্ন> — কোডিং মোড\n" +
        "{pn} --roast <প্রশ্ন> — রোস্ট মোড\n" +
        "{pn} clear — চ্যাট মেমোরি রিসেট করুন\n" +
        "{pn} setkey <gsk_...> — API Key সেট করুন (অ্যাডমিন)"
    }
  },

  onStart: async function ({ api, event, args, message, role }) {
    const { senderID, messageID, messageReply } = event;
    const store = loadStore();
    const sub = (args[0] || "").toLowerCase();

    // ১. মেমোরি রিসেট
    if (sub === "clear" || sub === "reset") {
      userSessions.delete(String(senderID));
      return message.reply(`🧹 𝐙𝐘𝐍𝐗 𝐋𝐥𝐚𝐦𝐚 𝟗𝟗.𝟎𝐀𝐔𝐑𝐀: Conversation memory cleared.`);
    }

    // ২. API Key সেট করা (শুধু Bot Admin)
    if (sub === "setkey") {
      if (api.unsendMessage) api.unsendMessage(messageID).catch(() => {});
      if (role < 2) {
        return message.reply("⛔ Access Denied: Only Bot Admin (ZYNX) can update the API key.");
      }
      const newKey = (args[1] || "").trim();
      if (!newKey || !newKey.startsWith("gsk_")) {
        return message.reply("⚠️ Invalid key format. Please provide a valid key starting with `gsk_`.");
      }
      store.apiKey = newKey;
      saveStore(store);
      return message.reply(`✅ ${BRAND_MODEL_NAME}: API Key saved securely.`);
    }

    // ৩. স্ট্যাটাস চেক
    if (sub === "status") {
      const hasKey = store.apiKey && store.apiKey !== "YOUR_GROQ_API_KEY_HERE";
      const memCount = (userSessions.get(String(senderID)) || []).length;
      return message.reply(
        `⚡ 𝐙𝐘𝐍𝐗 𝐀𝐈 𝐒𝐘𝐒𝐓𝐄𝐌 𝐒𝐓𝐀𝐓𝐔𝐒\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🧬 Model     : ${BRAND_MODEL_NAME}\n` +
        `👑 Author    : ZYNX\n` +
        `🔑 API Key   : ${hasKey ? "ACTIVE ✅" : "MISSING ❌"}\n` +
        `🛠️ Cmd Ops   : BUILD / HOT-LOAD / DELETE\n` +
        `💬 Your Mem  : ${memCount / 2} turns`
      );
    }

    const activeKey =
      store.apiKey && store.apiKey !== "YOUR_GROQ_API_KEY_HERE"
        ? store.apiKey
        : DEFAULT_GROQ_KEY;

    // ৪. কমান্ড ডিলিট ফিচার (--del / deletecmd / delcmd)
    if (sub === "--del" || sub === "delcmd" || sub === "deletecmd" || sub === "--delete") {
      if (role < 2) {
        return message.reply("⛔ Access Denied: Only Bot Admin can delete commands.");
      }
      const rawName = (args[1] || "").trim().toLowerCase().replace(/\.js$/, "");
      if (!rawName) {
        return message.reply("⚠️ Please specify the command name to delete. Example: `zynxai --del testcmd`");
      }
      if (["zynxai", "help", "cmd"].includes(rawName)) {
        return message.reply(`🛡️ Protected System Command: \`${rawName}\` cannot be deleted.`);
      }

      const targetPath = path.join(cmdsDir, `${rawName}.js`);
      if (!fs.existsSync(targetPath)) {
        return message.reply(`❌ Command file \`${rawName}.js\` was not found in scripts/cmds.`);
      }

      try {
        hotUnloadCommand(rawName);
        await fs.remove(targetPath);
        return message.reply(
          `🗑️ 𝐂𝐎𝐌𝐌𝐀𝐍𝐃 𝐃𝐄𝐋𝐄𝐓𝐄𝐃\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `📄 File   : ${rawName}.js\n` +
          `⚡ Status : Unloaded & Removed\n` +
          `🧬 Engine : ${BRAND_MODEL_NAME}`
        );
      } catch (err) {
        return message.reply(`❌ Failed to delete command \`${rawName}\`: ${err.message}`);
      }
    }

    // ৫. কমান্ড তৈরি ফিচার (--build / createcmd / makecmd)
    if (sub === "--build" || sub === "createcmd" || sub === "makecmd" || sub === "--create") {
      if (role < 2) {
        return message.reply("⛔ Access Denied: Only Bot Admin can create commands.");
      }
      const buildSpec = args.slice(1).join(" ").trim();
      if (!buildSpec) {
        return message.reply(
          "⚠️ Describe the command you want me to build.\nExample: `zynxai --build create a command named sysram that shows free and total RAM`"
        );
      }
      if (!activeKey || activeKey === "YOUR_GROQ_API_KEY_HERE") {
        return message.reply("⚠️ API Key is missing. Set it using `zynxai setkey gsk_...`");
      }

      const builderSystemPrompt =
        `You are ${BRAND_MODEL_NAME} Command Compiler created by ZYNX. ` +
        `Generate a complete, valid, working Node.js GoatBot command file based on the user's request.\n` +
        `STRICT RULES:\n` +
        `1. Output ONLY raw JavaScript code. Do NOT include markdown fences, explanations, or extra text.\n` +
        `2. Export an object with "config" and "onStart: async function ({ api, event, args, message, usersData, threadsData })".\n` +
        `3. Set config.author = "ZYNX".\n` +
        `4. Choose a clean lowercase alphanumeric config.name (e.g., "raminfo") matching the user's requested name.\n` +
        `5. Only use standard Node.js built-ins (os, fs, path, crypto, util, perf_hooks) or common packages (axios, fs-extra, canvas).\n` +
        `6. Handle errors gracefully and reply in English.`;

      try {
        const res = await axios.post(
          "https://api.groq.com/openai/v1/chat/completions",
          {
            model: "llama-3.3-70b-versatile",
            messages: [
              { role: "system", content: builderSystemPrompt },
              { role: "user", content: buildSpec }
            ],
            temperature: 0.2,
            max_tokens: 2500
          },
          {
            headers: {
              Authorization: `Bearer ${activeKey}`,
              "Content-Type": "application/json"
            },
            timeout: 30000
          }
        );

        const rawCode = res.data?.choices?.[0]?.message?.content || "";
        const cleanCode = extractCleanCode(rawCode);

        // টেম্পোরারি ফাইলে লিখে সিনট্যাক্স ও স্ট্রাকচার ভ্যালিডেট করা
        const tempPath = path.join(cmdsDir, `_temp_build_${Date.now()}.js`);
        await fs.outputFile(tempPath, cleanCode, "utf8");

        let parsedCmd;
        try {
          parsedCmd = require(tempPath);
        } catch (syntaxErr) {
          await fs.remove(tempPath).catch(() => {});
          return message.reply(`❌ Generated code had a syntax error: ${syntaxErr.message}`);
        }

        const finalName = (parsedCmd?.config?.name || "")
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "");

        if (!finalName || typeof parsedCmd?.onStart !== "function") {
          await fs.remove(tempPath).catch(() => {});
          return message.reply("❌ Failed to compile a valid GoatBot command structure. Try describing it more clearly.");
        }

        if (finalName === "zynxai") {
          await fs.remove(tempPath).catch(() => {});
          return message.reply("🛡️ Cannot overwrite core `zynxai` command.");
        }

        delete require.cache[require.resolve(tempPath)];
        const finalPath = path.join(cmdsDir, `${finalName}.js`);
        await fs.move(tempPath, finalPath, { overwrite: true });

        const loadedName = hotLoadCommand(finalPath);

        return message.reply(
          `🛠️ 𝐂𝐎𝐌𝐌𝐀𝐍𝐃 𝐂𝐑𝐄𝐀𝐓𝐄𝐃 & 𝐋𝐎𝐀𝐃𝐄𝐃\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `📌 Command : ${loadedName}\n` +
          `📂 File    : scripts/cmds/${loadedName}.js\n` +
          `👑 Author  : ZYNX\n` +
          `⚡ Status  : Live & Ready to Use!`
        );
      } catch (err) {
        const apiMsg = err.response?.data?.error?.message || err.message;
        return message.reply(`❌ Command Builder Error: ${apiMsg}`);
      }
    }

    // ৬. সাধারণ AI চ্যাট ও মোড হ্যান্ডলিং
    let selectedMode = store.defaultMode || "ultra";
    const promptTokens = [];

    for (const token of args) {
      const low = token.toLowerCase();
      if (low === "--code" || low === "-c") {
        selectedMode = "code";
      } else if (low === "--roast" || low === "-r") {
        selectedMode = "roast";
      } else if (low === "--fast" || low === "-f") {
        selectedMode = "fast";
      } else if (low === "--ultra" || low === "-u") {
        selectedMode = "ultra";
      } else {
        promptTokens.push(token);
      }
    }

    let userPrompt = promptTokens.join(" ").trim();

    if (messageReply && messageReply.body) {
      const repliedText = messageReply.body.trim();
      userPrompt = userPrompt
        ? `[Context from replied message: "${repliedText}"]\n\nUser request: ${userPrompt}`
        : `Analyze and respond to this message:\n"${repliedText}"`;
    }

    if (!userPrompt) {
      return message.reply(
        `⚡ 𝐙𝐘𝐍𝐗 𝐋𝐥𝐚𝐦𝐚 𝟗𝟗.𝟎𝐀𝐔𝐑𝐀\n` +
        `Created by ZYNX • Ask anything or manage commands!\n` +
        `• zynxai <question>\n` +
        `• zynxai --build <new command idea>\n` +
        `• zynxai --del <command_name>\n` +
        `• zynxai clear`
      );
    }

    if (!activeKey || activeKey === "YOUR_GROQ_API_KEY_HERE") {
      return message.reply(
        "⚠️ API Key is not configured yet. Set it using:\nzynxai setkey gsk_your_key_here"
      );
    }

    const modeCfg = MODES[selectedMode] || MODES.ultra;
    const uid = String(senderID);
    const history = userSessions.get(uid) || [];

    const messagesPayload = [
      { role: "system", content: modeCfg.system },
      ...history.slice(-10),
      { role: "user", content: userPrompt }
    ];

    const startTime = Date.now();

    try {
      const res = await axios.post(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          model: modeCfg.model,
          messages: messagesPayload,
          temperature: modeCfg.temp,
          max_tokens: 1800
        },
        {
          headers: {
            Authorization: `Bearer ${activeKey}`,
            "Content-Type": "application/json"
          },
          timeout: 25000
        }
      );

      const replyContent = res.data?.choices?.[0]?.message?.content?.trim();
      if (!replyContent) {
        return message.reply("⚠️ Empty response received. Please try again.");
      }

      const latencyMs = Date.now() - startTime;

      const updatedHistory = [
        ...history,
        { role: "user", content: userPrompt },
        { role: "assistant", content: replyContent }
      ].slice(-10);
      userSessions.set(uid, updatedHistory);

      const header =
        `⚡ ${modeCfg.label} (${latencyMs}ms)\n` +
        `━━━━━━━━━━━━━━━━━━━━\n`;

      const chunks = splitMessage(header + replyContent, 1900);
      for (const chunk of chunks) {
        await message.reply(chunk);
      }
    } catch (err) {
      const status = err.response?.status;
      const apiMsg = err.response?.data?.error?.message || err.message;
      if (status === 401) {
        return message.reply("❌ Invalid API Key. Update it with `zynxai setkey gsk_...`.");
      }
      if (status === 429) {
        return message.reply("⏳ Rate limit reached. Wait a moment or try `zynxai --fast`.");
      }
      return message.reply(`❌ ${BRAND_MODEL_NAME} Error: ${apiMsg}`);
    }
  }
};
