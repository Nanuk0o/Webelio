/**
 * Megjelenítés: a modellből SVG-t épít (csomópontok, élek, nyílhegyek)
 */

// csomópont tényleges mérete (az osztály magassága a tartalmától függ)
function dim(n) {
    const e = S.els[n.ref];
    if (CL.has(e.t)) {
        const st = e.t === 'Interface' || e.t === 'Enum' || e.ab;
        return [n.w, (st ? 38 : 24) + ln(e.at).length * 16 + 10 + (e.t === 'Enum' ? 0 : ln(e.op).length * 16 + 10)];
    }
    return [n.w, n.h];
}

// csomópont középpontja
const ctr = n => {
    const [w, h] = dim(n);
    return [n.x + w / 2, n.y + h / 2, w, h];
};

// SVG stílus-sztringek (zárt alakzat / vonal)
const SH = 'fill="var(--nd)" stroke="var(--tx)" stroke-width="1.4"';
const LN = 'fill="none" stroke="var(--tx)" stroke-width="1.4"';

// középre igazított SVG szöveg
const T = (x, y, s, x2 = '') => `<text x="${x}" y="${y}" text-anchor="middle" ${x2}>${esc(s)}</text>`;

// pálcikaember
function actor(x, y, N) {
    const c = x + 25;
    return `<circle cx="${c}" cy="${y + 10}" r="8" ${SH}/><path d="M${c},${y + 18}v26M${x + 5},${y + 28}h40M${c},${y + 44}l-16,24M${c},${y + 44}l16,24" ${LN}/>` + T(c, y + 82, N);
}

// egy csomópont SVG-je típus szerint
function shape(n, d) {
    const ext = shapeExt(n, d);
    if (ext !== null) {
        return ext;
    }
    const e = S.els[n.ref];
    const [w, h] = dim(n);
    const t = e.t;
    const x = n.x;
    const y = n.y;
    const cx = x + w / 2;
    const cy = y + h / 2;
    let g = '';
    if (d.type === 'sequence') {
        const tp = e.tr && S.els[e.tr] ? ' : ' + S.els[e.tr].n : '';
        if (t === 'Actor') {
            g = actor(x, y, (e.n || '') + tp) + `<line x1="${cx}" y1="${y + h}" x2="${cx}" y2="${lifeEnd(n, d)}" ${LN} stroke-dasharray="5 4"/>`;
        }
        else {
            g = `<line x1="${cx}" y1="${y + h}" x2="${cx}" y2="${lifeEnd(n, d)}" ${LN} stroke-dasharray="5 4"/><rect x="${x}" y="${y}" width="${w}" height="${h}" ${SH}/>` + T(cx, cy + 4, (e.n || '') + tp);
        }
    }
    else if (CL.has(t)) {
        const st = t === 'Interface' ? 'interface' : t === 'Enum' ? 'enumeration' : e.ab ? 'abstract' : null;
        const hd = st ? 38 : 24;
        g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${SH}/>` + T(cx, y + 17, e.n || '', 'font-weight="bold"') + (st ? T(cx, y + 31, '«' + st + '»') : '') + `<line x1="${x}" x2="${x + w}" y1="${y + hd}" y2="${y + hd}" ${LN}/>`;
        ln(e.at).forEach((l, i) => g += `<text x="${x + 8}" y="${y + hd + 16 + i * 16}">${esc(l)}</text>`);
        if (t !== 'Enum') {
            const y2 = y + hd + ln(e.at).length * 16 + 10;
            g += `<line x1="${x}" x2="${x + w}" y1="${y2}" y2="${y2}" ${LN}/>`;
            ln(e.op).forEach((l, i) => g += `<text x="${x + 8}" y="${y2 + 16 + i * 16}">${esc(l)}</text>`);
        }
    }
    else if (t === 'Note') {
        g = `<polygon points="${x},${y} ${x + w - 14},${y} ${x + w},${y + 14} ${x + w},${y + h} ${x},${y + h}" ${SH}/>` + T(cx, cy + 4, e.n);
    }
    else if (t === 'Actor') {
        g = actor(x, y, e.n);
    }
    else if (t === 'UseCase') {
        g = `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" ${SH}/>` + T(cx, cy + 4, e.n);
    }
    else if (t === 'System') {
        g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${SH} fill="none"/>` + T(cx, y + 18, e.n, 'font-weight="bold"');
    }
    else if (t === 'Initial') {
        g = `<circle cx="${cx}" cy="${cy}" r="11" fill="var(--tx)" stroke="var(--tx)"/>`;
    }
    else if (t === 'Final') {
        g = `<circle cx="${cx}" cy="${cy}" r="14" ${SH}/><circle cx="${cx}" cy="${cy}" r="8" fill="var(--tx)" stroke="var(--tx)"/>`;
    }
    else if (t === 'FlowFinal') {
        g = `<circle cx="${cx}" cy="${cy}" r="14" ${SH}/><path d="M${cx - 8},${cy - 8}l16,16M${cx + 8},${cy - 8}l-16,16" ${LN}/>`;
    }
    else if (t === 'Decision' || t === 'Choice') {
        g = `<polygon points="${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}" ${SH}/>`;
    }
    else if (t === 'Fork') {
        g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--tx)" stroke="var(--tx)"/>`;
    }
    else if (t === 'Action' || t === 'State') {
        g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${SH}/>`;
        const il = ln(e.at);
        g += T(cx, t === 'State' && il.length ? y + 17 : cy + 4, e.n);
        if (t === 'State' && il.length) {
            g += `<line x1="${x}" x2="${x + w}" y1="${y + 24}" y2="${y + 24}" ${LN}/>`;
            il.forEach((l, i) => g += `<text x="${x + 8}" y="${y + 40 + i * 14}" font-size="11">${esc(l)}</text>`);
        }
    }
    else {
        g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${SH}/>` + T(cx, cy + 4, e.n);
    }
    return `<g class="nd${sel === e.id ? ' sel' : ''}" data-n="${n.id}">${g}</g>`;
}

