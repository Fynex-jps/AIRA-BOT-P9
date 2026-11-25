
const { drive } = global.utils;
const { nickNameBot } = global.GoatBot.config;
const { createCanvas, loadImage } = require("canvas");
const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");

module.exports = {
	config: {
		name: "welcome",
		version: "9.0",
		author: "Zynx",
		category: "events"
	},

	langs: {
		en: {
			defaultWelcomeMessage:
				"✦ 𝗪𝗘𝗟𝗖𝗢𝗠𝗘 ✦\n\n" +
				"Welcome {userName} to {threadName}!\n" +
				"You're our {memberCount} member.\n\n" +
				"Added by: {inviterName}\n" +
				"Enjoy your stay and have fun! ✨",

			botAddedMessage:
				"━━━━━━━━━━━━━━━━━━\n" +
				"🤖 Thanks for adding me!\n\n" +
				"⚙️ Prefix: /\n" +
				"📜 Type /help to see commands\n\n" +
				"✦ Powered by Zynx\n" +
				"━━━━━━━━━━━━━━━━━━"
		}
	},

	onStart: async ({ threadsData, message, event, api, usersData, getLang }) => {
		if (event.logMessageType !== "log:subscribe") return;

		const { threadID } = event;
		const threadData = await threadsData.get(threadID);

		if (!threadData.settings.sendWelcomeMessage) return;

		const addedMembers = event.logMessageData.addedParticipants || [];
		const threadName = threadData.threadName || "Our Group";
		const prefix = global.utils.getPrefix(threadID);
		const inviterID = event.author;
		const botID = api.getCurrentUserID();

		for (const user of addedMembers) {
			const userID = user.userFbId;

			if (userID == botID) {
				if (nickNameBot)
					await api.changeNickname(nickNameBot, threadID, botID);

				return message.send(getLang("botAddedMessage", prefix));
			}

			const userName = user.fullName || "New Member";
			const inviterName = await usersData.getName(inviterID);
			const memberCount = event.participantIDs.length;

			let { welcomeMessage = getLang("defaultWelcomeMessage") } = threadData.data;

			welcomeMessage = welcomeMessage
				.replace(/\{userName\}/g, userName)
				.replace(/\{userTag\}/g, userName)
				.replace(/\{threadName\}/g, threadName)
				.replace(/\{memberCount\}/g, memberCount)
				.replace(/\{inviterName\}/g, inviterName || "Unknown");

			let welcomeImagePath = null;

			try {
				welcomeImagePath = await createWelcomeCard({
					userName,
					threadName,
					memberCount,
					inviterName,
					newUserID: userID,
					inviterID,
					threadID,
					api
				});
			} catch (err) {
				console.error("[WELCOME] Image error:", err);
			}

			const form = {
				body: welcomeMessage,
				mentions: [{ tag: userName, id: userID }]
			};

			if (welcomeImagePath && fs.existsSync(welcomeImagePath)) {
				form.attachment = fs.createReadStream(welcomeImagePath);
			}
			else if (threadData.data.welcomeAttachment) {
				const attachments = threadData.data.welcomeAttachment
					.map(f => drive.getFile(f, "stream"));

				form.attachment = (await Promise.allSettled(attachments))
					.filter(({ status }) => status === "fulfilled")
					.map(({ value }) => value);
			}

			message.send(form);

			if (welcomeImagePath && fs.existsSync(welcomeImagePath)) {
				setTimeout(() => {
					try {
						fs.unlinkSync(welcomeImagePath);
					} catch {}
				}, 10000);
			}
		}
	}
};

// ================================================
// ZYNX WELCOME CARD ENGINE
// ================================================

async function downloadImage(url) {
	try {
		const res = await axios({
			method: "GET",
			url,
			responseType: "arraybuffer",
			timeout: 10000
		});

		return Buffer.from(res.data);
	} catch {
		return null;
	}
}

async function getProfile(uid, api) {
	try {
		const info = await api.getUserInfo([uid]);
		const src = info[uid]?.thumbSrc;

		if (src) {
			const buf = await downloadImage(src);
			if (buf) return await loadImage(buf);
		}
	} catch {}

	return null;
}

async function getGroupImage(threadID, api) {
	try {
		const info = await api.getThreadInfo(threadID);

		if (info.imageSrc) {
			const buf = await downloadImage(info.imageSrc);
			if (buf) return await loadImage(buf);
		}
	} catch {}

	return null;
}

