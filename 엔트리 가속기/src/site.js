/**
 * playentry.org: reading a work and its pictures and sounds from the site.
 * Runs in a page (or a content script) of the site itself, so the requests are same-origin.
 */

const QUERY = `query SELECT_PROJECT($id: ID!, $groupId: ID) {
  project(id: $id, groupId: $groupId) {
    id
    name
    speed
    objects
    variables
    messages
    functions
    tables
    scenes
    cloudVariable
    hasRealTimeVariable
  }
}`;

const CLOUD_QUERY = `
    query GET_CLOUD_SERVER_INFO($id: ID!) {
        cloudServerInfo(id: $id) {
            url
            query
        }
    }
`;

const SAVE_QUERY = `
    mutation UPDATE_VARIABLE($id: ID!, $variables: JSON) {
        updateVariable(id: $id, variables: $variables) {
            status
            result
        }
    }
`;

/** One request to the site's API, as the site's own scripts make it. */
async function ask(name, query, variables, { doc = document, origin = location.origin } = {}) {
    const token = doc.querySelector('meta[name="csrf-token"]')?.content ?? '';
    const response = await fetch(`${origin}/graphql/${name}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', 'csrf-token': token },
        body: JSON.stringify({ query, variables }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    const failure = body.errors?.[0]?.message;
    if (failure) throw new Error(String(failure));
    return body.data ?? {};
}

/**
 * The values a work's shared variables were last stored with come beside the variables; Entry
 * puts them in when it loads the work (only when they came as text: a list it leaves alone).
 */
export function withStoredShared(work) {
    let stored = null;
    if (typeof work.cloudVariable === 'string') {
        try { stored = JSON.parse(work.cloudVariable); } catch { /* not JSON: none */ }
    }
    if (Array.isArray(stored) && Array.isArray(work.variables)) {
        work.variables = work.variables.map((v) => {
            const s = stored.find((x) => x && x.id === v.id);
            return s ? { ...v, ...s } : v;
        });
    }
    return work;
}

/**
 * Where a work's real-time variables are kept: { url, query } for CloudLink.connect, or null.
 * The site gives one to a viewer who is not signed in as well; the server then turns the
 * connection away, and the work runs with what it was saved with.
 */
export async function cloudServerInfo(id, opts) {
    const data = await ask('GET_CLOUD_SERVER_INFO', CLOUD_QUERY, { id }, opts);
    const info = data.cloudServerInfo;
    return info && typeof info.url === 'string' && info.url ? { url: info.url, query: info.query } : null;
}

/** Stores a work's shared variables, the request the site's player makes when a work is stopped. */
export async function saveSharedVariables(id, variables, opts) {
    return ask('UPDATE_VARIABLE', SAVE_QUERY, { variables, id }, opts);
}

/** The id of the work a player frame address (/iframe/<id>) or a work page (/project/<id>) names. */
export function workIdOf(address) {
    const m = /\/(?:iframe|project)\/([0-9a-f]{24})(?:[/?#]|$)/.exec(String(address ?? ''));
    return m ? m[1] : null;
}

/** The work as Entry project JSON. Throws with a message for the viewer when it cannot be had. */
export async function fetchWork(id, { doc = document, origin = location.origin, groupId = null } = {}) {
    const token = doc.querySelector('meta[name="csrf-token"]')?.content ?? '';
    const response = await fetch(`${origin}/graphql/SELECT_PROJECT`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', 'csrf-token': token },
        body: JSON.stringify({ query: QUERY, variables: { id, groupId } }),
    });
    if (!response.ok) throw new Error(`작품을 불러오지 못했습니다 (HTTP ${response.status})`);
    const body = await response.json();
    const failure = body.errors?.[0]?.message;
    if (failure) throw new Error(String(failure));
    const work = body.data?.project;
    if (!work) throw new Error('작품을 찾을 수 없습니다 (비공개이거나 지워진 작품일 수 있습니다)');
    return withStoredShared(work);
}

/**
 * Who is signed in, for the id and nickname blocks: { id, nickname }, or null for nobody. Read from
 * what the server sent with the page (the same place the site's own scripts start from).
 */
export function signedInUser(doc = document) {
    try {
        const payload = doc.getElementById('__NEXT_DATA__')?.textContent;
        if (!payload) return null;
        const user = JSON.parse(payload)?.props?.pageProps?.initialState?.common?.user;
        if (!user || typeof user !== 'object') return null;
        const id = typeof user.username === 'string' ? user.username : '';
        const nickname = typeof user.nickname === 'string' ? user.nickname : '';
        return id || nickname ? { id, nickname } : null;
    } catch {
        return null;
    }
}

/** Entry's stored file names are plain letters and digits; anything else is not pasted into an address. */
const safe = (name) => (/^[A-Za-z0-9]+$/.test(String(name ?? '')) ? String(name) : '');

/**
 * Entry's own pictures and sounds (the Entry-bot and its bark of a new work) are named by the folder
 * of the Entry that made the work: /lib/entry-js/images/media/… on the site, ./bower_components/entry-js/…
 * in the offline Entry. Gives the part after entry-js/ ("images/media/bark.mp3"), or null for any other file.
 */
export function ownAssetPath(asset) {
    const own = String(asset?.fileurl ?? '').replace(/\\/g, '/').match(/(?:^|\/)entry-js\/(images\/[A-Za-z0-9_./-]+)$/);
    return own && !own[1].includes('..') ? own[1] : null;
}

/** Where Entry itself gets a picture or a sound from: the address it carries, or one made from its file name. */
export function assetUrls(asset, kind, origin = location.origin) {
    const urls = [];
    if (asset.fileurl) {
        try { urls.push(new URL(String(asset.fileurl).replace(/^\.\//, '/'), origin).href); } catch { /* not an address */ }
    }
    // Entry's own pictures and sounds, named by the folder of another Entry: the site keeps them under /lib
    const own = ownAssetPath(asset);
    if (own) urls.push(`${origin}/lib/entry-js/${own}`);
    const name = safe(asset.filename);
    if (name) {
        const dir = `${origin}/uploads/${name.slice(0, 2)}/${name.slice(2, 4)}`;
        if (kind === 'sound') {
            const ext = /^\.?[A-Za-z0-9]{1,8}$/.test(String(asset.ext ?? '')) ? String(asset.ext) : '.mp3';
            const file = `${name}${ext.startsWith('.') ? ext : '.' + ext}`;
            // Entry asks for the first; some sounds of old works are kept only in the folder of the second
            urls.push(`${dir}/${file}`, `${dir}/sound/${file}`);
        } else {
            urls.push(`${dir}/image/${name}.png`);
            if (asset.imageType === 'svg') urls.push(`${dir}/image/${name}.svg`);
        }
    }
    return [...new Set(urls)];
}

/**
 * The site answers for some files it does not have with a page that says "404 Not Found", under
 * status 200 and the type of the file asked for. Such an answer is no picture and no sound.
 */
async function isErrorPage(blob) {
    const head = await blob.slice(0, 64).text().catch(() => '');
    return /^\uFEFF?\s*<(!doctype\s+html|html[\s>])/i.test(head);
}

/** (asset, kind) => Blob | null, for loadAssets. */
export function siteResolver(origin = location.origin) {
    return async (asset, kind) => {
        for (const url of assetUrls(asset, kind, origin)) {
            try {
                const same = new URL(url).origin === origin;
                const response = await fetch(url, same ? { credentials: 'same-origin' } : { mode: 'cors', credentials: 'omit' });
                if (!response.ok) continue;
                const blob = await response.blob();
                if (!(await isErrorPage(blob))) return blob;
            } catch { /* try the next address */ }
        }
        return null;
    };
}