// egy kapcsolat SVG-je: ortogonális töréspontokkal (a szekvenciadiagram külön logikával)
function edge(x, i, d, R) {
    const r = S.rels[x.ref], a = nd(r.a), b = nd(r.b);
    if (!a || !b) return '';
    const st = Object.assign({}, ES[r.t]);
    if (d.type === 'usecase' && r.t === 'Association') delete st.e;
    const lab = (st.st ? '«' + st.st + '» ' : '') + (r.l || '');
    let pts, mx, my, m1 = '', m2 = '';
    // címke: az alapértelmezett helye + a felhasználó által megadott eltolás (r.lo), így követi a nyilat
    const LB = (k, p, t) => {
        const o = (r.lo && r.lo[k]) || [0, 0];
        return T(p[0] + o[0], p[1] + o[1], t, `data-lk="${k}" style="cursor:move" stroke="var(--pn)" stroke-width="3" paint-order="stroke"`);
    };
    if (d.type === 'sequence') {
        const y = r.y || 130, ca = a.x + a.w / 2, cb = b.x + b.w / 2;
        if (a === b) {
            pts = [[ca + 5, y], [ca + 40, y], [ca + 40, y + 22], [ca + 10, y + 22]];
            mx = ca + 46 + lab.length * 3;
            my = y + 15;
        } else {
            const dr = cb > ca ? 1 : -1, x1 = ca + dr * 5, x2 = r.t === 'Create' ? (dr > 0 ? b.x : b.x + b.w) : cb - dr * 5;
            pts = [[x1, y], [x2, y]];
            mx = (x1 + x2) / 2;
            my = y - 5;
        }
    } else if (a === b) {
        const [w, h] = dim(a);
        if (CT.has(S.els[a.ref].t)) {
            pts = [[a.x + w, a.y + 34], [a.x + w + 28, a.y + 34], [a.x + w + 28, a.y + Math.min(74, h - 10)], [a.x + w, a.y + Math.min(74, h - 10)]];
            mx = a.x + w + 34 + lab.length * 3;
            my = a.y + 56;
        } else {
            const x1 = a.x + w * 0.3, x2 = a.x + w * 0.7;
            pts = [[x1, a.y], [x1, a.y - 30], [x2, a.y - 30], [x2, a.y]];
            mx = (x1 + x2) / 2;
            my = a.y - 34;
        }
    } else {
        pts = R[r.id];
        if (!pts) return '';
        const k = pts.length > 2 ? 1 : 0;
        mx = (pts[k][0] + pts[k + 1][0]) / 2;
        my = (pts[k][1] + pts[k + 1][1]) / 2 - 5;
        const near = (p, q) => {
            const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
            return [p[0] + dx / l * 20 + (dy ? 10 : 0), p[1] + dy / l * 20 - (dy ? 0 : 7)];
        };
        if (r.ma) m1 = LB('a', near(pts[0], pts[1]), r.ma);
        if (r.mb) m2 = LB('b', near(pts[pts.length - 1], pts[pts.length - 2]), r.mb);
    }
    const p = 'M' + pts.map(q => q.join(',')).join('L');
    return `<g class="ed${sel === r.id ? ' sel' : ''}" data-e="${r.id}"><path d="${p}" ${LN} ${st.d ? 'stroke-dasharray="6 4"' : ''} ${st.e ? `marker-end="url(#${st.e})"` : ''} ${st.s ? `marker-start="url(#${st.s})"` : ''}/><path d="${p}" fill="none" stroke="transparent" stroke-width="12"/>` + (lab ? LB('l', [mx, my], lab) : '') + m1 + m2 + '</g>';
}

