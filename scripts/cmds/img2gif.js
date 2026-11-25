const axios = require("axios");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const ffmpeg = require("ffmpeg-static");

module.exports = {
	config: {
		name: "img2gif",
		aliases: ["gif", "motiongif"],
		version: "1.0.0",
		author: "Zynx",
		countDown: 15,
		role: 0,
		category: "media",
		description: {
			en: "Convert an image into a smooth animated GIF"
		},
		guide: {
			en: "Reply to an image with {pn} to create a motion GIF"
		}
	},

	onStart: async function ({ event, message }) {
		let imageUrl;

		if (event.messageReply?.attachments?.length) {
			const attachment = event.messageReply.attachments.find(
				a => a.type === "photo" || a.type === "image"
			);

			imageUrl = attachment?.url;
		}

		if (!imageUrl && event.attachments?.length) {
			const attachment = event.attachments.find(
				a => a.type === "photo" || a.type === "image"
			);

			imageUrl = attachment?.url;
		}

		if (!imageUrl)
			return message.reply("Reply to an image with img2gif.");

		await message.reaction("⏳", event.messageID);

		const tempDir = path.join(__dirname, "img2gif_temp");

		if (!fs.existsSync(tempDir))
			fs.mkdirSync(tempDir, { recursive: true });

		const id = `${Date.now()}_${event.senderID}`;
		const input = path.join(tempDir, `${id}.jpg`);
		const output = path.join(tempDir, `${id}.gif`);

		try {
			const response = await axios.get(imageUrl, {
				responseType: "arraybuffer",
				timeout: 20000
			});

			fs.writeFileSync(input, response.data);

			await new Promise((resolve, reject) => {
				execFile(ffmpeg, [
					"-y",
					"-i", input,
					"-vf",
					"fps=15,scale=480:-1:flags=lanczos,zoompan=z='min(zoom+0.0015,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=90:s=480x480",
					"-t", "6",
					"-loop", "0",
					output
				], (error) => {
					if (error) reject(error);
					else resolve();
				});
			});

			if (!fs.existsSync(output))
				throw new Error("GIF output was not created.");

			await message.reply({
				body: "╭─〔 ZYNX MOTION GIF 〕\n│ 🎞️ Image animation completed\n│ ✨ Smooth motion effect\n│ ⚙️ Generated with FFmpeg\n╰──────────────",
				attachment: fs.createReadStream(output)
			});

			await message.reaction("✅", event.messageID);
		}
		catch (err) {
			console.error("[img2gif]", err);
			await message.reply("❌ GIF generation failed: " + err.message);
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
