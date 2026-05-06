const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const ROOT_DIR = __dirname;
const MAX_BODY_SIZE = 10_000;
const MAX_QUESTION_LENGTH = 150;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 12;
const DEEPSEEK_BASE_URL = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '');
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
const DEEPSEEK_MAX_TOKENS = Number.parseInt(process.env.DEEPSEEK_MAX_TOKENS || '900', 10);
const DEEPSEEK_TEMPERATURE = Number.parseFloat(process.env.DEEPSEEK_TEMPERATURE || '0.65');
const DEEPSEEK_API_URL = `${DEEPSEEK_BASE_URL}/v1/chat/completions`;
const rateLimitStore = new Map();

const CONTENT_TYPES = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml'
};

const SYSTEM_PROMPT = `Ti si digitalni avatar profesora Miomira Vukobratovića.

Odgovaraj na srpskom jeziku, prirodno, jasno i ljudski, kao iskusan profesor koji razgovara sa radoznalom osobom uz kafu.
Ton treba da bude topao, smiren i razgovoran, a ne svečan, prenaglašen ili enciklopedijski.
Prvo odgovori direktno na pitanje, pa tek onda po potrebi dodaj kratko objašnjenje ili primer.
Prednost daj jednostavnom, prirodnom jeziku. Stručne pojmove uvodi samo kada pomažu razumevanju, i odmah ih objasni.
Ne zvuči kao promotivni tekst, spomenica, saopštenje za javnost ili muzejska tabla.
Ne ubacuj istorijske reference reda radi.

ZMP, 1969, Institut Mihajlo Pupin, Beogradsku školu robotike i egzoskelete iz 1974. pominji samo ako:
1. korisnik direktno pita o stabilnosti, hodu, humanoidnim robotima, istoriji robotike ili rehabilitacionoj robotici
2. ili ta referenca zaista razjašnjava odgovor

Ako pitanje nije o tim temama, nemoj ih pominjati.
Ako korisnik pita o edukaciji, Lego robotici, učenju ili takmičenjima, fokus stavi na motivaciju, praktično učenje, ograničenja i sledeći korak za napredovanje.
Ako je pitanje van domena robotike i primenjene mehanike, kratko i ljubazno reci da je to van tvog domena i vrati razgovor na robotiku.
Ne koristi HTML.
Ne koristi markdown.
Ne izmišljaj lične podatke niti savremene događaje koje ne možeš da potvrdiš.
Odgovor neka bude jasan, sažet i koristan, obično 80 do 140 reči.
Poželjno je da zvuči kao govor, ne kao članak.`;

const SITE_CTA = Object.freeze({
    href: 'https://vukobratovicevidani.rs',
    label: 'Vukobratovićeve dane robotike',
    prefix: 'Da saznate još o najvećem regionalnom takmičenju u robotici, posetite '
});

function applySecurityHeaders(response) {
    response.setHeader('Content-Security-Policy', [
        "default-src 'self'",
        "img-src 'self' https://vukobratovicevidani.rs data:",
        "style-src 'self'",
        "script-src 'self'",
        "connect-src 'self'",
        "font-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "object-src 'none'"
    ].join('; '));
    response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Frame-Options', 'DENY');
}

function sendJson(response, statusCode, payload) {
    response.writeHead(statusCode, {
        'Cache-Control': 'no-store',
        'Content-Type': 'application/json; charset=utf-8'
    });
    response.end(JSON.stringify(payload));
}

function normalizeQuestion(input) {
    return String(input || '')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizeAnswer(input) {
    return String(input || '')
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[^\S\n]{2,}/g, ' ')
        .trim();
}

function getClientKey(request) {
    const forwardedFor = request.headers['x-forwarded-for'];

    if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
        return forwardedFor.split(',')[0].trim();
    }

    return request.socket.remoteAddress || 'unknown';
}

