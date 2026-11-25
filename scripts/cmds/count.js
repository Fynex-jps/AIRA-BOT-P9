module.exports = {
	config: {
		name: "count",
		version: "2.0.0",
		author: "Zynx",
		countDown: 5,
		role: 0,
		description: {
			en: "View message statistics of group members"
		},
		category: "box chat",
		guide: {
			en: "{pn}: View your message rank\n" +
				"{pn} @tag: View tagged member stats\n" +
				"{pn} all: View all member rankings\n" +
				"{pn} all 2: View ranking page 2"
		}
	},

	langs: {
		en: {
			title: "🏆 Group Message Rankings",
			end: "\n\n📌 Members not listed have 0 messages.",
			page: "\n\n📄 Page %1/%2",
			reply: "\n↩️ Reply with a page number to continue.",
			result: "🏅 %1 | Rank #%2 | %3 messages",
			yourResult: "🏆 Your Rank: #%1\n💬 Total Messages: %2",
			invalidPage: "❌ Invalid page number.",
			notFound: "❌ Member statistics not found.",
			noData: "📭 No message statistics available.",
			error: "❌ Something went wrong while retrieving statistics."
		}
	},

	onStart: async function ({
		args,
		threadsData,
		message,
		event,
		api,
		commandName,
		getLang
	}) {
		try {
			const { threadID, senderID } = event;
			const threadData = await threadsData.get(threadID);
			const members = threadData?.members || [];
			const groupInfo = await api.getThreadInfo(threadID);
			const participantIDs = groupInfo?.participantIDs || [];

			const hiddenChar = "️️️️️️️️️️️️️️️️️";

			let ranking = members
				.filter(user => participantIDs.includes(user.userID))
				.map(user => ({
					name: user.name?.includes(hiddenChar)
						? `UID: ${user.userID}`
						: (user.name || `UID: ${user.userID}`),
					count: Number(user.count) || 0,
					uid: user.userID
				}));

			ranking.sort((a, b) =>
				b.count - a.count ||
				a.name.localeCompare(b.name)
			);

			ranking.forEach((item, index) => {
				item.stt = index + 1;
			});

			// SELF
			if (!args[0]) {
				const user = ranking.find(item => item.uid == senderID);

				if (!user)
					return message.reply(getLang("notFound"));

				return message.reply(
					getLang("yourResult", user.stt, user.count)
				);
			}

			// TAGGED USERS
			if (event.mentions && Object.keys(event.mentions).length) {
				let output = "";

				for (const uid of Object.keys(event.mentions)) {
					const user = ranking.find(item => item.uid == uid);

					if (!user) {
						output += `\n❌ UID ${uid}: No statistics`;
						continue;
					}

					output += "\n" +
						getLang("result", user.name, user.stt, user.count);
				}

				return message.reply(output || getLang("notFound"));
			}

			// ALL MEMBERS
			if (args[0].toLowerCase() === "all") {
				const pageSize = 50;
				const totalPage = Math.max(
					1,
					Math.ceil(ranking.length / pageSize)
				);

				let page = parseInt(args[1]) || 1;

				if (page < 1 || page > totalPage)
					return message.reply(getLang("invalidPage"));

				const showPage = page => {
					const items = ranking.slice(
						(page - 1) * pageSize,
						page * pageSize
					);

					let output = getLang("title");

					for (const item of items) {
						if (item.count > 0) {
							output += `\n${item.stt}. ${item.name}: ${item.count}`;
						}
					}

					output += getLang("page", page, totalPage);
					output += getLang("reply");
					output += getLang("end");

					return output;
				};

				if (totalPage === 1)
					return message.reply(showPage(1));

				return message.reply(showPage(page), (err, info) => {
					if (err)
						return message.err(err);

					global.GoatBot.onReply.set(info.messageID, {
						commandName,
						author: senderID,
						ranking,
						pageSize,
						totalPage
					});
				});
			}

			return message.reply(
				"📊 Usage:\n" +
				"• count\n" +
				"• count @tag\n" +
				"• count all\n" +
				"• count all 2"
			);
		}
		catch (error) {
			console.error(error);
			return message.reply(getLang("error"));
		}
	},

	onReply: async function ({
		message,
		event,
		Reply,
		commandName,
		getLang
	}) {
		try {
			if (event.senderID != Reply.author)
				return;

			const page = parseInt(event.body);

			if (
				isNaN(page) ||
				page < 1 ||
				page > Reply.totalPage
			)
				return message.reply(getLang("invalidPage"));

			const { ranking, pageSize, totalPage } = Reply;

			const items = ranking.slice(
				(page - 1) * pageSize,
				page * pageSize
			);

			let output = getLang("title");

			for (const item of items) {
				if (item.count > 0)
					output += `\n${item.stt}. ${item.name}: ${item.count}`;
			}

			output += getLang("page", page, totalPage);
			output += getLang("reply");
			output += getLang("end");

			message.reply(output, (err, info) => {
				if (err)
					return message.err(err);

				message.unsend(Reply.messageID);

				global.GoatBot.onReply.set(info.messageID, {
					commandName,
					author: event.senderID,
					ranking,
					pageSize,
					totalPage
				});
			});
		}
		catch (error) {
			console.error(error);
			message.reply(getLang("error"));
		}
	},

	onChat: async function ({
		usersData,
		threadsData,
		event
	}) {
		try {
			const { senderID, threadID } = event;

			if (!senderID || !threadID)
				return;

			let members = await threadsData.get(threadID, "members");

			if (!Array.isArray(members))
				members = [];

			let member = members.find(
				user => user.userID == senderID
			);

			if (!member) {
				members.push({
					userID: senderID,
					name: await usersData.getName(senderID),
					nickname: null,
					inGroup: true,
					count: 1
				});
			}
			else {
				member.count = (Number(member.count) || 0) + 1;
				member.inGroup = true;
			}

			await threadsData.set(threadID, members, "members");
		}
		catch (error) {
			console.error("[Zynx Count] onChat:", error);
		}
	}
};
