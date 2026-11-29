// LinkScope Core — Offline CSP-Immune Full-Color Inline SVG Vector Flag Engine (216+ Custom Flags / 251 ISO Regions)
// Zero external flagcdn, zero <img>, zero inline style=, zero <clipPath>/url(#...) (<base href> & strict-CSP safe).

function _fNum(n) {
    return Number(n.toFixed(2));
}

function _fRect(x, y, w, h, fill) {
    return `<rect x="${_fNum(x)}" y="${_fNum(y)}" width="${_fNum(w)}" height="${_fNum(h)}" fill="${fill}"/>`;
}

function _fH(colors, weights) {
    const total = weights ? weights.reduce((a, b) => a + b, 0) : colors.length;
    let y = 0;
    let out = '';
    for (let i = 0; i < colors.length; i++) {
        const h = (weights ? weights[i] : 1) * 16 / total;
        const y0 = _fNum(y);
        const h0 = i === colors.length - 1 ? _fNum(16 - y0) : _fNum(h + 0.08);
        out += `<rect x="0" y="${y0}" width="24" height="${h0}" fill="${colors[i]}"/>`;
        y += h;
    }
    return out;
}

function _fV(colors, weights) {
    const total = weights ? weights.reduce((a, b) => a + b, 0) : colors.length;
    let x = 0;
    let out = '';
    for (let i = 0; i < colors.length; i++) {
        const w = (weights ? weights[i] : 1) * 24 / total;
        const x0 = _fNum(x);
        const w0 = i === colors.length - 1 ? _fNum(24 - x0) : _fNum(w + 0.08);
        out += `<rect x="${x0}" y="0" width="${w0}" height="16" fill="${colors[i]}"/>`;
        x += w;
    }
    return out;
}

function _fStar(cx, cy, r, fill, pts = 5, innerRatio = 0.382, rotDeg = -90) {
    const coords = [];
    for (let i = 0; i < pts * 2; i++) {
        const rad = ((rotDeg + i * (180 / pts)) * Math.PI) / 180;
        const len = i % 2 === 0 ? r : r * innerRatio;
        coords.push(`${_fNum(cx + Math.cos(rad) * len)},${_fNum(cy + Math.sin(rad) * len)}`);
    }
    return `<polygon points="${coords.join(' ')}" fill="${fill}"/>`;
}

function _fCrescent(cx, cy, r, fill, rotDeg = 0, innerScale = 0.84, offsetScale = 0.22) {
    const xRel = (1 - innerScale * innerScale + offsetScale * offsetScale) / (2 * offsetScale);
    const yRel = Math.sqrt(Math.max(0.01, 1 - xRel * xRel));
    const x1 = _fNum(cx + xRel * r);
    const y1 = _fNum(cy - yRel * r);
    const y2 = _fNum(cy + yRel * r);
    const rIn = _fNum(innerScale * r);
    const rOut = _fNum(r);
    const tr = rotDeg ? ` transform="rotate(${rotDeg} ${_fNum(cx)} ${_fNum(cy)})"` : '';
    return `<path d="M${x1},${y1} A${rOut},${rOut} 0 1,0 ${x1},${y2} A${rIn},${rIn} 0 1,1 ${x1},${y1} Z" fill="${fill}"${tr}/>`;
}

function _fNordic(bg, outer, inner) {
    let s = _fRect(0, 0, 24, 16, bg);
    if (inner) {
        s += _fRect(6.4, 0, 4.4, 16, outer) + _fRect(0, 5.8, 24, 4.4, outer);
        s += _fRect(7.4, 0, 2.4, 16, inner) + _fRect(0, 6.8, 24, 2.4, inner);
    } else {
        s += _fRect(7.0, 0, 3.2, 16, outer) + _fRect(0, 6.4, 24, 3.2, outer);
    }
    return s;
}

function _fUnionJack(w, h) {
    const dx = _fNum(w * 0.135);
    const dy = _fNum(h * 0.135);
    const rx = _fNum(w * 0.076);
    const ry = _fNum(h * 0.076);
    const hw = _fNum(w / 2);
    const hh = _fNum(h / 2);
    return (
        _fRect(0, 0, w, h, '#012169') +
        `<polygon points="0,0 ${dx},0 ${w},${_fNum(h - dy)} ${w},${h} ${_fNum(w - dx)},${h} 0,${dy}" fill="#FFFFFF"/>` +
        `<polygon points="0,${h} 0,${_fNum(h - dy)} ${_fNum(w - dx)},0 ${w},0 ${w},${dy} ${dx},${h}" fill="#FFFFFF"/>` +
        `<polygon points="0,0 0,${ry} ${_fNum(hw - rx)},${hh} ${hw},${hh}" fill="#C8102E"/>` +
        `<polygon points="${w},0 ${_fNum(w - rx)},0 ${hw},${_fNum(hh - ry)} ${hw},${hh}" fill="#C8102E"/>` +
        `<polygon points="${w},${h} ${w},${_fNum(h - ry)} ${_fNum(hw + rx)},${hh} ${hw},${hh}" fill="#C8102E"/>` +
        `<polygon points="0,${h} ${rx},${h} ${hw},${_fNum(hh + ry)} ${hw},${hh}" fill="#C8102E"/>` +
        _fRect(w * 0.4, 0, w * 0.2, h, '#FFFFFF') +
        _fRect(0, h * 0.35, w, h * 0.3, '#FFFFFF') +
        _fRect(w * 0.44, 0, w * 0.12, h, '#C8102E') +
        _fRect(0, h * 0.41, w, h * 0.18, '#C8102E')
    );
}

function _fDiagBL(tl, br, band, fimb, bw = 4.2, fw = 5.8) {
    const fy = _fNum(fw * 16 / 24);
    const by = _fNum(bw * 16 / 24);
    let s = `<polygon points="0,0 24,0 0,16" fill="${tl}"/><polygon points="24,0 24,16 0,16" fill="${br}"/>`;
    if (fimb) s += `<polygon points="0,16 0,${_fNum(16 - fy)} ${_fNum(24 - fw)},0 24,0 24,${fy} ${fw},16" fill="${fimb}"/>`;
    if (band) s += `<polygon points="0,16 0,${_fNum(16 - by)} ${_fNum(24 - bw)},0 24,0 24,${by} ${bw},16" fill="${band}"/>`;
    return s;
}

function _fDiagTL(tr, bl, band, fimb, bw = 3.8, fw = 5.4) {
    const fy = _fNum(fw * 16 / 24);
    const by = _fNum(bw * 16 / 24);
    let s = `<polygon points="0,0 24,0 24,16" fill="${tr}"/><polygon points="0,0 0,16 24,16" fill="${bl}"/>`;
    if (fimb) s += `<polygon points="0,0 ${fw},0 24,${_fNum(16 - fy)} 24,16 ${_fNum(24 - fw)},16 0,${fy}" fill="${fimb}"/>`;
    if (band) s += `<polygon points="0,0 ${bw},0 24,${_fNum(16 - by)} 24,16 ${_fNum(24 - bw)},16 0,${by}" fill="${band}"/>`;
    return s;
}

function _fTri(baseSvg, triColor, tipX = 10.5, inner = '') {
    return `${baseSvg}<polygon points="0,0 ${_fNum(tipX)},8 0,16" fill="${triColor}"/>${inner}`;
}

function _fSerrated(leftColor, rightColor, xBase = 6.2, teeth = 7) {
    const pts = [`0,0`, `${xBase},0`];
    const step = 16 / teeth;
    for (let i = 0; i < teeth; i++) {
        pts.push(`${_fNum(xBase + 2.2)},${_fNum(i * step + step / 2)}`);
        pts.push(`${xBase},${_fNum((i + 1) * step)}`);
    }
    pts.push('0,16');
    return _fRect(0, 0, 24, 16, rightColor) + `<polygon points="${pts.join(' ')}" fill="${leftColor}"/>`;
}

function _fSaltire(tb, lr, cross, w = 2.6) {
    const wy = _fNum(w * 16 / 24);
    return (
        _fRect(0, 0, 24, 16, lr) +
        `<polygon points="0,0 24,0 12,8" fill="${tb}"/><polygon points="0,16 24,16 12,8" fill="${tb}"/>` +
        `<polygon points="0,0 ${w},0 24,${_fNum(16 - wy)} 24,16 ${_fNum(24 - w)},16 0,${wy}" fill="${cross}"/>` +
        `<polygon points="0,16 0,${_fNum(16 - wy)} ${_fNum(24 - w)},0 24,0 24,${wy} ${w},16" fill="${cross}"/>`
    );
}

// Build US stars once (23 crisp staggered points inside 10.4x8.62 navy canton)
const _US_STARS = (() => {
    let s = '';
    const ys = [1.3, 2.8, 4.3, 5.8, 7.3];
    ys.forEach((y, row) => {
        const count = row % 2 === 0 ? 5 : 4;
        const startX = row % 2 === 0 ? 1.3 : 2.28;
        for (let i = 0; i < count; i++) {
            s += `<circle cx="${_fNum(startX + i * 1.95)}" cy="${y}" r="0.46" fill="#FFFFFF"/>`;
        }
    });
    return s;
})();

const _EU_STARS = (() => {
    let s = '';
    for (let i = 0; i < 12; i++) {
        const a = ((i * 30 - 90) * Math.PI) / 180;
        s += _fStar(12 + Math.cos(a) * 5.0, 8 + Math.sin(a) * 5.0, 0.92, '#FFCC00');
    }
    return s;
})();

