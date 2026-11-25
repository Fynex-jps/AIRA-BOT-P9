const axios = require("axios");
const FormData = require("form-data");
const path = require("path");

const CATBOX_API = "https://catbox.moe/user/api.php";
const LITTER_API = "https://litterbox.catbox.moe/resources/internals/api.php";

const CATBOX_USERHASH = process.env.CATBOX_USERHASH || "";
const MAX_FILES = 10;
const MAX_SIZE = 25 * 1024 * 1024; // 25 MB per file
const TIMEOUT = 120000;

const TEMP_TIMES = ["1h", "12h", "24h", "72h"];

const EXT_BY_TYPE = {
    photo: ".jpg",
    animated_image: ".gif",
    video: ".mp4",
    audio: ".mp3",
    sticker: ".png"
};

module.exports = {
    config: {
        name: "catbox",
        version: "2.0.0",
        author: "Zynx",
        countDown: 10,
        role: 0,
        description: {
            en: "Upload files to Catbox or Litterbox and get direct links"
        },
        category: "media",
        guide: {
            en:
                "{pn} (reply to a file)\n" +
                "{pn} <url> [url2 ...]\n" +
                "{pn} 1h|12h|24h|72h (temporary upload)"
        }
    },

    onStart: async function ({ api, args, event, message }) {
        let tempTime = null;
        const list = [...args];

        if (list.length && TEMP_TIMES.includes(list[0].toLowerCase())) {
            tempTime = list.shift().toLowerCase();
        }

        const sources = [];

        // Collect URLs supplied in the command
        for (const item of list) {
            if (isLink(item)) {
                sources.push({
                    url: item.trim(),
                    name: nameFromUrl(item, sources.length)
                });
            }
        }

        // Collect replied attachments
        if (!sources.length) {
            const attachments =
                (event.messageReply && event.messageReply.attachments) || [];

            attachments.forEach((att, i) => {
                if (att && att.url) {
                    sources.push({
                        url: att.url,
                        name: guessName(att, i)
                    });
                }
            });
        }

        if (!sources.length) {
            return message.reply(
                "❌ No file found.\n\n" +
                "Reply to a file or send a direct URL.\n" +
                "Usage:\n" +
                "/catbox\n" +
                "/catbox <url>\n" +
                "/catbox 1h"
            );
        }

        const picked = sources.slice(0, MAX_FILES);
        const skipped = sources.length - picked.length;

        const waiting = await message.reply(
            `⏳ Uploading ${picked.length} file(s)` +
            (tempTime ? ` (${tempTime} temporary)` : "") +
            "..."
        );

        const waitingID = waiting && waiting.messageID;
        const lines = [];
        let success = 0;

        for (let i = 0; i < picked.length; i++) {
            const source = picked[i];

            try {
                const link = await uploadOne(source, tempTime);

                success++;
                lines.push(
                    picked.length > 1
                        ? `${i + 1}. ✅ ${link}`
                        : `✅ ${link}`
                );
            } catch (error) {
                lines.push(
                    `${i + 1}. ❌ ${cleanError(error)}`
                );
            }
        }

        let result =
            `📦 CATBOX UPLOAD\n` +
            `━━━━━━━━━━━━━━\n` +
            `Success: ${success}/${picked.length}\n\n` +
            lines.join("\n");

        if (tempTime && success) {
            result +=
                `\n\n⏱️ Temporary links: ${tempTime}`;
        }

        if (skipped > 0) {
            result +=
                `\n\n⚠️ ${skipped} file(s) skipped. ` +
                `Maximum: ${MAX_FILES}.`;
        }

        result += "\n\n━━━━━━━━━━━━━━\nUploader: Zynx";

        if (waitingID) {
            try {
                await api.editMessage(result, waitingID);
                return;
            } catch (_) {}
        }

        return message.reply(result);
    }
};

// ================= HELPERS =================

function isLink(text) {
    if (typeof text !== "string") return false;

    try {
        const url = new URL(text.trim());
        return url.protocol === "http:" || url.protocol === "https:";
    } catch (_) {
        return false;
    }
}

