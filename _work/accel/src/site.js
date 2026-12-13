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
  }
}`;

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
    return work;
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

/** Where Entry itself gets a picture or a sound from: the address it carries, or one made from its file name. */
export function assetUrls(asset, kind, origin = location.origin) {
    const urls = [];
    if (asset.fileurl) {
        try { urls.push(new URL(String(asset.fileurl).replace(/^\.\//, '/'), origin).href); } catch { /* not an address */ }
    }
    const name = safe(asset.filename);
    if (name) {
        const dir = `${origin}/uploads/${name.slice(0, 2)}/${name.slice(2, 4)}`;
        if (kind === 'sound') {
            const ext = /^\.?[A-Za-z0-9]{1,8}$/.test(String(asset.ext ?? '')) ? String(asset.ext) : '.mp3';
            urls.push(`${dir}/${name}${ext.startsWith('.') ? ext : '.' + ext}`);
        } else {
            urls.push(`${dir}/image/${name}.png`);
            if (asset.imageType === 'svg') urls.push(`${dir}/image/${name}.svg`);
        }
    }
    return [...new Set(urls)];
}

/** (asset, kind) => Blob | null, for loadAssets. */
export function siteResolver(origin = location.origin) {
    return async (asset, kind) => {
        for (const url of assetUrls(asset, kind, origin)) {
            try {
                const same = new URL(url).origin === origin;
                const response = await fetch(url, same ? { credentials: 'same-origin' } : { mode: 'cors', credentials: 'omit' });
                if (response.ok) return await response.blob();
            } catch { /* try the next address */ }
        }
        return null;
    };
}
