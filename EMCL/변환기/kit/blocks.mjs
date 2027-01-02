// kit/exact.mjs 가 쓰는 것: 블록이 시작 블록인지
import { BLOCKS } from '../table.mjs';
export const SHAPES = Object.fromEntries(Object.entries(BLOCKS).map(([type, b]) => [type, { kind: b.k }]));
