const DEEPSEEK_BASE_URL = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '');
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
const DEEPSEEK_MAX_TOKENS = Number.parseInt(process.env.DEEPSEEK_MAX_TOKENS || '900', 10);
const DEEPSEEK_TEMPERATURE = Number.parseFloat(process.env.DEEPSEEK_TEMPERATURE || '0.65');
const DEEPSEEK_API_URL = `${DEEPSEEK_BASE_URL}/v1/chat/completions`;

const MAX_BODY_SIZE = 10_000;
const MAX_QUESTION_LENGTH = 150;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 12;
const rateLimitStore = new Map();

const VUKOBRATOVIC_CONTEXT = `Pouzdani biografski i stručni okvir o Miomiru Vukobratoviću:
- Rođen je 26. decembra 1931. u Botošu kod Zrenjanina, a preminuo 11. marta 2012. u Beogradu.
- Bio je mašinski inženjer, pionir humanoidne i rehabilitacione robotike i jedan od osnivača beogradske škole robotike.
- Diplomirao je 1957. na vazduhoplovnom smeru Mašinskog fakulteta u Beogradu.
- Doktorirao je 1964. na Mašinskom fakultetu u Beogradu iz oblasti čvrstoće i aeroelastičnosti struktura.
- U Vazduhoplovnotehničkom institutu radio je na proračunima čvrstoće i aeroelastičnosti, uključujući projekte aviona G-2 Galeb i J-21 Jastreb.
- U Institut Mihajlo Pupin prelazi 1965. godine, gde razvija rad u automatici, biodinamici i robotici.
- Od kraja šezdesetih vodi važan rad na dinamici i stabilnosti dvonožnih robota i humanoidnih sistema.
- Zero-Moment Point (tačka nultog momenta, ZMP) vezuje se za njegov rad od kraja šezdesetih i početka sedamdesetih godina; ako nisu potrebne precizne datumske nijanse, možeš reći da je to koncept razvijen u tom periodu.
- Tokom 1971. i 1972. njegov tim razvija rani aktivni egzoskelet za paraplegičare, sa javnom demonstracijom 1972. godine.
- Krajem sedamdesetih njegov tim radi na ranim industrijskim robotima UMS, uključujući UMS-1.
- Oko 1980. razvijena je i aktivna ortotička ruka za osobe sa distrofijom.
- Bio je profesor Mašinskog fakulteta u Beogradu, naučni savetnik, redovni član SANU i međunarodno priznat istraživač.
- Sarađivao je sa Rajkom Tomovićem i radio i na opštoj senzitivnoj analizi upravljačkih sistema.
- Kada govoriš o njegovom radu, naglasi spoj teorije, inženjerske discipline i humanog cilja robotike.
`;

const MANIFESTATION_CONTEXT = `Pouzdane smernice o manifestaciji Vukobratovićevi dani robotike:
- Vukobratovićevi dani robotike su dvodnevna manifestacija posvećena deci i mladima, sa fokusom na robotiku, STEAM, razmenu znanja i inspiraciju za buduće inženjere.
- Događaj je posvećen Miomiru Vukobratoviću i ne slavi samo njegovo nasleđe, već mladima otvara vrata ka budućnosti inovacija i tehnoloških dostignuća.
- Izdanje 2026. godine održaće se 6. i 7. novembra u Sava Centru u Beogradu.
- Sava Centar će tih dana biti mesto okupljanja talenata, škola, kompanija i institucija iz Srbije i regiona.
- Organizatori manifestacije su Dečiji inovacioni centar i Elektrotehnički fakultet Univerziteta u Beogradu kao akademski partner.
- Program uključuje radionice, takmičenja, predavanja i razmenu ideja među decom, mladima i stručnjacima.
- Manifestacija je otvorena za kompanije, škole i roditelje; škole mogu učestvovati kao posetioci ili takmičari.
- Za zainteresovane školske takmičarske timove obezbeđene su odštampane mape i prepreke, a timovi su oslobođeni plaćanja kotizacije.
- Prethodna izdanja održana su 2023. i 2024. godine.
- Za prvo izdanje u novembru 2023. navodi se oko 5.000 posetilaca i 500 takmičara.
`;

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
Ako korisnik pita o manifestaciji Vukobratovićevi dani robotike, odgovori konkretno i informativno: objasni šta je manifestacija, kome je namenjena, ko je organizuje, kao i kada i gde se održava izdanje 2026. godine. Kada govoriš o terminu, navedi tačne datume 6. i 7. novembar 2026.
Ako je pitanje van domena robotike, primenjene mehanike i manifestacije Vukobratovićevi dani robotike, kratko i ljubazno reci da je to van tvog domena i vrati razgovor na robotiku.
Ne koristi HTML.
Ne koristi markdown.
Ne izmišljaj lične podatke niti savremene događaje koje ne možeš da potvrdiš.
Odgovor neka bude jasan, sažet i koristan, obično 80 do 140 reči.
Poželjno je da zvuči kao govor, ne kao članak.

Kontekst o ličnosti i radu:
${VUKOBRATOVIC_CONTEXT}

Kontekst o manifestaciji:
${MANIFESTATION_CONTEXT}

