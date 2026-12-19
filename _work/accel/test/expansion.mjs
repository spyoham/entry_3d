// The expansion blocks (weather, festivals, disaster guidelines, alerts, conduct) against the real
// Entry engine. Entry's server is not asked: both sides get the same made-up answers for the paths
// under /api/expansionBlock (the engine's requests are answered by the test, the accelerator gets
// them through host.fetchJson), in three settings: the server answers, it answers nothing, it answers oddly.
// Compared: every value the blocks give, the frame each arrives in, what was asked of the server,
// and whether the work was stopped by an error.
//   node test/expansion.mjs [--show]
import { openRealEntry, pagePrepare, pageStart, pageStop } from './real/entry.mjs';
import * as b from './real/build.mjs';
import { serveSources } from './real/mine.mjs';

const show = process.argv.includes('--show');
const trace = process.argv.includes('--trace');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const B = b.B;
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const day = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return ymd(d); };

/* ------------------------------------------------------------ the made-up answers --- */

const SKIES = [['맑음', '1'], ['구름조금', '2'], ['흐림', '3'], ['비', '4'], ['눈', '5'], ['눈비', '6'], ['구름많음', '21'], ['모름', '99']];
function weatherAnswers(codes) {
    const week = {};
    const hour = {};
    const now = {};
    codes.forEach((code, ci) => {
        week[code] = {};
        for (let off = -1; off <= 6; off++) {
            const [sky, skyCode] = SKIES[(ci + off + 8) % SKIES.length];
            week[code][day(off)] = { max_temp: 20 + off + ci, min_temp: 5 + off - ci, sky, sky_code: skyCode, winddir: 'NW', windspd: 1.5 + off,
                rain: off * 2 + 3, rain_p: 10 * (off + 2), humidity: 40 + off + ci };
        }
        hour[code] = {};
        for (const h of ['03', '06', '09', '12', '15', '18', '21']) {
            const [sky, skyCode] = SKIES[(ci + Number(h)) % SKIES.length];
            hour[code][day(0) + h] = { temp: Number(h) + ci + 0.5, sky, sky_code: skyCode, rainAmt: Number(h) / 10, rain: Number(h) * 3, windspd: ci + 2, humidity: 50 + Number(h) };
        }
        const [sky, skyCode] = SKIES[(ci * 3) % SKIES.length];
        now[code] = { [`${day(0)}1400`]: { temp: 17.5 + ci, pm10: [12, 55, 120, 300][ci % 4], pm10_s: '보통', sky, sky_code: skyCode, winddir: ['S', 'NE', 'W'][ci % 3] } };
    });
    return { '/api/expansionBlock/weather/week': week, '/api/expansionBlock/weather/hour': hour, '/api/expansionBlock/weather/now': now };
}
const festivals = Array.from({ length: 13 }, (_, i) => ({ title: `축제 ${i + 1}`, addr1: `어느 길 ${i + 1}`, eventstartdate: `202601${pad(i + 1)}`,
    eventenddate: `202601${pad(i + 5)}`, sigungucode: (i % 25) + 1, contentid: 1000 + i, mapx: 127 + i / 100, mapy: 37 }));
