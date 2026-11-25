const PLATFORMS = [
	{ name: "Instagram", regex: /instagram\.com/i },
	{ name: "TikTok", regex: /tiktok\.com/i },
	{ name: "Facebook", regex: /facebook\.com|fb\.watch/i },
	{ name: "YouTube", regex: /youtube\.com|youtu\.be/i }
];

const processed = new Map();

function detectPlatform(url) {
	return PLATFORMS.find(p => p.regex.test(url));
}

function extractLinks(text) {
	const matches = text.match(/https?:\/\/[^\s]+/gi) || [];

	return [...new Set(
		matches.map(url => url.replace(/[.,!?]+$/, ""))
	)];
}

function cleanProcessed() {
	const now = Date.now();

	for (const [key, time] of processed) {
		if (now - time > 60000)
			processed.delete(key);
	}
}

function setReaction(api, emoji, messageID) {
	return new Promise(resolve => {
		api.setMessageReaction(
			emoji,
			messageID,
			() => resolve(),
			true
		);
	});
}

module.exports = {
	config: {
		name: "autolink",
		version: "5.0.0",
		author: "Zynx",
		countDown: 1,
		role: 0,
		shortDescription: "ALO link progress system",
		category: "media"
	},

	onStart: async function () {},

	onChat: async function ({ api, event }) {
		if (!event.body || !event.messageID)
			return;

		const links = extractLinks(event.body);

		const supported = links
			.map(url => ({
				url,
				platform: detectPlatform(url)
			}))
			.filter(item => item.platform);

		if (!supported.length)
			return;

		cleanProcessed();

		const unique = supported.filter(item => {
			const key = `${event.threadID}:${item.url}`;

			if (processed.has(key))
				return false;

			processed.set(key, Date.now());
			return true;
		}).slice(0, 3);

		if (!unique.length)
			return;

		const platform = unique[0].platform.name;

		try {
			await setReaction(api, "⏳", event.messageID);

			const progress = [
				"╭━━━〔 ALO • SYSTEM 〕━━━╮",
				"",
				" ◈ LINK DETECTED",
				" ◈ STATUS : PROCESSING",
				" ◈ PLATFORM : " + platform.toUpperCase(),
				" ◈ PROGRESS : ▰▰▱▱▱",
				"",
				"╰━━━〔 ZYNX 〕━━━╯"
			].join("\n");

			await api.sendMessage(
				progress,
				event.threadID,
				event.messageID
			);

			// Link processing placeholder.
			// Insert an authorized processing task here.

			await setReaction(api, "✅", event.messageID);

			const completed = [
				"╭━━━〔 ALO • COMPLETED 〕━━━╮",
				"",
				" ◈ STATUS : LINK READY",
				" ◈ PLATFORM : " + platform.toUpperCase(),
				" ◈ RESULT : ORIGINAL LINK",
				"",
				unique.map((item, i) =>
					`${i + 1}. ${item.url}`
				).join("\n\n"),
				"",
				"╰━━━〔 ALO • ZYNX 〕━━━╯"
			].join("\n");

			await api.sendMessage(
				completed,
				event.threadID,
				event.messageID
			);

		} catch (error) {
			console.error("[ALO]", error.message);

			try {
				await setReaction(api, "❌", event.messageID);

				await api.sendMessage(
					[
						"╭━━━〔 ALO • ERROR 〕━━━╮",
						"",
						" ◈ STATUS : FAILED",
						" ◈ REASON : PROCESS ERROR",
						"",
						"╰━━━〔 ZYNX 〕━━━╯"
					].join("\n"),
					event.threadID,
					event.messageID
				);
			} catch {}
		}
	}
};
