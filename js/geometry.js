/**
 * Geometria és méretezés: csomópontok mérete, középpontja, életvonal-hossz, diagram határok
 */

// Alapértelmezett befoglaló méret egy elemtípushoz (elhelyezéshez és szellemképhez)
function getDefaultBoxSize(type) {
    const [w, rawH] = DEFAULT_SIZES[type] || [120, 50];
    return [w, CLASS_LIKE_TYPES.has(type) ? 60 : rawH];
}

// Csomópont tényleges befoglaló mérete
function getNodeDimensions(node) {
    const el = AppState.project.els[node.ref];
    if (!el) return [node.w || 100, node.h || 40];
    if (CLASS_LIKE_TYPES.has(el.t)) {
        const hasStereo = el.t === 'Interface' || el.t === 'Enum' || el.ab;
        const headerH = hasStereo ? 38 : 24;
        const attrH = splitLines(el.at).length * 16 + 10;
        const opH = el.t === 'Enum' ? 0 : splitLines(el.op).length * 16 + 10;
        return [node.w, headerH + attrH + opH];
    }
    if (el.t === 'State') {
        const lines = splitLines(el.at);
        if (!lines.length) return [node.w, node.h];
        const minW = Math.max(node.w, ...lines.map(l => l.length * 6.4 + 20), (el.n || '').length * 7.5 + 24);
        const minH = Math.max(node.h, 32 + lines.length * 14 + 8);
        return [minW, minH];
    }
    return [node.w, node.h];
}

// Csomópont középpontja és méretei
const getNodeCenter = node => {
    const [w, h] = getNodeDimensions(node);
    return [node.x + w / 2, node.y + h / 2, w, h];
};

// Szekvenciadiagram életvonalának alsó végpontja
function getLifelineEnd(node, diagram) {
    const rels = diagram.edges.map(x => AppState.project.rels[x.ref]).filter(Boolean);
    const ys = rels.map(r => Math.max(r.y || 130, r.actEnd || 0));
    const actNodes = diagram.nodes.filter(n => AppState.project.els[n.ref]?.t === 'Activation');
    const actYs = actNodes.map(n => n.y + n.h);
    return Math.max(node.y + node.h + 80, Math.max(0, ...ys, ...actYs) + 50);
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
