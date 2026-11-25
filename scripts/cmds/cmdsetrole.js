const fs = require("fs-extra");
const path = require("path");

const cmdsDir = __dirname;
const overrideStorePath = path.join(__dirname, "cache", "cmd_roles.json");

const ROLE_LABELS = {
  0: "0 (Everyone / All Users)",
  1: "1 (Group Admin & Bot Admin)",
  2: "2 (Bot Admin / Owner Only)"
};

function loadOverrides() {
  fs.ensureFileSync(overrideStorePath);
  try {
    const raw = fs.readFileSync(overrideStorePath, "utf8").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveOverrides(data) {
  fs.ensureFileSync(overrideStorePath);
  fs.writeFileSync(overrideStorePath, JSON.stringify(data, null, 2));
}

// কমান্ডের আসল নাম বের করা (alias দিলেও কাজ করবে)
function resolveCommandModule(inputName) {
  const key = inputName.toLowerCase().replace(/\.js$/, "");
  const commandsMap = global.GoatBot?.commands;
  const aliasesMap = global.GoatBot?.aliases;

  if (commandsMap?.has(key)) {
    return { name: key, mod: commandsMap.get(key) };
  }
  if (aliasesMap?.has(key)) {
    const realName = aliasesMap.get(key);
    if (commandsMap?.has(realName)) {
      return { name: realName, mod: commandsMap.get(realName) };
    }
  }
  return null;
}

// কমান্ড ফাইলের ভেতর `role: X` পার্মানেন্টলি আপডেট করা
async function patchCommandFileRole(cmdName, newRole) {
  const files = await fs.readdir(cmdsDir);
  let targetFile = null;

  const directPath = path.join(cmdsDir, `${cmdName}.js`);
  if (await fs.pathExists(directPath)) {
    targetFile = directPath;
  } else {
    for (const file of files) {
      if (!file.endsWith(".js")) continue;
      const fullPath = path.join(cmdsDir, file);
      try {
        const mod = require(fullPath);
        if (mod?.config?.name?.toLowerCase() === cmdName) {
          targetFile = fullPath;
          break;
        }
      } catch {}
    }
  }

  if (!targetFile) return { patched: false, file: null };

  const source = await fs.readFile(targetFile, "utf8");
  const roleRegex = /(role\s*:\s*)[0-2]/;

  if (roleRegex.test(source)) {
    const updatedSource = source.replace(roleRegex, `$1${newRole}`);
    await fs.writeFile(targetFile, updatedSource, "utf8");
    return { patched: true, file: path.basename(targetFile) };
  }

  return { patched: false, file: path.basename(targetFile) };
}

module.exports = {
  config: {
    name: "setrole",
    aliases: ["cmdrole", "role"],
    version: "1.0",
    author: "ZYNX",
    countDown: 2,
    role: 2, // শুধুমাত্র Bot Admin/Owner ব্যবহার করতে পারবে
    shortDescription: {
      en: "Set permission role (0, 1, or 2) for any GoatBot command",
      bn: "যেকোনো কমান্ডের পারমিশন রোল (0, 1 বা 2) সেট করুন"
    },
    longDescription: {
      en: "Dynamically updates and persists the permission role (0 = everyone, 1 = group admin, 2 = bot admin) of any command",
      bn: "যেকোনো কমান্ডের রোল (0 = সবাই, 1 = গ্রুপ অ্যাডমিন, 2 = বট অ্যাডমিন) লাইভ ও স্থায়ীভাবে পরিবর্তন করে"
    },
    category: "system",
    guide: {
      en:
        "{pn} <commandName> <0|1|2> — set role for a command\n" +
        "{pn} check <commandName> — check current role of a command\n" +
        "{pn} list — show all custom role overrides",
      bn:
        "{pn} <কমান্ড_নাম> <0|1|2> — কমান্ডের রোল সেট করুন\n" +
        "{pn} check <কমান্ড_নাম> — কমান্ডের বর্তমান রোল দেখুন\n" +
        "{pn} list — পরিবর্তিত রোলগুলোর তালিকা দেখুন"
    }
  },

  // বট লোড হওয়ার সময় সেভ করা রোলগুলো অটো অ্যাপ্লাই করে রাখবে
  onLoad: function () {
    const overrides = loadOverrides();
    const commandsMap = global.GoatBot?.commands;
    if (!commandsMap) return;

    for (const [cmdName, savedRole] of Object.entries(overrides)) {
      const mod = commandsMap.get(cmdName);
      if (mod?.config && [0, 1, 2].includes(savedRole)) {
        mod.config.role = savedRole;
      }
    }
  },

  onStart: async function ({ args, message }) {
    const firstArg = (args[0] || "").toLowerCase();

    if (!firstArg) {
      return message.reply(
        `⚙️ 𝐂𝐎𝐌𝐌𝐀𝐍𝐃 𝐑𝐎𝐋𝐄 𝐌𝐀𝐍𝐀𝐆𝐄𝐑\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `• setrole <cmd> <0|1|2>\n` +
        `• setrole check <cmd>\n` +
        `• setrole list\n\n` +
        `Roles: 0 = All | 1 = Group Admin | 2 = Bot Admin`
      );
    }

    // ১. কাস্টম রোল লিস্ট দেখা
    if (firstArg === "list") {
      const overrides = loadOverrides();
      const entries = Object.entries(overrides);
      if (entries.length === 0) {
        return message.reply("📋 No custom command role overrides recorded yet.");
      }

      const lines = entries.map(([cmd, r]) => `• ${cmd} ➔ Role ${r}`);
      return message.reply(
        `📋 𝐂𝐔𝐒𝐓𝐎𝐌 𝐂𝐎𝐌𝐌𝐀𝐍𝐃 𝐑𝐎𝐋𝐄𝐒 (${entries.length})\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        lines.join("\n")
      );
    }

    // ২. নির্দিষ্ট কমান্ডের বর্তমান রোল চেক করা
    if (firstArg === "check" || firstArg === "info") {
      const targetInput = args[1];
      if (!targetInput) {
        return message.reply("⚠️ Please provide a command name. Example: `setrole check kick`");
      }

      const resolved = resolveCommandModule(targetInput);
      if (!resolved) {
        return message.reply(`❌ Command \`${targetInput}\` not found.`);
      }

      const currentRole = resolved.mod.config?.role ?? 0;
      return message.reply(
        `🔍 𝐂𝐎𝐌𝐌𝐀𝐍𝐃 𝐑𝐎𝐋𝐄 𝐈𝐍𝐅𝐎\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `📌 Command : ${resolved.name}\n` +
        `🛡️ Role    : ${ROLE_LABELS[currentRole] || currentRole}`
      );
    }

    // ৩. রোল সেট করা: setrole <cmdName> <0|1|2>
    const targetCmdInput = firstArg;
    const roleNum = parseInt(args[1], 10);

    if (![0, 1, 2].includes(roleNum)) {
      return message.reply(
        `⚠️ Invalid role! Choose 0, 1, or 2:\n` +
        `• 0 = Everyone\n` +
        `• 1 = Group Admin + Bot Admin\n` +
        `• 2 = Bot Admin Only\n\n` +
        `Example: setrole ${targetCmdInput} 2`
      );
    }

    if (targetCmdInput === "setrole" && roleNum !== 2) {
      return message.reply("🛡️ Security Lock: `setrole` itself must remain at Role 2.");
    }

    const resolved = resolveCommandModule(targetCmdInput);
    if (!resolved) {
      return message.reply(`❌ Command \`${targetCmdInput}\` was not found in loaded commands.`);
    }

    const oldRole = resolved.mod.config?.role ?? 0;

    // লাইভ মেমোরিতে আপডেট
    resolved.mod.config.role = roleNum;
    if (global.GoatBot?.configCommands?.commandRole) {
      global.GoatBot.configCommands.commandRole[resolved.name] = roleNum;
    }

    // JSON ব্যাকআপে সেভ
    const overrides = loadOverrides();
    overrides[resolved.name] = roleNum;
    saveOverrides(overrides);

    // মূল .js ফাইলের ভেতরেও পার্মানেন্ট আপডেট
    const fileResult = await patchCommandFileRole(resolved.name, roleNum);

    return message.reply(
      `✅ 𝐂𝐎𝐌𝐌𝐀𝐍𝐃 𝐑𝐎𝐋𝐄 𝐔𝐏𝐃𝐀𝐓𝐄𝐃\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `📌 Command  : ${resolved.name}\n` +
      `🔄 Changed  : Role ${oldRole} ➔ Role ${roleNum}\n` +
      `🛡️ Access   : ${ROLE_LABELS[roleNum]}\n` +
      `💾 File Sync: ${fileResult.patched ? `Saved (${fileResult.file})` : "Live Memory + Cache"}`
    );
  }
};
