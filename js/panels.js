/**
 * Panelek: paletta, modellböngésző, tulajdonságok, audit, fülek
 */

let avOpen = false; // a „Hozzáadható elemek” lista nyitva van-e
let lastCur; // az utoljára megjelenített diagram (váltáskor illesztjük a nézetet)
let propSnap = null; // tulajdonságpanel szerkesztés előtti undo-pillanatkép

// eszközpaletta az aktuális diagramtípushoz
function pal() {
    const d = cd();
    $('pal').innerHTML = '<h4>Elemek</h4>' + DT[d.type].n.map(t => `<button data-t="${t}" class="${tool === t ? 'on' : ''}">${L[t]}</button>`).join('') + '<h4>Kapcsolatok</h4>' + DT[d.type].r.map(t => `<button data-t="${t}" class="${tool === t ? 'on' : ''}">${L[t]}</button>`).join('');
}

// eszköz kiválasztása
$('pal').onclick = e => {
    const b = e.target.closest('[data-t]');
    if (!b) {
        return;
    }
    tool = tool === b.dataset.t ? null : b.dataset.t;
    pend = null;
    refresh();
};

// elem megjelenített neve (névtelennél a típus)
const nm = e => (e && e.n) || '(' + L[e ? e.t : 'Class'] + ')';

// modellböngésző: csak az aktuális diagram elemei és kapcsolatai; alatta a még nem szereplő, hozzáadható elemek
function tree() {
    const d = cd(), inD = new Set(d.nodes.map(n => n.ref)), by = {};
    d.nodes.map(n => S.els[n.ref]).filter(Boolean).forEach(e => (by[e.t] = by[e.t] || []).push(e));
    let h = `<div class="it" data-proj="1" style="font-weight:700" title="Dupla kattintás: átnevezés">📁 ${esc(S.name)}</div><b>Diagramok</b>`
        + S.ds.map(q => `<div class="it ${q.id === cur ? 'on' : ''}" data-d="${q.id}" title="Dupla kattintás: átnevezés">▦ ${esc(q.name)}</div>`).join('')
        + '<b>Modellelemek</b>';
    for (const t in by) h += `<div class="g">${L[t]}</div>` + by[t].map(e => `<div class="it ${sel === e.id ? 'on' : ''}" data-id="${e.id}">${esc(nm(e))}</div>`).join('');
    h += '<b>Kapcsolatok</b>' + d.edges.map(x => S.rels[x.ref]).filter(Boolean).map(r => `<div class="it ${sel === r.id ? 'on' : ''}" data-id="${r.id}">${esc(nm(S.els[r.a]))} ${L[r.t]} ${esc(nm(S.els[r.b]))}</div>`).join('');
    const av = Object.values(S.els).filter(e => !inD.has(e.id));
    if (av.length) h += `<details ${avOpen ? 'open' : ''} ontoggle="avOpen = this.open"><summary>Másik diagramról / rejtett (${av.length})</summary>` + av.map(e => {
        const canDrop = DT[d.type].n.includes(e.t) || (d.type === 'sequence' && e.t === 'Class');
        return `<div class="it ${sel === e.id ? 'on' : ''}" ${canDrop ? 'draggable="true"' : ''} data-id="${e.id}" title="${canDrop ? 'Húzd a vászonra, vagy kattints a kijelöléshez' : 'Kattints a kijelöléshez'}">${esc(nm(e))} <i>(${L[e.t]})</i></div>`;
    }).join('') + '</details>';
    $('ex').innerHTML = h;
}

// kijelölés / diagramváltás a fából
$('ex').onclick = e => {
    const i = e.target.closest('.it');
    if (!i) {
        return;
    }
    if (i.dataset.d) {
        cur = i.dataset.d;
    }
    else if (i.dataset.id) {
        sel = i.dataset.id;
    }
    refresh();
};

// húzás a fából
$('ex').ondragstart = e => {
    const i = e.target.closest('[data-id]');
    if (i && i.draggable) {
        e.dataTransfer.setData('text/plain', i.dataset.id);
    }
};