const _SG_STARS = (() => {
    let s = '';
    for (let i = 0; i < 5; i++) {
        const a = ((i * 72 - 90) * Math.PI) / 180;
        s += _fStar(8.15 + Math.cos(a) * 1.52, 4.05 + Math.sin(a) * 1.52, 0.62, '#FFFFFF');
    }
    return s;
})();

const _HK_PETALS = (() => {
    let s = '';
    for (let i = 0; i < 5; i++) {
        const ang = i * 72;
        s += `<path d="M12,8 C10.4,6.4 10.6,3.3 12.6,2.8 C13.5,3.7 13.7,5.7 12,8 Z" fill="#FFFFFF" transform="rotate(${ang} 12 8)"/>`;
        s += `<circle cx="12.15" cy="5.05" r="0.34" fill="#DE2910" transform="rotate(${ang} 12 8)"/>`;
    }
    return s;
})();

const _KR_TRIGRAMS = (() => {
    const drawBar = (x, y, w, h, broken) => broken
        ? _fRect(x, y, w * 0.44, h, '#000000') + _fRect(x + w * 0.56, y, w * 0.44, h, '#000000')
        : _fRect(x, y, w, h, '#000000');
    const trig = (cx, cy, ang, pattern) => {
        let inner = '';
        pattern.forEach((broken, idx) => {
            inner += drawBar(cx - 2.0, cy - 1.5 + idx * 1.2, 4.0, 0.68, broken);
        });
        return `<g transform="rotate(${ang} ${cx} ${cy})">${inner}</g>`;
    };
    return (
        trig(4.8, 3.6, -34, [0, 0, 0]) +
        trig(19.2, 3.6, 34, [1, 0, 1]) +
        trig(4.8, 12.4, 34, [0, 1, 0]) +
        trig(19.2, 12.4, -34, [1, 1, 1])
    );
})();

