/**
 * UI panelek és dialógusok (SRP: felhasználói felület vezérlése)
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
    if (!diagram) return;
    const nextName = prompt('A diagram új neve:', diagram.name);
    if (nextName && nextName.trim()) {
        commit(() => { diagram.name = nextName.trim(); });
    }
}

function promptNewProject() {
    if (hasProjectContent()) {
        const confirmed = confirm(
            'Figyelem! A jelenlegi projekt automatikus mentése el fog veszni, és nem állítható vissza.\n' +
            'Biztosan új projektet kezdesz?'
        );
        if (!confirmed) return;
    }
    const name = prompt('Az új projekt neve:', 'Új projekt');
    if (name && name.trim()) {
        initProject(name);
    }
}

function promptNewDiagram() {
    const typeMap = {
        '1': 'class', 'osztály': 'class',
        '2': 'usecase', 'használati eset': 'usecase',
        '3': 'sequence', 'szekvencia': 'sequence',
        '4': 'activity', 'aktivitás': 'activity',
        '5': 'state', 'állapotgép': 'state'
    };
    const rawType = prompt(
        'Diagram típusa (1: Osztály, 2: Használati eset, 3: Szekvencia, 4: Aktivitás, 5: Állapotgép):',
        '1'
    );
    if (!rawType) return;
    const type = typeMap[rawType.trim().toLowerCase()];
    if (!type) {
        alert('Érvénytelen diagramtípus.');
        return;
    }
    const defaultNames = {
        class: 'Osztálydiagram',
        usecase: 'Használati eset diagram',
        sequence: 'Szekvenciadiagram',
        activity: 'Aktivitásdiagram',
        state: 'Állapotgép'
    };
    const name = prompt('Diagram neve:', defaultNames[type]);
    if (name && name.trim()) {
        createDiagram(type, name);
    }
}

function confirmDeleteDiagram(diagramId) {
    const targetId = diagramId || AppState.currentDiagramId;
    const diagram = AppState.project.ds.find(d => d.id === targetId);
    if (!diagram) return;
    if (confirm('Törlöd a(z) „' + diagram.name + '” diagramot? A modellelemek a modellben megmaradnak.')) {
        AppState.currentDiagramId = targetId;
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
        exportPng
    };
    actions[btn.dataset.act]?.();
};

$('gr').onchange = () => refreshUI();

$('fi').onchange = ev => {
    const file = ev.target.files[0];
    if (!file) return;
    if (hasProjectContent()) {
        const confirmed = confirm(
            'Figyelem! A jelenlegi projekt automatikus mentése el fog veszni a fájl megnyitásával.\n' +
            'Biztosan betöltöd a kiválasztott projektet?'
        );
        if (!confirmed) {
            ev.target.value = '';
            return;
        }
    }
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
    if (!diagram) {
        $('pal').innerHTML =
            '<h4>Diagram</h4>' +
            '<button data-pal-act="newDiagram">＋ Új diagram</button>';
        return;
    }
    const rules = DIAGRAM_RULES[diagram.type];
    $('pal').innerHTML =
        '<h4>Elemek</h4>' +
        rules.nodes.map(t => `<button data-t="${t}" class="${AppState.activeTool === t ? 'on' : ''}">${LABELS[t]}</button>`).join('') +
        '<h4>Kapcsolatok</h4>' +
        rules.relations.map(t => `<button data-t="${t}" class="${AppState.activeTool === t ? 'on' : ''}">${LABELS[t]}</button>`).join('');
}

$('pal').onclick = ev => {
    const actBtn = ev.target.closest('[data-pal-act]');
    if (actBtn) {
        if (actBtn.dataset.palAct === 'newDiagram') promptNewDiagram();
        return;
    }
    const btn = ev.target.closest('[data-t]');
    if (!btn) return;
    AppState.activeTool = AppState.activeTool === btn.dataset.t ? null : btn.dataset.t;
    AppState.pendingSourceId = null;
    previewPos = null;
    refreshUI();
};

// --- Modellböngésző ---

const displayName = el => (el && el.n) || '(' + LABELS[el ? el.t : 'Class'] + ')';

function renderExplorerTree() {
    const diagram = currentDiagram();
    const onDiagramIds = new Set(diagram ? diagram.nodes.map(n => n.ref) : []);
    const grouped = {};

    if (diagram) {
        diagram.nodes
            .map(n => AppState.project.els[n.ref])
            .filter(Boolean)
            .forEach(el => (grouped[el.t] = grouped[el.t] || []).push(el));
    }

    let html = `<div class="ex-row on" style="margin-bottom:4px">` +
               `<span style="flex:1;font-weight:700;padding:3px 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(AppState.project.name)}</span>` +
               `<button class="ibtn" data-ex-act="renameProject" title="Projekt átnevezése">✎</button>` +
               `</div>` +
               `<div class="ex-hdr"><b>Diagramok</b><button class="ibtn" data-ex-act="newDiagram" title="Új diagram hozzáadása">＋</button></div>` +
               (AppState.project.ds.length
                   ? AppState.project.ds.map(d => {
                         const isCur = d.id === AppState.currentDiagramId;
                         return `<div class="ex-row ${isCur ? 'on' : ''}">` +
                                `<div class="it ${isCur ? 'on' : ''}" data-d="${d.id}">▦ ${escapeHtml(d.name)}</div>` +
                                `<button class="ibtn" data-ex-act="renameDiagram" data-d="${d.id}" title="Diagram átnevezése">✎</button>` +
                                `<button class="ibtn del" data-ex-act="deleteDiagram" data-d="${d.id}" title="Diagram törlése">🗑</button>` +
                                `</div>`;
                     }).join('')
                   : '<div style="padding:3px 6px"><i>Nincs még diagram</i></div>');

    if (diagram) {
        html += '<b>Modellelemek</b>';
        for (const type in grouped) {
            html += `<div class="g">${LABELS[type]}</div>` +
                    grouped[type].map(el => `<div class="it ${isSelectedId(el.id) ? 'on' : ''}" data-id="${el.id}">${escapeHtml(displayName(el))}</div>`).join('');
        }

        html += '<b>Kapcsolatok</b>' +
                diagram.edges
                    .map(x => AppState.project.rels[x.ref])
                    .filter(Boolean)
                    .map(rel => `<div class="it ${isSelectedId(rel.id) ? 'on' : ''}" data-id="${rel.id}">${escapeHtml(displayName(AppState.project.els[rel.a]))} ${LABELS[rel.t]} ${escapeHtml(displayName(AppState.project.els[rel.b]))}</div>`)
                    .join('');
    }

    const offDiagram = Object.values(AppState.project.els).filter(el => !onDiagramIds.has(el.id));
    if (offDiagram.length) {
        html += `<details ${availableDrawerOpen ? 'open' : ''} ontoggle="availableDrawerOpen = this.open"><summary>${diagram ? 'Másik diagramról / rejtett' : 'Modellelemek'} (${offDiagram.length})</summary>` +
                offDiagram.map(el => {
                    const canDrop = diagram && (DIAGRAM_RULES[diagram.type].nodes.includes(el.t) || (diagram.type === 'sequence' && el.t === 'Class'));
                    return `<div class="it ${isSelectedId(el.id) ? 'on' : ''}" ${canDrop ? 'draggable="true"' : ''} data-id="${el.id}" title="${canDrop ? 'Húzd a vászonra, vagy kattints a kijelöléshez' : 'Kattints a kijelöléshez'}">${escapeHtml(displayName(el))} <i>(${LABELS[el.t]})</i></div>`;
                }).join('') +
                '</details>';
    }

    $('ex').innerHTML = html;
}

$('ex').onclick = ev => {
    const actBtn = ev.target.closest('[data-ex-act]');
    if (actBtn) {
        const act = actBtn.dataset.exAct;
        if (act === 'renameProject') promptRenameProject();
        else if (act === 'newDiagram') promptNewDiagram();
        else if (act === 'renameDiagram') promptRenameDiagram(actBtn.dataset.d);
        else if (act === 'deleteDiagram') confirmDeleteDiagram(actBtn.dataset.d);
        return;
    }
    const item = ev.target.closest('.it');
    if (!item) return;
    if (item.dataset.d) {
        AppState.currentDiagramId = item.dataset.d;
        AppState.activeTool = null;
        AppState.pendingSourceId = null;
        previewPos = null;
        saveProjectState();
    } else if (item.dataset.id) {
        if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
            toggleSelection(item.dataset.id);
        } else {
            setSelection([item.dataset.id], item.dataset.id);
        }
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
            saveProjectState();
        }
        propSnapshot = null;
    }
}

function renderPropertiesPanel() {
    const diagram = currentDiagram();
    const selCount = AppState.selectedIds.length;

    if (selCount > 1) {
        const hasVisible = diagram && AppState.selectedIds.some(id =>
            diagram.nodes.some(n => n.ref === id) || diagram.edges.some(x => x.ref === id)
        );
        $('pr').innerHTML =
            `<b>Többszörös kijelölés (${selCount} elem)</b>` +
            `<p style="color:var(--mu);font-size:12px;margin:6px 0">Húzd bármelyik kijelölt elemet az együtt mozgatáshoz. Shift/Ctrl+kattintással vagy keretezéssel módosíthatod a kijelölést.</p>` +
            '<hr>' +
            (hasVisible ? '<button data-prop-act="hide">Elrejtés a diagramról (Del)</button> ' : '') +
            '<button data-prop-act="delete">Törlés a modellből (Shift+Del)</button>';
        return;
    }

    const el = AppState.project.els[AppState.selectedId];
    const rel = AppState.project.rels[AppState.selectedId];
    const isOnDiagram = diagram
        ? (el ? diagram.nodes.some(n => n.ref === el.id) : rel ? diagram.edges.some(x => x.ref === rel.id) : false)
        : false;

    const inputField = (obj, key, label) => `<label>${label}<input data-o="${obj.id}" data-k="${key}" value="${escapeHtml(obj[key] || '')}"></label>`;
    const areaField = (obj, key, label) => `<label>${label}<textarea data-o="${obj.id}" data-k="${key}">${escapeHtml(obj[key] || '')}</textarea></label>`;

    let html = '';
    if (el) {
        html = `<b>${LABELS[el.t]}</b>`;
        if (el.t !== 'Activation') {
            html += inputField(el, 'n', 'Név');
        }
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
        if (el.t === 'Lifeline' || (diagram?.type === 'sequence' && el.t === 'Actor')) {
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
        const labelTitle = rel.t === 'Transition' ? 'esemény [őr] / művelet' : rel.t === 'Flow' ? 'Őr [feltétel]' : rel.t === 'ObjectFlow' ? 'Adat / címke (középen)' : 'Címke / üzenet';
        html += `<label>${labelTitle}<input data-o="${rel.id}" data-k="l" value="${escapeHtml(rel.l)}" list="ol"></label>` +
                `<datalist id="ol">${ops.map(o => `<option value="${escapeHtml(o)}">`).join('')}</datalist>`;
        if (rel.t === 'ObjectFlow') {
            html += inputField(rel, 'pa', 'Forrás pin címke') + inputField(rel, 'pb', 'Cél pin címke');
        }
        if (['Association', 'Aggregation', 'Composition'].includes(rel.t)) {
            html += inputField(rel, 'ma', 'Multiplicitás (forrás)') + inputField(rel, 'mb', 'Multiplicitás (cél)');
        }
        if (diagram && diagram.type !== 'sequence' && rel.a !== rel.b) {
            const sideOpts = (cur) => [
                ['', 'Automatikus'],
                ['T', 'Fent'],
                ['B', 'Lent'],
                ['L', 'Balra'],
                ['R', 'Jobbra']
            ].map(([val, txt]) => `<option value="${val}" ${(cur || '') === val ? 'selected' : ''}>${txt}</option>`).join('');
            html += `<label>Kimeneti oldal<select data-o="${rel.id}" data-k="sa">${sideOpts(rel.sa)}</select></label>` +
                    `<label>Bemeneti oldal<select data-o="${rel.id}" data-k="sb">${sideOpts(rel.sb)}</select></label>`;
            if (rel.sa || rel.sb || rel.shift) {
                html += '<button data-prop-act="resetRoute">Útvonal visszaállítása</button>';
            }
        }
    } else if (!diagram) {
        html = '<i>Nincs megnyitott diagram.<br><br>' +
               'Hozz létre egyet a bal oldali palettán vagy a modellböngészőben a <b>＋</b> gombbal.</i>';
    } else {
        html = '<i>Jelölj ki egy vagy több elemet (húzással keretezve vagy Shift/Ctrl+kattintással).<br><br>' +
               'Középső egérgomb: vászon mozgatása<br>' +
               'Egérgörgő: nagyítás / kicsinyítés<br>' +
               'Del: elrejtés a diagramról<br>' +
               'Shift+Del: törlés a modellből<br>' +
               'Ctrl+Z / Ctrl+Y: undo / redo</i>';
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
    else if (btn.dataset.propAct === 'resetRoute') {
        const rel = AppState.project.rels[AppState.selectedId];
        if (rel) {
            commit(() => {
                delete rel.sa;
                delete rel.sb;
                delete rel.shift;
            });
        }
    } else if (btn.dataset.propAct === 'hide') hideSelectedFromDiagram();
    else if (btn.dataset.propAct === 'delete' && confirm('Törlöd a kijelölt elem(ek)et a teljes modellből (minden diagramról)?')) {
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
        saveProjectState();
        canvasWrap.innerHTML = renderDiagramSvg();
        renderExplorerTree();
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

// --- Központi felületfrissítés (Mediator) ---

function refreshUI(forceFit = false) {
    ensureValidDiagram();
    if (forceFit || AppState.currentDiagramId !== lastRenderedDiagramId) {
        lastRenderedDiagramId = AppState.currentDiagramId;
        AppState.activeTool = null;
        AppState.pendingSourceId = null;
        clearSelection();
        previewPos = null;
        fitViewToDiagram();
    }
    const validSelected = AppState.selectedIds.filter(id => AppState.project.els[id] || AppState.project.rels[id]);
    if (validSelected.length !== AppState.selectedIds.length) {
        setSelection(validSelected, AppState.selectedId);
    }

    canvasWrap.innerHTML = renderDiagramSvg();
    renderPalette();
    renderExplorerTree();
    renderPropertiesPanel();

    const diagram = currentDiagram();
    $('st').textContent = !diagram
        ? 'Hozz létre egy diagramot a kezdéshez'
        : AppState.pendingSourceId
            ? 'Válaszd ki a cél elemet…'
            : AppState.activeTool
                ? (AppState.activeTool === 'Activation'
                    ? 'Kattints egy életvonalra vagy szereplőre az aktivációs sáv elhelyezéséhez'
                    : DIAGRAM_RULES[diagram.type].nodes.includes(AppState.activeTool)
                        ? 'Kattints a vászonra az elhelyezéshez'
                        : 'Kattints a forrás elemre')
                : AppState.selectedIds.length > 1
                    ? `${AppState.selectedIds.length} elem kijelölve`
                    : '';
}