// tulajdonságszerkesztő
function props() {
    const d = cd();
    const e = S.els[sel];
    const r = S.rels[sel];
    const onDiag = e ? d.nodes.some(n => n.ref === e.id) : r ? d.edges.some(x => x.ref === r.id) : false;
    let h = '';
    const I = (o, k, l) => `<label>${l}<input data-o="${o.id}" data-k="${k}" value="${esc(o[k] || '')}"></label>`;
    const A = (o, k, l) => `<label>${l}<textarea data-o="${o.id}" data-k="${k}">${esc(o[k] || '')}</textarea></label>`;
    if (e) {
        h = `<b>${L[e.t]}</b>` + I(e, 'n', 'Név');
        if (e.t === 'Class') {
            h += `<label><input type="checkbox" data-o="${e.id}" data-k="ab" ${e.ab ? 'checked' : ''}> Absztrakt</label>`;
        }
        if (e.t === 'Class' || e.t === 'Interface') {
            h += (e.t === 'Class' ? A(e, 'at', 'Attribútumok (soronként)') : '') + A(e, 'op', 'Műveletek (soronként)');
        }
        if (e.t === 'Enum') {
            h += A(e, 'at', 'Literálok');
        }
        if (e.t === 'State' || e.t === 'CState') {
            h += A(e, 'at', 'Belső tevékenységek (entry / do / exit)');
        }
        if (e.t === 'Lifeline' || (d.type === 'sequence' && e.t === 'Actor')) {
            h += `<label>Típus (osztály)<select data-o="${e.id}" data-k="tr"><option value="">–</option>${Object.values(S.els).filter(c => c.t === 'Class').map(c => `<option value="${c.id}" ${e.tr === c.id ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select></label>`;
        }
        if (e.t === 'Fragment') {
            h += `<label>Operátor<select data-o="${e.id}" data-k="op">${['alt', 'opt', 'loop', 'par', 'break', 'ref', 'neg', 'critical'].map(o => `<option ${e.op === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>` + I(e, 'g', 'Guard feltétel');
            if (e.op === 'alt' || e.op === 'par') h += I(e, 'g2', 'Második operandus guard') + I(e, 'sp', 'Elválasztó helye (%)');
        }
        if (e.t === 'Fork' && onDiag) h += '<button onclick="rot()">Forgatás (vízszintes ↔ függőleges)</button>';
    }
    else if (r) {
        h = `<b>${L[r.t]}</b>`;
        const tg = S.els[r.b];
        const ops = tg && tg.tr && S.els[tg.tr] ? ln(S.els[tg.tr].op).map(o => o.replace(/^[+\-#~]\s*/, '')) : [];
        h += `<label>${r.t === 'Transition' ? 'esemény [őr] / művelet' : r.t === 'Flow' ? 'Őr [feltétel]' : 'Címke / üzenet'}<input data-o="${r.id}" data-k="l" value="${esc(r.l)}" list="ol"></label><datalist id="ol">${ops.map(o => `<option value="${esc(o)}">`).join('')}</datalist>`;
        if (['Association', 'Aggregation', 'Composition'].includes(r.t)) {
            h += I(r, 'ma', 'Multiplicitás (forrás)') + I(r, 'mb', 'Multiplicitás (cél)');
        }
    }
    else {
        h = '<i>Jelölj ki egy elemet vagy kapcsolatot.<br><br>Del: elrejtés a diagramról<br>Shift+Del: törlés a modellből<br>F2 / dupla kattintás: átnevezés<br>Ctrl+Z / Ctrl+Y: undo / redo</i>';
    }
    if (e || r) {
        h += '<hr>' + (onDiag ? '<button onclick="mask()">Elrejtés a diagramról (Del)</button> ' : '') + '<button onclick="del()">Törlés a modellből (Shift+Del)</button>';
    }
    $('pr').innerHTML = h;
}

// tulajdonság szerkesztés kezdete (undo pillanatkép mentése)
$('pr').onfocusin = ev => {
    if (ev.target.dataset && ev.target.dataset.o && !propSnap) {
        propSnap = JSON.stringify(S);
    }
};

// azonnali frissítés gépelés közben (hogy Mentés / PNG előtt ne vesszen el a változtatás)
$('pr').oninput = ev => {
    const i = ev.target;
    if (i.type === 'checkbox' || i.tagName === 'SELECT') return;
    const o = S.els[i.dataset.o] || S.rels[i.dataset.o];
    if (o) {
        o[i.dataset.k] = i.value;
        cw.innerHTML = svgMarkup();
        tree();
        audit();
    }
};

// tulajdonság módosításának véglegesítése (checkbox, select vagy fókuszvesztés)
$('pr').onchange = ev => {
    const i = ev.target;
    const o = S.els[i.dataset.o] || S.rels[i.dataset.o];
    if (!o) return;
    if (i.type === 'checkbox' || i.tagName === 'SELECT') {
        commit(() => o[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value);
        propSnap = null;
    } else if (propSnap) {
        if (propSnap !== JSON.stringify(S)) {
            hist.push(propSnap);
            fut = [];
        }
        propSnap = null;
        refresh();
    }
};

// modell-validáció az aktuális diagramra: a hibaüzenet eltűnik, ha a hiba megszűnik
function audit() {
    const d = cd(), m = [], all = Object.values(S.rels);
    const els = d.nodes.map(n => S.els[n.ref]).filter(Boolean), R = d.edges.map(x => S.rels[x.ref]).filter(Boolean);
    const up = id => all.filter(r => r.t === 'Generalization' && r.a === id).map(r => r.b);
    const reach = (x, t, s = new Set) => x === t || (!s.has(x) && s.add(x) && up(x).some(y => reach(y, t, s)));
    els.forEach(e => { if (!e.n && !NN.has(e.t)) m.push(['w', 'Névtelen elem: ' + L[e.t]]); });
    R.forEach(r => {
        if (r.t === 'Generalization' && reach(r.b, r.a)) m.push(['e', 'Körkörös öröklődés: ' + S.els[r.a].n]);
        if (r.t === 'Transition' && S.els[r.a].t === 'Final') m.push(['e', 'Végállapotból nem indulhat átmenet']);
        if (r.t === 'Transition' && S.els[r.b].t === 'Initial') m.push(['e', 'Kezdőállapotba nem vezethet átmenet']);
        if (r.t === 'Flow' && S.els[r.a].t === 'Decision' && !r.l) m.push(['w', 'Elágazásból kimenő él őr-feltétel nélkül']);
    });
    $('au').innerHTML = '<b>Modell audit (' + esc(d.name) + ')</b> – ' + (m.length ? m.length + ' észrevétel' : 'nincs hiba') + m.map(x => `<div class="${x[0]}">${x[0] === 'e' ? '✖' : '⚠'} ${esc(x[1])}</div>`).join('');
}

// minden panel újrarajzolása (az állapotsor és a kijelölés is itt frissül)
function refresh() {
    fix();
    if (cur !== lastCur) {
        lastCur = cur;
        tool = pend = sel = null;
        fit();
    }
    if (sel && !S.els[sel] && !S.rels[sel]) sel = null;
    $('tabs').innerHTML = S.ds.map(d => `<div class="tab ${d.id === cur ? 'on' : ''}" data-d="${d.id}" title="Dupla kattintás: átnevezés">${esc(d.name)}</div>`).join('');
    cw.innerHTML = svgMarkup();
    pal();
    tree();
    props();
    audit();
    $('st').textContent = pend ? 'Válaszd ki a cél elemet…' : tool ? (DT[cd().type].n.includes(tool) ? 'Kattints a vászonra az elhelyezéshez' : 'Kattints a forrás elemre') : '';
}

// diagramváltás füllel
$('tabs').onclick = e => {
    const t = e.target.closest('[data-d]');
    if (t) {
        cur = t.dataset.d;
        tool = pend = null;
        refresh();
    }
};

// átnevezés dupla kattintással (fül, diagram a fában, projekt)
$('tabs').ondblclick = e => { const t = e.target.closest('[data-d]'); if (t) renD(t.dataset.d); };
$('ex').ondblclick = e => {
    const t = e.target.closest('[data-d],[data-proj]');
    if (t) t.dataset.d ? renD(t.dataset.d) : renP();
};