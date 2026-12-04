/**
 * Alkalmazásállapot, undo/redo és modellműveletek (a modell egyetlen igazságforrása: S)
 */

// S = a teljes projekt {els, rels, ds}; cur = aktuális diagram; tool = kiválasztott paletta-eszköz; sel = kijelölt modellelem/kapcsolat id-ja
let S;
let cur;
let hist = [];
let fut = [];
let tool = null;
let pend = null;
let sel = null;
// nézet: eltolás (x, y) és nagyítás (z); nem része a modellnek
let view = { x: 20, y: 20, z: 1 };
let drag = null;

// aktuális diagram
const cd = () => S.ds.find(d => d.id === cur);
const nd = r => cd().nodes.find(n => n.ref === r);

// a szabályoknak megfelelő kapcsolatok felvétele a diagramra, ha mindkét végük látható
function SY(s, d, f) {
    for (const r of Object.values(s.rels)) {
        if (f(r) && DT[d.type].r.includes(r.t) && d.nodes.some(n => n.ref === r.a) && d.nodes.some(n => n.ref === r.b) && !d.edges.some(x => x.ref === r.id)) {
            d.edges.push({ ref: r.id });
        }
    }
}

// módosítás undo-pillanatképpel: minden változtatás ezen megy át
function commit(f) {
    const s = JSON.stringify(S);
    f();
    hist.push(s);
    fut = [];
    refresh();
}

// érvényes aktuális diagram biztosítása
function fix() {
    if (!S.ds.find(d => d.id === cur)) {
        cur = S.ds[0] && S.ds[0].id;
    }
}

// visszavonás
function undo() {
    if (!hist.length) {
        return;
    }
    fut.push(JSON.stringify(S));
    S = JSON.parse(hist.pop());
    fix();
    refresh();
}

// újra
function redo() {
    if (!fut.length) {
        return;
    }
    hist.push(JSON.stringify(S));
    S = JSON.parse(fut.pop());
    fix();
    refresh();
}

// új, üres projekt (névvel)
function newP() {
    const n = prompt('Az új projekt neve (a jelenlegi projekt bezárul, előtte mentsd!):', 'Új projekt');
    if (!n || !n.trim()) return;
    const d = { id: uid(), type: 'class', name: 'Osztálydiagram', nodes: [], edges: [] };
    S = { name: n.trim(), els: {}, rels: {}, ds: [d] };
    cur = d.id;
    hist = [];
    fut = [];
    tool = pend = sel = null;
    lastCur = null;
    refresh();
}

// új diagram
function newD(t, n) {
    t = typeof t === 'string' ? t : $('nt').value;
    n = n || prompt('Diagram neve:', 'Új diagram');
    if (!n || !n.trim()) {
        return;
    }
    commit(() => {
        const d = { id: uid(), type: t, name: n.trim(), nodes: [], edges: [] };
        S.ds.push(d);
        cur = d.id;
    });
}

// projekt mentése JSON-ba
function save() {
    dl(JSON.stringify(S, null, 1), (S.name || 'projekt') + '.json', 'application/json');
}

// projekt betöltése JSON-ból
$('fi').onchange = e => {
    const f = e.target.files[0];
    if (!f) {
        return;
    }
    f.text().then(t => {
        e.target.value = '';
        try {
            const o = JSON.parse(t);
            if (!o || typeof o.els !== 'object' || !Array.isArray(o.ds) || !o.ds.length) {
                throw 0;
            }
            o.rels = o.rels || {};
            hist.push(JSON.stringify(S));
            S = o;
            lastCur = null;
            fix();
            refresh();
        }
        catch (x) {
            alert('Érvénytelen projektfájl');
        }
    });
};

// gombos nagyítás a vászon közepe körül
function zm(k) {
    zoomAt(cw.clientWidth / 2, cw.clientHeight / 2, 1 + k);
}

// Del: elrejtés a diagramról (a modellben marad)
function mask() {
    if (!sel) {
        return;
    }
    commit(() => {
        const d = cd();
        d.nodes = d.nodes.filter(n => n.ref !== sel);
        d.edges = d.edges.filter(x => x.ref !== sel && S.rels[x.ref] && nd(S.rels[x.ref].a) && nd(S.rels[x.ref].b));
    });
}

