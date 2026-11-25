const axios = require("axios");

const API_CONFIG =
    "https://raw.githubusercontent.com/shaonproject/Shaon/main/api.json";

const TIMEOUT = 60000;
const MAX_FILES = 10;

module.exports = {
    config: {
        name: "imgur",
        version: "2.0.0",
        author: "Zynx",
        role: 0,
        shortDescription: "Upload media to Imgur",
        longDescription:
            "Upload replied images, GIFs or videos and receive links.",
        category: "media",
        guide: "[reply to an image, GIF or video]",
        cooldowns: 10
    },

    onStart: async function ({ api, event }) {
        const reply = event.messageReply;
        const attachments = reply?.attachments || [];

        if (!attachments.length) {
            return api.sendMessage(
                "❌ Reply to an image, GIF or video first.",
                event.threadID,
                event.messageID
            );
        }

        const files = attachments
            .filter(item => item && item.url)
            .slice(0, MAX_FILES);

        if (!files.length) {
            return api.sendMessage(
                "❌ No valid attachments found.",
                event.threadID,
                event.messageID
            );
        }

        let apiBase;

        // Fetch API configuration
        try {
            const response = await axios.get(API_CONFIG, {
                timeout: 15000
            });

            apiBase = response.data?.imgur;

            if (
                typeof apiBase !== "string" ||
                !/^https?:\/\/\S+$/i.test(apiBase)
            ) {
                throw new Error("Invalid API configuration");
            }

            apiBase = apiBase.replace(/\/+$/, "");
        } catch (error) {
            return api.sendMessage(
                "❌ Failed to load Imgur API configuration.",
                event.threadID,
                event.messageID
            );
        }

        const status = await api.sendMessage(
            `⏳ Uploading ${files.length} file(s) to Imgur...`,
            event.threadID,
            event.messageID
        );

        const results = [];

        for (let i = 0; i < files.length; i++) {
            try {
                const uploadUrl =
                    `${apiBase}/imgur?link=` +
                    encodeURIComponent(files[i].url);

                const response = await axios.get(uploadUrl, {
                    timeout: TIMEOUT,
                    maxContentLength: 10 * 1024 * 1024,
                    validateStatus: s => s >= 200 && s < 300
                });

                const imageLink =
                    response.data?.uploaded?.image;

                if (
                    typeof imageLink !== "string" ||
                    !/^https?:\/\/\S+$/i.test(imageLink)
                ) {
                    throw new Error("Invalid upload response");
                }

                results.push(
                    files.length > 1
                        ? `${i + 1}. ✅ ${imageLink}`
                        : `✅ ${imageLink}`
                );
            } catch (error) {
                results.push(
                    `${i + 1}. ❌ ${getError(error)}`
                );
            }
        }

        const successful = results.filter(
            item => item.includes("✅")
        ).length;

        const output =
            `🖼️ IMGUR UPLOADER\n` +
            `━━━━━━━━━━━━━━\n` +
            `Success: ${successful}/${files.length}\n\n` +
            results.join("\n") +
            `\n\n━━━━━━━━━━━━━━\n` +
            `Uploader: Zynx`;

        try {
            if (status?.messageID) {
                await api.editMessage(
                    output,
                    status.messageID
                );
            } else {
                await api.sendMessage(
                    output,
                    event.threadID,
                    event.messageID
                );
            }
        } catch (_) {
            return api.sendMessage(
                output,
                event.threadID,
                event.messageID
            );
        }
    }
};

function getError(error) {
    if (error.code === "ECONNABORTED") {
        return "Timeout";
    }

    if (error.response?.status) {
        return `HTTP ${error.response.status}`;
    }

    return String(error.message || "Upload failed")
        .slice(0, 80);
}