const festivalAnswers = {
    '/api/expansionBlock/ko/festival?area=1&month=1&list=N': { response: { body: { totalCount: 13 } } },
    '/api/expansionBlock/ko/festival?area=1&month=1&page=1': { response: { body: { items: { item: festivals.slice(0, 10) } } } },
    '/api/expansionBlock/ko/festival?area=1&month=1&page=2': { response: { body: { items: { item: festivals.slice(10) } } } },
    // one festival only comes as an object, not as a list
    '/api/expansionBlock/ko/festival?area=6&month=3&list=N': { response: { body: { totalCount: 1 } } },
    '/api/expansionBlock/ko/festival?area=6&month=3&page=1': { response: { body: { items: { item: { title: '혼자인 축제', addr1: '', eventstartdate: '20260301', sigungucode: 2, contentid: 77 } } } } },
    '/api/expansionBlock/ko/festival/1000': { response: { body: { items: { item: [{ homepage: '<a href="https://example.com">누리집 <b>바로가기</b></a>', overview: '설명 <br> 두 줄 &amp; 끝' }] } } } },
    '/api/expansionBlock/ko/festival/1002': { response: { body: { items: { item: { homepage: '', overview: '하나짜리 <i>설명</i>' } } } } },
};
const guideItems = (field) => [
    { actRmks: '첫째 행동', [field]: '01001001' }, { actRmks: '둘째 행동', [field]: '01001001' }, { [field]: '01001001' },
    { actRmks: '다른 갈래', [field]: '01001002' }, { actRmks: '숫자 갈래', [field]: 1001003 },
];
const guideAnswers = {
    '/api/expansionBlock/emergencyActionGuidelines/01/01001': { body: guideItems('safety_cate3') },
    '/api/expansionBlock/emergencyActionGuidelines/02/02001': { body: guideItems('safety_cate3') },
    '/api/expansionBlock/emergencyActionGuidelines/03/03001': { body: [] },
    '/api/expansionBlock/behaviorConduct/01/01001': { response: { body: { items: { item: guideItems('safetyCate3') } } } },
    '/api/expansionBlock/behaviorConduct/03/03001': { response: { body: { items: { item: guideItems('safetyCate3') } } } },
};
const alertAnswers = {
    '/api/expansionBlock/disasterAlert': { body: [
        { MSG_CN: '큰비가 옵니다', RCPTN_RGN_NM: '서울특별시 전체', EMRG_STEP_NM: '안전안내', DST_SE_NM: '호우', REG_YMD: '2026-12-19 10:20:30' },
        { MSG_CN: '바람이 셉니다', RCPTN_RGN_NM: '부산광역시 전체', EMRG_STEP_NM: '긴급재난', DST_SE_NM: '강풍', REG_YMD: '2026-12-18 08:00:00' },
        { MSG_CN: '', RCPTN_RGN_NM: '제주', EMRG_STEP_NM: '위급재난', DST_SE_NM: '', REG_YMD: '' },
    ] },
};
const CODES = ['1100000000', '1111000000', '2600000000', '2611000000', '5000000000'];
const full = { ...weatherAnswers(CODES), ...festivalAnswers, ...guideAnswers, ...alertAnswers };
const odd = {
    // weather for one place only, and a day missing; the lists in shapes the blocks do not expect
    '/api/expansionBlock/weather/week': { 1100000000: { [day(0)]: { max_temp: 1, min_temp: -1, sky: '맑음', sky_code: '1', humidity: 3 } } },
    '/api/expansionBlock/weather/now': { 1100000000: {} },
    '/api/expansionBlock/weather/hour': {},
    '/api/expansionBlock/ko/festival?area=1&month=1&list=N': { response: {} },
    '/api/expansionBlock/ko/festival?area=1&month=1&page=1': { response: { body: { items: {} } } },
    '/api/expansionBlock/emergencyActionGuidelines/01/01001': { message: 'deprecated' },
    '/api/expansionBlock/behaviorConduct/01/01001': { message: 'deprecated' },
    '/api/expansionBlock/disasterAlert': {},
};

/* --------------------------------------------------------------------- the works --- */

const area = (state, sub) => B('get_korea_area_code', [state, sub]);
const DAYS = ['yesterday', 'today', 'tomorrow', 'After_2_days', 'After_3_days', 'After_4_days', 'After_5_days', 'After_6_days'];
const SKY = ['sunny', 'partly_cloudy', 'mostly_cloudy', 'cloudy', 'rainy', 'sleet', 'snowy'];
const DUST = ['good', 'normal', 'bad', 'very_bad'];
const BY_DAY = ['the_lowest_temperature', 'the_highest_temperature', 'humidity', 'precipitation', 'precipitation_probability', 'wind_speed'];
const BY_HOUR = ['temperature', 'precipitation', 'wind_speed', 'humidity', 'precipitation_probability'];
const TIMES = ['00', '03', '06', '09', '12', '15', '18', '21'];

