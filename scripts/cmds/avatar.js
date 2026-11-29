const axios = require("axios");
const { getStreamFromURL } = global.utils;

const LIST_API_URL = "https://goatbotserver.onrender.com/taoanhdep/listavataranime?apikey=ntkhang";
const AVATAR_API_URL = "https://goatbotserver.onrender.com/taoanhdep/avataranime";

module.exports = {
	config: {
		name: "avatar",
		author: "ZYNX",
		version: "1.7",
		countDown: 5,
		role: 0,
		description: {
			en: "Create an anime avatar with a signature"
		},
		category: "image",
		guide: {
			en: "   {pn} <character id or name> | <background text> | <signature> | <background color or hex>\n   {pn} help: view command usage"
		}
	},

	langs: {
		en: {
			initImage: "⏳ Initializing image, please wait...",
			invalidCharacter: "❌ Currently there are only %1 characters in the system, please enter an ID between 0 and %1.",
			notFoundCharacter: "❌ No character named \"%1\" was found.",
			errorGetCharacter: "❌ Error fetching character list:\n%1",
			missingFields: "⚠️ Please provide both background text and signature.\nExample: {pn} 12 | ZYNX | Shihab | #0ea5e9",
			success: "✅ Your avatar\n▸ Character: %1\n▸ ID: %2\n▸ Background text: %3\n▸ Signature: %4\n▸ Color: %5",
			defaultColor: "default",
			error: "❌ An error occurred while generating avatar:\n%1"
		}
	},

	onStart: async function ({ args, message, getLang }) {
		if (!args[0] || args[0].toLowerCase() === "help") {
			return message.SyntaxError();
		}

		const parts = args.join(" ").split("|").map(item => item.trim());
		const query = parts[0];
		const backgroundText = parts[1] || "";
		const signature = parts[2] || "";
		const colorBg = parts[3] || "";

		if (!backgroundText || !signature) {
			return message.reply(getLang("missingFields").replace(/\{pn\}/g, this.config.name));
		}

		await message.reply(getLang("initImage"));

		let characterId;
		let characterName;

		try {
			const res = await axios.get(LIST_API_URL, { timeout: 20000 });
			const dataCharacter = res.data?.data;

			if (!Array.isArray(dataCharacter) || dataCharacter.length === 0) {
				return message.reply(getLang("errorGetCharacter", "Empty character list received from API."));
			}

			if (!isNaN(query) && query !== "") {
				characterId = parseInt(query, 10);
				const maxIndex = dataCharacter.length - 1;
				if (characterId < 0 || characterId > maxIndex) {
					return message.reply(getLang("invalidCharacter", maxIndex));
				}
				const charObj = dataCharacter[characterId] || dataCharacter.find(item => Number(item.stt) === characterId);
				if (!charObj) {
					return message.reply(getLang("invalidCharacter", maxIndex));
				}
				characterName = charObj.name || `ID ${characterId}`;
			} else {
				const foundCharacter = dataCharacter.find(
					item => item.name && item.name.toLowerCase() === query.toLowerCase()
				);
				if (!foundCharacter) {
					return message.reply(getLang("notFoundCharacter", query));
				}
				characterId = foundCharacter.stt ?? dataCharacter.indexOf(foundCharacter);
				characterName = foundCharacter.name;
			}
		} catch (error) {
			const errMsg =
				error.response?.data?.message ||
				error.response?.data?.error ||
				error.message ||
				"Unknown error";
			return message.reply(getLang("errorGetCharacter", errMsg));
		}

		try {
			const searchParams = new URLSearchParams({
				id: String(characterId),
				chu_Nen: backgroundText,
				chu_Ky: signature,
				apikey: "ntkhangGoatBot"
			});
			if (colorBg) {
				searchParams.append("colorBg", colorBg);
			}

			const fullUrl = `${AVATAR_API_URL}?${searchParams.toString()}`;
			const avatarStream = await getStreamFromURL(fullUrl, "avatar.png");

			return message.reply({
				body: getLang(
					"success",
					characterName,
					characterId,
					backgroundText,
					signature,
					colorBg || getLang("defaultColor")
				),
				attachment: avatarStream
			});
		} catch (error) {
			let errMsg = error.message || "Failed to generate image";
			if (error.response?.data) {
				if (typeof error.response.data === "string") {
					errMsg = error.response.data;
				} else if (typeof error.response.data === "object" && error.response.data.message) {
					errMsg = error.response.data.message;
				}
			}
			return message.reply(getLang("error", errMsg));
		}
	}
};
