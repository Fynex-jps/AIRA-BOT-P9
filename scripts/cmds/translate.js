const axios = require("axios");
const defaultEmojiTranslate = "🌐";
const DEFAULT_LANG = "bn";

module.exports = {
	config: {
		name: "translate",
		aliases: ["trans"],
		version: "2.0",
		author: "NTKhang / Modified",
		countDown: 5,
		role: 0,
		description: {
			en: "Translate text into Bangla or another language"
		},
		category: "utility",
		guide: {
			en: "{pn} text: Translate into Bangla\n{pn} text -> en: Translate into English\nReply to any message with {pn}: Translate that message into Bangla\n{pn} -r on/off: Toggle reaction translation\n{pn} -r set: Set reaction emoji"
		}
	},

	langs: {
		en: {
			translateTo: "🌐 Translated from %1 to %2",
			invalidArgument: "❌ Please choose on or off",
			turnOnTransWhenReaction: `✅ Reaction translation enabled. React with "${defaultEmojiTranslate}" to translate messages.`,
			turnOffTransWhenReaction: "✅ Reaction translation disabled.",
			inputEmoji: "🌀 React to this message with the emoji you want to use for translation.",
			emojiSet: "✅ Translation emoji set to %1"
		}
	},

	onStart: async function ({
		message,
		event,
		args,
		threadsData,
		getLang,
		commandName
	}) {
		// Reaction settings
		if (["-r", "-react", "-reaction"].includes(args[0])) {
			if (args[1] === "set") {
				return message.reply(getLang("inputEmoji"), (err, info) =>
					global.GoatBot.onReaction.set(info.messageID, {
						type: "setEmoji",
						commandName,
						messageID: info.messageID,
						authorID: event.senderID
					})
				);
			}

			const isEnable =
				args[1] === "on" ? true :
				args[1] === "off" ? false : null;

			if (isEnable === null)
				return message.reply(getLang("invalidArgument"));

			await threadsData.set(
				event.threadID,
				isEnable,
				"data.translate.autoTranslateWhenReaction"
			);

			return message.reply(
				isEnable
					? getLang("turnOnTransWhenReaction")
					: getLang("turnOffTransWhenReaction")
			);
		}

		// Determine translation content
		let content = "";
		let targetLang = DEFAULT_LANG;

		const rawArgs = args.join(" ").trim();

		// Detect language suffix: -> en or => en
		const matchLang = rawArgs.match(/(?:->|=>)\s*([a-z]{2,3})$/i);

		if (matchLang) {
			targetLang = matchLang[1].toLowerCase();
		}

		const textWithoutLang = matchLang
			? rawArgs.replace(/(?:->|=>)\s*[a-z]{2,3}$/i, "").trim()
			: rawArgs;

		// Reply translation
		if (event.messageReply) {
			content = event.messageReply.body || "";

			// Optional target language while replying
			if (matchLang) {
				targetLang = matchLang[1].toLowerCase();
			}
		}
		// Direct text translation
		else {
			content = textWithoutLang;
		}

		if (!content.trim())
			return message.reply("❌ Please provide text or reply to a message.");

		return translateAndSendMessage(
			content,
			targetLang,
			message,
			getLang
		);
	},

	onChat: async ({ event, threadsData }) => {
		if (
			!await threadsData.get(
				event.threadID,
				"data.translate.autoTranslateWhenReaction"
			)
		)
			return;

		global.GoatBot.onReaction.set(event.messageID, {
			commandName: "translate",
			messageID: event.messageID,
			body: event.body,
			type: "translate"
		});
	},

	onReaction: async ({
		message,
		Reaction,
		event,
		threadsData,
		getLang
	}) => {
		switch (Reaction.type) {
			case "setEmoji": {
				if (event.userID != Reaction.authorID)
					return;

				const emoji = event.reaction;
				if (!emoji)
					return;

				await threadsData.set(
					event.threadID,
					emoji,
					"data.translate.emojiTranslate"
				);

				return message.reply(
					getLang("emojiSet", emoji),
					() => message.unsend(Reaction.messageID)
				);
			}

			case "translate": {
				const emojiTrans =
					await threadsData.get(
						event.threadID,
						"data.translate.emojiTranslate"
					) || defaultEmojiTranslate;

				if (event.reaction !== emojiTrans)
					return;

				const langCode =
					await threadsData.get(event.threadID, "data.lang")
					|| DEFAULT_LANG;

				const content = Reaction.body;

				Reaction.delete();

				return translateAndSendMessage(
					content,
					langCode,
					message,
					getLang
				);
			}
		}
	}
};

// Google Translate
async function translate(text, langCode) {
	const res = await axios.get(
		"https://translate.googleapis.com/translate_a/single",
		{
			params: {
				client: "gtx",
				sl: "auto",
				tl: langCode,
				dt: "t",
				q: text
			},
			timeout: 15000
		}
	);

	return {
		text: res.data[0]
			.map(item => item[0])
			.filter(Boolean)
			.join(""),
		lang: res.data[2]
	};
}

// Send translation
async function translateAndSendMessage(
	content,
	langCodeTrans,
	message,
	getLang
) {
	try {
		const result = await translate(
			content.trim(),
			langCodeTrans.trim()
		);

		return message.reply(
			`${result.text}\n\n${getLang(
				"translateTo",
				result.lang,
				langCodeTrans
			)}`
		);
	}
	catch (err) {
		console.error("Translate error:", err.message);
		return message.reply("❌ Translation failed. Please try again.");
	}
}