export const FLAG_BUILDERS = {
    // --- Hero & Iconic Handcrafted Flags ---
    US: () => {
        let s = _fRect(0, 0, 24, 16, '#FFFFFF');
        for (let i = 0; i < 13; i += 2) s += _fRect(0, i * 16 / 13, 24, 1.24, '#B22234');
        return s + _fRect(0, 0, 10.4, 8.62, '#3C3B6E') + _US_STARS;
    },
    TW: () => _fRect(0, 0, 24, 16, '#FE0000') + _fRect(0, 0, 12, 8, '#000095') +
        _fStar(6, 4, 3.05, '#FFFFFF', 12, 0.54, -90) +
        '<circle cx="6" cy="4" r="1.66" fill="#000095"/><circle cx="6" cy="4" r="1.28" fill="#FFFFFF"/>',
    SG: () => _fH(['#EF3340', '#FFFFFF']) + _fCrescent(4.8, 4.0, 2.75, '#FFFFFF', 0, 0.86, 0.21) + _SG_STARS,
    JP: () => _fRect(0, 0, 24, 16, '#FFFFFF') + '<circle cx="12" cy="8" r="4.8" fill="#BC002D"/>',
    GB: () => _fUnionJack(24, 16),
    KR: () => _fRect(0, 0, 24, 16, '#FFFFFF') +
        '<g transform="rotate(33.7 12 8)"><circle cx="12" cy="8" r="3.9" fill="#CD2E3A"/><path d="M8.1,8 A3.9,3.9 0 0,0 15.9,8 A1.95,1.95 0 0,0 12,8 A1.95,1.95 0 0,1 8.1,8 Z" fill="#0047A0"/></g>' +
        _KR_TRIGRAMS,
    CN: () => _fRect(0, 0, 24, 16, '#EE1C25') + _fStar(4.5, 4.5, 2.35, '#FFFF00') +
        _fStar(8.4, 2.0, 0.78, '#FFFF00', 5, 0.382, -65) +
        _fStar(9.6, 3.7, 0.78, '#FFFF00', 5, 0.382, -45) +
        _fStar(9.6, 5.8, 0.78, '#FFFF00', 5, 0.382, -20) +
        _fStar(8.4, 7.5, 0.78, '#FFFF00', 5, 0.382, 0),
    HK: () => _fRect(0, 0, 24, 16, '#DE2910') + _HK_PETALS,
    MO: () => _fRect(0, 0, 24, 16, '#00785E') +
        '<path d="M12,5.6 C10.8,7.4 10.9,9.3 12,10.2 C13.1,9.3 13.2,7.4 12,5.6 Z" fill="#FFFFFF"/>' +
        '<path d="M9.1,7.5 C9.4,9.2 10.6,10.1 12,10.2 C10.8,9.1 10.2,8.1 9.1,7.5 Z" fill="#FFFFFF"/>' +
        '<path d="M14.9,7.5 C14.6,9.2 13.4,10.1 12,10.2 C13.2,9.1 13.8,8.1 14.9,7.5 Z" fill="#FFFFFF"/>' +
        '<path d="M6.8,11.3 Q12,10.5 17.2,11.3" fill="none" stroke="#FFFFFF" stroke-width="0.9"/>' +
        '<path d="M8.5,12.8 Q12,12.2 15.5,12.8" fill="none" stroke="#FFFFFF" stroke-width="0.65"/>' +
        _fStar(12, 3.4, 0.85, '#FFDE00') + _fStar(9.5, 4.3, 0.56, '#FFDE00') + _fStar(14.5, 4.3, 0.56, '#FFDE00') +
        _fStar(7.6, 5.9, 0.56, '#FFDE00') + _fStar(16.4, 5.9, 0.56, '#FFDE00'),
    CA: () => _fV(['#D80621', '#FFFFFF', '#D80621'], [1, 2, 1]) +
        '<path d="M12,2.4 L11.1,4.6 L9.9,4.2 L10.3,6.8 L8.7,5.7 L8.5,6.6 L7.3,6.4 L8.0,8.2 L7.4,8.9 L9.7,10.2 L9.4,11.2 L11.6,10.9 L11.6,13.6 L12.4,13.6 L12.4,10.9 L14.6,11.2 L14.3,10.2 L16.6,8.9 L16.0,8.2 L16.7,6.4 L15.5,6.6 L15.3,5.7 L13.7,6.8 L14.1,4.2 L12.9,4.6 Z" fill="#D80621"/>',
    AU: () => _fRect(0, 0, 24, 16, '#00008B') + _fUnionJack(12, 8) +
        _fStar(6, 12, 1.9, '#FFFFFF', 7, 0.45) +
        _fStar(18, 3.2, 0.95, '#FFFFFF', 7, 0.45) + _fStar(15.4, 7.0, 0.95, '#FFFFFF', 7, 0.45) +
        _fStar(20.6, 6.4, 0.95, '#FFFFFF', 7, 0.45) + _fStar(18, 12.6, 1.05, '#FFFFFF', 7, 0.45) +
        _fStar(19.6, 9.2, 0.62, '#FFFFFF'),
    NZ: () => _fRect(0, 0, 24, 16, '#00247D') + _fUnionJack(12, 8) +
        _fStar(18.2, 3.2, 1.15, '#FFFFFF') + _fStar(18.2, 3.2, 0.72, '#CC142B') +
        _fStar(15.6, 7.2, 1.1, '#FFFFFF') + _fStar(15.6, 7.2, 0.68, '#CC142B') +
        _fStar(20.6, 6.4, 1.0, '#FFFFFF') + _fStar(20.6, 6.4, 0.62, '#CC142B') +
        _fStar(18.2, 12.6, 1.25, '#FFFFFF') + _fStar(18.2, 12.6, 0.8, '#CC142B'),
    EU: () => _fRect(0, 0, 24, 16, '#003399') + _EU_STARS,
    BR: () => _fRect(0, 0, 24, 16, '#009C3B') +
        '<polygon points="12,1.6 21.8,8 12,14.4 2.2,8" fill="#FFDF00"/>' +
        '<circle cx="12" cy="8" r="3.45" fill="#002776"/>' +
        '<path d="M8.7,7.5 Q12,6.3 15.3,8.7" fill="none" stroke="#FFFFFF" stroke-width="0.72"/>',
    IN: () => _fH(['#FF9933', '#FFFFFF', '#138808']) +
        '<circle cx="12" cy="8" r="2.05" fill="none" stroke="#000080" stroke-width="0.46"/>' +
        '<circle cx="12" cy="8" r="0.45" fill="#000080"/>' +
        '<path d="M12,6 V10 M10,8 H14 M10.6,6.6 L13.4,9.4 M13.4,6.6 L10.6,9.4" fill="none" stroke="#000080" stroke-width="0.28"/>',
    CH: () => _fRect(0, 0, 24, 16, '#D52B1E') + _fRect(10.3, 3.2, 3.4, 9.6, '#FFFFFF') + _fRect(7.2, 6.3, 9.6, 3.4, '#FFFFFF'),
    IL: () => _fRect(0, 0, 24, 16, '#FFFFFF') + _fRect(0, 1.5, 24, 2.0, '#0038B8') + _fRect(0, 12.5, 24, 2.0, '#0038B8') +
        '<polygon points="12,4.7 14.8,9.6 9.2,9.6" fill="none" stroke="#0038B8" stroke-width="0.72"/>' +
        '<polygon points="12,11.3 14.8,6.4 9.2,6.4" fill="none" stroke="#0038B8" stroke-width="0.72"/>',
    MY: () => {
        let s = _fRect(0, 0, 24, 16, '#FFFFFF');
        for (let i = 0; i < 14; i += 2) s += _fRect(0, i * 16 / 14, 24, 1.18, '#CC0001');
        return s + _fRect(0, 0, 11.8, 9.15, '#010066') + _fCrescent(4.85, 4.55, 2.75, '#FFCC00', 0, 0.85, 0.22) + _fStar(8.35, 4.55, 1.85, '#FFCC00', 14, 0.48);
    },
    PH: () => _fTri(_fH(['#0038A8', '#CE1126']), '#FFFFFF', 10.6,
        _fStar(3.8, 8, 2.15, '#FCD116', 8, 0.54) + '<circle cx="3.8" cy="8" r="1.15" fill="#FCD116"/>' +
        _fStar(1.5, 2.3, 0.72, '#FCD116') + _fStar(1.5, 13.7, 0.72, '#FCD116') + _fStar(8.4, 8, 0.72, '#FCD116')),
    GR: () => {
        let s = _fRect(0, 0, 24, 16, '#FFFFFF');
        for (let i = 0; i < 9; i += 2) s += _fRect(0, i * 16 / 9, 24, 1.82, '#0D5EAF');
        return s + _fRect(0, 0, 8.9, 8.9, '#0D5EAF') + _fRect(3.6, 0, 1.7, 8.9, '#FFFFFF') + _fRect(0, 3.6, 8.9, 1.7, '#FFFFFF');
    },
    ZA: () => _fH(['#E03C31', '#001489']) +
        '<polygon points="0,0 4.6,0 11.8,5.5 24,5.5 24,10.5 11.8,10.5 4.6,16 0,16" fill="#FFFFFF"/>' +
        '<polygon points="0,1.5 3.6,1.5 10.7,6.7 24,6.7 24,9.3 10.7,9.3 3.6,14.5 0,14.5" fill="#007749"/>' +
        '<polygon points="0,3.1 7.3,8 0,12.9" fill="#FFB81C"/>' +
        '<polygon points="0,4.5 5.3,8 0,11.5" fill="#000000"/>',
    SA: () => _fRect(0, 0, 24, 16, '#006C35') +
        '<path d="M5.6,5.8 H18.4 M6.9,7.4 H17.1 M8.4,4.3 H15.6" fill="none" stroke="#FFFFFF" stroke-width="1.05" stroke-linecap="round"/>' +
        '<path d="M17.6,10.9 H6.6 M15.7,9.8 V12.0" fill="none" stroke="#FFFFFF" stroke-width="0.88" stroke-linecap="round"/>',
    TR: () => _fRect(0, 0, 24, 16, '#E30A17') + _fCrescent(9.2, 8, 4.0, '#FFFFFF', 0, 0.82, 0.24) + _fStar(14.9, 8, 1.85, '#FFFFFF', 5, 0.382, -18),
    PK: () => _fV(['#FFFFFF', '#01411C'], [1, 3]) + _fCrescent(14.2, 8.2, 3.75, '#FFFFFF', -32, 0.84, 0.22) + _fStar(17.3, 5.2, 1.35, '#FFFFFF', 5, 0.382, -18),
    VN: () => _fRect(0, 0, 24, 16, '#DA251D') + _fStar(12, 8, 4.3, '#FFFF00'),
    TH: () => _fH(['#A51931', '#F4F5F8', '#2D2A4A', '#F4F5F8', '#A51931'], [1, 1, 2, 1, 1]),
    ES: () => _fH(['#AA151B', '#F1BF00', '#AA151B'], [1, 2, 1]) +
        _fRect(5.8, 5.8, 2.8, 4.2, '#AA151B') + _fRect(6.4, 6.4, 1.6, 2.6, '#F1BF00') + _fRect(5.6, 4.9, 3.2, 0.9, '#C60B1E'),
    PT: () => _fV(['#006600', '#FF0000'], [2, 3]) +
        '<circle cx="9.6" cy="8" r="3.1" fill="#FFCC00"/><path d="M8.1,6.4 H11.1 V8.7 C11.1,9.7 9.6,10.5 9.6,10.5 C9.6,10.5 8.1,9.7 8.1,8.7 Z" fill="#FF0000"/>' +
        '<path d="M8.8,7.0 H10.4 V8.6 C10.4,9.2 9.6,9.7 9.6,9.7 C9.6,9.7 8.8,9.2 8.8,8.6 Z" fill="#FFFFFF"/>',
    MX: () => _fV(['#006847', '#FFFFFF', '#CE1126']) +
        '<circle cx="12" cy="8" r="1.9" fill="#8B5A2B"/><path d="M10.1,8.8 Q12,10.5 13.9,8.8" fill="none" stroke="#006847" stroke-width="0.75"/>',
    AR: () => _fH(['#74ACDF', '#FFFFFF', '#74ACDF']) + _fStar(12, 8, 2.0, '#F6B40E', 10, 0.55) + '<circle cx="12" cy="8" r="1.15" fill="#F6B40E"/>',
    CL: () => _fH(['#FFFFFF', '#D52B1E']) + _fRect(0, 0, 8.2, 8, '#0039A6') + _fStar(4.1, 4, 2.1, '#FFFFFF'),
    AE: () => _fH(['#00732F', '#FFFFFF', '#000000']) + _fRect(0, 0, 6.2, 16, '#FF0000'),
    QA: () => _fSerrated('#FFFFFF', '#8D1B3D', 6.4, 8),
    BH: () => _fSerrated('#FFFFFF', '#CE1126', 6.4, 5),
    KZ: () => _fRect(0, 0, 24, 16, '#00AFCA') + _fRect(1.6, 1.4, 1.2, 13.2, '#FEC50C') +
        _fStar(13.2, 7.2, 3.1, '#FEC50C', 16, 0.68) + '<circle cx="13.2" cy="7.2" r="2.0" fill="#FEC50C"/>' +
        '<path d="M9.6,11.0 Q13.2,12.6 16.8,11.0 Q13.2,11.6 9.6,11.0 Z" fill="#FEC50C"/>',
    LK: () => _fRect(0, 0, 24, 16, '#FFBE29') + _fRect(1.2, 1.2, 2.7, 13.6, '#00534E') + _fRect(4.3, 1.2, 2.7, 13.6, '#EB7400') +
        _fRect(7.8, 1.2, 15.0, 13.6, '#8D153A') +
        '<path d="M11.1,4.8 L12.0,4.8 L12.0,7.2 L14.5,6.4 L17.8,6.6 L19.4,5.4 L19.1,8.8 L18.3,11.3 L17.2,11.3 L17.3,9.2 L13.8,9.2 L12.7,11.3 L11.5,11.3 L12.4,8.6 L11.1,8.6 Z" fill="#FFBE29"/>' +
        '<circle cx="9.1" cy="2.5" r="0.6" fill="#FFBE29"/><circle cx="21.5" cy="2.5" r="0.6" fill="#FFBE29"/>' +
        '<circle cx="9.1" cy="13.5" r="0.6" fill="#FFBE29"/><circle cx="21.5" cy="13.5" r="0.6" fill="#FFBE29"/>',
    NP: () => _fRect(0, 0, 24, 16, '#F1F5F9') +
        '<polygon points="4.5,1.2 18.2,7.6 10.6,7.6 19.2,14.8 4.5,14.8" fill="#DC143C" stroke="#003893" stroke-width="1.05" stroke-linejoin="round"/>' +
        _fCrescent(8.6, 5.5, 1.45, '#FFFFFF', -90, 0.85, 0.25) + _fStar(8.6, 5.1, 0.68, '#FFFFFF', 8, 0.52) +
        _fStar(8.9, 11.4, 1.75, '#FFFFFF', 8, 0.55),

    // --- Equal Horizontal 2-Band & 3-Band Countries ---
    PL: () => _fH(['#FFFFFF', '#DC143C']),
    ID: () => _fH(['#CE1126', '#FFFFFF']),
    MC: () => _fH(['#CE1126', '#FFFFFF']),
    UA: () => _fH(['#0057B7', '#FFD700']),
    SM: () => _fH(['#FFFFFF', '#5EB6E4']) + '<circle cx="12" cy="8" r="1.6" fill="#C9A227"/>',
    HT: () => _fH(['#00209F', '#D21034']) + _fRect(9.5, 6.0, 5.0, 4.0, '#FFFFFF') + '<circle cx="12" cy="8" r="1.1" fill="#006A4E"/>',
    LI: () => _fH(['#002B7F', '#CE1126']) + '<circle cx="5.2" cy="4.2" r="1.5" fill="#FFD83D"/>',
    DE: () => _fH(['#000000', '#DD0000', '#FFCE00']),
    NL: () => _fH(['#AE1C28', '#FFFFFF', '#21468B']),
    LU: () => _fH(['#EA141D', '#FFFFFF', '#51ADDA']),
    RU: () => _fH(['#FFFFFF', '#0039A6', '#D52B1E']),
    AT: () => _fH(['#ED2939', '#FFFFFF', '#ED2939']),
    HU: () => _fH(['#CD2A3E', '#FFFFFF', '#436F4D']),
    BG: () => _fH(['#FFFFFF', '#00966E', '#D62612']),
    EE: () => _fH(['#0072CE', '#000000', '#FFFFFF']),
    LT: () => _fH(['#FDB913', '#006A44', '#C1272D']),
    AM: () => _fH(['#D90012', '#0033A0', '#F2A800']),
    BO: () => _fH(['#D52B1E', '#F9E300', '#007934']),
    GA: () => _fH(['#009E60', '#FCD116', '#3A75C4']),
    SL: () => _fH(['#1EB53A', '#FFFFFF', '#0072C6']),
    YE: () => _fH(['#CE1126', '#FFFFFF', '#000000']),
    EG: () => _fH(['#CE1126', '#FFFFFF', '#000000']) + '<polygon points="12,5.9 13.4,7.4 12.7,10.1 11.3,10.1 10.6,7.4" fill="#C09300"/>',
    IQ: () => _fH(['#CE1126', '#FFFFFF', '#000000']) + _fRect(7.5, 7.1, 9.0, 1.8, '#007A3D'),
    SY: () => _fH(['#007A3D', '#FFFFFF', '#000000']) + _fStar(7.6, 8, 1.25, '#CE1126') + _fStar(12, 8, 1.25, '#CE1126') + _fStar(16.4, 8, 1.25, '#CE1126'),
    IR: () => _fH(['#239F40', '#FFFFFF', '#DA0000']) + '<circle cx="12" cy="8" r="1.55" fill="#DA0000"/>',
    GH: () => _fH(['#CF0921', '#FCD116', '#006B3F']) + _fStar(12, 8, 2.05, '#000000'),
    ET: () => _fH(['#078930', '#FCDD09', '#DA121A']) + '<circle cx="12" cy="8" r="3.4" fill="#0F47AF"/>' + _fStar(12, 8, 2.2, '#FCDD09'),
    MM: () => _fH(['#FECB00', '#34B233', '#EA2839']) + _fStar(12, 8.2, 3.9, '#FFFFFF'),
    BF: () => _fH(['#EF2B2D', '#009E49']) + _fStar(12, 8, 2.5, '#FCD116'),
    HR: () => _fH(['#FF0000', '#FFFFFF', '#171796']) + _fRect(10.1, 5.2, 3.8, 5.0, '#FF0000') + _fRect(10.7, 5.8, 1.2, 1.2, '#FFFFFF') + _fRect(12.1, 7.2, 1.2, 1.2, '#FFFFFF') + _fRect(10.7, 8.6, 1.2, 1.2, '#FFFFFF'),
    RS: () => _fH(['#C6363C', '#0C4076', '#FFFFFF']) + _fRect(6.2, 5.0, 3.4, 5.4, '#C6363C') + _fRect(6.8, 4.1, 2.2, 1.0, '#EDB92E') + '<circle cx="7.9" cy="7.7" r="1.15" fill="#FFFFFF"/>',
    SI: () => _fH(['#FFFFFF', '#005DA4', '#ED1C24']) + _fRect(4.2, 3.5, 3.0, 3.4, '#005DA4') + '<polygon points="4.5,6.5 5.7,4.9 6.9,6.5" fill="#FFFFFF"/>',
    SK: () => _fH(['#FFFFFF', '#0B4EA2', '#EE1C25']) + '<path d="M4.6,4.5 H9.0 V8.2 C9.0,10.0 6.8,11.1 6.8,11.1 C6.8,11.1 4.6,10.0 4.6,8.2 Z" fill="#EE1C25" stroke="#FFFFFF" stroke-width="0.45"/>' + _fRect(6.45, 5.4, 0.7, 4.0, '#FFFFFF') + _fRect(5.5, 6.4, 2.6, 0.65, '#FFFFFF') + _fRect(5.3, 7.6, 3.0, 0.65, '#FFFFFF'),
    PY: () => _fH(['#D52B1E', '#FFFFFF', '#0038A8']) + '<circle cx="12" cy="8" r="1.5" fill="#FCD116"/>',
    VE: () => _fH(['#FFCC00', '#00247D', '#CF142B']) + _fStar(8.8, 8.6, 0.65, '#FFFFFF') + _fStar(10.3, 7.4, 0.65, '#FFFFFF') + _fStar(12, 7.0, 0.65, '#FFFFFF') + _fStar(13.7, 7.4, 0.65, '#FFFFFF') + _fStar(15.2, 8.6, 0.65, '#FFFFFF'),
    NI: () => _fH(['#0067C6', '#FFFFFF', '#0067C6']) + '<polygon points="12,6.4 13.6,9.3 10.4,9.3" fill="#F6B40E"/>',
    SV: () => _fH(['#0F47AF', '#FFFFFF', '#0F47AF']) + '<circle cx="12" cy="8" r="1.45" fill="#C9A227"/>',
    HN: () => _fH(['#00BCE4', '#FFFFFF', '#00BCE4']) + _fStar(12, 8, 0.72, '#00BCE4') + _fStar(9.2, 6.7, 0.65, '#00BCE4') + _fStar(9.2, 9.3, 0.65, '#00BCE4') + _fStar(14.8, 6.7, 0.65, '#00BCE4') + _fStar(14.8, 9.3, 0.65, '#00BCE4'),
    NE: () => _fH(['#E05206', '#FFFFFF', '#0DB02B']) + '<circle cx="12" cy="8" r="1.9" fill="#E05206"/>',
    TJ: () => _fH(['#CC0000', '#FFFFFF', '#006600'], [2, 3, 2]) + _fRect(10.2, 7.4, 3.6, 1.5, '#F8C300') + _fStar(12, 6.2, 0.72, '#F8C300'),
    AZ: () => _fH(['#00B5E2', '#EF3340', '#509E2F']) + _fCrescent(11.3, 8, 2.0, '#FFFFFF') + _fStar(13.9, 8, 0.95, '#FFFFFF', 8, 0.45),
    UZ: () => _fH(['#0099B5', '#CE1126', '#FFFFFF', '#CE1126', '#1EB53A'], [10, 1, 10, 1, 10]) + _fCrescent(4.2, 2.6, 1.7, '#FFFFFF') + _fStar(7.3, 2.0, 0.55, '#FFFFFF') + _fStar(9.0, 2.0, 0.55, '#FFFFFF') + _fStar(7.3, 3.4, 0.55, '#FFFFFF') + _fStar(9.0, 3.4, 0.55, '#FFFFFF'),
    LY: () => _fH(['#E70013', '#000000', '#239E46'], [1, 2, 1]) + _fCrescent(11.4, 8, 2.25, '#FFFFFF') + _fStar(14.2, 8, 0.95, '#FFFFFF'),
    KE: () => _fH(['#000000', '#FFFFFF', '#BB0000', '#FFFFFF', '#006600'], [6, 1, 6, 1, 6]) + '<ellipse cx="12" cy="8" rx="2.1" ry="4.2" fill="#BB0000" stroke="#FFFFFF" stroke-width="0.55"/><ellipse cx="12" cy="8" rx="0.7" ry="1.8" fill="#000000"/>',
    MW: () => _fH(['#000000', '#CE1126', '#339E35']) + '<path d="M8.4,5.3 A3.6,3.6 0 0,1 15.6,5.3 Z" fill="#CE1126"/>',
    LS: () => _fH(['#00209F', '#FFFFFF', '#009543'], [3, 4, 3]) + '<polygon points="12,5.6 13.9,10.1 10.1,10.1" fill="#000000"/>',
    SZ: () => _fH(['#3E5EB9', '#FFD900', '#B10C0C', '#FFD900', '#3E5EB9'], [3, 1, 8, 1, 3]) + '<ellipse cx="12" cy="8" rx="3.4" ry="1.9" fill="#000000" stroke="#FFFFFF" stroke-width="0.45"/>',
    RW: () => _fH(['#20603D', '#FAD201', '#00A1DE'].reverse(), [2, 1, 1]) + _fStar(19.0, 3.6, 2.0, '#E5BE01', 12, 0.55),
    MU: () => _fH(['#EA2839', '#1A206D', '#FFD500', '#00A551']),
    GM: () => _fH(['#CE1126', '#FFFFFF', '#0C1C8C', '#FFFFFF', '#3A7728'], [6, 1, 4, 1, 6]),
    BW: () => _fH(['#75AADB', '#FFFFFF', '#000000', '#FFFFFF', '#75AADB'], [9, 1.5, 4, 1.5, 9]),
    SR: () => _fH(['#377E3F', '#FFFFFF', '#B40A2D', '#FFFFFF', '#377E3F'], [2, 1, 4, 1, 2]) + _fStar(12, 8, 2.35, '#ECC81D'),
    LB: () => _fH(['#ED1C24', '#FFFFFF', '#ED1C24'], [1, 2, 1]) + '<polygon points="12,4.4 14.9,9.6 13.0,9.6 13.0,11.4 11.0,11.4 11.0,9.6 9.1,9.6" fill="#00A651"/>',
    LV: () => _fH(['#9E3039', '#FFFFFF', '#9E3039'], [2, 1, 2]),
    CO: () => _fH(['#FCD116', '#003893', '#CE1126'], [2, 1, 1]),
    EC: () => _fH(['#FFD100', '#0033A0', '#EF3340'], [2, 1, 1]) + '<circle cx="12" cy="7.8" r="2.0" fill="#8B5A2B" stroke="#FFD100" stroke-width="0.45"/>',
    LA: () => _fH(['#CE1126', '#002868', '#CE1126'], [1, 2, 1]) + '<circle cx="12" cy="8" r="3.1" fill="#FFFFFF"/>',
    KH: () => _fH(['#032EA1', '#E00025', '#032EA1'], [1, 2, 1]) + '<polygon points="7.5,11.1 8.5,8.2 9.5,8.2 10.2,6.4 11.1,6.4 12,4.8 12.9,6.4 13.8,6.4 14.5,8.2 15.5,8.2 16.5,11.1" fill="#FFFFFF"/>',
    CR: () => _fH(['#002B7F', '#FFFFFF', '#CE1126', '#FFFFFF', '#002B7F'], [1, 1, 2, 1, 1]),
    KP: () => _fH(['#024FA2', '#FFFFFF', '#ED1C27', '#FFFFFF', '#024FA2'], [2.5, 0.7, 9.6, 0.7, 2.5]) + '<circle cx="8.2" cy="8" r="3.3" fill="#FFFFFF"/>' + _fStar(8.2, 8, 2.8, '#ED1C27'),
    UG: () => _fH(['#000000', '#FCDC04', '#D90000', '#000000', '#FCDC04', '#D90000']) + '<circle cx="12" cy="8" r="2.5" fill="#FFFFFF"/><circle cx="12" cy="8" r="1.2" fill="#9CA3AF"/>',
    ZW: () => _fH(['#006400', '#FFD200', '#D40000', '#000000', '#D40000', '#FFD200', '#006400']) +
        '<polygon points="0,0 10.1,8 0,16" fill="#000000"/><polygon points="0,0.8 9.1,8 0,15.2" fill="#FFFFFF"/>' +
        _fStar(3.6, 8, 2.2, '#D40000'),
    BZ: () => _fH(['#D90F19', '#171696', '#D90F19'], [1, 8, 1]) + '<circle cx="12" cy="8" r="3.8" fill="#FFFFFF"/><circle cx="12" cy="8" r="2.8" fill="none" stroke="#16A34A" stroke-width="0.9"/>',

    // --- Vertical Tricolors, Bicolors & Hoist Panels ---
    FR: () => _fV(['#002395', '#FFFFFF', '#ED2939']),
    IT: () => _fV(['#009246', '#FFFFFF', '#CE2B37']),
    IE: () => _fV(['#169B62', '#FFFFFF', '#FF883E']),
    CI: () => _fV(['#F77F00', '#FFFFFF', '#009E60']),
    BE: () => _fV(['#000000', '#FDDA24', '#EF3340']),
    RO: () => _fV(['#002B7F', '#FCD116', '#CE1126']),
    TD: () => _fV(['#002664', '#FECB00', '#C60C30']),
    ML: () => _fV(['#14B53A', '#FCD116', '#CE1126']),
    GN: () => _fV(['#CE1126', '#FCD116', '#009460']),
    NG: () => _fV(['#008751', '#FFFFFF', '#008751']),
    PE: () => _fV(['#D91023', '#FFFFFF', '#D91023']),
    SN: () => _fV(['#00853F', '#FDEF42', '#E31B23']) + _fStar(12, 8, 2.2, '#00853F'),
    CM: () => _fV(['#007A5E', '#CE1126', '#FCD116']) + _fStar(12, 8, 2.2, '#FCD116'),
    GT: () => _fV(['#4997D0', '#FFFFFF', '#4997D0']) + '<circle cx="12" cy="8" r="1.7" fill="#15803D"/>',
    MD: () => _fV(['#0046AE', '#FFD200', '#CC092F']) + '<polygon points="12,5.6 13.7,8.0 12,10.4 10.3,8.0" fill="#8B5A2B"/>',
    AD: () => _fV(['#0018A8', '#FEDF00', '#D52B1E']) + _fRect(10.5, 6.2, 3.0, 3.6, '#C8102E'),
    BB: () => _fV(['#00267F', '#FFC726', '#00267F']) + '<path d="M12,4.8 V11.2 M9.8,6.2 L10.3,9.2 H13.7 L14.2,6.2" fill="none" stroke="#000000" stroke-width="1.05" stroke-linecap="round"/>',
    VC: () => _fV(['#0072C6', '#FCD116', '#009E60'], [1, 2, 1]) +
        '<polygon points="10.2,6.2 11.3,8 10.2,9.8 9.1,8" fill="#009E60"/>' +
        '<polygon points="13.8,6.2 14.9,8 13.8,9.8 12.7,8" fill="#009E60"/>' +
        '<polygon points="12,8.6 13.1,10.4 12,12.2 10.9,10.4" fill="#009E60"/>',
    MN: () => _fV(['#DA2032', '#0066B3', '#DA2032']) + _fRect(2.7, 5.2, 2.6, 5.8, '#FFD900') + '<circle cx="4.0" cy="4.0" r="1.15" fill="#FFD900"/>',
    NF: () => _fV(['#007B3D', '#FFFFFF', '#007B3D'], [1, 1.4, 1]) + '<polygon points="12,3.2 14.8,11.6 12.8,11.6 12.8,13.0 11.2,13.0 11.2,11.6 9.2,11.6" fill="#007B3D"/>',
    DZ: () => _fV(['#006233', '#FFFFFF']) + _fCrescent(11.6, 8, 3.6, '#D21034') + _fStar(14.3, 8, 1.4, '#D21034'),
    MT: () => _fV(['#FFFFFF', '#CF142B']) + _fRect(3.1, 1.6, 1.1, 3.2, '#94A3B8') + _fRect(2.05, 2.65, 3.2, 1.1, '#94A3B8') + _fRect(3.3, 1.9, 0.7, 2.6, '#CBD5E1') + _fRect(2.35, 2.85, 2.6, 0.7, '#CBD5E1'),
    VA: () => _fV(['#FFE000', '#FFFFFF']) + '<circle cx="18" cy="8.5" r="2.2" fill="#C9A227"/>',
    AF: () => _fV(['#000000', '#BF0000', '#009900']) + '<circle cx="12" cy="8" r="2.1" fill="#F59E0B"/>',
    MG: () => _fH(['#FC3D32', '#007E3A']) + _fRect(0, 0, 8, 16, '#FFFFFF'),
    BJ: () => _fH(['#FCD116', '#E8112D']) + _fRect(0, 0, 9.6, 16, '#008751'),
    GW: () => _fH(['#FCD116', '#009E49']) + _fRect(0, 0, 8, 16, '#CE1126') + _fStar(4.0, 8, 2.3, '#000000'),
    OM: () => _fH(['#FFFFFF', '#DB161B', '#008000']) + _fRect(0, 0, 7.2, 16, '#DB161B') + '<circle cx="3.6" cy="4.0" r="1.5" fill="#FFFFFF"/>',
    BY: () => _fH(['#CF101A', '#007C30'], [2, 1]) + _fRect(0, 0, 3.2, 16, '#FFFFFF') + '<path d="M1.6,1 V15" fill="none" stroke="#CF101A" stroke-width="1.4" stroke-dasharray="1.5 1.2"/>',
    TM: () => _fRect(0, 0, 24, 16, '#00843D') + _fRect(3.2, 0, 3.4, 16, '#9E1B32') +
        '<circle cx="4.9" cy="3.2" r="0.9" fill="#F59E0B"/><circle cx="4.9" cy="8.0" r="0.9" fill="#F59E0B"/><circle cx="4.9" cy="12.8" r="0.9" fill="#F59E0B"/>' +
        _fCrescent(13.6, 4.5, 2.25, '#FFFFFF', -142, 0.85, 0.22) + _fStar(9.6, 2.6, 0.55, '#FFFFFF') + _fStar(11.1, 3.0, 0.55, '#FFFFFF') + _fStar(8.9, 4.1, 0.55, '#FFFFFF') + _fStar(10.3, 4.6, 0.55, '#FFFFFF') + _fStar(9.4, 5.8, 0.55, '#FFFFFF'),

    // --- Nordic & Centered Crosses / Quarters ---
    SE: () => _fNordic('#006AA7', '#FECC00'),
    DK: () => _fNordic('#C8102E', '#FFFFFF'),
    FI: () => _fNordic('#FFFFFF', '#003580'),
    NO: () => _fNordic('#BA0C2F', '#FFFFFF', '#00205B'),
    IS: () => _fNordic('#02529C', '#FFFFFF', '#DC1E35'),
    FO: () => _fNordic('#FFFFFF', '#0065BD', '#ED2939'),
    AX: () => _fNordic('#0053A5', '#FFCE00', '#D21034'),
    GE: () => _fRect(0, 0, 24, 16, '#FFFFFF') + _fRect(10.4, 0, 3.2, 16, '#FF0000') + _fRect(0, 6.4, 24, 3.2, '#FF0000') +
        _fRect(4.5, 2.0, 1.0, 2.6, '#FF0000') + _fRect(3.7, 2.8, 2.6, 1.0, '#FF0000') +
        _fRect(18.5, 2.0, 1.0, 2.6, '#FF0000') + _fRect(17.7, 2.8, 2.6, 1.0, '#FF0000') +
        _fRect(4.5, 11.4, 1.0, 2.6, '#FF0000') + _fRect(3.7, 12.2, 2.6, 1.0, '#FF0000') +
        _fRect(18.5, 11.4, 1.0, 2.6, '#FF0000') + _fRect(17.7, 12.2, 2.6, 1.0, '#FF0000'),
    JM: () => _fSaltire('#009B3A', '#000000', '#FED100', 2.8),
    DO: () => _fRect(0, 0, 12, 8, '#002D62') + _fRect(12, 0, 12, 8, '#CE1126') + _fRect(0, 8, 12, 8, '#CE1126') + _fRect(12, 8, 12, 8, '#002D62') +
        _fRect(10.4, 0, 3.2, 16, '#FFFFFF') + _fRect(0, 6.4, 24, 3.2, '#FFFFFF') + '<circle cx="12" cy="8" r="1.2" fill="#15803D"/>',
    PA: () => _fRect(0, 0, 12, 8, '#FFFFFF') + _fRect(12, 0, 12, 8, '#DA121A') + _fRect(0, 8, 12, 8, '#072357') + _fRect(12, 8, 12, 8, '#FFFFFF') +
        _fStar(6, 4, 2.0, '#072357') + _fStar(18, 12, 2.0, '#DA121A'),
    BI: () => _fSaltire('#CE1126', '#1EB53A', '#FFFFFF', 2.6) + '<circle cx="12" cy="8" r="3.9" fill="#FFFFFF"/>' +
        _fStar(12, 6.1, 1.05, '#CE1126', 6, 0.52) + _fStar(10.3, 9.1, 1.05, '#CE1126', 6, 0.52) + _fStar(13.7, 9.1, 1.05, '#CE1126', 6, 0.52),
    DM: () => _fRect(0, 0, 24, 16, '#006B3F') + _fRect(10.2, 0, 3.6, 16, '#FCD116') + _fRect(0, 6.2, 24, 3.6, '#FCD116') +
        _fRect(11.1, 0, 1.8, 16, '#000000') + _fRect(0, 7.1, 24, 1.8, '#000000') + '<circle cx="12" cy="8" r="3.2" fill="#D41C30"/><circle cx="12" cy="8" r="1.3" fill="#6D28D9"/>',
    JE: () => _fSaltire('#FFFFFF', '#FFFFFF', '#DA121A', 2.4) + '<circle cx="12" cy="2.6" r="1.2" fill="#FACC15"/>',
    GG: () => _fRect(0, 0, 24, 16, '#FFFFFF') + _fRect(10.0, 0, 4.0, 16, '#E8112D') + _fRect(0, 6.0, 24, 4.0, '#E8112D') +
        _fRect(11.2, 1.4, 1.6, 13.2, '#F9DD16') + _fRect(2.2, 7.2, 19.6, 1.6, '#F9DD16'),
    IM: () => _fRect(0, 0, 24, 16, '#CF142B') + _fStar(12, 8, 4.2, '#FFFFFF', 3, 0.35),

    // --- Canton Flags ---
    LR: () => {
        let s = _fRect(0, 0, 24, 16, '#FFFFFF');
        for (let i = 0; i < 11; i += 2) s += _fRect(0, i * 16 / 11, 24, 1.5, '#BF0A30');
        return s + _fRect(0, 0, 7.6, 7.3, '#002868') + _fStar(3.8, 3.65, 2.0, '#FFFFFF');
    },
    UY: () => {
        let s = _fRect(0, 0, 24, 16, '#FFFFFF');
        for (let i = 1; i < 9; i += 2) s += _fRect(0, i * 16 / 9, 24, 1.82, '#0038A8');
        return s + _fRect(0, 0, 8.9, 8.9, '#FFFFFF') + _fStar(4.45, 4.45, 2.6, '#FCD116', 10, 0.55) + '<circle cx="4.45" cy="4.45" r="1.4" fill="#FCD116"/>';
    },
    TG: () => _fH(['#006A4E', '#FFCE00', '#006A4E', '#FFCE00', '#006A4E']) + _fRect(0, 0, 9.6, 9.6, '#D21034') + _fStar(4.8, 4.8, 2.6, '#FFFFFF'),
    WS: () => _fRect(0, 0, 24, 16, '#CE1126') + _fRect(0, 0, 12, 8, '#002B7F') +
        _fStar(6, 1.8, 0.9, '#FFFFFF') + _fStar(3.8, 4.2, 0.85, '#FFFFFF') + _fStar(8.2, 3.8, 0.85, '#FFFFFF') + _fStar(6, 6.4, 1.0, '#FFFFFF'),
    TO: () => _fRect(0, 0, 24, 16, '#C10000') + _fRect(0, 0, 10.5, 8, '#FFFFFF') + _fRect(4.5, 1.4, 1.5, 5.2, '#C10000') + _fRect(2.65, 3.25, 5.2, 1.5, '#C10000'),
    FJ: () => _fRect(0, 0, 24, 16, '#68BFE5') + _fUnionJack(12, 8) + _fRect(16.2, 5.2, 4.2, 5.6, '#FFFFFF') + _fRect(16.2, 5.2, 4.2, 1.6, '#CE1126'),
    TV: () => _fRect(0, 0, 24, 16, '#5B97B1') + _fUnionJack(12, 8) + _fStar(14.5, 12.2, 0.9, '#FFCE00') + _fStar(17.5, 10.2, 0.9, '#FFCE00') + _fStar(20.5, 8.2, 0.9, '#FFCE00') + _fStar(21.2, 4.2, 0.9, '#FFCE00'),
    BM: () => _fRect(0, 0, 24, 16, '#CF142B') + _fUnionJack(12, 8) + _fRect(16.5, 6.0, 3.6, 4.4, '#FFFFFF'),
    KY: () => _fRect(0, 0, 24, 16, '#00247D') + _fUnionJack(12, 8) + '<circle cx="18.2" cy="8.2" r="2.6" fill="#FFFFFF"/><circle cx="18.2" cy="8.2" r="1.6" fill="#CF142B"/>',
    VG: () => _fRect(0, 0, 24, 16, '#00247D') + _fUnionJack(12, 8) + _fRect(16.6, 5.6, 3.4, 4.8, '#006A4E'),
    FK: () => _fRect(0, 0, 24, 16, '#00247D') + _fUnionJack(12, 8) + _fRect(16.6, 5.6, 3.4, 4.6, '#38BDF8'),
    GI: () => _fH(['#FFFFFF', '#DA000C'], [2, 1]) + _fRect(9.2, 3.2, 5.6, 7.2, '#DA000C') + _fRect(11.3, 8.4, 1.4, 4.0, '#FACC15'),

    // --- Hoist Triangles & Chevrons ---
    CZ: () => _fTri(_fH(['#FFFFFF', '#D7141A']), '#11457E', 11.4),
    CU: () => _fTri(_fH(['#002A8F', '#FFFFFF', '#002A8F', '#FFFFFF', '#002A8F']), '#CF142B', 10.6, _fStar(3.8, 8, 2.25, '#FFFFFF')),
    PR: () => _fTri(_fH(['#ED0000', '#FFFFFF', '#ED0000', '#FFFFFF', '#ED0000']), '#0050F0', 10.6, _fStar(3.8, 8, 2.25, '#FFFFFF')),
    PS: () => _fTri(_fH(['#000000', '#FFFFFF', '#007A3D']), '#CE1126', 9.6),
    JO: () => _fTri(_fH(['#000000', '#FFFFFF', '#007A3D']), '#CE1126', 10.4, _fStar(3.5, 8, 1.45, '#FFFFFF', 7, 0.45)),
    SD: () => _fTri(_fH(['#D21034', '#FFFFFF', '#000000']), '#007229', 9.6),
    KW: () => _fH(['#007A3D', '#FFFFFF', '#CE1126']) + '<polygon points="0,0 6.2,5.33 6.2,10.67 0,16" fill="#000000"/>',
    SS: () => _fTri(_fH(['#000000', '#FFFFFF', '#DA121A', '#FFFFFF', '#078930'], [6, 1, 6, 1, 6]), '#0F47AF', 10.2, _fStar(3.7, 8, 2.1, '#FCDD09')),
    DJ: () => _fTri(_fH(['#6AB2E7', '#12AD2B']), '#FFFFFF', 10.5, _fStar(3.7, 8, 2.15, '#D7141A')),
    BS: () => _fTri(_fH(['#00778B', '#FFC72C', '#00778B']), '#000000', 10.2),
    MZ: () => _fTri(_fH(['#007168', '#FFFFFF', '#000000', '#FFFFFF', '#FCE100'], [6, 1, 6, 1, 6]), '#D21034', 9.8, _fStar(3.5, 8, 2.0, '#FCE100')),
    ST: () => _fTri(_fH(['#12AD2B', '#FFCE00', '#12AD2B'], [2, 3, 2]), '#D21034', 8.2) + _fStar(12.2, 8, 1.7, '#000000') + _fStar(18.0, 8, 1.7, '#000000'),
    TL: () => _fTri(_fRect(0, 0, 24, 16, '#DC241F'), '#FFC726', 11.4, '<polygon points="0,0 7.8,8 0,16" fill="#000000"/>' + _fStar(2.8, 8, 1.85, '#FFFFFF', 5, 0.382, -108)),
    KM: () => _fTri(_fH(['#FFD100', '#FFFFFF', '#CE1126', '#3A75C4']), '#3D8E33', 10.2, _fCrescent(3.5, 8, 2.3, '#FFFFFF')),
    GQ: () => _fTri(_fH(['#3E9A00', '#FFFFFF', '#E32118']), '#0073CE', 7.4) + '<circle cx="13" cy="8" r="1.4" fill="#3E9A00"/>',
    ER: () => _fH(['#12AD2B', '#4189DD']) + '<polygon points="0,0 24,8 0,16" fill="#EA0437"/><circle cx="5.4" cy="8" r="2.2" fill="none" stroke="#FFC726" stroke-width="0.75"/>',
    GY: () => _fRect(0, 0, 24, 16, '#009E49') + '<polygon points="0,0 24,8 0,16" fill="#FFFFFF"/><polygon points="0,1.1 21.2,8 0,14.9" fill="#FCD116"/><polygon points="0,0 12.2,8 0,16" fill="#000000"/><polygon points="0,1.2 10.4,8 0,14.8" fill="#CE1126"/>',
    EH: () => _fTri(_fH(['#000000', '#FFFFFF', '#007A3D']), '#C4111B', 8.8) + _fCrescent(13.2, 8, 1.8, '#C4111B') + _fStar(15.2, 8, 0.8, '#C4111B'),

    // --- Diagonal & Geometric Flags ---
    TT: () => _fDiagTL('#CE1126', '#CE1126', '#000000', '#FFFFFF', 3.4, 4.9),
    TZ: () => _fDiagBL('#1EB53A', '#00A3DD', '#000000', '#FCD116', 3.6, 5.2),
    NA: () => _fDiagBL('#003580', '#009543', '#D21034', '#FFFFFF', 3.8, 5.2) + _fStar(4.6, 3.8, 2.1, '#FFCE00', 12, 0.55),
    CD: () => _fDiagBL('#007FFF', '#007FFF', '#CE1021', '#F7D618', 3.4, 4.8) + _fStar(4.2, 3.8, 2.3, '#F7D618'),
    CG: () => _fDiagBL('#009543', '#DC241F', '#FBDE4A', null, 5.4, 0),
    KN: () => _fDiagBL('#009E49', '#CE1126', '#000000', '#FCD116', 4.2, 5.6) + _fStar(7.6, 11.2, 1.5, '#FFFFFF') + _fStar(16.4, 4.8, 1.5, '#FFFFFF'),
    BN: () => _fDiagTL('#F7E017', '#F7E017', '#000000', '#FFFFFF', 2.4, 4.6) + '<circle cx="12" cy="8" r="2.3" fill="#CF1126"/>',
    SC: () => _fRect(0, 0, 24, 16, '#007A3D') +
        '<polygon points="0,16 0,0 8,0" fill="#003F87"/><polygon points="0,16 8,0 16,0" fill="#FCD856"/>' +
        '<polygon points="0,16 16,0 24,0 24,5.4" fill="#D62828"/><polygon points="0,16 24,5.4 24,10.7" fill="#FFFFFF"/>',
    PG: () => '<polygon points="0,0 24,0 24,16" fill="#CE1126"/><polygon points="0,0 0,16 24,16" fill="#000000"/>' +
        '<path d="M13.6,5.2 Q16.8,2.6 19.6,5.0 Q17.6,6.8 18.6,8.8 Q15.4,7.5 13.6,5.2 Z" fill="#FCD116"/>' +
        _fStar(5.2, 8.2, 0.85, '#FFFFFF') + _fStar(3.6, 10.6, 0.78, '#FFFFFF') + _fStar(6.8, 10.4, 0.78, '#FFFFFF') + _fStar(5.2, 13.2, 0.9, '#FFFFFF'),
    BT: () => '<polygon points="0,0 24,0 0,16" fill="#FFD520"/><polygon points="24,0 24,16 0,16" fill="#FF4E12"/>' +
        '<path d="M7.0,11.6 Q10.0,6.8 12.2,8.0 Q14.4,9.2 17.2,4.4" fill="none" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round"/>',
    SB: () => _fDiagBL('#0051BA', '#215B33', '#FCD116', null, 1.8, 0) +
        _fStar(2.8, 2.4, 0.85, '#FFFFFF') + _fStar(7.0, 2.4, 0.85, '#FFFFFF') + _fStar(4.9, 4.2, 0.85, '#FFFFFF') + _fStar(2.8, 6.0, 0.85, '#FFFFFF') + _fStar(7.0, 6.0, 0.85, '#FFFFFF'),
    AG: () => _fRect(0, 0, 24, 16, '#CE1126') + '<polygon points="0,0 24,0 12,16" fill="#000000"/>' +
        _fStar(12, 6.4, 3.0, '#FCD116', 10, 0.55) +
        '<polygon points="4.8,6.4 19.2,6.4 16.5,10.0 7.5,10.0" fill="#0072C6"/><polygon points="7.5,10.0 16.5,10.0 12,16" fill="#FFFFFF"/>',
    LC: () => _fRect(0, 0, 24, 16, '#66CCFF') + '<polygon points="12,2.2 17.4,13.6 6.6,13.6" fill="#FFFFFF"/><polygon points="12,4.0 16.2,13.6 7.8,13.6" fill="#000000"/><polygon points="12,8.2 17.4,13.6 6.6,13.6" fill="#FCD116"/>',
    BA: () => _fRect(0, 0, 24, 16, '#002395') + '<polygon points="6.2,0 18.6,0 18.6,16" fill="#FECB00"/>' +
        _fStar(4.4, 1.2, 0.88, '#FFFFFF') + _fStar(6.8, 4.3, 0.88, '#FFFFFF') + _fStar(9.2, 7.4, 0.88, '#FFFFFF') +
        _fStar(11.6, 10.5, 0.88, '#FFFFFF') + _fStar(14.0, 13.6, 0.88, '#FFFFFF'),
    GD: () => _fRect(0, 0, 24, 16, '#CE1126') + '<polygon points="2.2,2.0 21.8,2.0 12,8" fill="#FCD116"/><polygon points="2.2,14.0 21.8,14.0 12,8" fill="#FCD116"/>' +
        '<polygon points="2.2,2.0 2.2,14.0 12,8" fill="#007A5E"/><polygon points="21.8,2.0 21.8,14.0 12,8" fill="#007A5E"/>' +
        '<circle cx="12" cy="8" r="2.6" fill="#CE1126"/>' + _fStar(12, 8, 2.0, '#FCD116'),
    CF: () => _fH(['#003082', '#FFFFFF', '#289728', '#FFCE00']) + _fRect(10.2, 0, 3.6, 16, '#D21034') + _fStar(4.0, 2.0, 1.45, '#FFCE00'),

    // --- Disc, Solid & Unique National/Regional Flags ---
    BD: () => _fRect(0, 0, 24, 16, '#006A4E') + '<circle cx="10.8" cy="8" r="4.6" fill="#F42A41"/>',
    PW: () => _fRect(0, 0, 24, 16, '#4AADD6') + '<circle cx="10.4" cy="8" r="4.6" fill="#FFDE00"/>',
    TN: () => _fRect(0, 0, 24, 16, '#E70013') + '<circle cx="12" cy="8" r="4.2" fill="#FFFFFF"/>' + _fCrescent(11.6, 8, 2.75, '#E70013') + _fStar(13.4, 8, 1.15, '#E70013'),
    SO: () => _fRect(0, 0, 24, 16, '#4189DD') + _fStar(12, 8, 3.6, '#FFFFFF'),
    MA: () => _fRect(0, 0, 24, 16, '#C1272D') + _fStar(12, 8, 3.4, '#006233', 5, 0.382),
    KG: () => _fRect(0, 0, 24, 16, '#E8112D') + _fStar(12, 8, 4.3, '#FFEF00', 16, 0.68) + '<circle cx="12" cy="8" r="2.6" fill="#E8112D" stroke="#FFEF00" stroke-width="0.65"/>',
    AL: () => _fRect(0, 0, 24, 16, '#E41E20') +
        '<path d="M12,5.6 L10.7,4.2 L9.7,4.6 L10.7,6.2 L7.2,5.2 L7.8,6.7 L6.6,7.4 L8.6,8.2 L7.4,9.6 L10.2,9.2 L9.4,11.6 L11.1,10.6 L12,12.8 L12.9,10.6 L14.6,11.6 L13.8,9.2 L16.6,9.6 L15.4,8.2 L17.4,7.4 L16.2,6.7 L16.8,5.2 L13.3,6.2 L14.3,4.6 L13.3,4.2 Z" fill="#000000"/>',
    ME: () => _fRect(0, 0, 24, 16, '#D4AF37') + _fRect(1.1, 1.1, 21.8, 13.8, '#C40308') + '<circle cx="12" cy="8" r="3.0" fill="#D4AF37"/>',
    MK: () => _fRect(0, 0, 24, 16, '#D20000') +
        '<polygon points="0,0 3.2,0 12,8 0,2.4" fill="#FFE600"/><polygon points="24,0 20.8,0 12,8 24,2.4" fill="#FFE600"/>' +
        '<polygon points="0,16 3.2,16 12,8 0,13.6" fill="#FFE600"/><polygon points="24,16 20.8,16 12,8 24,13.6" fill="#FFE600"/>' +
        '<polygon points="10.8,0 13.2,0 12,8" fill="#FFE600"/><polygon points="10.8,16 13.2,16 12,8" fill="#FFE600"/>' +
        '<polygon points="0,6.8 0,9.2 12,8" fill="#FFE600"/><polygon points="24,6.8 24,9.2 12,8" fill="#FFE600"/>' +
        '<circle cx="12" cy="8" r="2.7" fill="#FFE600" stroke="#D20000" stroke-width="0.6"/>',
    CY: () => _fRect(0, 0, 24, 16, '#FFFFFF') + '<path d="M7.5,8.6 Q10.5,5.0 16.5,5.2 Q14.2,8.4 13.2,9.8 Q9.6,10.2 7.5,8.6 Z" fill="#D57800"/>' +
        '<path d="M8.6,11.6 Q12,13.2 15.4,11.6" fill="none" stroke="#4E5B31" stroke-width="0.85"/>',
    XK: () => _fRect(0, 0, 24, 16, '#244AA5') + '<polygon points="12,5.6 15.2,9.2 12.2,12.6 8.8,9.2" fill="#D0A650"/>' +
        _fStar(8.0, 4.2, 0.58, '#FFFFFF') + _fStar(9.6, 3.4, 0.58, '#FFFFFF') + _fStar(11.2, 3.0, 0.58, '#FFFFFF') +
        _fStar(12.8, 3.0, 0.58, '#FFFFFF') + _fStar(14.4, 3.4, 0.58, '#FFFFFF') + _fStar(16.0, 4.2, 0.58, '#FFFFFF'),
    GL: () => _fH(['#FFFFFF', '#C8102E']) + '<path d="M4.6,8 A4.4,4.4 0 0,1 13.4,8 Z" fill="#C8102E"/><path d="M4.6,8 A4.4,4.4 0 0,0 13.4,8 Z" fill="#FFFFFF"/>',
    MV: () => _fRect(0, 0, 24, 16, '#D21034') + _fRect(3.4, 2.8, 17.2, 10.4, '#007E3A') + _fCrescent(12.5, 8, 2.8, '#FFFFFF'),
    MR: () => _fH(['#D01C1F', '#00A95C', '#D01C1F'], [1, 4, 1]) + _fCrescent(12, 8.2, 3.2, '#FFD700', -90) + _fStar(12, 5.4, 1.2, '#FFD700'),
    ZM: () => _fRect(0, 0, 24, 16, '#198A00') + _fRect(16.2, 6.2, 2.6, 9.8, '#DE2010') + _fRect(18.8, 6.2, 2.6, 9.8, '#000000') + _fRect(21.4, 6.2, 2.6, 9.8, '#EF7D00') +
        '<path d="M16.5,4.2 Q20.0,2.5 23.0,4.2 Q20.0,5.2 16.5,4.2 Z" fill="#EF7D00"/>',
    AO: () => _fH(['#CC092F', '#000000']) + '<path d="M10.8,4.8 A3.4,3.4 0 1,1 9.6,10.8" fill="none" stroke="#FFCB00" stroke-width="1.2"/>' + _fStar(11.4, 7.6, 1.35, '#FFCB00'),
    CV: () => _fH(['#003893', '#FFFFFF', '#CF2027', '#FFFFFF', '#003893'], [6, 1, 1, 1, 3]) + '<circle cx="8.6" cy="10.2" r="3.0" fill="none" stroke="#F7D116" stroke-width="0.95" stroke-dasharray="1.1 0.8"/>',
    FM: () => _fRect(0, 0, 24, 16, '#75B2DD') + _fStar(12, 3.4, 1.35, '#FFFFFF') + _fStar(12, 12.6, 1.35, '#FFFFFF') + _fStar(7.4, 8, 1.35, '#FFFFFF') + _fStar(16.6, 8, 1.35, '#FFFFFF'),
    MH: () => _fRect(0, 0, 24, 16, '#003893') + '<polygon points="0,15.5 24,1.2 24,5.6 0,16" fill="#DD7500"/><polygon points="0,16 24,5.6 24,10.0 0,16" fill="#FFFFFF"/>' + _fStar(5.4, 5.2, 2.6, '#FFFFFF', 12, 0.4),
    NR: () => _fRect(0, 0, 24, 16, '#002B7F') + _fRect(0, 7.2, 24, 1.6, '#FFC61E') + _fStar(5.8, 12.0, 2.2, '#FFFFFF', 12, 0.45),
    KI: () => _fH(['#CE1126', '#FFFFFF', '#003F87', '#FFFFFF', '#003F87', '#FFFFFF'], [8, 1.6, 1.6, 1.6, 1.6, 1.6]) + '<path d="M7.5,8.0 A4.5,4.5 0 0,1 16.5,8.0 Z" fill="#FCD116"/>',
    VU: () => _fH(['#D21034', '#009543']) + '<polygon points="0,0 11.2,8 0,16" fill="#000000"/><polygon points="0,1.6 10.6,7.0 24,7.0 24,9.0 10.6,9.0 0,14.4" fill="#000000"/>' +
        '<polygon points="0,2.6 10.1,7.5 24,7.5 24,8.5 10.1,8.5 0,13.4" fill="#FDCE12"/><circle cx="3.8" cy="8" r="1.5" fill="none" stroke="#FDCE12" stroke-width="0.7"/>',
    AQ: () => _fRect(0, 0, 24, 16, '#3A75C4') + '<path d="M8.4,7.6 L9.6,5.0 L13.2,4.4 L16.4,6.4 L16.2,9.8 L13.4,11.8 L10.0,11.2 L8.2,9.8 Z" fill="#FFFFFF"/>',
    UN: () => _fRect(0, 0, 24, 16, '#4B92DB') + '<circle cx="12" cy="8" r="4.0" fill="none" stroke="#FFFFFF" stroke-width="0.9"/><ellipse cx="12" cy="8" rx="2.0" ry="4.0" fill="none" stroke="#FFFFFF" stroke-width="0.65"/><path d="M8.1,8 H15.9" fill="none" stroke="#FFFFFF" stroke-width="0.65"/>'
};