// nyílhegy-marker generátor
const M = (id, w, rx, path, f) => `<marker id="${id}" viewBox="0 0 ${w} 10" markerWidth="${w}" markerHeight="10" markerUnits="userSpaceOnUse" refX="${rx}" refY="5" orient="auto-start-reverse"><path d="${path}" fill="${f}" stroke="var(--tx)" stroke-width="1.4"/></marker>`;

// markerek és rácsminta
const DEFS = '<defs>' + M('open', 14, 12, 'M1,0L12,5L1,10', 'none') + M('tri', 14, 13, 'M1,0L13,5L1,10z', 'var(--nd)') + M('trif', 14, 13, 'M1,0L13,5L1,10z', 'var(--tx)') + M('dia', 16, 15, 'M1,5L8,0L15,5L8,10z', 'var(--nd)') + M('diaf', 16, 15, 'M1,5L8,0L15,5L8,10z', 'var(--tx)') + '<pattern id="gp" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="var(--bd)"/></pattern></defs>';

// a teljes diagram SVG-je; ex = exportváltozat (nincs nézet-transzformáció, csak az elemek területe)
function svgMarkup(ex) {
    const d = cd(), R = d.type === 'sequence' ? {} : routes(d), b = bounds(d), v = view;
    const key = n => CTS.has(S.els[n.ref].t) ? -n.w * n.h : 0;
    const body = [...d.nodes].sort((p, q) => key(p) - key(q)).map(n => shape(n, d)).join('') + (d.type === 'sequence' ? bars(d) : '') + d.edges.map((x, i) => edge(x, i, d, R)).join('');
    const head = 'xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Ubuntu,Arial,sans-serif" font-size="12" fill="var(--tx)" stroke="none"';
    if (ex) return `<svg ${head} width="${b.w}" height="${b.h}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}">${defs(0)}<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="var(--bg)"/>${body}</svg>`;
    return `<svg id="cv" ${head} width="100%" height="100%">${defs(1)}<rect width="100%" height="100%" fill="${$('gr').checked ? 'url(#gp)' : 'var(--bg)'}"/><g transform="translate(${v.x} ${v.y}) scale(${v.z})">${body}</g></svg>`;
}

// markerek (+ rácsminta a nézethez igazítva)
function defs(g) {
    const pat = g ? `<pattern id="gp" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="translate(${view.x} ${view.y}) scale(${view.z})"><circle cx="1" cy="1" r=".8" fill="var(--bd)"/></pattern>` : '';
    return DEFS.replace(/<pattern[\s\S]*<\/pattern>/, pat);
}