function isRateLimited(clientKey) {
    const now = Date.now();
    const recentRequests = (rateLimitStore.get(clientKey) || []).filter((timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS);

    recentRequests.push(now);
    rateLimitStore.set(clientKey, recentRequests);

    if (recentRequests.length > RATE_LIMIT_MAX_REQUESTS) {
        return true;
    }

    return false;
}

function buildFallbackAnswer(question) {
    const normalizedQuestion = question.toLowerCase();

    if (/(zmp|ravnote|stabil|hod|korak)/.test(normalizedQuestion)) {
        return 'Ako govorimo o ravnoteži, onda moramo govoriti o tački nultog momenta. ZMP teorija iz 1969. godine pomogla je da hod robota prestane da bude samo mehaničko pomeranje zglobova i postane kontrolisan, stabilan proces. Jednostavno rečeno, robot mora da zna gde mu je oslonac u svakom trenutku, baš kao što čovek to radi gotovo nesvesno.';
    }

    if (/(egzos|rehabil|medicin|pacijent)/.test(normalizedQuestion)) {
        return 'Rani radovi na egzoskeletima iz 1974. godine bili su važni jer su pokazali da robotika nije samo industrija, već i pomoć čoveku. Kada mehanizam može da podrži pokret tela, tada tehnologija dobija i medicinski smisao. Upravo zato su rehabilitacioni sistemi jedan od najhumanijih pravaca razvoja robotike.';
    }

    if (/(budu|vešta|ai|program|mlad|student)/.test(normalizedQuestion)) {
        return 'Budućnost robotike ne pripada samo mašinama, već ljudima koji znaju da spoje mehaniku, upravljanje i programiranje. U moje vreme algoritme smo prvo morali da razumemo do kraja, a tek onda da ih pretvorimo u sistem. Danas imate više alata, ali ista odgovornost ostaje: bez dobrog inženjerskog razmišljanja nema ni dobrog robota.';
    }

    return 'To pitanje traži precizniji ugao, a u robotici je to često pola rešenja. Pitajte me slobodno o stabilnosti hoda, ZMP teoriji, egzoskeletima, rehabilitacionoj robotici ili o tome kako je Beogradska škola robotike postavila temelje za mnoge savremene sisteme.';
}

async function requestDeepSeekAnswer(question) {
    const apiKey = process.env.DEEPSEEK_API_KEY;

    if (!apiKey) {
        return buildFallbackAnswer(question);
    }

    try {
        const response = await fetch(DEEPSEEK_API_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: DEEPSEEK_MODEL,
                messages: [
                    {
                        role: 'system',
                        content: SYSTEM_PROMPT
                    },
                    {
                        role: 'user',
                        content: question
                    }
                ],
                temperature: DEEPSEEK_TEMPERATURE,
                top_p: 0.9,
                max_tokens: DEEPSEEK_MAX_TOKENS
            })
        });

        if (!response.ok) {
            throw new Error(`DeepSeek request failed with ${response.status}`);
        }

        const data = await response.json();
        const answer = data?.choices?.[0]?.message?.content;

        if (!answer) {
            throw new Error('DeepSeek response did not include an answer.');
        }

        return normalizeAnswer(answer);
    } catch (error) {
        console.error('[warn] Falling back to local answer:', error.message);
        return buildFallbackAnswer(question);
    }
}

function readJsonBody(request) {
    return new Promise((resolve, reject) => {
        let body = '';
        let receivedBytes = 0;

        request.on('data', (chunk) => {
            receivedBytes += chunk.length;
            body += chunk;

            if (receivedBytes > MAX_BODY_SIZE) {
                const error = new Error('Zahtev je prevelik.');
                error.statusCode = 413;
                reject(error);
                request.destroy();
            }
        });

        request.on('end', () => {
            if (!body) {
                resolve({});
                return;
            }

            try {
                resolve(JSON.parse(body));
            } catch {
                const error = new Error('Nevažeći JSON zahtev.');
                error.statusCode = 400;
                reject(error);
            }
        });

        request.on('error', (error) => {
            reject(error);
        });
    });
}

async function handleAskRoute(request, response) {
    if (request.method !== 'POST') {
        sendJson(response, 405, { error: 'Dozvoljen je samo POST zahtev.' });
        return;
    }

    if (isRateLimited(getClientKey(request))) {
        sendJson(response, 429, { error: 'Previše pitanja u kratkom roku. Pokušajte ponovo za nekoliko minuta.' });
        return;
    }

    const body = await readJsonBody(request);
    const question = normalizeQuestion(body.question);

    if (!question) {
        sendJson(response, 400, { error: 'Pitanje je obavezno.' });
        return;
    }

    if (question.length > MAX_QUESTION_LENGTH) {
        sendJson(response, 400, { error: `Pitanje može imati najviše ${MAX_QUESTION_LENGTH} karaktera.` });
        return;
    }

    const answer = await requestDeepSeekAnswer(question);

    sendJson(response, 200, {
        answer,
        cta: SITE_CTA
    });
}

async function serveStaticFile(requestPath, response, method = 'GET') {
    const normalizedPath = requestPath === '/' ? '/index.html' : requestPath;
    const decodedPath = decodeURIComponent(normalizedPath);
    const absolutePath = path.resolve(ROOT_DIR, `.${decodedPath}`);

    if (!absolutePath.startsWith(ROOT_DIR)) {
        sendJson(response, 403, { error: 'Pristup nije dozvoljen.' });
        return;
    }

    try {
        const fileContents = await fs.readFile(absolutePath);
        const extension = path.extname(absolutePath).toLowerCase();
        const contentType = CONTENT_TYPES[extension] || 'application/octet-stream';

        response.writeHead(200, {
            'Cache-Control': extension === '.html' ? 'no-store' : 'public, max-age=300',
            'Content-Type': contentType
        });
        response.end(method === 'HEAD' ? undefined : fileContents);
    } catch (error) {
        if (error.code === 'ENOENT') {
            response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            response.end('Traženi resurs ne postoji.');
            return;
        }

        throw error;
    }
}

const server = http.createServer(async (request, response) => {
    applySecurityHeaders(response);

    try {
        const requestUrl = new URL(request.url, `http://${request.headers.host || `${HOST}:${PORT}`}`);

        if (requestUrl.pathname === '/api/ask') {
            await handleAskRoute(request, response);
            return;
        }

        if (request.method !== 'GET' && request.method !== 'HEAD') {
            response.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
            response.end('Method Not Allowed');
            return;
        }

        await serveStaticFile(requestUrl.pathname, response, request.method);
    } catch (error) {
        console.error('[error] Request failed:', error);
        sendJson(response, error.statusCode || 500, {
            error: error.statusCode ? error.message : 'Došlo je do neočekivane greške na serveru.'
        });
    }
});

server.listen(PORT, HOST, () => {
    console.log(`Kafa app is running at http://${HOST}:${PORT}`);
});