/** name -> the value blocks of one work, in order */
const works = {
    'weather by code': () => {
        const out = [];
        for (const place of [area('Seoul', 'all'), area('Seoul', 'jongno_gu'), area('Busan', 'jung_gu'), area('Jeju', 'all')]) {
            const p = () => JSON.parse(JSON.stringify(place));
            out.push(p(), B('get_cur_weather', [p()]), B('get_cur_wind', [p()]));
            for (const t of ['temperature', 'concentration_of_fine_dust']) out.push(B('get_cur_weather_data', [p(), t]));
            for (const s of SKY) out.push(B('check_cur_weather', [p(), s]));
            for (const d of DUST) out.push(B('check_cur_finddust', [p(), d]));
        }
        return out;
    },
    'weather by code and day': () => {
        const out = [];
        const p = () => area('Busan', 'all');
        for (const d of DAYS) {
            out.push(B('get_day_weather', [d, p()]));
            for (const t of BY_DAY) out.push(B('get_day_weather_data', [d, p(), t]));
            for (const s of SKY) out.push(B('check_day_weather', [d, p(), s]));
        }
        return out;
    },
    'weather by code and hour': () => {
        const out = [];
        const p = () => area('Seoul', 'jongno_gu');
        for (const t of TIMES) {
            out.push(B('get_time_weather', [p(), t]));
            for (const what of BY_HOUR) out.push(B('get_time_weather_data', [p(), t, what]));
            for (const s of ['sunny', 'rainy', 'cloudy']) out.push(B('check_time_weather', [p(), t, s]));
        }
        // a place that is no code at all
        out.push(B('get_cur_weather', [b.s('어디')]), B('get_time_weather', [b.n(5), '12']), B('check_cur_finddust', [b.s(''), 'good']));
        return out;
    },
    'weather by place (the older blocks)': () => {
        const out = [];
        for (const d of ['yesterday', 'today', 'After_6_days']) {
            for (const s of SKY) out.push(B('check_city_weather', [d, 'Seoul', 'jongno_gu', s]), B('check_weather', [d, 'Busan', s]));
            for (const t of BY_DAY) out.push(B('get_city_weather_data', [d, 'Busan', 'all', t]), B('get_weather_data', [d, 'Seoul', t]));
        }
        for (const f of DUST) out.push(B('check_city_finedust', ['Busan', 'jung_gu', f]), B('check_finedust', ['Jeju', f]));
        for (const t of ['temperature', 'concentration_of_fine_dust']) out.push(B('get_current_city_weather_data', ['Seoul', 'all', t]), B('get_current_weather_data', ['Busan', t]));
        for (const t of TIMES) out.push(B('get_today_city_temperature', ['Seoul', 'jongno_gu', t]), B('get_today_temperature', ['Jeju', t]));
        out.push(B('get_weather_data', ['today', 'Gangwon', 'humidity']), B('check_weather', ['today', 'Sejong', 'sunny']));
        return out;
    },
    festivals: () => {
        const out = [B('count_festival', ['Seoul', 'January']), B('count_festival', ['Busan', 'March']), B('count_festival', ['Jeju', 'December'])];
        for (const n of [1, 3, 10, 11, 13, '2', 2.5]) {
            for (const t of ['title', 'area', 'start_date', 'end_date', 'address']) out.push(B('get_festival_info', ['Seoul', 'January', b.n(n), t]));
        }
        out.push(B('get_festival_info', ['Seoul', 'January', b.n(1), 'homepage']), B('get_festival_info', ['Seoul', 'January', b.n(1), 'overview']),
            B('get_festival_info', ['Seoul', 'January', b.n(3), 'homepage']), B('get_festival_info', ['Seoul', 'January', b.n(3), 'overview']),
            B('get_festival_info', ['Seoul', 'January', b.n(2), 'overview']),
            B('get_festival_info', ['Busan', 'March', b.n(1), 'title']), B('get_festival_info', ['Busan', 'March', b.n(1), 'area']),
            B('get_festival_info', ['Busan', 'March', b.n(1), 'address']), B('get_festival_info', ['Jeju', 'December', b.n(1), 'title']));
        return out;
    },
    'festival that is not there': () => [B('count_festival', ['Seoul', 'January']), B('get_festival_info', ['Seoul', 'January', b.n(14), 'title']), B('count_festival', ['Seoul', 'January'])],
    // (the block that fails comes last: Entry runs the rest of the script's frame after it before it stops, the accelerator stops there)
    'festival number zero': () => [B('get_festival_info', ['Seoul', 'January', b.n(1), 'title']), B('count_festival', ['Seoul', 'January']), B('get_festival_info', ['Seoul', 'January', b.n(0), 'title'])],
    guidelines: () => {
        const out = [];
        for (const [count, get, first] of [['count_disaster_guideline', 'get_disaster_guideline', '01001'], ['count_social_disaster_guideline', 'get_social_disaster_guideline', '02001'],
            ['count_safety_accident_guideline', 'get_safety_accident_guideline', '03001'], ['count_disaster_behavior', 'get_disaster_behavior', '01001'],
            ['count_lifeSafety_behavior', 'get_lifeSafety_behavior', '03001']]) {
            for (const third of ['01001001', '01001002', '1001003', '09009009']) {
                out.push(B(count, [first, third]));
                for (const n of [1, 2, 3, 0, '']) out.push(B(get, [first, third, b.s(n)]));
            }
            out.push(B(count, ['99999', '01001001']), B(get, ['99999', '01001001', b.n(1)]));
        }
        return out;
    },
    alerts: () => {
        const out = [];
        for (const c of ['all', 'info', 'exigency', 'urgency']) {
            out.push(B('count_disaster_alert', [c]), B('check_disaster_alert', [c]));
            for (const n of [1, 2, 3, 4, 0]) for (const f of ['MSG_CN', 'RCPTN_RGN_NM', 'EMRG_STEP_NM', 'DST_SE_NM']) out.push(B('get_disaster_alert', [c, b.n(n), f]));
        }
        return out;
    },
    // the server is asked once however many blocks ask, and each block still costs its frame
    'in a loop and in a function': null,
    // a block that asks as the condition of an "if", of a loop, of a wait, and as the count of a repeat
    'as a condition': null,
    // ... the same inside functions, as a function's result and as what is given to a function
    'in functions': null,
    // the block that counts blocks answers with a promise too
    'count of blocks': null,
};

