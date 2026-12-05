/**
 * Alkalmazásállapot, Undo/Redo és tiszta modellműveletek (SRP: UI-független domain logika)
 */

const STORAGE_KEY = 'uml_editor_autosave_v1';

const AppState = {
    project: null,          // { name, els, rels, ds }
    currentDiagramId: null, // aktuális diagram azonosítója
    history: [],            // undo verem (JSON pillanatképek)
    future: [],             // redo verem
    activeTool: null,       // kiválasztott paletta-eszköz
    pendingSourceId: null,  // kapcsolatrajzolás első végpontja
    pendingSourceY: null,   // szekvenciakapcsolat kezdő Y-pozíciója
    selectedId: null,       // elsődleges kijelölt modellelem vagy kapcsolat azonosítója
    selectedIds: [],        // többszörös kijelölés azonosítói
    view: { x: 20, y: 20, z: 1 }, // nézet eltolása és nagyítása
    onChange: () => {},     // feliratkozó értesítése (Observer minta)
    onBeforeMutate: () => {} // módosítás előtti életciklus-hook (pl. függő szerkesztések lezárása)
};

// Kijelölés- és eszközkezelő segédfüggvények
function setSelection(ids, primaryId = null) {
    const unique = [...new Set((ids || []).filter(Boolean))];
    AppState.selectedIds = unique;
    AppState.selectedId = primaryId && unique.includes(primaryId)
        ? primaryId
        : (unique.length ? unique[unique.length - 1] : null);
}

function clearSelection() {
    AppState.selectedIds = [];
    AppState.selectedId = null;
}

function toggleSelection(id) {
    if (!id) return;
    if (AppState.selectedIds.includes(id)) {
        setSelection(AppState.selectedIds.filter(x => x !== id));
    } else {
        setSelection([...AppState.selectedIds, id], id);
    }
}

const isSelectedId = id => Boolean(id && AppState.selectedIds.includes(id));

function clearActiveTool() {
    AppState.activeTool = null;
    AppState.pendingSourceId = null;
    AppState.pendingSourceY = null;
    if (typeof previewPos !== 'undefined') previewPos = null;
}

const getEffectiveSelectedIds = () =>
    new Set(AppState.selectedIds.length ? AppState.selectedIds : (AppState.selectedId ? [AppState.selectedId] : []));

// Aktuális diagram és csomópont lekérdezése
const currentDiagram = () => AppState.project?.ds.find(d => d.id === AppState.currentDiagramId) || null;
const findNode = elementId => currentDiagram()?.nodes.find(n => n.ref === elementId);

function hasProjectContent() {
    const p = AppState.project;
    return Boolean(p && (p.ds.length > 0 || Object.keys(p.els).length > 0));
}

function saveProjectState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            project: AppState.project,
            currentDiagramId: AppState.currentDiagramId
        }));
    } catch (e) {
        console.warn('Automatikus mentés sikertelen:', e);
    }
}

function loadSavedProjectState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (parsed?.project && typeof parsed.project.els === 'object' && Array.isArray(parsed.project.ds)) {
            parsed.project.rels = (parsed.project.rels && typeof parsed.project.rels === 'object' && !Array.isArray(parsed.project.rels)) ? parsed.project.rels : {};
            parsed.project.name = String(parsed.project.name || 'Új projekt');
            AppState.project = parsed.project;
            AppState.currentDiagramId = parsed.currentDiagramId || null;
            AppState.history = [];
            AppState.future = [];
            clearActiveTool();
            clearSelection();
            ensureValidDiagram();
            AppState.onChange(true);
            return true;
        }
    } catch (e) {
        console.warn('Mentett projekt betöltése sikertelen:', e);
    }
    return false;
}

function syncEdges(project, diagram, predicate) {
    if (!diagram) return;
    const allowedRels = DIAGRAM_RULES[diagram.type]?.relations || [];
    for (const rel of Object.values(project.rels)) {
        if (
            predicate(rel) &&
            allowedRels.includes(rel.t) &&
            diagram.nodes.some(n => n.ref === rel.a) &&
            diagram.nodes.some(n => n.ref === rel.b) &&
            !diagram.edges.some(e => e.ref === rel.id)
        ) {
            diagram.edges.push({ ref: rel.id });
        }
    }
}