// ISO aliases (e.g., GeoIP/RDAP occasionally returns 'UK' instead of 'GB', or overseas territories)
export const FLAG_ALIASES = {
    UK: 'GB',
    RE: 'FR', GP: 'FR', MQ: 'FR', GF: 'FR', YT: 'FR', PM: 'FR', BL: 'FR', MF: 'FR', NC: 'FR', PF: 'FR', WF: 'FR',
    VI: 'US', GU: 'US', AS: 'US', MP: 'US',
    SJ: 'NO', BV: 'NO',
    CX: 'AU', CC: 'AU', HM: 'AU',
    CK: 'NZ', NU: 'NZ', TK: 'NZ',
    TC: 'KY', MS: 'VG', AI: 'VG', SH: 'FK', PN: 'FK', GS: 'FK', IO: 'GB',
    AW: 'NL', CW: 'NL', SX: 'NL', BQ: 'NL'
};

export const SUPPORTED_FLAG_CODES = Object.freeze(
    Array.from(new Set([...Object.keys(FLAG_BUILDERS), ...Object.keys(FLAG_ALIASES)])).sort()
);

const _FLAG_BORDER_OVERLAY =
    '<rect x="0.3" y="0.3" width="23.4" height="15.4" rx="1.6" fill="none" stroke="#000000" stroke-opacity="0.16" stroke-width="0.6"/>' +
    '<rect x="0.85" y="0.85" width="22.3" height="14.3" rx="1.15" fill="none" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="0.45"/>';

