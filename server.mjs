import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import { isIP } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const root = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(root, "site");
const data = path.resolve(process.env.DOH_DATA_DIR || path.join(root, "private-data"));
if (data === site || data.startsWith(site + path.sep)) {
    throw new Error("DOH_DATA_DIR must be outside the web root");
}
const state = path.join(data, "admin.json");
const derive = promisify(crypto.scrypt);
const cookieName = "doh_admin";
const sessionLife = 8 * 60 * 60;
const allowDevHttp = process.env.DOH_INSECURE_DEV === "1";
const hport = Number(process.env.PORT || 8767);
const trustedOrigins = (process.env.DOH_ORIGINS || "https://dijitaloyunhaklari.org,https://www.dijitaloyunhaklari.org").split(",");
if (allowDevHttp) trustedOrigins.push("http://localhost:" + hport, "http://127.0.0.1:" + hport);

async function readText(stream, limit) {
    const chunks = [];
    let total = 0;
    for await (const chunk of stream) {
        total += chunk.length;
        if (total > limit) throw new Error("Input too large");
        chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString("utf8");
}

if (process.argv[2] === "setup-admin") {
    if (fs.existsSync(state)) throw new Error("The first administrator already exists");
    const password = (await readText(process.stdin, 4096)).replace(/\r?\n$/, "");
    if (password.length < 12 || password.length > 128) {
        throw new Error("Use a password between 12 and 128 characters");
    }
    const salt = crypto.randomBytes(24);
    const hash = await derive(password, salt, 64);
    fs.mkdirSync(data, { recursive: true, mode: 0o700 });
    fs.writeFileSync(state, JSON.stringify({
        salt: salt.toString("hex"),
        hash: hash.toString("hex"),
    }), { flag: "wx", mode: 0o600 });
    console.log("Administrator configured.");
    process.exit(0);
}

const admin = fs.existsSync(state) ? JSON.parse(fs.readFileSync(state, "utf8")) : null;
const sessions = new Map();
const attempts = new Map();
let activeChecks = 0;

function cookie(token, maxAge) {
    return cookieName + "=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + maxAge
        + (allowDevHttp ? "" : "; Secure");
}

function reply(response, status, body, headers = {}) {
    response.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        ...headers,
    });
    response.end(JSON.stringify(body));
}

function sessionToken(request) {
    return (request.headers.cookie || "").split(";")
        .map(value => value.trim())
        .find(value => value.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
}

function cleanExpired(entries, now) {
    for (const [key, item] of entries) {
        if (item.expires <= now) entries.delete(key);
    }
}

async function auth(request, response, action) {
    const now = Date.now();
    cleanExpired(sessions, now);
    const token = sessionToken(request);
    if (action === "status" && request.method === "GET") {
        return reply(response, 200, { authenticated: sessions.has(token), configured: !!admin });
    }
    if (request.method !== "POST" || !trustedOrigins.includes(request.headers.origin)) {
        return reply(response, 403, { error: "İstek doğrulanamadı." });
    }
    if (action === "logout") {
        sessions.delete(token);
        return reply(response, 200, { success: true }, { "Set-Cookie": cookie("", 0) });
    }
    if (action !== "login") return reply(response, 404, { error: "Bulunamadı." });
    if (!admin) return reply(response, 503, { error: "İlk yönetici sunucu terminalinden oluşturulmalı." });

    cleanExpired(attempts, now);
    const forwardedIp = request.headers["x-real-ip"];
    const ip = process.env.DOH_TRUST_PROXY === "1" && typeof forwardedIp === "string"
        && isIP(forwardedIp) ? forwardedIp : request.socket.remoteAddress;
    const record = attempts.get(ip) ?? { used: 0, expires: now + 5 * 60_000 };
    if (record.used >= 8 || (!attempts.has(ip) && attempts.size >= 1000) || activeChecks >= 4) {
        return reply(response, 429, { error: "Çok fazla deneme. Biraz sonra tekrar deneyin." });
    }
    if (!String(request.headers["content-type"] || "").startsWith("application/json")) {
        return reply(response, 415, { error: "JSON bekleniyor." });
    }
    record.used++;
    attempts.set(ip, record);
    activeChecks++;
    try {
        const { password } = JSON.parse(await readText(request, 4096));
        if (typeof password !== "string" || password.length < 12 || password.length > 128) {
            return reply(response, 401, { error: "Parola doğrulanamadı." });
        }
        const candidate = await derive(password, Buffer.from(admin.salt, "hex"), 64);
        if (!crypto.timingSafeEqual(candidate, Buffer.from(admin.hash, "hex"))) {
            return reply(response, 401, { error: "Parola doğrulanamadı." });
        }
        if (sessions.size >= 500) {
            return reply(response, 429, { error: "Oturum sınırına ulaşıldı." });
        }
        attempts.delete(ip);
        sessions.delete(token);
        const session = crypto.randomBytes(32).toString("hex");
        sessions.set(session, { expires: now + sessionLife * 1000 });
        return reply(response, 200, { success: true }, { "Set-Cookie": cookie(session, sessionLife) });
    } catch {
        return reply(response, 400, { error: "Geçersiz istek." });
    } finally {
        activeChecks--;
    }
}

const mime = {
    ".html": "text/html; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".xml": "application/xml; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
};
http.createServer(async (request, response) => {
    try {
        const pathname = new URL(request.url, "http://localhost").pathname;
        if (pathname.startsWith("/api/admin/")) {
            await auth(request, response, pathname.slice("/api/admin/".length));
            return;
        }
        if (!allowDevHttp || request.method !== "GET") return reply(response, 404, {});
        const relative = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
        const file = path.resolve(site, "." + relative);
        const type = mime[path.extname(file)];
        if (!file.startsWith(site + path.sep) || !type || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
            return reply(response, 404, {});
        }
        response.writeHead(200, { "Content-Type": type, "X-Content-Type-Options": "nosniff" });
        fs.createReadStream(file).pipe(response);
    } catch {
        if (!response.headersSent) reply(response, 400, { error: "Geçersiz istek." });
        else response.destroy();
    }
}).listen(hport, "127.0.0.1", () => console.log("DOH server listening on local port " + hport));
