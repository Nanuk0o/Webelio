/**
 * Geometria és méretezés: csomópontok mérete, középpontja, életvonal-hossz, diagram határok
 */

// Szöveghez szükséges minimális befoglaló méret számítása
function getMinTextDimensions(el) {
    if (!el) return [30, 20];
    const nameText = el.n || '';
    const charW = 7.4;

    if (CLASS_LIKE_TYPES.has(el.t)) {
        const stereo = el.t === 'Interface' ? '«interface»' : el.t === 'Enum' ? '«enumeration»' : el.ab ? '«abstract»' : '';
        const headerH = stereo ? 38 : 24;
        const attrs = splitLines(el.at);
        const ops = el.t === 'Enum' ? [] : splitLines(el.op);
        const attrH = attrs.length * 16 + 10;
        const opH = el.t === 'Enum' ? 0 : ops.length * 16 + 10;
        const maxLineW = Math.max(
            nameText.length * 8 + 24,
            stereo.length * 7 + 20,
            ...attrs.map(l => l.length * charW + 18),
            ...ops.map(l => l.length * charW + 18),
            120
        );
        return [Math.ceil(maxLineW), headerH + attrH + opH];
    }

    if (el.t === 'State' || el.t === 'CState') {
        const lines = splitLines(el.at);
        const maxLineW = Math.max(
            nameText.length * 8 + 28,
            ...lines.map(l => l.length * 6.8 + 24),
            el.t === 'CState' ? 160 : 90
        );
        const minH = lines.length
            ? (el.t === 'CState' ? 40 + lines.length * 14 : 32 + lines.length * 14 + 8)
            : (el.t === 'CState' ? 80 : 40);
        return [Math.ceil(maxLineW), minH];
    }

    if (el.t === 'Lifeline') {
        const typeSuffix = el.tr && AppState.project.els[el.tr] ? ' : ' + AppState.project.els[el.tr].n : '';
        const fullLabel = nameText + typeSuffix;
        return [Math.max(80, Math.ceil(fullLabel.length * charW + 24)), 30];
    }

    if (el.t === 'Action' || el.t === 'UseCase' || el.t === 'Object' || el.t === 'Note' || el.t === 'System') {
        const pad = el.t === 'UseCase' ? 44 : 24;
        return [Math.max(60, Math.ceil(nameText.length * charW + pad)), el.t === 'System' ? 80 : 32];
    }

    return [24, 24];
}

// Alapértelmezett befoglaló méret egy elemtípushoz (elhelyezéshez és szellemképhez)
function getDefaultBoxSize(type) {
    const [w, rawH] = DEFAULT_SIZES[type] || [120, 50];
    return [w, CLASS_LIKE_TYPES.has(type) ? 60 : rawH];
}

// Csomópont tényleges befoglaló mérete (manuális méret + szöveg-túlcsordulás védelem)
function getNodeDimensions(node) {
    const el = AppState.project.els[node.ref];
    if (!el) return [node.w || 100, node.h || 40];
    if (FIXED_SIZE_TYPES.has(el.t)) {
        return [
            node.w ?? DEFAULT_SIZES[el.t]?.[0] ?? 24,
            node.h ?? DEFAULT_SIZES[el.t]?.[1] ?? 24
        ];
    }

    const [minW, minH] = getMinTextDimensions(el);
    const w = Math.max(node.w || DEFAULT_SIZES[el.t]?.[0] || 100, minW);
    const h = Math.max(node.h || DEFAULT_SIZES[el.t]?.[1] || 40, minH);
    return [w, h];
}

// Csomópont középpontja és méretei
const getNodeCenter = node => {
    const [w, h] = getNodeDimensions(node);
    return [node.x + w / 2, node.y + h / 2, w, h];
};

// Fork/Join hosszú oldalainak meghatározása
function getAllowedSidesForNode(node) {
    const elType = AppState.project.els[node.ref]?.t;
    if (elType === 'Fork') {
        const [w, h] = getNodeDimensions(node);
        return w >= h ? ['T', 'B'] : ['L', 'R'];
    }
    return ['R', 'L', 'B', 'T'];
}

// Szekvenciadiagram életvonalának alsó végpontja
function getLifelineEnd(node, diagram) {
    const rels = diagram.edges.map(x => AppState.project.rels[x.ref]).filter(Boolean);
    const ys = rels.map(r => Math.max(r.y || 130, r.actEnd || 0));
    const actNodes = diagram.nodes.filter(n => AppState.project.els[n.ref]?.t === 'Activation');
    const actYs = actNodes.map(n => n.y + n.h);
    const [, h] = getNodeDimensions(node);
    return Math.max(node.y + h + 80, Math.max(0, ...ys, ...actYs) + 50);
}

// Teljes diagram befoglaló téglalapja (exporthoz és nézetillesztéshez)
function getDiagramBounds(diagram) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    diagram.nodes.forEach(node => {
        const el = AppState.project.els[node.ref];
        if (!el) return;
        const [w, h] = getNodeDimensions(node);
        const endY = diagram.type === 'sequence' && (el.t === 'Lifeline' || el.t === 'Actor') ? getLifelineEnd(node, diagram) : node.y + h;
        const hasSelf = diagram.edges.some(x => {
            const r = AppState.project.rels[x.ref];
            return r && r.a === node.ref && r.b === node.ref;
        });
        x0 = Math.min(x0, node.x);
        y0 = Math.min(y0, hasSelf ? node.y - 40 : node.y);
        x1 = Math.max(x1, hasSelf ? node.x + w + 80 : node.x + w);
        y1 = Math.max(y1, endY);
    });
    if (x0 > x1) return { x: 0, y: 0, w: 400, h: 300 };
    return { x: x0 - 60, y: y0 - 60, w: x1 - x0 + 120, h: y1 - y0 + 120 };
}
