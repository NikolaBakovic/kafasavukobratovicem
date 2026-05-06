import appCore from '../app-core.cjs';

const { getClientKeyFromHeaders, getJsonHeaders, handleAskRequest } = appCore;

export const runtime = 'nodejs';

export default {
    async fetch(request) {
        const headers = Object.fromEntries(request.headers.entries());
        const bodyText = await request.text();
        const clientKey = getClientKeyFromHeaders(headers);
        const { statusCode, payload } = await handleAskRequest({
            method: request.method,
            headers,
            bodyText,
            clientKey
        });

        return new Response(JSON.stringify(payload), {
            status: statusCode,
            headers: getJsonHeaders()
        });
    }
};