// konténerek, töredékek, előzmény-állapotok rajza; más típusnál null
function shapeExt(n, d) {
    const e = S.els[n.ref], t = e.t, x = n.x, y = n.y, w = n.w, h = n.h, cx = x + w / 2, cy = y + h / 2;
    let g;
    if (t === 'System') {
        g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${LN}/><rect x="${x}" y="${y}" width="${w}" height="26" ${SH}/>` + T(cx, y + 17, e.n, 'font-weight="bold"');
    } else if (t === 'Swimlane') {
        g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${LN}/><rect x="${x}" y="${y}" width="28" height="${h}" ${SH}/>` + T(x + 14, cy + 4, e.n, `transform="rotate(-90 ${x + 14} ${cy + 4})" font-weight="bold"`);
    } else if (t === 'CState') {
        g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${LN}/><rect x="${x}" y="${y}" width="${w}" height="26" rx="13" ${SH}/>` + T(cx, y + 17, e.n);
        const il = ln(e.at);
        il.forEach((l, i) => { g += `<text x="${x + 10}" y="${y + 42 + i * 14}" font-size="11">${esc(l)}</text>`; });
        if (il.length) g += `<line x1="${x}" x2="${x + w}" y1="${y + 30 + il.length * 14}" y2="${y + 30 + il.length * 14}" ${LN}/>`;
    } else if (t === 'Fragment') {
        const ly = y + h * (e.sp || 50) / 100, two = e.op === 'alt' || e.op === 'par';
        g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${LN}/><polygon points="${x},${y} ${x + 64},${y} ${x + 64},${y + 8} ${x + 52},${y + 20} ${x},${y + 20}" ${SH}/><text x="${x + 6}" y="${y + 14}" font-weight="bold">${esc(e.op || 'alt')}</text>`
            + (e.g ? `<text x="${x + 72}" y="${y + 15}">[${esc(e.g)}]</text>` : '')
            + (two ? `<line x1="${x}" x2="${x + w}" y1="${ly}" y2="${ly}" ${LN} stroke-dasharray="6 4"/>` + (e.g2 ? `<text x="${x + 6}" y="${ly + 15}">[${esc(e.g2)}]</text>` : '') : '');
    } else if (t === 'HistoryS' || t === 'HistoryD') {
        g = `<circle cx="${cx}" cy="${cy}" r="15" ${SH}/>` + T(cx, cy + 4, t === 'HistoryS' ? 'H' : 'H*', 'font-weight="bold"');
    } else return null;
    const hd = sel === e.id && RS.has(t) ? `<rect data-rz="${n.id}" x="${x + w - 12}" y="${y + h - 12}" width="12" height="12" ${SH} style="cursor:nwse-resize"/>` : '';
    return `<g class="nd${sel === e.id ? ' sel' : ''}" data-n="${n.id}">${g}${hd}</g>`;
}

// ortogonális élvezetés: oldalválasztás, kapcsolódási pontok egyenletes elosztása oldalanként (párhuzamos élek eltolásával)
function routes(d) {
    const info = [], groups = {}, pairs = {};
    d.edges.forEach(x => {
        const r = S.rels[x.ref], a = nd(r.a), b = nd(r.b);
        if (!a || !b || a === b) return;
        const [ax, ay, aw, ah] = ctr(a), [bx, by, bw, bh] = ctr(b), dx = bx - ax, dy = by - ay;
        const h = Math.abs(dx) - (aw + bw) / 2 >= Math.abs(dy) - (ah + bh) / 2;
        const sa = h ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'B' : 'T'), sb = { R: 'L', L: 'R', B: 'T', T: 'B' }[sa];
        const pk = [a.id, b.id].sort().join(':');
        const list = (pairs[pk] = pairs[pk] || []);
        const it = { id: r.id, h, idx: list.length, list };
        list.push(it);
        info.push(it);
        [[a, sa, b, 'pa'], [b, sb, a, 'pb']].forEach(([n, s, o, f]) => {
            (groups[n.id + s] = groups[n.id + s] || []).push({ it, f, n, s, key: s === 'R' || s === 'L' ? ctr(o)[1] : ctr(o)[0] });
        });
    });
    Object.values(groups).forEach(g => {
        g.sort((p, q) => p.key - q.key);
        g.forEach((m, k) => { m.it[m.f] = port(m.n, m.s, k, g.length); });
    });
    const R = {};
    info.forEach(it => {
        const p = it.pa, q = it.pb, off = (it.idx - (it.list.length - 1) / 2) * 14;
        let pts;
        if (it.h) { const mx = (p[0] + q[0]) / 2 + off; pts = [p, [mx, p[1]], [mx, q[1]], q]; }
        else { const my = (p[1] + q[1]) / 2 + off; pts = [p, [p[0], my], [q[0], my], q]; }
        R[it.id] = pts.filter((u, i) => !i || u[0] !== pts[i - 1][0] || u[1] !== pts[i - 1][1]);
    });
    return R;
}