function roundRect(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.lineTo(x + w - r, y);
	ctx.quadraticCurveTo(x + w, y, x + w, y + r);
	ctx.lineTo(x + w, y + h - r);
	ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
	ctx.lineTo(x + r, y + h);
	ctx.quadraticCurveTo(x, y + h, x, y + h - r);
	ctx.lineTo(x, y + r);
	ctx.quadraticCurveTo(x, y, x + r, y);
	ctx.closePath();
}

function drawCircleAvatar(ctx, img, cx, cy, r) {
	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.clip();
	ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
	ctx.restore();
}

function fitText(ctx, text, maxWidth, maxSize = 32, minSize = 14) {
	let size = maxSize;
	let value = String(text || "Unknown");

	ctx.font = `bold ${size}px Arial`;

	while (ctx.measureText(value).width > maxWidth && size > minSize) {
		size--;
		ctx.font = `bold ${size}px Arial`;
	}

	while (ctx.measureText(value + "…").width > maxWidth && value.length > 2) {
		value = value.slice(0, -1);
	}

	if (ctx.measureText(value).width > maxWidth) value += "…";

	return { text: value, size };
}

function ordinal(n) {
	const s = ["th", "st", "nd", "rd"];
	const v = n % 100;
	return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

async function createWelcomeCard({
	userName,
	threadName,
	memberCount,
	inviterName,
	newUserID,
	inviterID,
	threadID,
	api
}) {
	const W = 1200;
	const H = 630;

	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");

	const [userImg, inviterImg, groupImg] = await Promise.all([
		getProfile(newUserID, api),
		getProfile(inviterID, api),
		getGroupImage(threadID, api)
	]);

	// Background
	const bg = ctx.createLinearGradient(0, 0, W, H);
	bg.addColorStop(0, "#080a12");
	bg.addColorStop(0.5, "#11142a");
	bg.addColorStop(1, "#080812");

	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, W, H);

	// Blue ambient glow
	const glow1 = ctx.createRadialGradient(900, 170, 10, 900, 170, 450);
	glow1.addColorStop(0, "rgba(82,100,255,0.23)");
	glow1.addColorStop(1, "rgba(82,100,255,0)");

	ctx.fillStyle = glow1;
	ctx.fillRect(0, 0, W, H);

	// Violet glow
	const glow2 = ctx.createRadialGradient(180, 550, 10, 180, 550, 350);
	glow2.addColorStop(0, "rgba(155,60,255,0.15)");
	glow2.addColorStop(1, "rgba(155,60,255,0)");

	ctx.fillStyle = glow2;
	ctx.fillRect(0, 0, W, H);

	// Background grid
	ctx.strokeStyle = "rgba(255,255,255,0.025)";
	ctx.lineWidth = 1;

	for (let x = 0; x < W; x += 40) {
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.lineTo(x, H);
		ctx.stroke();
	}

	for (let y = 0; y < H; y += 40) {
		ctx.beginPath();
		ctx.moveTo(0, y);
		ctx.lineTo(W, y);
		ctx.stroke();
	}

	// Main frame
	ctx.save();
	ctx.shadowColor = "#596bff";
	ctx.shadowBlur = 25;
	ctx.strokeStyle = "rgba(105,125,255,0.45)";
	ctx.lineWidth = 2;
	roundRect(ctx, 14, 14, W - 28, H - 28, 24);
	ctx.stroke();
	ctx.restore();

	// Header
	ctx.fillStyle = "#9baaff";
	ctx.font = "bold 18px Arial";
	ctx.fillText("ZYNX COMMUNITY", 60, 65);

	ctx.fillStyle = "#ffffff";
	ctx.font = "bold 48px Arial";
	ctx.fillText("NEW MEMBER", 60, 125);

	ctx.fillStyle = "#8494ff";
	ctx.font = "bold 36px Arial";
	ctx.fillText("JOINED THE GROUP", 60, 175);

	// Avatar section
	const cx = 270;
	const cy = 335;
	const radius = 125;

	// Avatar ring
	ctx.save();
	ctx.shadowColor = "#6d7dff";
	ctx.shadowBlur = 35;
	ctx.strokeStyle = "#8595ff";
	ctx.lineWidth = 5;
	ctx.beginPath();
	ctx.arc(cx, cy, radius + 10, 0, Math.PI * 2);
	ctx.stroke();
	ctx.restore();

	ctx.strokeStyle = "rgba(255,255,255,0.15)";
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.arc(cx, cy, radius + 22, 0, Math.PI * 2);
	ctx.stroke();

	// Avatar
	if (userImg) {
		drawCircleAvatar(ctx, userImg, cx, cy, radius);
	} else {
		ctx.fillStyle = "#171b35";
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.fill();
	}

	// User name
	ctx.textAlign = "center";

	const u = fitText(ctx, userName, 420, 34, 16);
	ctx.font = `bold ${u.size}px Arial`;
	ctx.fillStyle = "#ffffff";
	ctx.shadowColor = "rgba(100,120,255,0.5)";
	ctx.shadowBlur = 10;
	ctx.fillText(u.text, cx, 500);

	ctx.shadowBlur = 0;

	// Member badge
	const badge = `✦ ${ordinal(memberCount)} MEMBER ✦`;
	const bx = 130;
	const by = 525;
	const bw = 280;
	const bh = 44;

	ctx.fillStyle = "rgba(100,120,255,0.12)";
	roundRect(ctx, bx, by, bw, bh, 15);
	ctx.fill();

	ctx.strokeStyle = "rgba(125,145,255,0.6)";
	ctx.lineWidth = 1.5;
	roundRect(ctx, bx, by, bw, bh, 15);
	ctx.stroke();

	ctx.fillStyle = "#aab8ff";
	ctx.font = "bold 17px Arial";
	ctx.fillText(badge, bx + bw / 2, by + 27);

	// Right panel
	const rx = 550;
	const panelY = 205;
	const panelW = 590;
	const panelH = 345;

	ctx.fillStyle = "rgba(255,255,255,0.035)";
	roundRect(ctx, rx, panelY, panelW, panelH, 22);
	ctx.fill();

	ctx.strokeStyle = "rgba(255,255,255,0.09)";
	ctx.lineWidth = 1.5;
	roundRect(ctx, rx, panelY, panelW, panelH, 22);
	ctx.stroke();

	// Group label
	ctx.textAlign = "left";
	ctx.fillStyle = "#8e9eff";
	ctx.font = "bold 16px Arial";
	ctx.fillText("GROUP INFORMATION", rx + 30, 245);

	// Group avatar
	const gx = rx + 30;
	const gy = 270;
	const gs = 100;

	if (groupImg) {
		ctx.save();
		roundRect(ctx, gx, gy, gs, gs, 18);
		ctx.clip();
		ctx.drawImage(groupImg, gx, gy, gs, gs);
		ctx.restore();
	} else {
		ctx.fillStyle = "#1a2040";
		roundRect(ctx, gx, gy, gs, gs, 18);
		ctx.fill();
	}

	// Group name
	const g = fitText(ctx, threadName, 390, 32, 16);
	ctx.font = `bold ${g.size}px Arial`;
	ctx.fillStyle = "#ffffff";
	ctx.fillText(g.text, gx + gs + 22, gy + 55);

	// Divider
	ctx.strokeStyle = "rgba(255,255,255,0.12)";
	ctx.beginPath();
	ctx.moveTo(rx + 30, 405);
	ctx.lineTo(rx + panelW - 30, 405);
	ctx.stroke();

	// Inviter label
	ctx.fillStyle = "#b7a0ff";
	ctx.font = "bold 16px Arial";
	ctx.fillText("INVITED BY", rx + 30, 445);

	// Inviter avatar
	const ix = rx + 30;
	const iy = 465;
	const ir = 38;

	if (inviterImg) {
		drawCircleAvatar(ctx, inviterImg, ix + ir, iy + ir, ir);
	} else {
		ctx.fillStyle = "#1a2040";
		ctx.beginPath();
		ctx.arc(ix + ir, iy + ir, ir, 0, Math.PI * 2);
		ctx.fill();
	}

	// Inviter name
	const i = fitText(ctx, inviterName, 420, 30, 15);
	ctx.font = `bold ${i.size}px Arial`;
	ctx.fillStyle = "#ffffff";
	ctx.fillText(i.text, ix + 100, iy + 47);

	// Footer
	ctx.textAlign = "right";
	ctx.font = "bold 15px Arial";
	ctx.fillStyle = "rgba(255,255,255,0.45)";
	ctx.fillText("POWERED BY ZYNX", W - 55, H - 40);

	// Save image
	const tempPath = path.join(
		__dirname,
		`temp_welcome_${Date.now()}.png`
	);

	await fs.writeFile(tempPath, canvas.toBuffer("image/png"));

	return tempPath;
}