function project(name) {
    const p = new b.Project(name);
    const out = p.list('out');
    const at = p.list('at');
    const f = p.variable('f', 0);
    const done = p.variable('done', 0);
    const counter = b.onStart(b.forever([b.chgv(f, 1)]));
    const note = () => b.push(at, b.getv(f));
    const seoul = () => area('Seoul', 'all');
    if (name === 'as a condition') {
        const i = p.variable('i', 0);
        const sunny = () => B('check_cur_weather', [seoul(), 'sunny']);
        const rainy = () => B('check_cur_weather', [seoul(), 'rainy']);
        p.object('main', [counter, b.onStart(
            // the last block of a round, true or false; then not the last
            b.repeat(3, [b.chgv(i, 1), b.iff(sunny(), [b.push(out, 'a')])]), note(),
            b.repeat(3, [b.chgv(i, 1), b.iff(rainy(), [b.push(out, 'b')])]), note(),
            b.repeat(2, [b.iff(sunny(), [b.push(out, 'c')]), b.chgv(i, 1)]), note(),
            b.repeat(2, [b.iff(sunny(), [b.push(out, B('get_cur_wind', [seoul()]))])]), note(),
            b.repeat(2, [b.ifelse(B('check_cur_finddust', [seoul(), 'good']), [b.push(out, 'd')], [b.push(out, 'e')])]), note(),
            b.ifelse(rainy(), [b.push(out, 'f')], [b.push(out, 'g')]), note(),
            // (two kinds of request in the one statement, see below)
            b.iff(b.and(sunny(), b.not(B('check_day_weather', ['today', seoul(), 'rainy']))), [b.push(out, 'h')]), note(),
            b.waitUntil(b.or(rainy(), b.cmp(b.getv(f), 'GREATER', 40))), note(),
            b.waitUntil(b.or(sunny(), b.cmp(b.getv(f), 'GREATER', 60))), note(),
            b.setv(i, 0),
            b.whileTrue(b.and(sunny(), b.cmp(b.getv(i), 'LESS', 3)), [b.chgv(i, 1)]), note(),
            b.setv(i, 0),
            b.until(b.or(rainy(), b.cmp(b.getv(i), 'GREATER', 2)), [b.chgv(i, 1), b.push(out, B('get_cur_weather', [seoul()]))]), note(),
            b.repeat(B('count_disaster_alert', ['all']), [b.push(out, 'r')]), note(),
            b.repeat(B('count_festival', ['Busan', 'March']), [b.push(out, B('count_festival', ['Seoul', 'January']))]), note(),
            // (not a block that asks a server here: Entry reads the seconds again every frame of the wait, and
            // a request that fails is then sent again every frame; the accelerator asks once)
            b.waitSec(B('get_block_count', [null])), note(),
            b.setv(done, 1))]);
    } else if (name === 'in functions') {
        const sunny = (place) => B('check_cur_weather', [place, 'sunny']);
        const pick = p.func('pick', ['place'], ['r'], ([place], [r]) => ({
            body: [b.iff(sunny(place()), [r.set('S')]), note(),
                b.ifelse(B('check_cur_finddust', [place(), 'good']), [r.set(b.join(r.get(), 'G'))], [r.set(b.join(r.get(), 'B'))]), note()],
            result: b.join(r.get(), B('get_cur_wind', [place()])) }));
        const loops = p.func('loops', [], [], () => ({ body: [
            b.repeat(2, [b.push(out, B('get_cur_weather', [seoul()]))]), note(),
            b.repeat(2, [b.push(out, B('get_block_count', ['all'])), note()]), note(),
            b.waitUntil(b.or(sunny(seoul()), b.cmp(b.getv(f), 'GREATER', 30))), note()] }));
        const takes = p.func('takes', ['v'], [], ([v]) => ({ body: [b.push(out, v()), note()] }));
        const plain = p.func('plain', ['v'], [], ([v]) => ({ body: [b.push(out, v()), note()] }));
        const twice = p.func('twice', ['v'], ['r'], ([v], [r], self) => ({ body: [r.set(B('count_festival', ['Seoul', 'January'])), note()], result: b.join(v(), r.get()) }));
        p.object('main', [counter, b.onStart(
            b.push(out, pick(seoul())), note(),
            b.push(out, pick(area('Busan', 'all'))), note(),
            loops(), note(),
            takes(B('get_cur_weather', [seoul()])), note(),
            takes(B('count_festival', ['Seoul', 'January'])), note(),
            b.repeat(2, [takes(B('get_cur_wind', [seoul()]))]), note(),
            b.repeat(2, [plain('x'), loops()]), note(),
            b.push(out, twice(twice('a'))), note(),
            b.setv(done, 1))]);
    } else if (name === 'count of blocks') {
        const other = p.object('other', [
            b.onStart(b.waitSec(0), b.iff(b.cmp(b.add(1, 2), 'EQUAL', 3), [b.waitSec(b.mul(b.strlen('ab'), 0))])),
            [b.waitSec(1), b.waitSec(2)], // no event block on top: not counted
            b.onKey(32, b.repeat(2, [b.waitSec(0)])),
        ], {}, 'oth1');
        const count = (which) => B('get_block_count', [which]);
        p.object('main', [counter, b.onStart(
            b.push(out, count('all')), note(), b.push(out, count('self')), note(), b.push(out, count(`object-${other}`)), note(),
            b.push(out, count('scene-sc01')), note(), b.push(out, count('object-none')), note(), b.push(out, count('scene-none')), note(),
            b.push(out, count(null)), note(),
            b.push(out, b.add(count('all'), count('self'))), note(),
            b.iff(b.cmp(count('self'), 'GREATER', 3), [b.push(out, 'many')]), note(),
            b.repeat(2, [b.push(out, count(`object-${other}`))]), note(),
            b.setv(done, 1))]);
    } else if (name === 'in a loop and in a function') {
        const i = p.variable('i', 0);
        const sky = p.func('sky', ['place'], ['r'], ([place], [r]) => ({ body: [r.set(B('get_cur_weather', [place()])), b.push(at, b.getv(f))], result: r.get() }));
        const twice = p.func('twice', [], [], () => ({ body: [b.push(out, B('count_festival', ['Seoul', 'January'])), b.push(at, b.getv(f)),
            b.push(out, B('check_disaster_alert', ['all'])), b.push(at, b.getv(f))] }));
        p.object('main', [counter, b.onStart(
            b.repeat(3, [b.push(out, B('get_cur_weather', [area('Seoul', 'all')])), b.push(at, b.getv(f))]),
            b.push(out, sky(area('Busan', 'all'))), b.push(at, b.getv(f)),
            twice(), b.push(at, b.getv(f)),
            // (two kinds of request: Entry asks for both at once, the accelerator one after the other, so the same
            // request failing twice is asked once there and twice here)
            b.push(out, b.join(B('get_cur_wind', [area('Seoul', 'all')]), B('get_day_weather', ['tomorrow', area('Busan', 'all')]))), b.push(at, b.getv(f)),
            b.iff(B('check_cur_weather', [area('Seoul', 'all'), 'sunny']), [b.push(out, 'sunny')]), b.push(at, b.getv(f)),
            b.until(B('check_weather', ['today', 'Seoul', 'sunny']), [b.chgv(i, 1), b.iff(b.cmp(b.getv(i), 'GREATER', 2), [b.stopRepeat()])]), b.push(at, b.getv(f)),
            b.setv(done, 1))]);
    } else {
        const body = [];
        for (const value of works[name]()) body.push(b.push(out, value), b.push(at, b.getv(f)));
        p.object('main', [counter, b.onStart(...body, b.setv(done, 1))]);
    }
    const json = p.json();
    json.expansionBlocks = ['weather', 'festival', 'emergencyActionGuidelines', 'disasterAlert', 'behaviorConductDisaster', 'behaviorConductLifeSafety'];
    return json;
}

