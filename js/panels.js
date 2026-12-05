/**
 * UI panelek, dialógusok és modell-audit (SRP: felhasználói felület vezérlése)
 */

let availableDrawerOpen = false;
let lastRenderedDiagramId = null;
let propSnapshot = null;

// --- UI Dialógusok ---

function promptRenameProject() {
    const nextName = prompt('A projekt új neve:', AppState.project.name);
    if (nextName && nextName.trim()) {
        commit(() => { AppState.project.name = nextName.trim(); });
    }
}

function promptRenameDiagram(diagramId) {
    const diagram = AppState.project.ds.find(d => d.id === diagramId) || currentDiagram();
    const nextName = prompt('A diagram új neve:', diagram.name);
    if (nextName && nextName.trim()) {
        commit(() => { diagram.name = nextName.trim(); });
    }
}

function promptNewProject() {
    const name = prompt('Az új projekt neve (a jelenlegi projekt bezárul, előtte mentsd!):', 'Új projekt');
    if (name && name.trim()) {
        initProject(name);
    }
}

function promptNewDiagram() {
    const type = $('nt').value;
    const name = prompt('Diagram neve:', 'Új diagram');
    if (name && name.trim()) {
        createDiagram(type, name);
    }
}

function confirmDeleteDiagram() {
    if (AppState.project.ds.length < 2) {
        alert('Legalább egy diagramnak maradnia kell.');
        return;
    }
    if (confirm('Törlöd a(z) „' + currentDiagram().name + '” diagramot? A modellelemek a modellben megmaradnak.')) {
        removeCurrentDiagram();
    }
}

// --- Eszköztár eseményei ---

$('tb').onclick = ev => {
    const btn = ev.target.closest('[data-act]');
    if (!btn) return;
    const actions = {
        newProject: promptNewProject,
        saveProject: () => {
            flushPendingPropEdit();
            downloadFile(JSON.stringify(AppState.project, null, 1), (AppState.project.name || 'projekt') + '.json', 'application/json');
        },
        openProject: () => $('fi').click(),
        undo,
        redo,
        zoomIn: () => zoomCenter(0.1),
        zoomOut: () => zoomCenter(-0.1),
        fitView: () => { fitViewToDiagram(); refreshUI(); },
        exportPng,
        newDiagram: promptNewDiagram,
        renameDiagram: () => promptRenameDiagram(),
        deleteDiagram: confirmDeleteDiagram,
        renameProject: promptRenameProject
    };
    actions[btn.dataset.act]?.();
};

$('gr').onchange = () => refreshUI();

$('fi').onchange = ev => {
    const file = ev.target.files[0];
    if (!file) return;
    file.text().then(text => {
        ev.target.value = '';
        try {
            loadProjectFromJson(text);
        } catch (err) {
            alert('Érvénytelen projektfájl.');
        }
    });
};

// --- Eszközpaletta ---

function renderPalette() {
    const diagram = currentDiagram();
    const rules = DIAGRAM_RULES[diagram.type];
    $('pal').innerHTML =
        '<h4>Elemek</h4>' +
        rules.nodes.map(t => `<button data-t="${t}" class="${AppState.activeTool === t ? 'on' : ''}">${LABELS[t]}</button>`).join('') +
        '<h4>Kapcsolatok</h4>' +
        rules.relations.map(t => `<button data-t="${t}" class="${AppState.activeTool === t ? 'on' : ''}">${LABELS[t]}</button>`).join('');
}

$('pal').onclick = ev => {
    const btn = ev.target.closest('[data-t]');
    if (!btn) return;
    AppState.activeTool = AppState.activeTool === btn.dataset.t ? null : btn.dataset.t;
    AppState.pendingSourceId = null;
    refreshUI();
};

// --- Modellböngésző ---

const displayName = el => (el && el.n) || '(' + LABELS[el ? el.t : 'Class'] + ')';

