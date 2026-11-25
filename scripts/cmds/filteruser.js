
function sleep(time) {
	return new Promise(resolve => setTimeout(resolve, time));
}

module.exports = {
	config: {
		name: "filteruser",
		version: "2.0.0",
		author: "Zynx",
		countDown: 10,
		role: 1,
		description: {
			en: "Preview and filter group members by message count or unavailable accounts"
		},
		category: "box chat",
		guide: {
			en: "{pn} <minimum messages>\n{pn} die"
		}
	},

	langs: {
		en: {
			needAdmin: "⚠️ The bot must be a group administrator.",
			invalid: "❌ Usage: filteruser <number> or filteruser die",
			empty: "✅ No eligible members found.",
			preview: "⚠️ Zynx FilterUser\n\nMode: %1\nCandidates: %2\n\n%3\n\nReact to this message to confirm removal.\nOnly the first 10 candidates will be processed.",
			cancel: "❌ No eligible candidates.",
			done: "✅ Filter completed\n\nRemoved: %1\nFailed: %2\n\n%3",
			unauthorized: "❌ Only the person who requested this operation can confirm.",
			expired: "❌ Confirmation expired or unavailable."
		}
	},

	onStart: async function ({
		api,
		args,
		threadsData,
		message,
		event,
		commandName,
		getLang
	}) {
		try {
			const threadID = event.threadID;
			const threadData = await threadsData.get(threadID);
			const botID = api.getCurrentUserID();

			if (!threadData.adminIDs.some(id => id == botID))
				return message.reply(getLang("needAdmin"));

			if (!args[0])
				return message.SyntaxError();

			let candidates = [];
			let mode = "";

			// MESSAGE COUNT FILTER
			if (!isNaN(args[0])) {
				const minimum = Number(args[0]);

				if (!Number.isInteger(minimum) || minimum < 0)
					return message.reply(getLang("invalid"));

				mode = `Less than ${minimum} messages`;

				candidates = (threadData.members || []).filter(member =>
					(Number(member.count) || 0) < minimum &&
					member.inGroup === true &&
					member.userID != botID &&
					!threadData.adminIDs.some(id => id == member.userID)
				);
			}

			// UNAVAILABLE ACCOUNT FILTER
			else if (args[0].toLowerCase() === "die") {
				mode = "Unavailable-account filter (unverified status)";

				const info = await api.getThreadInfo(threadID);
				const users = info.userInfo || [];

				candidates = users
					.filter(user =>
						user.type !== "User" &&
						!info.adminIDs.some(id => id == user.id) &&
						user.id != botID
					)
					.map(user => ({
						userID: user.id,
						name: user.name || user.id
					}));
			}
			else {
				return message.reply(getLang("invalid"));
			}

			if (!candidates.length)
				return message.reply(getLang("empty"));

			// Safety cap per confirmation
			const limited = candidates.slice(0, 10);

			const names = limited.map((member, i) =>
				`${i + 1}. ${member.name || member.userID}`
			).join("\n");

			const preview = await message.reply(
				getLang("preview", mode, candidates.length, names)
			);

			if (!preview?.messageID)
				return;

			global.GoatBot.onReaction.set(preview.messageID, {
				commandName,
				author: event.senderID,
				threadID,
				candidates: limited,
				mode
			});
		}
		catch (error) {
			console.error("[Zynx FilterUser]", error);
			message.reply("❌ Failed to create filter preview.");
		}
	},

	onReaction: async function ({
		api,
		Reaction,
		event,
		threadsData,
		message,
		getLang
	}) {
		try {
			if (event.userID != Reaction.author)
				return message.reply(getLang("unauthorized"));

			const threadID = Reaction.threadID;
			const threadData = await threadsData.get(threadID);
			const botID = api.getCurrentUserID();

			if (!threadData.adminIDs.some(id => id == botID))
				return message.reply(getLang("needAdmin"));

			const candidates = Reaction.candidates || [];

			if (!candidates.length)
				return message.reply(getLang("expired"));

			const success = [];
			const errors = [];

			for (const member of candidates) {
				// Recheck admins immediately before removal
				const freshInfo = await api.getThreadInfo(threadID);
				const admins = freshInfo.adminIDs || [];

				if (
					member.userID == botID ||
					admins.some(id => id == member.userID)
				) {
					errors.push(`${member.name}: protected`);
					continue;
				}

				try {
					await api.removeUserFromGroup(
						member.userID,
						threadID
					);
					success.push(member.name || member.userID);
				}
				catch (error) {
					errors.push(member.name || member.userID);
				}

				await sleep(1000);
			}

			return message.reply(
				getLang(
					"done",
					success.length,
					errors.length,
					errors.length
						? "Failed:\n" + errors.join("\n")
						: "All selected operations completed."
				)
			);
		}
		catch (error) {
			console.error("[Zynx FilterUser Reaction]", error);
			message.reply("❌ Removal operation failed.");
		}
	}
};
