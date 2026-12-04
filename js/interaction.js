/**
 * Vászon-interakció: egér, drag & drop, nagyítás, mozgatás, billentyűparancsok
 */

const cw = $('cw');
let pan = null;

// egérpozíció → modellkoordináta (a nézet eltolását és nagyítását figyelembe véve)
const pos = ev => {
    const r = cw.firstChild.getBoundingClientRect();
    return [(ev.clientX - r.left - view.x) / view.z, (ev.clientY - r.top - view.y) / view.z];
};

// rácshoz igazítás
const sn = v => ($('gr').checked ? Math.round(v / 10) * 10 : Math.round(v));

// kijelölés, elhelyezés, kapcsolatrajzolás, húzás / átméretezés kezdete; középső gomb: mozgatás
cw.onmousedown = ev => {
    if (ev.button === 1) {
        ev.preventDefault();
        pan = { sx: ev.clientX, sy: ev.clientY, vx: view.x, vy: view.y };
        return;
    }
    if (ev.button !== 0) return;
    const g = ev.target.closest('[data-n]'), ge = ev.target.closest('[data-e]'), rz = ev.target.closest('[data-rz]');
    const [px, py] = pos(ev), d = cd(), gn = g && d.nodes.find(q => q.id === g.dataset.n);
    if (rz) {
        drag = { n: d.nodes.find(q => q.id === rz.dataset.rz), rz: 1, snap: JSON.stringify(S), moved: 0 };
        return;
    }
    if (tool && DT[d.type].n.includes(tool)) {
        if (!gn || CTS.has(S.els[gn.ref].t)) {
            addEl(tool, px, py);
            tool = null;
            refresh();
        }
        return;
    }
    if (tool) {
        if (!gn) return;
        if (tool === 'Self') {
            addRel('Self', gn.ref, gn.ref);
            tool = null;
        } else if (!pend) {
            pend = gn.ref;
        } else {
            addRel(tool, pend, gn.ref);
            pend = null;
            tool = null;
        }
        refresh();
        return;
    }
    const lk = ev.target.closest('[data-lk]');
    if (lk && ge) {
        const r = S.rels[ge.dataset.e], k = lk.dataset.lk;
        sel = r.id;
        drag = { lr: r, k, sx: px, sy: py, o0: (r.lo && r.lo[k]) || [0, 0], snap: JSON.stringify(S), moved: 0 };
        refresh();
        return;
    }
    if (gn) {
        sel = gn.ref;
        drag = { n: gn, ox: px - gn.x, oy: py - gn.y, snap: JSON.stringify(S), moved: 0, kids: [] };
        if (CT.has(S.els[gn.ref].t)) {
            const [w, h] = dim(gn);
            d.nodes.forEach(k => {
                const c = ctr(k);
                if (k !== gn && c[0] > gn.x && c[0] < gn.x + w && c[1] > gn.y && c[1] < gn.y + h) drag.kids.push([k, k.x - gn.x, k.y - gn.y]);
            });
        }
    } else if (ge) {
        sel = ge.dataset.e;
        if (d.type === 'sequence') drag = { r: S.rels[sel], oy: py - (S.rels[sel].y || 130), snap: JSON.stringify(S), moved: 0 };
    } else sel = null;
    refresh();
};

// csomópont húzása / átméretezése / üzenet függőleges mozgatása / nézet mozgatása
document.onmousemove = ev => {
    if (pan) {
        view.x = pan.vx + ev.clientX - pan.sx;
        view.y = pan.vy + ev.clientY - pan.sy;
        cw.innerHTML = svgMarkup();
        return;
    }
    if (!drag) return;
    const [px, py] = pos(ev), d = cd();
    if (drag.lr) {
        drag.lr.lo = drag.lr.lo || {};
        drag.lr.lo[drag.k] = [drag.o0[0] + px - drag.sx, drag.o0[1] + py - drag.sy];
        drag.moved = 1;
        cw.innerHTML = svgMarkup();
    } else if (drag.rz) {
        const n = drag.n, w = Math.max(60, sn(px - n.x)), h = Math.max(40, sn(py - n.y));
        if (w !== n.w || h !== n.h) { n.w = w; n.h = h; drag.moved = 1; cw.innerHTML = svgMarkup(); }
    } else if (drag.r) {
        const y = Math.max(100, sn(py - drag.oy));
        if (y !== drag.r.y) {
            drag.r.y = y;
            drag.moved = 1;
            if (drag.r.t === 'Create') { const t = nd(drag.r.b); if (t) t.y = y - 17; }
            cw.innerHTML = svgMarkup();
        }
    } else {
        const n = drag.n, nx = sn(px - drag.ox), ny = sn(py - drag.oy);
        if (nx !== n.x || ny !== n.y) {
            drag.moved = 1;
            n.x = nx;
            n.y = ny;
            drag.kids.forEach(([k, dx, dy]) => { k.x = nx + dx; k.y = ny + dy; });
            if (d.type === 'sequence') {
                d.edges.forEach(x => {
                    const r = S.rels[x.ref];
                    if (r && r.t === 'Create' && r.b === n.ref) r.y = ny + 17;
                });
            }
            cw.innerHTML = svgMarkup();
        }
    }
};

// húzás vége (undo-pillanatkép)
document.onmouseup = () => {
    if (pan) { pan = null; return; }
    if (!drag) return;
    if (drag.moved) { hist.push(drag.snap); fut = []; }
    drag = null;
    refresh();
};

// görgő: nagyítás az egérpozíció körül; középső gomb alapértelmezett viselkedésének tiltása
cw.onwheel = ev => {
    ev.preventDefault();
    const r = cw.getBoundingClientRect();
    zoomAt(ev.clientX - r.left, ev.clientY - r.top, ev.deltaY < 0 ? 1.1 : 1 / 1.1);
};
cw.onauxclick = ev => ev.preventDefault();

// átnevezés
cw.ondblclick = () => { if (sel) ren(); };

cw.ondragover = e => e.preventDefault();

// elem ráhúzása a modellböngészőből (szekvenciadiagramon az osztályból típusos életvonal lesz)
cw.ondrop = ev => {
    ev.preventDefault();
    const id = ev.dataTransfer.getData('text/plain'), e = S.els[id], d = cd();
    if (!e) return;
    const [px, py] = pos(ev);
    if (d.nodes.some(n => n.ref === id)) return;
    if (d.type === 'sequence' && e.t === 'Class') return addEl('Lifeline', px, py, { n: e.n.toLowerCase(), tr: id });
    if (!DT[d.type].n.includes(e.t)) return;
    commit(() => {
        d.nodes.push({ id: uid(), ref: id, x: sn(px), y: sn(py), w: SZ[e.t][0], h: SZ[e.t][1] });
        SY(S, d, r => r.a === id || r.b === id);
    });
};

// billentyűparancsok
document.onkeydown = ev => {
    if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    const k = ev.key;
    if (ev.ctrlKey && k.toLowerCase() === 'z') { ev.preventDefault(); undo(); }
    else if (ev.ctrlKey && k.toLowerCase() === 'y') { ev.preventDefault(); redo(); }
    else if (k === 'Delete') { ev.shiftKey ? del() : mask(); }
    else if (k === 'F2') ren();
    else if (k === 'Escape') { tool = pend = null; refresh(); }
};