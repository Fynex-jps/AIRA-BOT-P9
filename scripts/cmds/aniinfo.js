
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const os = require("os");

const API = "https://api.jikan.moe/v4/anime";

const client = axios.create({
	timeout: 12000,
	headers: {
		"User-Agent": "GoatBot-AnimeInfo/2.0"
	}
});

function truncate(text, max = 900) {
	if (!text) return "No synopsis available.";
	text = text.replace(/\r/g, "").trim();
	return text.length > max
		? text.slice(0, max).trim() + "..."
		: text;
}

function getYear(anime) {
	return (
		anime.year ||
		anime.aired?.prop?.from?.year ||
		anime.season ||
		"Unknown"
	);
}

function getStudios(anime) {
	return anime.studios?.length
		? anime.studios.map(s => s.name).join(", ")
		: "Unknown";
}

function getGenres(anime) {
	const genres = [
		...(anime.genres || []),
		...(anime.themes || [])
	];

	const names = [...new Set(genres.map(g => g.name))];

	return names.length ? names.join(", ") : "Unknown";
}

function getRating(anime) {
	return anime.rating || "Not rated";
}

function formatAnime(anime) {
	return [
		"╭━━━〔 ALO • ANIME DATABASE 〕━━━╮",
		"",
		"🎬 TITLE",
		anime.title_english || anime.title || "Unknown",
		"",
		"╭─〔 DETAILS 〕",
		`│ 🎭 Type : ${anime.type || "Unknown"}`,
		`│ 📺 Episodes : ${anime.episodes ?? "Unknown"}`,
		`│ ⭐ Score : ${anime.score ?? "N/A"}/10`,
		`│ 🏆 Rank : ${anime.rank ?? "N/A"}`,
		`│ 🔥 Popularity : ${anime.popularity ?? "N/A"}`,
		`│ 📡 Status : ${anime.status || "Unknown"}`,
		`│ 📅 Year : ${getYear(anime)}`,
		`│ 🗓 Season : ${anime.season || "Unknown"}`,
		`│ 🎞 Rating : ${getRating(anime)}`,
		`│ 🏢 Studio : ${getStudios(anime)}`,
		`│ 🎭 Genre : ${getGenres(anime)}`,
		"╰────────────────",
		"",
		"📝 SYNOPSIS",
		truncate(anime.synopsis, 900),
		"",
		"🔗 MAL",
		anime.url || "Unavailable",
		"",
		"╰━━━〔 ALO • ZYNX 〕━━━╯"
	].join("\n");
}

async function searchAnime(query) {
	const response = await client.get(API, {
		params: {
			q: query,
			limit: 1
		}
	});

	return response.data?.data?.[0] || null;
}

async function downloadImage(url, filePath) {
	if (!url) return false;

	const response = await client.get(url, {
		responseType: "stream",
		timeout: 12000
	});

	await new Promise((resolve, reject) => {
		const writer = fs.createWriteStream(filePath);

		response.data.pipe(writer);

		writer.on("finish", resolve);
		writer.on("error", reject);

		response.data.on("error", reject);
	});

	return fs.existsSync(filePath);
}

module.exports = {
	config: {
		name: "aniinfo",
		aliases: ["animeinfo", "a-info"],
		version: "2.0.0",
		author: "Zynx",
		countDown: 2,
		role: 0,
		description: "Anime information search",
		category: "anime",
		guide: {
			en: "{pn} [anime name]"
		}
	},

	onStart: async function ({ api, event, args }) {
		const query = args.join(" ").trim();

		if (!query) {
			return api.sendMessage(
				"╭━━〔 ALO • ANIME 〕━━╮\n\n" +
				"⚠ Anime name required.\n\n" +
				"Example: aniinfo Naruto\n" +
				"╰━━━━━━━━━━━━━━╯",
				event.threadID,
				event.messageID
			);
		}

		let anime;

		try {
			anime = await searchAnime(query);
		} catch (error) {
			console.error("[aniinfo API]", error.message);

			return api.sendMessage(
				"❌ Anime API unavailable.\n" +
				"Try again in a few seconds.",
				event.threadID,
				event.messageID
			);
		}

		if (!anime) {
			return api.sendMessage(
				"❌ No anime found for: " + query,
				event.threadID,
				event.messageID
			);
		}

		const msg = formatAnime(anime);

		const imageURL =
			anime.images?.jpg?.large_image_url ||
			anime.images?.jpg?.image_url ||
			anime.images?.webp?.image_url;

		if (!imageURL) {
			return api.sendMessage(
				msg,
				event.threadID,
				event.messageID
			);
		}

		const filePath = path.join(
			os.tmpdir(),
			`aniinfo_${Date.now()}_${Math.floor(Math.random() * 10000)}.jpg`
		);

		try {
			await downloadImage(imageURL, filePath);

			return api.sendMessage(
				{
					body: msg,
					attachment: fs.createReadStream(filePath)
				},
				event.threadID,
				() => fs.remove(filePath),
				event.messageID
			);
		} catch (error) {
			console.error("[aniinfo image]", error.message);

			await fs.remove(filePath).catch(() => {});

			return api.sendMessage(
				msg,
				event.threadID,
				event.messageID
			);
		}
	}
};
