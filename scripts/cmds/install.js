const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const cheerio = require("cheerio");

const { configCommands } = global.GoatBot;
const { log } = global.utils;

const CMD_DIR = path.join(process.cwd(), "scripts", "cmds");
const MAX_CODE_SIZE = 512 * 1024; // 512 KB

function isURL(str) {
	try {
		const url = new URL(str);
		return url.protocol === "https:" || url.protocol === "http:";
	} catch {
		return false;
	}
}

function extractUrlFromText(text) {
	const match = text.match(/https?:\/\/[^\s<>"']+/i);
	return match ? match[0].replace(/[),.]+$/, "") : null;
}

function getDomain(url) {
	try {
		return new URL(url).hostname.toLowerCase();
	} catch {
		return null;
	}
}

function extractCommandName(code) {
	const match = code.match(
		/\bname\s*:\s*["']([^"']+)["']/
	);

	if (!match) return null;

	const name = match[1].trim();

	if (!/^[a-zA-Z0-9_-]+$/.test(name))
		return null;

	return name + ".js";
}

function validateFileName(fileName) {
	return (
		typeof fileName === "string" &&
		/^[a-zA-Z0-9_-]+\.js$/.test(fileName)
	);
}

async function fetchCodeFromUrl(url) {
	try {
		if (!isURL(url))
			return null;

		const domain = getDomain(url);
		let fixedUrl = url;

		if (domain === "pastebin.com") {
			fixedUrl = url.replace(
				/^https?:\/\/pastebin\.com\/(?!raw\/)/i,
				"https://pastebin.com/raw/"
			);
		}

		if (
			domain === "github.com" &&
			url.includes("/blob/")
		) {
			fixedUrl = url
				.replace("github.com", "raw.githubusercontent.com")
				.replace("/blob/", "/");
		}

		const response = await axios.get(fixedUrl, {
			timeout: 10000,
			maxContentLength: MAX_CODE_SIZE,
			maxBodyLength: MAX_CODE_SIZE,
			responseType: "text",
			headers: {
				"User-Agent": "GoatBot-Installer"
			}
		});

		let code = response.data;

		if (typeof code !== "string")
			return null;

		if (domain === "savetext.net") {
			const $ = cheerio.load(code);
			code = $("#content").text().trim();
		}

		if (
			!code ||
			code.length > MAX_CODE_SIZE
		)
			return null;

		return code;
	} catch (err) {
		log.err("install", err.message);
		return null;
	}
}

function validateCode(code) {
	if (typeof code !== "string" || !code.trim())
		return false;

	if (code.length > MAX_CODE_SIZE)
		return false;

	try {
		new Function(code);
		return true;
	} catch {
		return false;
	}
}

async function installCommand({
	rawCode,
	fileName,
	api
}) {
	if (!validateFileName(fileName))
		return {
			status: "error",
			error: "Invalid file name."
		};

	if (!validateCode(rawCode))
		return {
			status: "error",
			error: "Invalid JavaScript code."
		};

	await fs.ensureDir(CMD_DIR);

	const filePath = path.join(CMD_DIR, fileName);

	// Write to a temporary file first
	const tempPath = filePath + ".tmp";

	try {
		await fs.writeFile(tempPath, rawCode, "utf8");
		await fs.rename(tempPath, filePath);
	} catch (err) {
		await fs.remove(tempPath);
		return {
			status: "error",
			error: err.message
		};
	}

	const load = global.utils.loadScripts(
		"cmds",
		fileName.replace(/\.js$/i, ""),
		log,
		configCommands,
		api
	);

	if (load.status === "success") {
		return {
			status: "success"
		};
	}

	return {
		status: "error",
		error: load.error?.message || "Unknown error"
	};
}

module.exports = {
	config: {
		name: "install",
		version: "4.0",
		author: "Zynx",
		countDown: 1,
		role: 2,
		hasPrefix: false,
		description: "Install command via code or URL",
		category: "owner"
	},

	onStart: async function ({
		args,
		message,
		event,
		api
	}) {
		let rawCode = "";
		let fileName = "";

		// Reply method
		if (event.messageReply?.body) {
			const replyText = event.messageReply.body.trim();
			const url = extractUrlFromText(replyText);

			if (url) {
				rawCode = await fetchCodeFromUrl(url);

				if (!rawCode)
					return message.reply(
						"❌ Failed to fetch code from URL."
					);
			} else {
				rawCode = replyText;
			}

			fileName = extractCommandName(rawCode);
		}

		// URL method
		else if (args[0] && isURL(args[0])) {
			rawCode = await fetchCodeFromUrl(args[0]);

			if (!rawCode)
				return message.reply(
					"❌ Invalid or unreachable URL."
				);

			fileName = extractCommandName(rawCode);
		}

		// Direct code method
		else if (
			args.length >= 2 &&
			args[0].endsWith(".js")
		) {
			fileName = args[0];
			rawCode = args.slice(1).join(" ");
		}

		if (!rawCode)
			return message.reply(
				"⚠️ No code provided.\n\n" +
				"Usage:\n" +
				"• Reply to code or URL\n" +
				"• install https://raw-link\n" +
				"• install command.js code"
			);

		if (!fileName)
			return message.reply(
				"❌ Command name not detected."
			);

		if (!validateFileName(fileName))
			return message.reply(
				"❌ Invalid command filename."
			);

		if (!validateCode(rawCode))
			return message.reply(
				"❌ Invalid JavaScript syntax."
			);

		await fs.ensureDir(CMD_DIR);

		const filePath = path.join(CMD_DIR, fileName);

		// Existing file check
		if (await fs.pathExists(filePath)) {
			return message.reply(
				`⚠️ ${fileName} already exists.\n\nReact to this message to overwrite.`,
				(err, info) => {
					if (err || !info) return;

					global.GoatBot.onReaction.set(
						info.messageID,
						{
							commandName: "install",
							author: event.senderID,
							data: {
								rawCode,
								fileName
							}
						}
					);
				}
			);
		}

		const result = await installCommand({
			rawCode,
			fileName,
			api
		});

		if (result.status === "success") {
			return message.reply(
				`✅ Installed: ${fileName}\n` +
				`📌 Status: Loaded & Ready`
			);
		}

		return message.reply(
			`❌ Installation failed: ${fileName}\n` +
			`⚠️ Error: ${result.error}`
		);
	},

	onReaction: async function ({
		Reaction,
		event,
		message,
		api
	}) {
		if (!Reaction || !Reaction.data)
			return;

		if (event.userID !== Reaction.author)
			return;

		const { rawCode, fileName } = Reaction.data;

		if (!validateFileName(fileName))
			return message.reply("❌ Invalid filename.");

		if (!validateCode(rawCode))
			return message.reply("❌ Invalid JavaScript code.");

		const filePath = path.join(CMD_DIR, fileName);

		const result = await installCommand({
			rawCode,
			fileName,
			api
		});

		if (result.status === "success") {
			return message.reply(
				`✅ Overwritten & Reloaded: ${fileName}\n` +
				`📌 Status: Loaded & Ready`
			);
		}

		return message.reply(
			`❌ Overwrite failed: ${fileName}\n` +
			`⚠️ Error: ${result.error}`
		);
	}
};