// kapcsolódási pont egy csomópont oldalán (k. a m. közül; nem téglalap alakzatnál az oldal közepe)
function port(n, s, k, m) {
    const [w, h] = dim(n), f = NS.has(S.els[n.ref].t) ? 0.5 : (k + 1) / (m + 1);
    return s === 'R' ? [n.x + w, n.y + h * f] : s === 'L' ? [n.x, n.y + h * f] : s === 'T' ? [n.x + w * f, n.y] : [n.x + w * f, n.y + h];
}

// szekvenciadiagram: aktivációs sávok (hívástól a válaszig), önhívásnál kisebb beágyazott sáv
function bars(d) {
    const ms = d.edges.map(x => S.rels[x.ref]).filter(Boolean).sort((p, q) => (p.y || 130) - (q.y || 130)), iv = {};
    const add = (id, s, e) => (iv[id] = iv[id] || []).push([s, e]);
    let main = '', nest = '';
    ms.forEach(m => {
        const y = m.y || 130;
        if (m.t === 'Reply') return;
        if (m.a === m.b) {
            const n = nd(m.a);
            add(m.a, y - 8, y + 34);
            if (n) nest += `<rect x="${n.x + n.w / 2}" y="${y + 14}" width="10" height="18" ${SH}/>`;
            return;
        }
        const rp = ms.find(q => q.t === 'Reply' && (q.y || 130) > y && q.a === m.b && q.b === m.a);
        const end = rp ? (rp.y || 130) + 8 : y + 30;
        add(m.b, m.t === 'Create' ? y + 17 : y - 8, end);
        add(m.a, y - 8, end);
    });
    for (const id in iv) {
        const n = nd(id);
        if (!n) continue;
        iv[id].sort((p, q) => p[0] - q[0]).reduce((acc, s) => {
            const l = acc[acc.length - 1];
            if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else acc.push(s.slice());
            return acc;
        }, []).forEach(([s, e]) => { main += `<rect x="${n.x + n.w / 2 - 5}" y="${s}" width="10" height="${e - s}" ${SH}/>`; });
    }
    return main + nest;
}

// életvonal alsó vége: az utolsó üzenet alatt
function lifeEnd(n, d) {
    const ys = d.edges.map(x => S.rels[x.ref]).filter(Boolean).map(r => r.y || 130);
    return Math.max(n.y + n.h + 80, Math.max(0, ...ys) + 50);
}

// az elhelyezett elemek által elfoglalt terület (képernyőkép és illesztés)
function bounds(d) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    d.nodes.forEach(n => {
        const t = S.els[n.ref].t, end = d.type === 'sequence' && (t === 'Lifeline' || t === 'Actor') ? lifeEnd(n, d) : n.y + dim(n)[1];
        x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x + n.w); y1 = Math.max(y1, end);
    });
    if (x0 > x1) return { x: 0, y: 0, w: 400, h: 300 };
    return { x: x0 - 60, y: y0 - 60, w: x1 - x0 + 120, h: y1 - y0 + 120 };
}