/* ------------------------------------------------------------------- both sides --- */

/**
 * Put into the engine's page before the engine loads: the engine keeps the fetch it finds then
 * (setting window.fetch later is not seen by it). What it asks under /api/expansionBlock is
 * answered from window.__answers, at once, so that the count of frames a block takes does not
 * depend on how long a server takes; everything else goes to the real fetch.
 */
function pageFetch() {
    const native = window.fetch;
    window.__asked = [];
    window.fetch = function (url, opts) {
        const text = String(url && url.url ? url.url : url);
        const from = text.indexOf('/api/expansionBlock/');
        if (from < 0) return native.call(window, url, opts);
        const key = decodeURI(text.slice(from));
        window.__asked.push(key);
        const table = window.__answers || {};
        const found = Object.prototype.hasOwnProperty.call(table, key);
        const body = JSON.stringify(found ? table[key] : { error: { message: 'none' } });
        return Promise.resolve({ status: found ? 200 : 400, json: async () => JSON.parse(body) });
    };
}
/**
 * Before a work: the engine forgets the answers it has kept (a request that fails makes it), and
 * asks for Seoul's weather again as it does when a work with weather blocks is loaded into a fresh page.
 */
async function pageFresh() {
    const W = window.Entry.EXPANSION_BLOCK.weather;
    window.__fresh = (window.__fresh || 0) + 1;
    await W.getData(`none${window.__fresh}`, 'Seoul', 'today'); // no such kind of weather: the request fails
    W.apiFail = {};
    await Promise.all([W.getData('week', 'Seoul', 'today'), W.getData('hour', 'Seoul', '00'), W.getData('now', 'Seoul')]);
    window.__last = { out: [], at: [], done: '0' };
    window.__asked = [];
    window.__trace = [];
}
/**
 * One frame, a turn of the event loop and an animation frame (a function that waits goes on from
 * there in Entry). Notes the lists while the work runs (a stop empties them).
 */
