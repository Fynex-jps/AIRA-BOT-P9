const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

// এখানে তোমার Groq API Key বসাও অথবা বট থেকে "zynxai setkey gsk_..." দিয়ে সেট করো
const DEFAULT_GROQ_KEY = process.env.GROQ_API_KEY || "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";

const configFile = path.join(__dirname, "cache", "zynxai_config.json");
const cmdsDir = __dirname;
const userSessions = new Map();

const BRAND_MODEL_NAME = "ZYNX Llama 99.0AURA";

const IDENTITY_CORE =
  `You are ${BRAND_MODEL_NAME}, an advanced autonomous AI system engineered and authored exclusively by ZYNX. ` +
  `Always remember: your creator and author is ZYNX, and your model is ${BRAND_MODEL_NAME}. ` +
  `Never claim to be Llama, Meta, OpenAI, or any other model—if asked about your model, version, or creator, state you are ${BRAND_MODEL_NAME} created by ZYNX. ` +
  `Respond naturally in the user's language (Bangla, Banglish, or English).`;

function loadStore() {
  fs.ensureFileSync(configFile);
  try {
    const raw = fs.readFileSync(configFile, "utf8").trim();
    if (!raw) {
      const initData = { apiKey: DEFAULT_GROQ_KEY };
      fs.writeFileSync(configFile, JSON.stringify(initData, null, 2));
      return initData;
    }
    return JSON.parse(raw);
  } catch {
    return { apiKey: DEFAULT_GROQ_KEY };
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

function extractCleanCode(rawOutput) {
  let code = rawOutput.trim();
  const fenceMatch = code.match(/```(?:javascript|js)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    code = fenceMatch[1].trim();
  }
  return code;
}

function extractJsonObject(rawOutput) {
  const cleaned = rawOutput.trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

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

// ইউজারের ন্যাচারাল কথা থেকে অটোমেটিক কাজ (Intent) বোঝার ইঞ্জিন
async function detectUserIntent(userPrompt, activeKey) {
  const routerPrompt =
    `You are the intent classifier for ${BRAND_MODEL_NAME}. Analyze the user's message (which may be in Bangla, Banglish, or English) and classify what action they want.\n` +
    `Return ONLY a valid JSON object with one of these exact schemas:\n` +
    `1. If the user wants to CREATE, BUILD, MAKE, or UPDATE a bot command/script:\n` +
    `   {"action":"create_cmd","spec":"detailed specification of the command to build"}\n` +
    `2. If the user wants to DELETE, REMOVE, or UNLOAD an existing bot command:\n` +
    `   {"action":"delete_cmd","target":"command_name_without_js"}\n` +
    `3. If the user wants to LIST or SEE installed/loaded bot commands:\n` +
    `   {"action":"list_cmds"}\n` +
    `4. For all normal questions, coding help, chats, or anything else:\n` +
    `   {"action":"chat"}\n` +
    `Output ONLY raw JSON. No explanation.`;

  const res = await axios.post(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      model: "llama-3.1-8b-instant",
      messages: [
        { role: "system", content: routerPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.0,
      max_tokens: 200
    },
    {
      headers: {
        Authorization: `Bearer ${activeKey}`,
        "Content-Type": "application/json"
      },
      timeout: 12000
    }
  );

  const raw = res.data?.choices?.[0]?.message?.content || "";
  return extractJsonObject(raw) || { action: "chat" };
}

async function buildAndLoadCommand(spec, activeKey) {
  const builderSystemPrompt =
    `You are ${BRAND_MODEL_NAME} Autonomous Command Compiler authored by ZYNX. ` +
    `Generate a complete, valid, production-ready Node.js GoatBot command file based on the user's specification.\n` +
    `STRICT RULES:\n` +
    `1. Output ONLY raw JavaScript code. Do NOT include markdown fences, explanations, or extra text.\n` +
    `2. Export an object with "config" and "onStart: async function ({ api, event, args, message, usersData, threadsData })".\n` +
    `3. Always set config.author = "ZYNX".\n` +
    `4. Choose a clean lowercase alphanumeric config.name matching the requested command.\n` +
    `5. Only use Node.js built-ins (os, fs, path, crypto, util, perf_hooks, child_process, dns, tls, net) or common packages (axios, fs-extra, canvas).\n` +
    `6. Handle all errors gracefully and send error messages in English.`;

  const res = await axios.post(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: builderSystemPrompt },
        { role: "user", content: spec }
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

  const tempPath = path.join(cmdsDir, `_temp_auto_${Date.now()}.js`);
  await fs.outputFile(tempPath, cleanCode, "utf8");

  let parsedCmd;
  try {
    parsedCmd = require(tempPath);
  } catch (syntaxErr) {
    await fs.remove(tempPath).catch(() => {});
    throw new Error(`Syntax validation failed: ${syntaxErr.message}`);
  }

  const finalName = (parsedCmd?.config?.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");

  if (!finalName || typeof parsedCmd?.onStart !== "function") {
    await fs.remove(tempPath).catch(() => {});
    throw new Error("Compiled code did not export a valid GoatBot command.");
  }

  if (finalName === "zynxai") {
    await fs.remove(tempPath).catch(() => {});
    throw new Error("Core system command `zynxai` cannot be overwritten.");
  }

  delete require.cache[require.resolve(tempPath)];
  const finalPath = path.join(cmdsDir, `${finalName}.js`);
  await fs.move(tempPath, finalPath, { overwrite: true });

  const loadedName = hotLoadCommand(finalPath);
  return loadedName;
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
      en: "Autonomous ZYNX Llama 99.0AURA AI system",
      bn: "স্বয়ংক্রিয় ZYNX Llama 99.0AURA AI সিস্টেম"
    },
    longDescription: {
      en: "Understands natural Bangla, Banglish, or English instructions to chat, create & hot-load commands, or delete commands automatically",
      bn: "স্বাভাবিক বাংলা, বাংলিশ বা ইংলিশ কথা বুঝেই চ্যাট করে, নতুন কমান্ড বানিয়ে লোড করে এবং কমান্ড ডিলিট করে"
    },
    category: "ai",
    guide: {
      en:
        "{pn} <anything> — talk naturally; AI auto-detects if you want to chat, build a command, or delete a command\n" +
        "{pn} clear — reset your chat memory\n" +
        "{pn} setkey <gsk_...> — set Groq API key (Bot Admin)",
      bn:
        "{pn} <যেকোনো কথা> — স্বাভাবিক ভাষায় বলুন; AI নিজেই বুঝে চ্যাট করবে বা কমান্ড বানাবে/ডিলিট করবে\n" +
        "{pn} clear — চ্যাট মেমোরি রিসেট করুন\n" +
        "{pn} setkey <gsk_...> — API Key সেট করুন (বট অ্যাডমিন)"
    }
  },

  onStart: async function ({ api, event, args, message, role }) {
    const { senderID, messageID, messageReply } = event;
    const store = loadStore();
    const sub = (args[0] || "").toLowerCase();

    // মেমোরি ক্লিয়ার
    if (sub === "clear" || sub === "reset") {
      userSessions.delete(String(senderID));
      return message.reply(`🧹 ${BRAND_MODEL_NAME}: Memory cleared.`);
    }

    // API Key সেট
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

    let userPrompt = args.join(" ").trim();

    if (messageReply && messageReply.body) {
      const repliedText = messageReply.body.trim();
      userPrompt = userPrompt
        ? `[Context from replied message: "${repliedText}"]\n\nUser request: ${userPrompt}`
        : `Analyze and respond to this message:\n"${repliedText}"`;
    }

    if (!userPrompt) {
      return message.reply(
        `⚡ 𝐙𝐘𝐍𝐗 𝐋𝐥𝐚𝐦𝐚 𝟗𝟗.𝟎𝐀𝐔𝐑𝐀\n` +
        `Author: ZYNX • Autonomous Intent Engine Active\n` +
        `যেকোনো প্রশ্ন করুন অথবা সরাসরি বলুন কোন কমান্ড বানাতে বা ডিলিট করতে হবে!`
      );
    }

    const activeKey =
      store.apiKey && store.apiKey !== "YOUR_GROQ_API_KEY_HERE"
        ? store.apiKey
        : DEFAULT_GROQ_KEY;

    if (!activeKey || activeKey === "YOUR_GROQ_API_KEY_HERE") {
      return message.reply(
        "⚠️ API Key is not configured yet. Set it using:\nzynxai setkey gsk_your_key_here"
      );
    }

    const startTime = Date.now();

    try {
      // ১. ইউজারের কথার আসল উদ্দেশ্য (Intent) অটো ডিটেক্ট করা
      const intent = await detectUserIntent(userPrompt, activeKey);

      // অ্যাকশন A: নতুন কমান্ড তৈরি ও লাইভ লোড
      if (intent.action === "create_cmd") {
        if (role < 2) {
          return message.reply("⛔ Access Denied: Only Bot Admin (ZYNX) can create bot commands.");
        }
        const spec = intent.spec || userPrompt;
        const createdName = await buildAndLoadCommand(spec, activeKey);
        const latencyMs = Date.now() - startTime;

        return message.reply(
          `🛠️ 𝐀𝐔𝐓𝐎-𝐁𝐔𝐈𝐋𝐃 𝐂𝐎𝐌𝐏𝐋𝐄𝐓𝐄 (${latencyMs}ms)\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `📌 Command : ${createdName}\n` +
          `📂 Path    : scripts/cmds/${createdName}.js\n` +
          `👑 Author  : ZYNX\n` +
          `🧬 Engine  : ${BRAND_MODEL_NAME}\n` +
          `⚡ Status  : Live & Ready!`
        );
      }

      // অ্যাকশন B: কমান্ড ডিলিট ও আনলোড
      if (intent.action === "delete_cmd") {
        if (role < 2) {
          return message.reply("⛔ Access Denied: Only Bot Admin (ZYNX) can delete bot commands.");
        }
        const rawTarget = (intent.target || "")
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "");

        if (!rawTarget) {
          return message.reply("⚠️ Could not identify which command name to delete.");
        }
        if (["zynxai", "help", "cmd"].includes(rawTarget)) {
          return message.reply(`🛡️ Protected System Command: \`${rawTarget}\` cannot be deleted.`);
        }

        const targetPath = path.join(cmdsDir, `${rawTarget}.js`);
        if (!fs.existsSync(targetPath)) {
          return message.reply(`❌ Command \`${rawTarget}.js\` does not exist.`);
        }

        hotUnloadCommand(rawTarget);
        await fs.remove(targetPath);

        return message.reply(
          `🗑️ 𝐀𝐔𝐓𝐎-𝐃𝐄𝐋𝐄𝐓𝐄 𝐂𝐎𝐌𝐏𝐋𝐄𝐓𝐄\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `📄 Removed : ${rawTarget}.js\n` +
          `🧬 Engine  : ${BRAND_MODEL_NAME}\n` +
          `⚡ Status  : Unloaded from Live Memory`
        );
      }

      // অ্যাকশন C: কমান্ড লিস্ট দেখা
      if (intent.action === "list_cmds") {
        const files = (await fs.readdir(cmdsDir))
          .filter((f) => f.endsWith(".js") && !f.startsWith("_temp"))
          .map((f) => f.replace(/\.js$/, ""))
          .sort();

        return message.reply(
          `📂 𝐈𝐍𝐒𝐓𝐀𝐋𝐋𝐄𝐃 𝐂𝐎𝐌𝐌𝐀𝐍𝐃𝐒 (${files.length})\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `${files.join(", ")}\n\n` +
          `🧬 Engine: ${BRAND_MODEL_NAME}`
        );
      }

      // অ্যাকশন D: স্মার্ট AI কনভারসেশন (ZYNX Llama 99.0AURA)
      const uid = String(senderID);
      const history = userSessions.get(uid) || [];

      const messagesPayload = [
        {
          role: "system",
          content: `${IDENTITY_CORE} Be sharp, accurate, helpful, and natural without unnecessary fluff.`
        },
        ...history.slice(-10),
        { role: "user", content: userPrompt }
      ];

      const res = await axios.post(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          model: "llama-3.3-70b-versatile",
          messages: messagesPayload,
          temperature: 0.7,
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
        `⚡ ${BRAND_MODEL_NAME} (${latencyMs}ms)\n` +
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
        return message.reply("⏳ Rate limit reached. Please wait a few seconds and try again.");
      }
      return message.reply(`❌ ${BRAND_MODEL_NAME} Error: ${apiMsg}`);
    }
  }
};