function commit(mutator) {
    AppState.onBeforeMutate();
    const snapshot = JSON.stringify(AppState.project);
    mutator();
    AppState.history.push(snapshot);
    AppState.future = [];
    saveProjectState();
    AppState.onChange();
}

function ensureValidDiagram() {
    if (!AppState.project.ds.find(d => d.id === AppState.currentDiagramId)) {
        AppState.currentDiagramId = AppState.project.ds[0]?.id || null;
    }
}

function undo() {
    AppState.onBeforeMutate();
    if (!AppState.history.length) return;
    AppState.future.push(JSON.stringify(AppState.project));
    AppState.project = JSON.parse(AppState.history.pop());
    clearActiveTool();
    ensureValidDiagram();
    saveProjectState();
    AppState.onChange();
}

function redo() {
    AppState.onBeforeMutate();
    if (!AppState.future.length) return;
    AppState.history.push(JSON.stringify(AppState.project));
    AppState.project = JSON.parse(AppState.future.pop());
    clearActiveTool();
    ensureValidDiagram();
    saveProjectState();
    AppState.onChange();
}

function initProject(name) {
    AppState.project = { name: name.trim(), els: {}, rels: {}, ds: [] };
    AppState.currentDiagramId = null;
    AppState.history = [];
    AppState.future = [];
    clearActiveTool();
    clearSelection();
    saveProjectState();
    AppState.onChange(true);
}

function loadProjectFromJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed.els !== 'object' || Array.isArray(parsed.els) || !Array.isArray(parsed.ds)) {
        throw new Error('Hibás projektszerkezet.');
    }
    parsed.rels = (parsed.rels && typeof parsed.rels === 'object' && !Array.isArray(parsed.rels)) ? parsed.rels : {};
    parsed.name = String(parsed.name || 'Importált projekt');
    parsed.ds.forEach(d => {
        if (!d.id || !DIAGRAM_RULES[d.type]) throw new Error('Ismeretlen diagramtípus.');
        d.nodes = Array.isArray(d.nodes) ? d.nodes.filter(n => parsed.els[n.ref]) : [];
        d.edges = Array.isArray(d.edges) ? d.edges.filter(x => parsed.rels[x.ref]) : [];
    });

    AppState.onBeforeMutate();
    AppState.history.push(JSON.stringify(AppState.project));
    AppState.future = [];
    AppState.project = parsed;
    clearActiveTool();
    clearSelection();
    ensureValidDiagram();
    saveProjectState();
    AppState.onChange(true);
}

function createDiagram(type, name) {
    commit(() => {
        const diagram = { id: uid(), type, name: name.trim(), nodes: [], edges: [] };
        AppState.project.ds.push(diagram);
        AppState.currentDiagramId = diagram.id;
    });
}

function removeCurrentDiagram() {
    if (!AppState.currentDiagramId) return;
    commit(() => {
        AppState.project.ds = AppState.project.ds.filter(d => d.id !== AppState.currentDiagramId);
        AppState.currentDiagramId = AppState.project.ds[0]?.id || null;
    });
}

function hideSelectedFromDiagram() {
    const ids = getEffectiveSelectedIds();
    const diagram = currentDiagram();
    if (!ids.size || !diagram) return;
    commit(() => {
        ids.forEach(id => {
            const rel = AppState.project.rels[id];
            if (diagram.type === 'sequence' && rel?.t === 'Create') {
                const targetNode = findNode(rel.b);
                if (targetNode) targetNode.y = 40;
            }
        });
        diagram.nodes = diagram.nodes.filter(n => !ids.has(n.ref));
        diagram.edges = diagram.edges.filter(x => {
            const r = AppState.project.rels[x.ref];
            return !ids.has(x.ref) && r && findNode(r.a) && findNode(r.b);
        });
        clearSelection();
    });
}

