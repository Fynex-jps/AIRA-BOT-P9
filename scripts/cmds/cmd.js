const fs = require("fs-extra");
const path = require("path");

module.exports = {
	config: {
		name: "cmd",
		version: "2.0.0",
		author: "Zynx",
		countDown: 3,
		role: 2,
		description: {
			en: "Manage bot command files"
		},
		category: "admin",
		guide: {
			en:
				"{pn} load <command>\n" +
				"{pn} loadAll\n" +
				"{pn} unload <command>\n" +
				"{pn} unloadAll"
		}
	},

	onStart: async function ({
		message,
		args,
		api,
		event,
		threadModel,
		userModel,
		dashBoardModel,
		globalModel,
		threadsData,
		usersData,
		dashBoardData,
		globalData,
		getLang
	}) {
		const { loadScripts, unloadScripts, log } = global.utils;
		const { configCommands } = global.GoatBot;
		const commandName = this.config.name;
		const commandDir = __dirname;

		const action = (args[0] || "").toLowerCase();

		const normalizeName = name =>
			name.toLowerCase().replace(/\.js$/i, "");

		const findCommandFile = name => {
			const normalized = normalizeName(name);

			return fs.readdirSync(commandDir).find(file =>
				file.endsWith(".js") &&
				normalizeName(file) === normalized
			);
		};

		const loadOne = fileName => {
			return loadScripts(
				"cmds",
				fileName,
				log,
				configCommands,
				api,
				threadModel,
				userModel,
				dashBoardModel,
				globalModel,
				threadsData,
				usersData,
				dashBoardData,
				globalData,
				getLang
			);
		};

		// LOAD
		if (action === "load") {
			if (!args[1])
				return message.reply("❌ Command file name missing.");

			const fileName = findCommandFile(args[1]);

			if (!fileName)
				return message.reply("❌ Command file not found.");

			const result = loadOne(fileName);

			if (result.status === "success")
				return message.reply(
					`✅ Successfully loaded: ${result.name}`
				);

			return message.reply(
				`❌ Load failed: ${result.error.name}\n${result.error.message}`
			);
		}

		// LOAD ALL
		if (action === "loadall" || action === "load-all") {
			const files = fs.readdirSync(commandDir)
				.filter(file => file.endsWith(".js"));

			const success = [];
			const failed = [];

			for (const fileName of files) {
				try {
					const result = loadOne(fileName);

					if (result.status === "success")
						success.push(fileName);
					else
						failed.push(
							`${fileName}: ${result.error.message}`
						);
				}
				catch (error) {
					failed.push(`${fileName}: ${error.message}`);
				}
			}

			let output = "📦 Zynx CMD Manager\n\n";
			output += `✅ Loaded: ${success.length}\n`;
			output += `❌ Failed: ${failed.length}`;

			if (failed.length)
				output += "\n\n" + failed.slice(0, 10).join("\n");

			return message.reply(output);
		}

		// UNLOAD
		if (action === "unload") {
			if (!args[1])
				return message.reply("❌ Command name missing.");

			const fileName = findCommandFile(args[1]);

			if (!fileName)
				return message.reply("❌ Command file not found.");

			const result = unloadScripts(
				"cmds",
				normalizeName(fileName),
				configCommands,
				getLang
			);

			if (result.status === "success")
				return message.reply(
					`🗑️ Unloaded: ${result.name}`
				);

			return message.reply(
				`❌ Unload failed: ${result.error.message}`
			);
		}

		// UNLOAD ALL
		if (action === "unloadall" || action === "unload-all") {
			const { GoatBot } = global;
			let count = 0;
			const errors = [];

			for (const [name, cmd] of GoatBot.commands) {
				if (
					name === commandName ||
					cmd.config?.name === commandName
				)
					continue;

				try {
					const result = unloadScripts(
						"cmds",
						name,
						configCommands,
						getLang
					);

					if (result.status === "success")
						count++;
					else
						errors.push(name);
				}
				catch (error) {
					errors.push(name);
				}
			}

			return message.reply(
				`🗑️ Unload All Complete\n\n` +
				`✅ Unloaded: ${count}\n` +
				`❌ Failed: ${errors.length}` +
				(errors.length
					? `\n\n${errors.slice(0, 10).join("\n")}`
					: "")
			);
		}

		// HELP
		return message.reply(
			"⚙️ Zynx CMD Manager\n\n" +
			"• cmd load <name>\n" +
			"• cmd loadAll\n" +
			"• cmd unload <name>\n" +
			"• cmd unloadAll"
		);
	}
};
