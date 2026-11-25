const axios = require("axios");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const ffmpeg = require("ffmpeg-static");

module.exports = {
	config: {
		name: "video2audio",
		aliases: ["v2a", "extractaudio"],
		version: "1.0.0",
		author: "Zynx",
		countDown: 15,
		role: 0,
		category: "media",
		description: {
			en: "Extract audio from a video and convert it to MP3"
		},
		guide: {
			en: "Reply to a video with {pn} to extract audio"
		}
	},

	onStart: async function ({ event, message }) {
		const replyAttachments = event.messageReply?.attachments || [];
		const directAttachments = event.attachments || [];

		const attachment = [...replyAttachments, ...directAttachments]
			.find(a => a.type === "video");

		if (!attachment || !attachment.url) {
			return message.reply(
				"╭─〔 VIDEO TO AUDIO 〕\n" +
				"│ Reply to a video with v2a\n" +
				"│ Output: MP3 audio\n" +
				"╰────────〔 ZYNX 〕"
			);
		}

		const videoUrl = attachment.url;

		await message.reaction("⏳", event.messageID);

		const tempDir = path.join(__dirname, "v2a_temp");

		if (!fs.existsSync(tempDir))
			fs.mkdirSync(tempDir, { recursive: true });

		const id = `${Date.now()}_${event.senderID}`;
		const input = path.join(tempDir, `${id}.mp4`);
		const output = path.join(tempDir, `${id}.mp3`);

		try {
			const response = await axios.get(videoUrl, {
				responseType: "stream",
				timeout: 60000
			});

			await new Promise((resolve, reject) => {
				const writer = fs.createWriteStream(input);
				response.data.pipe(writer);
				writer.on("finish", resolve);
				writer.on("error", reject);
				response.data.on("error", reject);
			});

			await new Promise((resolve, reject) => {
				execFile(ffmpeg, [
					"-y",
					"-i", input,
					"-vn",
					"-acodec", "libmp3lame",
					"-b:a", "192k",
					"-ar", "44100",
					output
				], (error) => {
					if (error) reject(error);
					else resolve();
				});
			});

			if (!fs.existsSync(output))
				throw new Error("MP3 file not created");

			await message.reply({
				body:
					"╭──〔 VIDEO → AUDIO 〕──╮\n" +
					"│ 🎵 Audio extracted\n" +
					"│ 🎧 Format: MP3\n" +
					"│ ⚙️ Quality: 192 kbps\n" +
					"│ 👑 Maker: Zynx\n" +
					"╰─────────────────",
				attachment: fs.createReadStream(output)
			});

			await message.reaction("✅", event.messageID);
		}
		catch (err) {
			console.error("[V2A Zynx]", err);

			await message.reply(
				"❌ Conversion failed: " +
				(err.message || "Unknown error")
			);

			await message.reaction("❌", event.messageID);
		}
		finally {
			for (const file of [input, output]) {
				try {
					if (fs.existsSync(file))
						fs.unlinkSync(file);
				}
				catch {}
			}
		}
	}
};
