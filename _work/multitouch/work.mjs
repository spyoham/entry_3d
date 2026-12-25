// 멀티터치 시연: 오브젝트와 그림. 만들기는 build.mjs
import { sprite, textBox, pic, sound } from '../../entry-ai-kit/tools/kit.mjs';

const img = (file, name) => pic.file(`img/${file}.png`, { name });
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
const HALF = { scale: 0.5 };        // 그림은 무대 크기의 두 배로 그려 둠
const FULL = { scale: 0.75 };       // 640 × 360 -> 480 × 270

export const VERSION = '1.0';
export default {
    name: '멀티터치 시연',
    sources: ['main.js'],
    // 앞에 보이는 것부터: 센서가 맨 앞에 있어야 어디를 눌러도 센서가 눌립니다
    objects: [
        sprite('cell', { name: '센서', ...HALF, visible: false, pictures: [img('cell_grid', '보이는 칸'), img('cell_down', '눌린 칸'), img('cell_clear', '투명한 칸')] }),
        sprite('main', { name: '진행', sounds: [...seq(8, (i) => sound(`snd/note${i}.mp3`, { name: `음${i}`, duration: 1.8 })),
            sound('snd/hit.mp3', { name: '막대', duration: 0.12 }), sound('snd/wall.mp3', { name: '벽', duration: 0.1 }),
            sound('snd/point.mp3', { name: '점수', duration: 0.5 }), sound('snd/win.mp3', { name: '승리', duration: 1.1 })] }),

        textBox('info', { name: '안내 글', text: ' ', x: 0, y: -120, fontSize: 14, color: '#dfe6ff' }),
        sprite('mark', { name: '손가락 표시', ...HALF, visible: false, pictures: seq(10, (i) => img(`mark${i}`, `손가락${i}`)) }),
        sprite('ring', { name: '고리', ...HALF, visible: false, pictures: seq(10, (i) => img(`ring${i}`, `고리${i}`)) }),
        textBox('tab1', { name: '탭1', text: '터치 판', x: -165, y: 120, fontSize: 14, bold: true, color: '#ffffff' }),
        textBox('tab2', { name: '탭2', text: '화음', x: 0, y: 120, fontSize: 14, bold: true, color: '#ffffff' }),
        textBox('tab3', { name: '탭3', text: '둘이서 핑퐁', x: 165, y: 120, fontSize: 14, bold: true, color: '#ffffff' }),
        sprite('tab', { name: '고른 탭', ...HALF, x: -165, y: 120, pictures: [img('tab', '탭')] }),
        textBox('title', { name: '화음 이름', text: ' ', x: 0, y: 84, fontSize: 28, bold: true, color: '#ffffff', visible: false }),

        sprite('ball', { name: '공', ...HALF, visible: false, pictures: [img('ball', '공')] }),
        sprite('bat1', { name: '왼쪽 막대', ...HALF, x: -166, visible: false, pictures: [img('bat_l', '막대')] }),
        sprite('bat2', { name: '오른쪽 막대', ...HALF, x: 166, visible: false, pictures: [img('bat_r', '막대')] }),
        textBox('score1', { name: '왼쪽 점수', text: '0', x: -45, y: 72, fontSize: 40, bold: true, color: '#7d8bb8', visible: false }),
        textBox('score2', { name: '오른쪽 점수', text: '0', x: 45, y: 72, fontSize: 40, bold: true, color: '#7d8bb8', visible: false }),
        sprite('btn', { name: '핑퐁 단추', ...HALF, visible: false, pictures: ['', '_on'].flatMap((on) => ['lu', 'ld', 'ru', 'rd'].map((b, i) => img(`btn_${b}${on}`, `${['왼쪽 위', '왼쪽 아래', '오른쪽 위', '오른쪽 아래'][i]}${on ? ' 눌림' : ''}`))) }),
        sprite('court', { name: '경기장', ...FULL, y: -15, visible: false, pictures: [img('court', '경기장')] }),

        sprite('bar', { name: '건반', ...HALF, visible: false, pictures: [...seq(8, (i) => img(`key${i}`, `건반${i}`)), ...seq(8, (i) => img(`key${i}_on`, `건반${i} 눌림`))] }),

        sprite('line', { name: '잇는 선' }),
        textBox('count', { name: '손가락 수', text: '0', x: 0, y: -10, fontSize: 150, bold: true, color: '#2b3a66' }),
        sprite('back', { name: '배경', ...FULL, pictures: [img('back', '배경')] }),
    ],
};