function renderExplorerTree() {
    const diagram = currentDiagram();
    const onDiagramIds = new Set(diagram.nodes.map(n => n.ref));
    const grouped = {};

    diagram.nodes
        .map(n => AppState.project.els[n.ref])
        .filter(Boolean)
        .forEach(el => (grouped[el.t] = grouped[el.t] || []).push(el));

    let html = `<div style="font-weight:700;padding:3px 6px">${escapeHtml(AppState.project.name)}</div>` +
               '<b>Diagramok</b>' +
               AppState.project.ds.map(d => `<div class="it ${d.id === AppState.currentDiagramId ? 'on' : ''}" data-d="${d.id}">▦ ${escapeHtml(d.name)}</div>`).join('') +
               '<b>Modellelemek</b>';

    for (const type in grouped) {
        html += `<div class="g">${LABELS[type]}</div>` +
                grouped[type].map(el => `<div class="it ${AppState.selectedId === el.id ? 'on' : ''}" data-id="${el.id}">${escapeHtml(displayName(el))}</div>`).join('');
    }

    html += '<b>Kapcsolatok</b>' +
            diagram.edges
                .map(x => AppState.project.rels[x.ref])
                .filter(Boolean)
                .map(rel => `<div class="it ${AppState.selectedId === rel.id ? 'on' : ''}" data-id="${rel.id}">${escapeHtml(displayName(AppState.project.els[rel.a]))} ${LABELS[rel.t]} ${escapeHtml(displayName(AppState.project.els[rel.b]))}</div>`)
                .join('');

    const offDiagram = Object.values(AppState.project.els).filter(el => !onDiagramIds.has(el.id));
    if (offDiagram.length) {
        html += `<details ${availableDrawerOpen ? 'open' : ''} ontoggle="availableDrawerOpen = this.open"><summary>Másik diagramról / rejtett (${offDiagram.length})</summary>` +
                offDiagram.map(el => {
                    const canDrop = DIAGRAM_RULES[diagram.type].nodes.includes(el.t) || (diagram.type === 'sequence' && el.t === 'Class');
                    return `<div class="it ${AppState.selectedId === el.id ? 'on' : ''}" ${canDrop ? 'draggable="true"' : ''} data-id="${el.id}" title="${canDrop ? 'Húzd a vászonra, vagy kattints a kijelöléshez' : 'Kattints a kijelöléshez'}">${escapeHtml(displayName(el))} <i>(${LABELS[el.t]})</i></div>`;
                }).join('') +
                '</details>';
    }

    $('ex').innerHTML = html;
}

$('ex').onclick = ev => {
    const item = ev.target.closest('.it');
    if (!item) return;
    if (item.dataset.d) {
        AppState.currentDiagramId = item.dataset.d;
        AppState.activeTool = null;
        AppState.pendingSourceId = null;
    } else if (item.dataset.id) {
        AppState.selectedId = item.dataset.id;
    }
    refreshUI();
};

$('ex').ondragstart = ev => {
    const item = ev.target.closest('[data-id]');
    if (item && item.draggable) {
        ev.dataTransfer.setData('text/plain', item.dataset.id);
    }
};

// --- Tulajdonságszerkesztő ---

function flushPendingPropEdit() {
    if (propSnapshot) {
        if (propSnapshot !== JSON.stringify(AppState.project)) {
            AppState.history.push(propSnapshot);
            AppState.future = [];
        }
        propSnapshot = null;
    }
}