const _GLOBE_INNER_SVG =
    _fRect(0, 0, 24, 16, '#1E293B') +
    '<circle cx="12" cy="8" r="5.3" fill="#0EA5E9" fill-opacity="0.22" stroke="#38BDF8" stroke-width="0.95"/>' +
    '<ellipse cx="12" cy="8" rx="2.55" ry="5.3" fill="none" stroke="#38BDF8" stroke-width="0.72"/>' +
    '<path d="M6.8,8 H17.2 M7.6,5.5 H16.4 M7.6,10.5 H16.4" fill="none" stroke="#38BDF8" stroke-width="0.68"/>' +
    _FLAG_BORDER_OVERLAY;

const _FALLBACK_PALETTES = [
    ['#1D4ED8', '#2563EB'], ['#047857', '#059669'], ['#6D28D9', '#7C3AED'],
    ['#B45309', '#D97706'], ['#BE123C', '#E11D48'], ['#0F766E', '#0D9488'],
    ['#4338CA', '#4F46E5'], ['#0369A1', '#0284C7']
];

function _buildFallbackIsoFlagInner(upper) {
    const hash = ((upper.charCodeAt(0) - 65) * 31 + (upper.charCodeAt(1) - 65)) % _FALLBACK_PALETTES.length;
    const [c1, c2] = _FALLBACK_PALETTES[Math.abs(hash)];
    return (
        _fRect(0, 0, 24, 8, c1) +
        _fRect(0, 8, 24, 8, c2) +
        `<text x="12" y="11.1" text-anchor="middle" fill="#FFFFFF" font-size="8.4" font-weight="700" font-family="system-ui,Segoe UI,sans-serif" letter-spacing="0.4">${upper}</text>` +
        _FLAG_BORDER_OVERLAY
    );
}

