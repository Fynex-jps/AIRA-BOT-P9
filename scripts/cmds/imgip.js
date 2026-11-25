const axios = require("axios");
const dns = require("dns").promises;
const { URL } = require("url");
const { loadImage } = require("canvas");

function extractImageUrl(event, args) {
  const replyAtts = event.messageReply?.attachments || [];
  const imgAtt = replyAtts.find(
    (att) =>
      att.type === "photo" ||
      att.type === "image" ||
      /\.(jpe?g|png|webp|gif|bmp)(\?|$)/i.test(att.url || "")
  );
  if (imgAtt?.url) {
    return imgAtt.url.trim();
  }

  const urlArg = args.find((a) => /^https?:\/\//i.test(a.trim()));
  if (urlArg) {
    return urlArg.trim();
  }

  return null;
}

async function resolveHostIps(hostname) {
  const ips = new Set();

  try {
    const v4List = await dns.resolve4(hostname);
    v4List.forEach((ip) => ips.add(ip));
  } catch {}

  try {
    const v6List = await dns.resolve6(hostname);
    v6List.forEach((ip) => ips.add(ip));
  } catch {}

  if (ips.size === 0) {
    const lookupRes = await dns.lookup(hostname, { all: true });
    for (const item of lookupRes) {
      if (item?.address) ips.add(item.address);
    }
  }

  return Array.from(ips);
}

// JPEG / PNG টেক্সট ও EXIF মেটাডাটা থেকে সাধারণ ট্যাগ স্ক্যান করা
function extractBasicMetadata(buf) {
  const notes = [];
  if (!Buffer.isBuffer(buf) || buf.length < 16) return notes;

  // JPEG EXIF / APP1 marker (0xFFE1)
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    const str = buf.toString("latin1", 0, Math.min(buf.length, 65536));
    if (str.includes("Exif\0\0")) {
      notes.push("JPEG EXIF block present");
    }
    const softMatch = str.match(/(Adobe|Photoshop|Lightroom|Canva|PicsArt|Remini|FFmpeg|Lavf)[A-Za-z0-9 ._-]*/i);
    if (softMatch) {
      notes.push(`Tool/Tag: ${softMatch[0].trim()}`);
    }
  }

  // PNG tEXt / iTXt chunks
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const str = buf.toString("latin1", 0, Math.min(buf.length, 65536));
    const kwMatch = str.match(/(Software|Creation Time|Author|Artist|Comment|Title)\0([^\0\r\n]{1,80})/i);
    if (kwMatch) {
      notes.push(`${kwMatch[1]}: ${kwMatch[2].trim()}`);
    }
  }

  return notes;
}

module.exports = {
  config: {
    name: "imgip",
    aliases: ["imageip", "imginfo", "imgmeta"],
    version: "1.0",
    author: "ZYNX",
    countDown: 4,
    role: 0,
    shortDescription: {
      en: "Inspect an image's host server IP address, dimensions, and metadata",
      bn: "ছবির হোস্ট সার্ভারের IP অ্যাড্রেস, রেজোলিউশন ও মেটাডাটা দেখায়"
    },
    longDescription: {
      en: "Resolves the IP address of the server hosting a replied image or image URL and checks basic dimensions and metadata",
      bn: "রিপ্লাই করা ছবি বা ইমেজ লিংকের হোস্ট সার্ভারের IP বের করে এবং সাইজ, ফরম্যাট ও মেটাডাটা তথ্য দেয়"
    },
    category: "utility",
    guide: {
      en:
        "Reply to an image with {pn} — check host IP & image info\n" +
        "{pn} <image_url> — check host IP & image info from a URL",
      bn:
        "ছবির মেসেজে রিপ্লাই দিয়ে {pn} লিখুন\n" +
        "{pn} <image_url> — ইমেজ লিংক দিয়ে হোস্ট IP ও তথ্য দেখুন"
    }
  },

  onStart: async function ({ event, args, message }) {
    const imgUrl = extractImageUrl(event, args);
    if (!imgUrl) {
      return message.reply(
        "Reply to an image message with `imgip`, or provide an image URL.\n" +
        "Example: imgip https://example.com/banner.png"
      );
    }

    try {
      const parsedUrl = new URL(imgUrl);
      const hostname = parsedUrl.hostname;

      const [ips, imgRes] = await Promise.all([
        resolveHostIps(hostname),
        axios.get(imgUrl, {
          responseType: "arraybuffer",
          timeout: 15000,
          maxContentLength: 25 * 1024 * 1024,
          headers: { "User-Agent": "Mozilla/5.0" }
        })
      ]);

      const buf = Buffer.from(imgRes.data);
      const sizeKB = (buf.length / 1024).toFixed(1);
      const sizeMB = (buf.length / (1024 * 1024)).toFixed(2);
      const contentType = imgRes.headers["content-type"] || "unknown";

      let dimText = "unknown";
      try {
        const img = await loadImage(buf);
        dimText = `${img.width}x${img.height} px`;
      } catch {}

      const metaNotes = extractBasicMetadata(buf);
      const ipLines = ips.length > 0 ? ips.map((ip) => `• ${ip}`).join("\n") : "• Not resolved";

      const sizeDisplay = buf.length >= 1024 * 1024 ? `${sizeMB} MB (${sizeKB} KB)` : `${sizeKB} KB`;

      return message.reply(
        `🖼️ 𝐈𝐌𝐀𝐆𝐄 𝐇𝐎𝐒𝐓 & 𝐌𝐄𝐓𝐀 𝐈𝐍𝐅𝐎\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🌐 Host   : ${hostname}\n` +
        `📡 Host IP:\n${ipLines}\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `📐 Size   : ${dimText}\n` +
        `📦 Weight : ${sizeDisplay}\n` +
        `📄 Type   : ${contentType}\n` +
        `🏷️ Meta   : ${metaNotes.length > 0 ? metaNotes.join(" | ") : "No embedded EXIF/tag found"}\n\n` +
        `ℹ️ Note: Static image files do not contain a user's live IP; shown IP is the image host/CDN server.`
      );
    } catch (err) {
      const reason = err?.message ? `: ${err.message}` : "";
      return message.reply(`Failed to inspect image host/metadata${reason}.`);
    }
  }
};