// Shift+Del: törlés a teljes modellből
function del() {
    if (!sel || !(S.els[sel] || S.rels[sel]) || !confirm('Törlöd a teljes modellből (minden diagramról)?')) {
        return;
    }
    commit(() => {
        if (S.els[sel]) {
            delete S.els[sel];
            for (const r of Object.values(S.rels)) {
                if (r.a === sel || r.b === sel) {
                    delete S.rels[r.id];
                }
            }
        }
        else {
            delete S.rels[sel];
        }
        S.ds.forEach(d => {
            d.nodes = d.nodes.filter(n => S.els[n.ref]);
            d.edges = d.edges.filter(x => S.rels[x.ref]);
        });
        sel = null;
    });
}

// F2 / dupla kattintás: átnevezés
function ren() {
    const o = S.els[sel] || S.rels[sel];
    if (!o) {
        return;
    }
    const k = S.els[sel] ? 'n' : 'l';
    const v = prompt('Új név / címke:', o[k] || '');
    if (v !== null) {
        commit(() => o[k] = v.trim());
    }
}

// új modellelem + csomópont létrehozása (az új úszósáv az előzők alá kerül)
function addEl(t, x, y, extra) {
    commit(() => {
        const id = uid(), d = cd();
        const e = Object.assign({ id, t, n: NN.has(t) ? '' : (t === 'Note' ? 'Megjegyzés' : L[t]) }, t === 'Fragment' ? { op: 'alt' } : {}, extra);
        S.els[id] = e;
        const n = { id: uid(), ref: id, x: sn(x), y: sn(y), w: SZ[t][0], h: SZ[t][1] };
        const lanes = d.nodes.filter(q => S.els[q.ref].t === 'Swimlane');
        if (t === 'Swimlane' && lanes.length) {
            n.x = lanes[0].x;
            n.w = lanes[0].w;
            n.y = Math.max(...lanes.map(q => q.y + q.h));
        }
        d.nodes.push(n);
        SY(S, d, r => r.a === id || r.b === id);
        sel = id;
    });
}

// új kapcsolat létrehozása (szekvenciadiagramon az üzenet y pozíciót kap)
function addRel(t, a, b) {
    commit(() => {
        const id = uid(), d = cd(), r = { id, t, a, b, l: '' };
        if (d.type === 'sequence') {
            const ys = d.edges.map(x => S.rels[x.ref]).filter(Boolean).map(q => (q.y || 130) + 44);
            r.y = Math.max(130, ...ys);
            if (t === 'Create') { const n = nd(b); if (n) n.y = r.y - 17; }
        }
        S.rels[id] = r;
        SY(S, d, q => q.id === id);
        sel = id;
    });
}

// nagyítás egy képernyőpont körül
function zoomAt(mx, my, f) {
    const z = Math.min(3, Math.max(0.2, view.z * f));
    view.x = mx - (mx - view.x) * z / view.z;
    view.y = my - (my - view.y) * z / view.z;
    view.z = z;
    cw.innerHTML = svgMarkup();
}

// a nézet illesztése az elemek által elfoglalt területhez
function fit() {
    if (!cd().nodes.length) { view = { x: 20, y: 20, z: 1 }; return; }
    const b = bounds(cd()), W = cw.clientWidth || 800, H = cw.clientHeight || 500, z = Math.min(1, W / b.w, H / b.h);
    view = { z, x: (W - b.w * z) / 2 - b.x * z, y: (H - b.h * z) / 2 - b.y * z };
}

// fork/join forgatása (vízszintes ↔ függőleges)
function rot() {
    const n = nd(sel);
    if (n) commit(() => { [n.w, n.h] = [n.h, n.w]; });
}

// projekt átnevezése
function renP() {
    const v = prompt('A projekt új neve:', S.name);
    if (v && v.trim()) commit(() => { S.name = v.trim(); });
}

// diagram átnevezése (alapból az aktuálisé)
function renD(id) {
    const d = S.ds.find(q => q.id === id) || cd(), v = prompt('A diagram új neve:', d.name);
    if (v && v.trim()) commit(() => { d.name = v.trim(); });
}

// diagram törlése (a modellelemek megmaradnak a modellben)
function delD() {
    if (S.ds.length < 2) { alert('Legalább egy diagramnak maradnia kell.'); return; }
    if (!confirm('Törlöd a(z) „' + cd().name + '” diagramot? A modellelemek a modellben megmaradnak.')) return;
    commit(() => {
        S.ds = S.ds.filter(q => q.id !== cur);
        cur = S.ds[0].id;
    });
}