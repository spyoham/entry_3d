
    // 64-bit floats made of two 32-bit integers (x: high, y: low). Exact, to the last bit; subnormals are taken for 0.
    uvec2 mul32(uint a, uint b) { uint al = a & 65535u, ah = a >> 16, bl = b & 65535u, bh = b >> 16; uint ll = al * bl, lh = al * bh, hl = ah * bl, hh = ah * bh; uint m = (ll >> 16) + (lh & 65535u) + (hl & 65535u); return uvec2(hh + (lh >> 16) + (hl >> 16) + (m >> 16), (m << 16) | (ll & 65535u)); }
    uvec2 add64(uvec2 a, uvec2 b) { uint l = a.y + b.y; return uvec2(a.x + b.x + (l < a.y ? 1u : 0u), l); }
    uvec2 sub64(uvec2 a, uvec2 b) { return uvec2(a.x - b.x - (a.y < b.y ? 1u : 0u), a.y - b.y); }
    bool lt64(uvec2 a, uvec2 b) { return a.x < b.x || (a.x == b.x && a.y < b.y); }
    uvec2 shl64(uvec2 a, int n) { return n == 0 ? a : n < 32 ? uvec2((a.x << n) | (a.y >> (32 - n)), a.y << n) : uvec2(a.y << (n - 32), 0u); }
    uvec2 shrS(uvec2 a, int n) { // to the right, what falls out is kept in the last bit
        if (n == 0) return a;
        if (n < 32) return uvec2(a.x >> n, (a.y >> n) | (a.x << (32 - n)) | ((a.y << (32 - n)) != 0u ? 1u : 0u));
        if (n == 32) return uvec2(0u, a.x | (a.y != 0u ? 1u : 0u));
        if (n < 64) return uvec2(0u, (a.x >> (n - 32)) | (((a.x << (64 - n)) | a.y) != 0u ? 1u : 0u));
        return uvec2(0u, (a.x | a.y) != 0u ? 1u : 0u);
    }
    int top(uint x) { int n = 0; if (x >= 65536u) { x >>= 16; n += 16; } if (x >= 256u) { x >>= 8; n += 8; } if (x >= 16u) { x >>= 4; n += 4; } if (x >= 4u) { x >>= 2; n += 2; } return n + int(x >> 1); }
    // m has its first bit at 55 (three bits more than wanted): rounded to the nearest, ties to even
    uvec2 pack(uint sign, int e, uvec2 m) { uint r = m.y & 7u; m = uvec2(m.x >> 3, (m.y >> 3) | (m.x << 29)); if (r > 4u || (r == 4u && (m.y & 1u) == 1u)) m = add64(m, uvec2(0u, 1u)); if (e <= 0) return uvec2(sign, 0u); return add64(uvec2(sign | (uint(e - 1) << 20), 0u), m); }
    uvec2 fadd(uvec2 a, uvec2 b) {
        if (lt64(uvec2(a.x & 0x7fffffffu, a.y), uvec2(b.x & 0x7fffffffu, b.y))) { uvec2 t = a; a = b; b = t; }
        int ea = int((a.x >> 20) & 2047u), eb = int((b.x >> 20) & 2047u);
        if (eb == 0) return ea == 0 ? uvec2(a.x & b.x & 0x80000000u, 0u) : a;
        uvec2 ma = shl64(uvec2((a.x & 0xfffffu) | 0x100000u, a.y), 3), mb = shrS(shl64(uvec2((b.x & 0xfffffu) | 0x100000u, b.y), 3), min(ea - eb, 63));
        uint sign = a.x & 0x80000000u;
        if (((a.x ^ b.x) & 0x80000000u) == 0u) { uvec2 m = add64(ma, mb); if (m.x >= 0x1000000u) { m = shrS(m, 1); ea++; } return pack(sign, ea, m); }
        uvec2 m = sub64(ma, mb);
        if ((m.x | m.y) == 0u) return uvec2(0u);
        int t = m.x != 0u ? 32 + top(m.x) : top(m.y); int n = 55 - t;
        return pack(sign, ea - n, shl64(m, n));
    }
    uvec2 fmul(uvec2 a, uvec2 b) {
        uint sign = (a.x ^ b.x) & 0x80000000u; int ea = int((a.x >> 20) & 2047u), eb = int((b.x >> 20) & 2047u);
        if (ea == 0 || eb == 0) return uvec2(sign, 0u);
        uint ah = (a.x & 0xfffffu) | 0x100000u, bh = (b.x & 0xfffffu) | 0x100000u;
        uvec2 ll = mul32(a.y, b.y), lh = mul32(a.y, bh), hl = mul32(ah, b.y), hh = mul32(ah, bh);
        uint c1 = ll.x; uint c = 0u; uint s = c1 + lh.y; c += s < c1 ? 1u : 0u; uint s2 = s + hl.y; c += s2 < s ? 1u : 0u;
        uvec2 hi = add64(hh, add64(uvec2(0u, lh.x), add64(uvec2(0u, hl.x), uvec2(0u, c))));
        // product = hi : s2 : ll.y, its first bit at 104 or 105; the top 56 bits are wanted, the rest in the last one
        int e = ea + eb - 1023; uvec2 m = uvec2((hi.x << 15) | (hi.y >> 17), (hi.y << 15) | (s2 >> 17)); bool rest = ((s2 << 15) | ll.y) != 0u;
        if (m.x >= 0x1000000u) { rest = rest || (m.y & 1u) != 0u; m = uvec2(m.x >> 1, (m.y >> 1) | (m.x << 31)); e++; }
        if (rest) m.y |= 1u;
        return pack(sign, e, m);
    }