async function pageTickNote() {
    const E = window.Entry;
    if (!E.engine.isState('run')) return false;
    window.__gate.open = true;
    try { E.engine.update(); } finally { window.__gate.open = false; }
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    const lengthOf = (name) => E.variableContainer.lists_.find((l) => l.getName() === name).getArray().length;
    (window.__trace ||= []).push(`${E.engine.state}/${lengthOf('out')}/${window.__errors.length}`);
    if (E.engine.isState('run')) {
        const enc = (v) => `${typeof v}:${String(v)}`;
        const list = (name) => E.variableContainer.lists_.find((l) => l.getName() === name).getArray().map((x) => enc(x.data));
        window.__last = { out: list('out'), at: list('at').map((x) => x.split(':')[1]), done: String(E.variableContainer.variables_.find((v) => v.getName() === 'done').getValue()) };
        if (window.__last.done === '1') return false;
    }
    return true;
}
/** In the accelerator's page. */
async function pageMine({ project, ticks, answers, epoch }) {
    const asked = [];
    const fetchJson = async (path, query) => {
        const key = path + (query ? `?${Object.keys(query).map((k) => `${k}=${query[k]}`).join('&')}` : '');
        asked.push(key);
        if (!(key in answers)) throw new Error('400');
        return JSON.parse(JSON.stringify(answers[key]));
    };
    const vm = new window.AccelVm(project, { mode: 'entry', clock: 'frame', tessvm: false, epoch, host: { fetchJson } });
    const enc = (v) => `${typeof v}:${String(v)}`;
    const list = (name) => vm.lists[vm.model.lists.findIndex((l) => l.name === name)];
    const trace = [];
    let last = { out: [], at: [], done: '0' };
    await new Promise((r) => setTimeout(r, 0));
    asked.length = 0; // what was asked when the work was loaded is not counted, on either side
    vm.start();
    for (let i = 0; i < ticks && vm.running; i++) {
        vm.tick();
        await new Promise((r) => setTimeout(r, 0));
        trace.push(`${vm.running ? 'run' : 'stop'}/${list('out').length}/${vm.errors.length}`);
        if (vm.running) last = { out: list('out').map(enc), at: list('at').map(String), done: String(vm.globalGet[vm.model.globals.findIndex((v) => v.name === 'done')]()) };
        if (last.done === '1') break;
    }
    return { ...last, asked, trace, errors: vm.errors.length, messages: vm.errors.map((e) => String(e.message)), unknown: vm.unknown.map(([type]) => type) };
}