function safeName(name) {
    return String(name || "file")
        .replace(/[^\w.-]/g, "_")
        .slice(0, 120);
}

function guessName(attachment, index) {
    let name = attachment.filename || "";

    if (!path.extname(name)) {
        let ext = "";

        try {
            ext = path.extname(
                new URL(attachment.url).pathname
            );
        } catch (_) {}

        if (!ext) {
            ext = EXT_BY_TYPE[attachment.type] || ".bin";
        }

        name = `${name || `file_${index}`}${ext}`;
    }

    return safeName(name);
}

function nameFromUrl(url, index) {
    let base = "";

    try {
        base = path.basename(new URL(url).pathname);
    } catch (_) {}

    if (!base || !path.extname(base)) {
        base = `file_${index}.bin`;
    }

    return safeName(base);
}

function cleanError(error) {
    const msg = String(
        error?.message || "Upload failed"
    );

    if (error.code === "ECONNABORTED") {
        return "Timeout";
    }

    if (error.response?.status) {
        return `HTTP ${error.response.status}`;
    }

    return msg.slice(0, 100);
}

function readResult(data) {
    const text = typeof data === "string"
        ? data.trim()
        : "";

    if (isLink(text)) return text;

    throw new Error(text || "Invalid server response");
}

// ================= URL VALIDATION =================

function validateUrl(url) {
    if (!isLink(url)) {
        throw new Error("Invalid URL");
    }

    const parsed = new URL(url);

    const host = parsed.hostname.toLowerCase();

    const blockedHosts = [
        "localhost",
        "127.0.0.1",
        "0.0.0.0",
        "::1",
        "169.254.169.254"
    ];

    if (
        blockedHosts.includes(host) ||
        host.endsWith(".localhost") ||
        host.endsWith(".local")
    ) {
        throw new Error("Restricted URL");
    }

    return url;
}

// ================= CATBOX UPLOAD =================

async function uploadByUrl(url) {
    validateUrl(url);

    const form = new FormData();

    form.append("reqtype", "urlupload");

    if (CATBOX_USERHASH) {
        form.append("userhash", CATBOX_USERHASH);
    }

    form.append("url", url);

    const res = await axios.post(CATBOX_API, form, {
        headers: form.getHeaders(),
        timeout: TIMEOUT,
        maxBodyLength: Infinity,
        maxContentLength: Infinity
    });

    return readResult(res.data);
}

// ================= FILE DOWNLOAD =================

async function downloadFile(url) {
    validateUrl(url);

    const res = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: TIMEOUT,
        maxContentLength: MAX_SIZE,
        maxBodyLength: MAX_SIZE,
        validateStatus: status => status >= 200 && status < 300
    });

    const buffer = Buffer.from(res.data);

    if (buffer.length > MAX_SIZE) {
        throw new Error("File exceeds 25 MB limit");
    }

    if (!buffer.length) {
        throw new Error("Empty file");
    }

    return buffer;
}

// ================= BUFFER UPLOAD =================

async function uploadBuffer(url, filename, tempTime) {
    const buffer = await downloadFile(url);

    const form = new FormData();

    form.append("reqtype", "fileupload");

    if (tempTime) {
        form.append("time", tempTime);
    } else if (CATBOX_USERHASH) {
        form.append("userhash", CATBOX_USERHASH);
    }

    form.append("fileToUpload", buffer, {
        filename: safeName(filename),
        knownLength: buffer.length
    });

    const res = await axios.post(
        tempTime ? LITTER_API : CATBOX_API,
        form,
        {
            headers: form.getHeaders(),
            timeout: TIMEOUT,
            maxBodyLength: Infinity,
            maxContentLength: Infinity
        }
    );

    return readResult(res.data);
}

// ================= MAIN UPLOAD =================

async function uploadOne(source, tempTime) {
    if (tempTime) {
        return uploadBuffer(
            source.url,
            source.name,
            tempTime
        );
    }

    try {
        return await uploadByUrl(source.url);
    } catch (_) {
        return await uploadBuffer(
            source.url,
            source.name,
            null
        );
    }
}