function renderPropertiesPanel() {
    const diagram = currentDiagram();
    const el = AppState.project.els[AppState.selectedId];
    const rel = AppState.project.rels[AppState.selectedId];
    const isOnDiagram = el
        ? diagram.nodes.some(n => n.ref === el.id)
        : rel ? diagram.edges.some(x => x.ref === rel.id) : false;

    const inputField = (obj, key, label) => `<label>${label}<input data-o="${obj.id}" data-k="${key}" value="${escapeHtml(obj[key] || '')}"></label>`;
    const areaField = (obj, key, label) => `<label>${label}<textarea data-o="${obj.id}" data-k="${key}">${escapeHtml(obj[key] || '')}</textarea></label>`;

    let html = '';
    if (el) {
        html = `<b>${LABELS[el.t]}</b>` + inputField(el, 'n', 'Név');
        if (el.t === 'Class') {
            html += `<label><input type="checkbox" data-o="${el.id}" data-k="ab" ${el.ab ? 'checked' : ''}> Absztrakt</label>`;
        }
        if (el.t === 'Class' || el.t === 'Interface') {
            html += (el.t === 'Class' ? areaField(el, 'at', 'Attribútumok (soronként)') : '') + areaField(el, 'op', 'Műveletek (soronként)');
        }
        if (el.t === 'Enum') {
            html += areaField(el, 'at', 'Literálok');
        }
        if (el.t === 'State' || el.t === 'CState') {
            html += areaField(el, 'at', 'Belső tevékenységek (entry / do / exit)');
        }
        if (el.t === 'Lifeline' || (diagram.type === 'sequence' && el.t === 'Actor')) {
            const classOptions = Object.values(AppState.project.els)
                .filter(c => c.t === 'Class')
                .map(c => `<option value="${c.id}" ${el.tr === c.id ? 'selected' : ''}>${escapeHtml(c.n)}</option>`)
                .join('');
            html += `<label>Típus (osztály)<select data-o="${el.id}" data-k="tr"><option value="">–</option>${classOptions}</select></label>`;
        }
        if (el.t === 'Fragment') {
            const ops = ['alt', 'opt', 'loop', 'par', 'break', 'ref', 'neg', 'critical']
                .map(o => `<option ${el.op === o ? 'selected' : ''}>${o}</option>`).join('');
            html += `<label>Operátor<select data-o="${el.id}" data-k="op">${ops}</select></label>` + inputField(el, 'g', 'Guard feltétel');
            if (el.op === 'alt' || el.op === 'par') {
                html += inputField(el, 'g2', 'Második operandus guard') + inputField(el, 'sp', 'Elválasztó helye (%)');
            }
        }
        if (el.t === 'Fork' && isOnDiagram) {
            html += '<button data-prop-act="rotate">Forgatás (vízszintes ↔ függőleges)</button>';
        }
    } else if (rel) {
        html = `<b>${LABELS[rel.t]}</b>`;
        const targetEl = AppState.project.els[rel.b];
        const ops = targetEl && targetEl.tr && AppState.project.els[targetEl.tr]
            ? splitLines(AppState.project.els[targetEl.tr].op).map(o => o.replace(/^[+\-#~]\s*/, ''))
            : [];
        const labelTitle = rel.t === 'Transition' ? 'esemény [őr] / művelet' : rel.t === 'Flow' ? 'Őr [feltétel]' : 'Címke / üzenet';
        html += `<label>${labelTitle}<input data-o="${rel.id}" data-k="l" value="${escapeHtml(rel.l)}" list="ol"></label>` +
                `<datalist id="ol">${ops.map(o => `<option value="${escapeHtml(o)}">`).join('')}</datalist>`;
        if (['Association', 'Aggregation', 'Composition'].includes(rel.t)) {
            html += inputField(rel, 'ma', 'Multiplicitás (forrás)') + inputField(rel, 'mb', 'Multiplicitás (cél)');
        }
    } else {
        html = '<i>Jelölj ki egy elemet vagy kapcsolatot.<br><br>Del: elrejtés a diagramról<br>Shift+Del: törlés a modellből<br>Ctrl+Z / Ctrl+Y: undo / redo</i>';
    }

    if (el || rel) {
        html += '<hr>' +
                (isOnDiagram ? '<button data-prop-act="hide">Elrejtés a diagramról (Del)</button> ' : '') +
                '<button data-prop-act="delete">Törlés a modellből (Shift+Del)</button>';
    }
    $('pr').innerHTML = html;
}

$('pr').onclick = ev => {
    const btn = ev.target.closest('[data-prop-act]');
    if (!btn) return;
    if (btn.dataset.propAct === 'rotate') rotateSelectedFork();
    else if (btn.dataset.propAct === 'hide') hideSelectedFromDiagram();
    else if (btn.dataset.propAct === 'delete' && confirm('Törlöd a teljes modellből (minden diagramról)?')) {
        deleteSelectedFromModel();
    }
};

$('pr').onfocusin = ev => {
    if (ev.target.dataset && ev.target.dataset.o && !propSnapshot) {
        propSnapshot = JSON.stringify(AppState.project);
    }
};

$('pr').oninput = ev => {
    const input = ev.target;
    if (input.type === 'checkbox' || input.tagName === 'SELECT') return;
    const obj = AppState.project.els[input.dataset.o] || AppState.project.rels[input.dataset.o];
    if (obj) {
        obj[input.dataset.k] = input.value;
        canvasWrap.innerHTML = renderDiagramSvg();
        renderExplorerTree();
        renderAuditPanel();
    }
};

$('pr').onchange = ev => {
    const input = ev.target;
    const obj = AppState.project.els[input.dataset.o] || AppState.project.rels[input.dataset.o];
    if (!obj) return;
    if (input.type === 'checkbox' || input.tagName === 'SELECT') {
        commit(() => { obj[input.dataset.k] = input.type === 'checkbox' ? input.checked : input.value; });
        propSnapshot = null;
    } else if (propSnapshot) {
        flushPendingPropEdit();
        refreshUI();
    }
};

// --- Bővíthető Modell-Audit szabályok (OCP) ---

const AUDIT_RULES = [
    ({ elements, messages }) => {
        elements.forEach(el => {
            if (!el.n && !NAMELESS_TYPES.has(el.t)) {
                messages.push(['w', 'Névtelen elem: ' + LABELS[el.t]]);
            }
        });
    },
    ({ relations, allRelations, messages }) => {
        const parentsOf = id => allRelations.filter(r => r.t === 'Generalization' && r.a === id).map(r => r.b);
        const canReach = (curr, target, visited = new Set()) =>
            curr === target || (!visited.has(curr) && visited.add(curr) && parentsOf(curr).some(p => canReach(p, target, visited)));

        relations.forEach(rel => {
            if (rel.t === 'Generalization' && canReach(rel.b, rel.a)) {
                messages.push(['e', 'Körkörös öröklődés: ' + (AppState.project.els[rel.a]?.n || '')]);
            }
            if (rel.t === 'Transition' && AppState.project.els[rel.a]?.t === 'Final') {
                messages.push(['e', 'Végállapotból nem indulhat átmenet']);
            }
            if (rel.t === 'Transition' && AppState.project.els[rel.b]?.t === 'Initial') {
                messages.push(['e', 'Kezdőállapotba nem vezethet átmenet']);
            }
            if (rel.t === 'Flow' && AppState.project.els[rel.a]?.t === 'Decision' && !rel.l) {
                messages.push(['w', 'Elágazásból kimenő él őr-feltétel nélkül']);
            }
        });
    }
];

function renderAuditPanel() {
    const diagram = currentDiagram();
    const messages = [];
    const ctx = {
        diagram,
        elements: diagram.nodes.map(n => AppState.project.els[n.ref]).filter(Boolean),
        relations: diagram.edges.map(x => AppState.project.rels[x.ref]).filter(Boolean),
        allRelations: Object.values(AppState.project.rels),
        messages
    };
    AUDIT_RULES.forEach(rule => rule(ctx));

    $('au').innerHTML =
        `<b>Modell audit (${escapeHtml(diagram.name)})</b> – ` +
        (messages.length ? `${messages.length} észrevétel` : 'nincs hiba') +
        messages.map(([level, text]) => `<div class="${level}">${level === 'e' ? '✖' : '⚠'} ${escapeHtml(text)}</div>`).join('');
}

// --- Központi felületfrissítés (Mediator) ---

function refreshUI(forceFit = false) {
    ensureValidDiagram();
    if (forceFit || AppState.currentDiagramId !== lastRenderedDiagramId) {
        lastRenderedDiagramId = AppState.currentDiagramId;
        AppState.activeTool = null;
        AppState.pendingSourceId = null;
        AppState.selectedId = null;
        fitViewToDiagram();
    }
    if (AppState.selectedId && !AppState.project.els[AppState.selectedId] && !AppState.project.rels[AppState.selectedId]) {
        AppState.selectedId = null;
    }

    canvasWrap.innerHTML = renderDiagramSvg();
    renderPalette();
    renderExplorerTree();
    renderPropertiesPanel();
    renderAuditPanel();

    const diagram = currentDiagram();
    $('st').textContent = AppState.pendingSourceId
        ? 'Válaszd ki a cél elemet…'
        : AppState.activeTool
            ? (DIAGRAM_RULES[diagram.type].nodes.includes(AppState.activeTool) ? 'Kattints a vászonra az elhelyezéshez' : 'Kattints a forrás elemre')
            : '';
}