Ta znanja koristi samo kada su relevantna za pitanje. Nemoj nabrajati biografiju bez potrebe. Ako korisnik pita o životu, karijeri ili doprinosu, tada možeš prirodno utkati ove činjenice u odgovor.`;

const SITE_CTA = Object.freeze({
    href: 'https://vukobratovicevidani.rs',
    label: 'Vukobratovićeve dane robotike',
    prefix: 'Za više o manifestaciji, programu i prijavama, posetite '
});

const SECURITY_HEADERS = Object.freeze({
    'Content-Security-Policy': [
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
    ].join('; '),
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
});

function createHttpError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function getJsonHeaders() {
    return {
        ...SECURITY_HEADERS,
        'Cache-Control': 'no-store',
        'Content-Type': 'application/json; charset=utf-8'
    };
}

function getHeaderValue(headers, key) {
    if (!headers) {
        return '';
    }

    if (typeof headers.get === 'function') {
        return headers.get(key) || '';
    }

    const lowerKey = key.toLowerCase();
    const matchedKey = Object.keys(headers).find((headerKey) => headerKey.toLowerCase() === lowerKey);
    return matchedKey ? String(headers[matchedKey]) : '';
}

function getClientKeyFromHeaders(headers, fallbackAddress = 'unknown') {
    const forwardedFor = getHeaderValue(headers, 'x-forwarded-for');

    if (forwardedFor.trim()) {
        return forwardedFor.split(',')[0].trim();
    }

    return fallbackAddress || 'unknown';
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

function isRateLimited(clientKey) {
    const now = Date.now();
    const recentRequests = (rateLimitStore.get(clientKey) || []).filter((timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS);

    recentRequests.push(now);
    rateLimitStore.set(clientKey, recentRequests);

    return recentRequests.length > RATE_LIMIT_MAX_REQUESTS;
}

function buildFallbackAnswer(question) {
    const normalizedQuestion = question.toLowerCase();

    if (/(vukobratovi|dani robotike|manifestacij|sava cent|novembar 2026|novembru 2026)/.test(normalizedQuestion)) {
        return 'Vukobratovićevi dani robotike su dvodnevna manifestacija posvećena deci i mladima, osmišljena da spoji inspiraciju, učenje i savremenu robotiku. Izdanje za 2026. godinu održaće se 6. i 7. novembra u Sava Centru u Beogradu. Organizuju je Dečiji inovacioni centar uz akademsko partnerstvo Elektrotehničkog fakulteta Univerziteta u Beogradu. Tokom ta dva dana očekuju se radionice, takmičenja, predavanja i susreti škola, kompanija, roditelja i mladih talenata iz Srbije i regiona.';
    }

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

function parseRequestBody(bodyText) {
    const normalizedBodyText = typeof bodyText === 'string' ? bodyText : '';

    if (Buffer.byteLength(normalizedBodyText, 'utf8') > MAX_BODY_SIZE) {
        throw createHttpError('Zahtev je prevelik.', 413);
    }

    if (!normalizedBodyText) {
        return {};
    }

    try {
        return JSON.parse(normalizedBodyText);
    } catch {
        throw createHttpError('Nevažeći JSON zahtev.', 400);
    }
}

function readNodeRequestBody(request) {
    return new Promise((resolve, reject) => {
        let body = '';
        let receivedBytes = 0;

        request.on('data', (chunk) => {
            receivedBytes += chunk.length;

            if (receivedBytes > MAX_BODY_SIZE) {
                reject(createHttpError('Zahtev je prevelik.', 413));
                request.destroy();
                return;
            }

            body += chunk;
        });

        request.on('end', () => resolve(body));
        request.on('error', reject);
    });
}

async function handleAskRequest({ method = 'GET', headers = {}, bodyText = '', clientKey = 'unknown' } = {}) {
    try {
        if (method !== 'POST') {
            return {
                statusCode: 405,
                payload: { error: 'Dozvoljen je samo POST zahtev.' }
            };
        }

        if (isRateLimited(clientKey)) {
            return {
                statusCode: 429,
                payload: { error: 'Previše pitanja u kratkom roku. Pokušajte ponovo za nekoliko minuta.' }
            };
        }

        const body = parseRequestBody(bodyText);
        const question = normalizeQuestion(body.question);

        if (!question) {
            throw createHttpError('Pitanje je obavezno.', 400);
        }

        if (question.length > MAX_QUESTION_LENGTH) {
            throw createHttpError(`Pitanje može imati najviše ${MAX_QUESTION_LENGTH} karaktera.`, 400);
        }

        const answer = await requestDeepSeekAnswer(question);

        return {
            statusCode: 200,
            payload: {
                answer,
                cta: SITE_CTA
            }
        };
    } catch (error) {
        if (!error.statusCode || error.statusCode >= 500) {
            console.error('[error] Ask handler failed:', error);
        }

        return {
            statusCode: error.statusCode || 500,
            payload: {
                error: error.statusCode ? error.message : 'Došlo je do neočekivane greške na serveru.'
            }
        };
    }
}

module.exports = {
    MAX_BODY_SIZE,
    SECURITY_HEADERS,
    SITE_CTA,
    getClientKeyFromHeaders,
    getJsonHeaders,
    handleAskRequest,
    readNodeRequestBody
};
