const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {
    SECURITY_HEADERS,
    getClientKeyFromHeaders,
    getJsonHeaders,
    handleAskRequest,
    readNodeRequestBody
} = require('./app-core.cjs');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const STATIC_ROOT_DIR = path.join(__dirname, 'public');

const CONTENT_TYPES = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml'
};

function applySecurityHeaders(response) {
    Object.entries(SECURITY_HEADERS).forEach(([headerName, headerValue]) => {
        response.setHeader(headerName, headerValue);
    });
}

function sendJson(response, statusCode, payload) {
    response.writeHead(statusCode, getJsonHeaders());
    response.end(JSON.stringify(payload));
}

async function handleAskRoute(request, response) {
    const bodyText = await readNodeRequestBody(request);
    const clientKey = getClientKeyFromHeaders(request.headers, request.socket.remoteAddress || 'unknown');
    const { statusCode, payload } = await handleAskRequest({
        method: request.method,
        headers: request.headers,
        bodyText,
        clientKey
    });

    sendJson(response, statusCode, payload);
}

async function serveStaticFile(requestPath, response, method = 'GET') {
    const normalizedPath = requestPath === '/' ? '/index.html' : requestPath;
    const decodedPath = decodeURIComponent(normalizedPath);
    const absolutePath = path.resolve(STATIC_ROOT_DIR, `.${decodedPath}`);

    if (!absolutePath.startsWith(STATIC_ROOT_DIR)) {
        sendJson(response, 403, { error: 'Pristup nije dozvoljen.' });
        return;
    }

    try {
        const fileContents = await fs.readFile(absolutePath);
        const extension = path.extname(absolutePath).toLowerCase();
        const contentType = CONTENT_TYPES[extension] || 'application/octet-stream';

        response.writeHead(200, {
            ...SECURITY_HEADERS,
            'Cache-Control': extension === '.html' ? 'no-store' : 'public, max-age=300',
            'Content-Type': contentType
        });
        response.end(method === 'HEAD' ? undefined : fileContents);
    } catch (error) {
        if (error.code === 'ENOENT') {
            response.writeHead(404, {
                ...SECURITY_HEADERS,
                'Content-Type': 'text/plain; charset=utf-8'
            });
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
            response.writeHead(405, {
                ...SECURITY_HEADERS,
                'Content-Type': 'text/plain; charset=utf-8'
            });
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