const _flagSvgCache = new Map();
const _FLAG_SVG_CACHE_MAX = 512;

export function renderCountryFlagSvg(code, opts = {}) {
    const w = Math.min(64, Math.max(10, Math.round(Number(opts.width) || 16)));
    const h = Math.min(48, Math.max(8, Math.round(Number(opts.height) || 11)));
    const cls = String(opts.className || 'ls-flag-svg').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim() || 'ls-flag-svg';

    const raw = typeof code === 'string' ? code.trim().toUpperCase() : '';
    const isIso2 = /^[A-Z]{2}$/.test(raw);
    const cacheKey = `${isIso2 ? raw : '__GLOBE__'}|${w}|${h}|${cls}`;
    if (_flagSvgCache.has(cacheKey)) return _flagSvgCache.get(cacheKey);

    let innerSvg;
    let ariaLabel;
    if (!isIso2) {
        innerSvg = _GLOBE_INNER_SVG;
        ariaLabel = 'Global';
    } else {
        const canonical = FLAG_ALIASES[raw] || raw;
        const builder = FLAG_BUILDERS[canonical];
        innerSvg = builder ? (builder() + _FLAG_BORDER_OVERLAY) : _buildFallbackIsoFlagInner(raw);
        ariaLabel = raw;
    }

    const svg = `<svg class="${cls}" viewBox="0 0 24 16" width="${w}" height="${h}" role="img" aria-label="${ariaLabel}" xmlns="http://www.w3.org/2000/svg" focusable="false">${innerSvg}</svg>`;
    if (_flagSvgCache.size >= _FLAG_SVG_CACHE_MAX) _flagSvgCache.clear();
    _flagSvgCache.set(cacheKey, svg);
    return svg;
}
