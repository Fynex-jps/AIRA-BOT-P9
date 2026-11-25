
const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");

module.exports = {
	config: {
		name: "download",
		version: "2.1.0",
		author: "Zynx",
		countDown: 5,
		role: 0,
		description: "Download files from direct links",
		category: "media",
		guide: "{pn} <direct-link>"
	},

	onStart: async function ({ api, event, args }) {
		const { threadID, messageID } = event;
		const urlInput = args[0];

		if (!urlInput) {
			return api.sendMessage(
				"⚠️ Please provide a direct download URL.\n\n" +
				"Example:\n/download https://example.com/video.mp4",
				threadID,
				messageID
			);
		}

		let url;

		try {
			url = new URL(urlInput);

			if (!["http:", "https:"].includes(url.protocol))
				throw new Error("Invalid protocol");

			if (
				["localhost", "127.0.0.1", "::1"].includes(url.hostname) ||
				url.hostname.endsWith(".local")
			)
				throw new Error("Local URL blocked");
		}
		catch {
			return api.sendMessage(
				"❌ Invalid URL. Please provide a valid HTTP/HTTPS link.",
				threadID,
				messageID
			);
		}

		const supported = {
			".mp4": ["video/mp4"],
			".mp3": ["audio/mpeg", "audio/mp3"],
			".jpg": ["image/jpeg"],
			".jpeg": ["image/jpeg"],
			".png": ["image/png"],
			".gif": ["image/gif"],
			".webp": ["image/webp"],
			".pdf": ["application/pdf"],
			".txt": ["text/plain"],
			".zip": [
				"application/zip",
				"application/x-zip-compressed"
			],
			".docx": [
				"application/vnd.openxmlformats-officedocument.wordprocessingml.document"
			]
		};

		const ext = path.extname(url.pathname).toLowerCase();

		if (!supported[ext]) {
			return api.sendMessage(
				"❌ Unsupported file type!\n\n" +
				"Supported: MP4, MP3, JPG, JPEG, PNG, GIF, WEBP, PDF, TXT, ZIP, DOCX",
				threadID,
				messageID
			);
		}

		const maxSize = 25 * 1024 * 1024;
		const tempFile = path.join(
			os.tmpdir(),
			`zynx_${crypto.randomUUID()}${ext}`
		);

		let loadingMsg;
		let fileSaved = false;

		try {
			loadingMsg = await api.sendMessage(
				"⏳ Downloading • Please wait...",
				threadID
			);

			const response = await axios.get(url.href, {
				responseType: "arraybuffer",
				timeout: 45000,
				maxContentLength: maxSize,
				maxBodyLength: maxSize,
				validateStatus: status => status >= 200 && status < 300,
				headers: {
					"User-Agent": "ZynxDownloader/2.1"
				}
			});

			const data = Buffer.from(response.data);

			if (data.length > maxSize)
				throw new Error("File exceeds 25 MB");

			const contentType = (
				response.headers["content-type"] || ""
			).split(";")[0].trim().toLowerCase();

			if (
				contentType &&
				contentType !== "application/octet-stream" &&
				!supported[ext].includes(contentType)
			)
				throw new Error("Content type mismatch");

			if (!data.length)
				throw new Error("Empty file");

			fs.writeFileSync(tempFile, data);
			fileSaved = true;

			if (loadingMsg?.messageID) {
				try {
					await api.unsendMessage(loadingMsg.messageID);
				}
				catch {}
			}

			await new Promise((resolve, reject) => {
				api.sendMessage(
					{
						body:
							"✅ Download Complete!\n" +
							`📁 Type: ${ext}\n` +
							`📦 Size: ${(data.length / 1024 / 1024).toFixed(2)} MB\n` +
							"⚙️ Zynx Downloader",
						attachment: fs.createReadStream(tempFile)
					},
					threadID,
					err => err ? reject(err) : resolve(),
					messageID
				);
			});
		}
		catch (err) {
			console.error("[Zynx Download]", err.message);

			if (loadingMsg?.messageID) {
				try {
					await api.unsendMessage(loadingMsg.messageID);
				}
				catch {}
			}

			api.sendMessage(
				"❌ Download Failed!\n\n" +
				"• Invalid or non-direct link\n" +
				"• File exceeds 25 MB\n" +
				"• Unsupported file type\n" +
				"• Server timeout\n" +
				"• Network error",
				threadID,
				messageID
			);
		}
		finally {
			if (fileSaved && fs.existsSync(tempFile)) {
				try {
					fs.unlinkSync(tempFile);
				}
				catch (err) {
					console.error("[Zynx Cleanup]", err.message);
				}
			}
		}
	}
};