function deleteSelectedFromModel() {
    const ids = getEffectiveSelectedIds();
    const validIds = [...ids].filter(id => AppState.project.els[id] || AppState.project.rels[id]);
    if (!validIds.length) return;
    commit(() => {
        validIds.forEach(id => {
            if (AppState.project.els[id]) {
                delete AppState.project.els[id];
                for (const rel of Object.values(AppState.project.rels)) {
                    if (rel.a === id || rel.b === id) delete AppState.project.rels[rel.id];
                }
            } else {
                const rel = AppState.project.rels[id];
                if (rel?.t === 'Create') {
                    AppState.project.ds.forEach(d => {
                        if (d.type === 'sequence') {
                            const targetNode = d.nodes.find(n => n.ref === rel.b);
                            if (targetNode) targetNode.y = 40;
                        }
                    });
                }
                delete AppState.project.rels[id];
            }
        });
        AppState.project.ds.forEach(d => {
            d.nodes = d.nodes.filter(n => AppState.project.els[n.ref]);
            d.edges = d.edges.filter(x => AppState.project.rels[x.ref]);
        });
        clearSelection();
    });
}

function createElement(type, x, y, extra = {}) {
    const diagram = currentDiagram();
    if (!diagram) return;
    commit(() => {
        const id = uid();
        const defaultName = NAMELESS_TYPES.has(type) ? '' : (type === 'Note' ? 'Megjegyzés' : LABELS[type]);
        AppState.project.els[id] = Object.assign(
            { id, t: type, n: defaultName },
            type === 'Fragment' ? { op: 'alt' } : {},
            extra
        );

        const node = {
            id: uid(),
            ref: id,
            x,
            y: diagram.type === 'sequence' && type === 'Actor' ? 20 : y,
            w: DEFAULT_SIZES[type][0],
            h: DEFAULT_SIZES[type][1]
        };

        const lanes = diagram.nodes.filter(q => AppState.project.els[q.ref]?.t === 'Swimlane');
        if (type === 'Swimlane' && lanes.length) {
            node.x = lanes[0].x;
            node.w = lanes[0].w;
            node.y = Math.max(...lanes.map(q => q.y + q.h));
        }

        diagram.nodes.push(node);
        syncEdges(AppState.project, diagram, r => r.a === id || r.b === id);
        setSelection([id], id);
    });
}

function placeExistingElement(elementId, x, y) {
    const element = AppState.project.els[elementId];
    const diagram = currentDiagram();
    if (!element || !diagram || diagram.nodes.some(n => n.ref === elementId)) return;

    if (diagram.type === 'sequence' && element.t === 'Class') {
        createElement('Lifeline', x, 40, { n: element.n.toLowerCase(), tr: elementId });
        return;
    }
    if (!DIAGRAM_RULES[diagram.type].nodes.includes(element.t)) return;

    commit(() => {
        const nodeY = (diagram.type === 'sequence' && element.t === 'Actor') ? 20 : y;
        diagram.nodes.push({
            id: uid(),
            ref: elementId,
            x,
            y: nodeY,
            w: DEFAULT_SIZES[element.t][0],
            h: DEFAULT_SIZES[element.t][1]
        });
        syncEdges(AppState.project, diagram, r => r.a === elementId || r.b === elementId);
        setSelection([elementId], elementId);
    });
}

function createRelation(type, sourceId, targetId) {
    const diagram = currentDiagram();
    if (!diagram) return;
    commit(() => {
        const id = uid();
        const rel = { id, t: type, a: sourceId, b: targetId, l: '' };
        if (diagram.type === 'sequence') {
            const ys = diagram.edges.map(x => AppState.project.rels[x.ref]).filter(Boolean).map(q => (q.y || 130) + 44);
            rel.y = Math.max(130, ...ys);
            if (type === 'Create') {
                const targetNode = findNode(targetId);
                if (targetNode) targetNode.y = rel.y - 17;
            }
        }
        AppState.project.rels[id] = rel;
        syncEdges(AppState.project, diagram, q => q.id === id);
        setSelection([id], id);
    });
}

function rotateSelectedFork() {
    const node = findNode(AppState.selectedId);
    if (node) {
        commit(() => {
            const [curW, curH] = getNodeDimensions(node);
            node.w = curH;
            node.h = curW;
            // Forgatáskor a korábbi manuális oldal-kényszereket (sa/sb) is frissítjük, ha érvénytelenné váltak
            const diagram = currentDiagram();
            const allowed = getAllowedSidesForNode(node);
            diagram?.edges.forEach(e => {
                const r = AppState.project.rels[e.ref];
                if (!r) return;
                if (r.a === node.ref && r.sa && !allowed.includes(r.sa)) delete r.sa;
                if (r.b === node.ref && r.sb && !allowed.includes(r.sb)) delete r.sb;
            });
        });
    }
}
