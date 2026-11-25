const axios = require("axios");

const API_LIST = [
	{
		name: "Neon Search",
		url: "https://lyric-search-neon.vercel.app/kshitiz"
	}
];

const http = axios.create({
	timeout: 15000,
	headers: {
		"User-Agent": "Mozilla/5.0"
	}
});

function cleanText(text) {
	return String(text || "")
		.replace(/[\r\n]+/g, " ")
		.trim();
}

async function searchAPI(query) {
	for (const api of API_LIST) {
		try {
			const response = await http.get(api.url, {
				params: {
					keyword: query
				}
			});

			const data = response.data;

			if (Array.isArray(data) && data.length)
				return data;

			if (Array.isArray(data?.data) && data.data.length)
				return data.data;

			if (Array.isArray(data?.results) && data.results.length)
				return data.results;

		} catch (error) {
			console.error(
				`[anisearch:${api.name}]`,
				error.message
			);
		}
	}

	return null;
}

function getVideoLink(video) {
	return (
		video.webVideoUrl ||
		video.videoPageUrl ||
		video.url ||
		video.shareUrl ||
		null
	);
}

module.exports = {
	config: {
		name: "anisearch",
		aliases: ["animeedit", "aedit"],
		version: "2.0.0",
		author: "Zynx",
		countDown: 3,
		role: 0,
		shortDescription: "Search anime edit videos",
		longDescription: "Search anime edit video results",
		category: "media",
		guide: {
			en: "{pn} [anime name]"
		}
	},

	onStart: async function ({ api, event, args }) {
		const query = args.join(" ").trim();

		if (!query) {
			return api.sendMessage(
				"╭━━━〔 ALO • ANIME SEARCH 〕━━━╮\n\n" +
				"⚠ Enter an anime name.\n\n" +
				"Example:\n" +
				"anisearch gojo edit\n\n" +
				"╰━━━〔 ZYNX 〕━━━╯",
				event.threadID,
				event.messageID
			);
		}

		try {
			api.setMessageReaction(
				"🔎",
				event.messageID,
				() => {},
				true
			);

			const searchQuery = `${query} anime edit`;

			const videos = await searchAPI(searchQuery);

			if (!videos || !videos.length) {
				api.setMessageReaction(
					"❌",
					event.messageID,
					() => {},
					true
				);

				return api.sendMessage(
					`╭━━〔 ALO • SEARCH 〕━━╮\n\n` +
					`❌ No results found\n` +
					`🔎 Query: ${query}\n\n` +
					`╰━━━━━━━━━━━━╯`,
					event.threadID,
					event.messageID
				);
			}

			const results = videos
				.slice(0, 10)
				.map((video, index) => ({
					index: index + 1,
					title: cleanText(
						video.title ||
						video.description ||
						query
					),
					author: cleanText(
						video.author ||
						video.username ||
						video.creator ||
						"Unknown"
					),
					link: getVideoLink(video)
				}));

			const valid = results.filter(
				video => video.link
			);

			if (!valid.length) {
				return api.sendMessage(
					"❌ Search results found, but no usable video page links were returned.",
					event.threadID,
					event.messageID
				);
			}

			const output = [
				"╭━━━〔 ALO • ANIME EDIT 〕━━━╮",
				"",
				" ◈ SEARCH : COMPLETED",
				` ◈ QUERY : ${query}`,
				` ◈ RESULTS : ${valid.length}`,
				"",
				"━━━━━━━━━━━━━━━━━━"
			];

			for (const item of valid) {
				output.push(
					`[${String(item.index).padStart(2, "0")}] ${item.title}`,
					`👤 ${item.author}`,
					`🔗 ${item.link}`,
					"━━━━━━━━━━━━━━━━━━"
				);
			}

			output.push(
				"",
				"╰━━━〔 ALO • ZYNX 〕━━━╯"
			);

			api.setMessageReaction(
				"✅",
				event.messageID,
				() => {},
				true
			);

			return api.sendMessage(
				output.join("\n"),
				event.threadID,
				event.messageID
			);

		} catch (error) {
			console.error("[anisearch]", error);

			api.setMessageReaction(
				"❌",
				event.messageID,
				() => {},
				true
			);

			return api.sendMessage(
				"╭━━〔 ALO • ERROR 〕━━╮\n\n" +
				"⚠ Search failed.\n" +
				"Try again later.\n\n" +
				"╰━━━━━━━━━━━━╯",
				event.threadID,
				event.messageID
			);
		}
	}
};