const real = await openRealEntry();
const served = await serveSources();
const mine = await real.context.newPage();
await mine.goto(served.base + '/test/real/mine.html');
await mine.waitForFunction(() => window.accelReady === true, null, { timeout: 30000 });

// Entry's server is not asked: the engine's requests are answered in its page (pageFetch), and
// one that gets past that is stopped here and counted as a failure of this test.
const leaked = [];
await real.context.addInitScript(pageFetch);
await real.context.route(/\/api\/expansionBlock\//, async (route) => { leaked.push(route.request().url()); await route.abort(); });

let bad = 0;
let values = 0;
const TICKS = 300;
for (const [setting, table] of [['the server answers', full], ['the server answers nothing', {}], ['the server answers oddly', odd]]) {
    const answers = table;
    // a page of its own: what the engine has kept of earlier answers goes with the page
    const { page, frame } = await real.enginePage();
    await frame.evaluate((t) => { window.__answers = t; }, answers);
    let same = 0;
    for (const name of Object.keys(works)) {
        if (only && !name.includes(only)) continue;
        const json = project(name);
        // the engine stops a work for an error only once in 300 ms: a work that fails right after another that did would run on
        await new Promise((r) => setTimeout(r, 350));
        await frame.evaluate(pagePrepare, { project: json, seed: null });
        await frame.evaluate(pageFresh);
        await frame.evaluate(pageStart);
        for (let i = 0; i < TICKS; i++) if (!(await frame.evaluate(pageTickNote))) break;
        const theirs = await frame.evaluate(() => ({ ...window.__last, errors: window.__errors.length, messages: window.__errors, asked: window.__asked, trace: window.__trace }));
        await frame.evaluate(pageStop);
        const ours = await mine.evaluate(pageMine, { project: json, ticks: TICKS, answers, epoch: Date.now() });
        const differ = [];
        const n = Math.max(theirs.out.length, ours.out.length);
        for (let i = 0; i < n; i++) {
            if (theirs.out[i] !== ours.out[i]) differ.push(`value ${i + 1}: entry ${theirs.out[i]}, mine ${ours.out[i]}`);
            else if (theirs.at[i] !== ours.at[i]) differ.push(`value ${i + 1} (${ours.out[i]}): entry in frame ${theirs.at[i]}, mine in frame ${ours.at[i]}`);
        }
        if (theirs.at.length !== ours.at.length) differ.push(`frames noted: entry ${theirs.at.length}, mine ${ours.at.length}`);
        else if (theirs.at[theirs.at.length - 1] !== ours.at[ours.at.length - 1]) differ.push(`last frame noted: entry ${theirs.at[theirs.at.length - 1]}, mine ${ours.at[ours.at.length - 1]}`);
        if (theirs.done !== ours.done) differ.push(`done: entry ${theirs.done}, mine ${ours.done}`);
        if ((theirs.errors > 0) !== (ours.errors > 0)) differ.push(`stopped by an error: entry ${theirs.errors > 0} (${theirs.messages[0] ?? ''}), mine ${ours.errors > 0} (${ours.messages[0] ?? ''})`);
        const a = [...new Set(theirs.asked)].sort();
        const c = [...new Set(ours.asked)].sort();
        if (a.join('\n') !== c.join('\n')) differ.push(`asked: entry [${a.join(', ')}], mine [${c.join(', ')}]`);
        // how often: the kept answers must be kept (and dropped) alike
        const times = (list) => JSON.stringify(Object.fromEntries([...new Set(list)].sort().map((k) => [k, list.filter((x) => x === k).length])));
        if (a.join('\n') === c.join('\n') && times(theirs.asked) !== times(ours.asked)) differ.push(`asked how often: entry ${times(theirs.asked)}, mine ${times(ours.asked)}`);
        if (ours.unknown.length) differ.push(`unknown blocks: ${ours.unknown.join(', ')}`);
        values += n;
        if (differ.length) {
            bad++;
            console.log(`DIFF [${setting}] ${name}: ${differ.length} difference(s)`);
            for (const d of differ.slice(0, show ? 400 : 6)) console.log('   ' + d);
            if (trace) console.log(`   entry, frame by frame (state/values/errors): ${theirs.trace.slice(0, 60).join(' ')}\n   mine: ${ours.trace.slice(0, 60).join(' ')}\n   entry's message: ${theirs.messages[0]} | mine: ${ours.messages[0]}\n   entry's values: ${theirs.out.join(' | ')}\n   entry's frames: ${theirs.at.join(' ')}\n   my frames: ${ours.at.join(' ')}`);
        } else {
            same++;
            if (show) console.log(`same [${setting}] ${name}: ${n} values in ${ours.at[ours.at.length - 1] ?? 0} frames, done ${theirs.done}${theirs.errors ? `, stopped by an error on both sides (entry: ${theirs.messages[0]} | mine: ${ours.messages[0]})` : ''}`);
        }
    }
    console.log(`${setting}: ${same} of ${Object.keys(works).length} works the same`);
    await page.close();
}
await mine.close();
served.close();
await real.close();
if (leaked.length) console.log(`${leaked.length} request(s) got past the answers of this test (stopped before they left): ${[...new Set(leaked)].slice(0, 5).join(', ')}`);
console.log(bad ? `${bad} work(s) differ` : `all the same (${values} values)`);
process.exit(bad || leaked.length ? 1 : 0);
