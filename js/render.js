/**
 * Megjelenítés: modell -> SVG generálás (Strategy / Registry minta az elemtípusokhoz)
 */

const SHAPE_ATTR = 'fill="var(--nd)" stroke="var(--tx)" stroke-width="1.4"';
const LINE_ATTR = 'fill="none" stroke="var(--tx)" stroke-width="1.4"';

const svgText = (x, y, text, extraAttrs = '') =>
    `<text x="${x}" y="${y}" text-anchor="middle" ${extraAttrs}>${escapeHtml(text)}</text>`;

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

// Pálcikaember segédrajzoló
function renderActorFigure(x, y, label) {
    const cx = x + 25;
    return `<circle cx="${cx}" cy="${y + 10}" r="8" ${SHAPE_ATTR}/>` +
           `<path d="M${cx},${y + 18}v26M${x + 5},${y + 28}h40M${cx},${y + 44}l-16,24M${cx},${y + 44}l16,24" ${LINE_ATTR}/>` +
           svgText(cx, y + 82, label);
}

// Osztályszerű 3 rekeszes doboz rajzoló
function renderClassBox(ctx) {
    const { el, x, y, w, h, cx } = ctx;
    const stereo = el.t === 'Interface' ? 'interface' : el.t === 'Enum' ? 'enumeration' : el.ab ? 'abstract' : null;
    const hd = stereo ? 38 : 24;
    let g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${SHAPE_ATTR}/>` +
            svgText(cx, y + 17, el.n || '', 'font-weight="bold"') +
            (stereo ? svgText(cx, y + 31, '«' + stereo + '»') : '') +
            `<line x1="${x}" x2="${x + w}" y1="${y + hd}" y2="${y + hd}" ${LINE_ATTR}/>`;

    splitLines(el.at).forEach((line, idx) => {
        g += `<text x="${x + 8}" y="${y + hd + 16 + idx * 16}">${escapeHtml(line)}</text>`;
    });

    if (el.t !== 'Enum') {
        const y2 = y + hd + splitLines(el.at).length * 16 + 10;
        g += `<line x1="${x}" x2="${x + w}" y1="${y2}" y2="${y2}" ${LINE_ATTR}/>`;
        splitLines(el.op).forEach((line, idx) => {
            g += `<text x="${x + 8}" y="${y2 + 16 + idx * 16}">${escapeHtml(line)}</text>`;
        });
    }
    return g;
}

// OCP-kompatibilis rajzoló regiszter (Strategy minta)
const NODE_RENDERERS = {
    Class: renderClassBox,
    Interface: renderClassBox,
    Enum: renderClassBox,

    Note: ({ el, x, y, w, h, cx, cy }) =>
        `<polygon points="${x},${y} ${x + w - 14},${y} ${x + w},${y + 14} ${x + w},${y + h} ${x},${y + h}" ${SHAPE_ATTR}/>` +
        svgText(cx, cy + 4, el.n),

    Actor: ({ el, diagram, node, x, y, h, cx }) => {
        if (diagram.type === 'sequence') {
            const typeSuffix = el.tr && AppState.project.els[el.tr] ? ' : ' + AppState.project.els[el.tr].n : '';
            return renderActorFigure(x, y, (el.n || '') + typeSuffix) +
                   `<line x1="${cx}" y1="${y + h}" x2="${cx}" y2="${getLifelineEnd(node, diagram)}" ${LINE_ATTR} stroke-dasharray="5 4"/>`;
        }
        return renderActorFigure(x, y, el.n);
    },

    Lifeline: ({ el, diagram, node, x, y, w, h, cx, cy }) => {
        const typeSuffix = el.tr && AppState.project.els[el.tr] ? ' : ' + AppState.project.els[el.tr].n : '';
        return `<line x1="${cx}" y1="${y + h}" x2="${cx}" y2="${getLifelineEnd(node, diagram)}" ${LINE_ATTR} stroke-dasharray="5 4"/>` +
               `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${SHAPE_ATTR}/>` +
               svgText(cx, cy + 4, (el.n || '') + typeSuffix);
    },

    UseCase: ({ el, w, h, cx, cy }) =>
        `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" ${SHAPE_ATTR}/>` + svgText(cx, cy + 4, el.n),

    System: ({ el, x, y, w, h, cx }) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${LINE_ATTR}/>` +
        `<rect x="${x}" y="${y}" width="${w}" height="26" ${SHAPE_ATTR}/>` +
        svgText(cx, y + 17, el.n, 'font-weight="bold"'),

    Swimlane: ({ el, x, y, w, h, cy }) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${LINE_ATTR}/>` +
        `<rect x="${x}" y="${y}" width="28" height="${h}" ${SHAPE_ATTR}/>` +
        svgText(x + 14, cy + 4, el.n, `transform="rotate(-90 ${x + 14} ${cy + 4})" font-weight="bold"`),

    CState: ({ el, x, y, w, h, cx }) => {
        let g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${LINE_ATTR}/>` +
                `<rect x="${x}" y="${y}" width="${w}" height="26" rx="13" ${SHAPE_ATTR}/>` +
                svgText(cx, y + 17, el.n);
        const lines = splitLines(el.at);
        lines.forEach((line, idx) => {
            g += `<text x="${x + 10}" y="${y + 42 + idx * 14}" font-size="11">${escapeHtml(line)}</text>`;
        });
        if (lines.length) {
            const sepY = y + 36 + lines.length * 14;
            g += `<line x1="${x}" x2="${x + w}" y1="${sepY}" y2="${sepY}" ${LINE_ATTR}/>`;
        }
        return g;
    },

    Fragment: ({ el, x, y, w, h }) => {
        const lineY = y + h * (el.sp || 50) / 100;
        const hasTwo = el.op === 'alt' || el.op === 'par';
        return `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${LINE_ATTR}/>` +
               `<polygon points="${x},${y} ${x + 64},${y} ${x + 64},${y + 8} ${x + 52},${y + 20} ${x},${y + 20}" ${SHAPE_ATTR}/>` +
               `<text x="${x + 6}" y="${y + 14}" font-weight="bold">${escapeHtml(el.op || 'alt')}</text>` +
               (el.g ? `<text x="${x + 72}" y="${y + 15}">[${escapeHtml(el.g)}]</text>` : '') +
               (hasTwo ? `<line x1="${x}" x2="${x + w}" y1="${lineY}" y2="${lineY}" ${LINE_ATTR} stroke-dasharray="6 4"/>` +
                         (el.g2 ? `<text x="${x + 6}" y="${lineY + 15}">[${escapeHtml(el.g2)}]</text>` : '') : '');
    },

    Initial: ({ cx, cy }) => `<circle cx="${cx}" cy="${cy}" r="11" fill="var(--tx)" stroke="var(--tx)"/>`,
    Final: ({ cx, cy }) => `<circle cx="${cx}" cy="${cy}" r="14" ${SHAPE_ATTR}/><circle cx="${cx}" cy="${cy}" r="8" fill="var(--tx)" stroke="var(--tx)"/>`,
    FlowFinal: ({ cx, cy }) => `<circle cx="${cx}" cy="${cy}" r="14" ${SHAPE_ATTR}/><path d="M${cx - 8},${cy - 8}l16,16M${cx + 8},${cy - 8}l-16,16" ${LINE_ATTR}/>`,
    Decision: ({ x, y, w, h, cx, cy }) => `<polygon points="${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}" ${SHAPE_ATTR}/>`,
    Choice: ({ x, y, w, h, cx, cy }) => `<polygon points="${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}" ${SHAPE_ATTR}/>`,
    Fork: ({ x, y, w, h }) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--tx)" stroke="var(--tx)"/>`,
    HistoryS: ({ cx, cy }) => `<circle cx="${cx}" cy="${cy}" r="15" ${SHAPE_ATTR}/>` + svgText(cx, cy + 4, 'H', 'font-weight="bold"'),
    HistoryD: ({ cx, cy }) => `<circle cx="${cx}" cy="${cy}" r="15" ${SHAPE_ATTR}/>` + svgText(cx, cy + 4, 'H*', 'font-weight="bold"'),

    Action: ({ el, x, y, w, h, cx, cy }) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${SHAPE_ATTR}/>` + svgText(cx, cy + 4, el.n),

    State: ({ el, x, y, w, h, cx, cy }) => {
        let g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${SHAPE_ATTR}/>`;
        const lines = splitLines(el.at);
        g += svgText(cx, lines.length ? y + 17 : cy + 4, el.n);
        if (lines.length) {
            g += `<line x1="${x}" x2="${x + w}" y1="${y + 24}" y2="${y + 24}" ${LINE_ATTR}/>`;
            lines.forEach((line, idx) => {
                g += `<text x="${x + 10}" y="${y + 40 + idx * 14}" font-size="11">${escapeHtml(line)}</text>`;
            });
        }
        return g;
    }
};

// Csomópont SVG felépítése
function renderNode(node, diagram) {
    const el = AppState.project.els[node.ref];
    if (!el) return '';
    const [w, h] = getNodeDimensions(node);
    const ctx = {
        node, diagram, el,
        x: node.x, y: node.y, w, h,
        cx: node.x + w / 2, cy: node.y + h / 2
    };
    const renderer = NODE_RENDERERS[el.t] || (({ el: e, x, y, w: rw, h: rh, cx, cy }) =>
        `<rect x="${x}" y="${y}" width="${rw}" height="${rh}" ${SHAPE_ATTR}/>` + svgText(cx, cy + 4, e.n)
    );
    const inner = renderer(ctx);
    const isSelected = AppState.selectedId === el.id;
    const resizeHandle = isSelected && RESIZABLE_TYPES.has(el.t)
        ? `<rect data-rz="${node.id}" x="${node.x + w - 12}" y="${node.y + h - 12}" width="12" height="12" ${SHAPE_ATTR} style="cursor:nwse-resize"/>`
        : '';

    return `<g class="nd${isSelected ? ' sel' : ''}" data-n="${node.id}">${inner}${resizeHandle}</g>`;
}

// Elhelyezendő elem előnézeti körvonala (kurzor közepéhez igazítva)
function renderPlacementPreview(diagram) {
    const tool = AppState.activeTool;
    if (!tool || !DIAGRAM_RULES[diagram.type].nodes.includes(tool) || typeof previewPos === 'undefined' || !previewPos) {
        return '';
    }
    const [w, h] = getDefaultBoxSize(tool);
    const x = previewPos[0];
    const y = diagram.type === 'sequence' && tool === 'Actor' ? 20 : previewPos[1];
    const cx = x + w / 2;
    const cy = y + h / 2;
    const ghostAttr = 'fill="var(--ac)" fill-opacity="0.08" stroke="var(--ac)" stroke-width="1.5" stroke-dasharray="5 3"';

    let shapeSvg = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" ${ghostAttr}/>`;
    if (tool === 'UseCase') {
        shapeSvg = `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" ${ghostAttr}/>`;
    } else if (tool === 'Initial' || tool === 'Final' || tool === 'FlowFinal' || tool === 'HistoryS' || tool === 'HistoryD') {
        shapeSvg = `<circle cx="${cx}" cy="${cy}" r="${w / 2}" ${ghostAttr}/>`;
    } else if (tool === 'Decision' || tool === 'Choice') {
        shapeSvg = `<polygon points="${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}" ${ghostAttr}/>`;
    }

    return `<g pointer-events="none">${shapeSvg}` +
           svgText(cx, y - 6, LABELS[tool], 'fill="var(--ac)" font-size="11" font-weight="600"') +
           '</g>';
}

// Kapcsolat (él) SVG felépítése
function renderEdge(edgeRef, diagram, routedPaths) {
    const rel = AppState.project.rels[edgeRef.ref];
    const sourceNode = rel && findNode(rel.a);
    const targetNode = rel && findNode(rel.b);
    if (!sourceNode || !targetNode) return '';

    const style = Object.assign({}, EDGE_STYLES[rel.t]);
    if (diagram.type === 'usecase' && rel.t === 'Association') delete style.end;
    const labelText = (style.stereo ? '«' + style.stereo + '» ' : '') + (rel.l || '');

    const renderLabel = (key, pos, text) => {
        const offset = (rel.lo && rel.lo[key]) || [0, 0];
        return svgText(
            pos[0] + offset[0],
            pos[1] + offset[1],
            text,
            `data-lk="${key}" style="cursor:move" stroke="var(--pn)" stroke-width="3" paint-order="stroke"`
        );
    };

    let pts, labelX, labelY, multStart = '', multEnd = '';

    if (diagram.type === 'sequence') {
        const y = rel.y || 130;
        const cxA = sourceNode.x + sourceNode.w / 2;
        const cxB = targetNode.x + targetNode.w / 2;
        if (sourceNode === targetNode) {
            pts = [[cxA + 5, y], [cxA + 40, y], [cxA + 40, y + 22], [cxA + 10, y + 22]];
            labelX = cxA + 46 + labelText.length * 3;
            labelY = y + 15;
        } else {
            const dir = cxB > cxA ? 1 : -1;
            const x1 = cxA + dir * 5;
            const x2 = rel.t === 'Create' ? (dir > 0 ? targetNode.x : targetNode.x + targetNode.w) : cxB - dir * 5;
            pts = [[x1, y], [x2, y]];
            labelX = (x1 + x2) / 2;
            labelY = y - 5;
        }
    } else if (sourceNode === targetNode) {
        const [w, h] = getNodeDimensions(sourceNode);
        if (CONTAINER_TYPES.has(AppState.project.els[sourceNode.ref].t)) {
            pts = [
                [sourceNode.x + w, sourceNode.y + 34],
                [sourceNode.x + w + 28, sourceNode.y + 34],
                [sourceNode.x + w + 28, sourceNode.y + Math.min(74, h - 10)],
                [sourceNode.x + w, sourceNode.y + Math.min(74, h - 10)]
            ];
            labelX = sourceNode.x + w + 34 + labelText.length * 3;
            labelY = sourceNode.y + 56;
        } else {
            const x1 = sourceNode.x + w * 0.3;
            const x2 = sourceNode.x + w * 0.7;
            pts = [[x1, sourceNode.y], [x1, sourceNode.y - 30], [x2, sourceNode.y - 30], [x2, sourceNode.y]];
            labelX = (x1 + x2) / 2;
            labelY = sourceNode.y - 34;
        }
    } else {
        pts = routedPaths[rel.id];
        if (!pts) return '';
        const segIdx = pts.length > 2 ? 1 : 0;
        labelX = (pts[segIdx][0] + pts[segIdx + 1][0]) / 2;
        labelY = (pts[segIdx][1] + pts[segIdx + 1][1]) / 2 - 5;

        const nearEnd = (p, q) => {
            const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
            return [p[0] + dx / len * 20 + (dy ? 10 : 0), p[1] + dy / len * 20 - (dy ? 0 : 7)];
        };
        if (rel.ma) multStart = renderLabel('a', nearEnd(pts[0], pts[1]), rel.ma);
        if (rel.mb) multEnd = renderLabel('b', nearEnd(pts[pts.length - 1], pts[pts.length - 2]), rel.mb);
    }

    const pathD = 'M' + pts.map(p => p.join(',')).join('L');
    const isSelected = AppState.selectedId === rel.id;
    return `<g class="ed${isSelected ? ' sel' : ''}" data-e="${rel.id}">` +
           `<path d="${pathD}" ${LINE_ATTR} ${style.dashed ? 'stroke-dasharray="6 4"' : ''} ${style.end ? `marker-end="url(#${style.end})"` : ''} ${style.start ? `marker-start="url(#${style.start})"` : ''}/>` +
           `<path d="${pathD}" fill="none" stroke="transparent" stroke-width="12"/>` +
           (labelText ? renderLabel('l', [labelX, labelY], labelText) : '') +
           multStart + multEnd + '</g>';
}

// Nyílhegy-markerek
const buildMarker = (id, width, refX, pathD, fill) =>
    `<marker id="${id}" viewBox="0 0 ${width} 10" markerWidth="${width}" markerHeight="10" markerUnits="userSpaceOnUse" refX="${refX}" refY="5" orient="auto-start-reverse"><path d="${pathD}" fill="${fill}" stroke="var(--tx)" stroke-width="1.4"/></marker>`;

const MARKER_DEFS = '<defs>' +
    buildMarker('open', 14, 13, 'M1,0L13,5L1,10', 'none') +
    buildMarker('tri', 15, 14, 'M1,0L14,5L1,10z', 'var(--nd)') +
    buildMarker('trif', 15, 14, 'M1,0L14,5L1,10z', 'var(--tx)') +
    buildMarker('dia', 17, 16, 'M1,5L8.5,0L16,5L8.5,10z', 'var(--nd)') +
    buildMarker('diaf', 17, 16, 'M1,5L8.5,0L16,5L8.5,10z', 'var(--tx)') +
    '<pattern id="gp"></pattern></defs>';

function buildDefs(withGrid) {
    const v = AppState.view;
    const pat = withGrid
        ? `<pattern id="gp" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="translate(${v.x} ${v.y}) scale(${v.z})"><circle cx="1" cy="1" r=".8" fill="var(--bd)"/></pattern>`
        : '';
    return MARKER_DEFS.replace(/<pattern[\s\S]*<\/pattern>/, pat);
}

// Teljes SVG generálása (isExport = true esetén csak az elemek befoglaló területe)
function renderDiagramSvg(isExport = false) {
    const diagram = currentDiagram();
    const svgHead = 'xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Ubuntu,Arial,sans-serif" font-size="12" fill="var(--tx)" stroke="none"';

    if (!diagram) {
        if (isExport) {
            return `<svg ${svgHead} width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="var(--bg)"/></svg>`;
        }
        return `<svg id="cv" ${svgHead} width="100%" height="100%"><rect width="100%" height="100%" fill="var(--bg)"/>` +
               `<text x="50%" y="50%" text-anchor="middle" fill="var(--mu)" font-size="14">Nincs aktív diagram. Hozz létre egy újat a bal oldali ＋ gombbal!</text></svg>`;
    }

    const routed = diagram.type === 'sequence' ? {} : computeOrthogonalRoutes(diagram);
    const box = getDiagramBounds(diagram);
    const v = AppState.view;

    const zOrder = node => BACKGROUND_TYPES.has(AppState.project.els[node.ref]?.t) ? -node.w * node.h : 0;
    const body = [...diagram.nodes].sort((a, b) => zOrder(a) - zOrder(b)).map(n => renderNode(n, diagram)).join('') +
                 (diagram.type === 'sequence' ? renderActivationBars(diagram) : '') +
                 diagram.edges.map(e => renderEdge(e, diagram, routed)).join('') +
                 (isExport ? '' : renderPlacementPreview(diagram));

    if (isExport) {
        return `<svg ${svgHead} width="${box.w}" height="${box.h}" viewBox="${box.x} ${box.y} ${box.w} ${box.h}">${buildDefs(false)}<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="var(--bg)"/>${body}</svg>`;
    }
    const showGrid = $('gr')?.checked;
    return `<svg id="cv" ${svgHead} width="100%" height="100%">${buildDefs(true)}<rect width="100%" height="100%" fill="${showGrid ? 'url(#gp)' : 'var(--bg)'}"/><g transform="translate(${v.x} ${v.y}) scale(${v.z})">${body}</g></svg>`;
}

// Ortogonális élvezetés és párhuzamos élek szétcsúsztatása
function computeOrthogonalRoutes(diagram) {
    const routesList = [], sideGroups = {}, nodePairs = {};

    diagram.edges.forEach(edgeRef => {
        const rel = AppState.project.rels[edgeRef.ref];
        const a = rel && findNode(rel.a);
        const b = rel && findNode(rel.b);
        if (!a || !b || a === b) return;

        const [ax, ay, aw, ah] = getNodeCenter(a);
        const [bx, by, bw, bh] = getNodeCenter(b);
        const dx = bx - ax, dy = by - ay;
        const isHorizontal = Math.abs(dx) - (aw + bw) / 2 >= Math.abs(dy) - (ah + bh) / 2;
        const sideA = isHorizontal ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'B' : 'T');
        const sideB = { R: 'L', L: 'R', B: 'T', T: 'B' }[sideA];

        const pairKey = [a.id, b.id].sort().join(':');
        const pairList = (nodePairs[pairKey] = nodePairs[pairKey] || []);
        const item = { id: rel.id, isHorizontal, idx: pairList.length, pairList };
        pairList.push(item);
        routesList.push(item);

        [[a, sideA, b, 'pa'], [b, sideB, a, 'pb']].forEach(([node, side, other, prop]) => {
            const key = node.id + side;
            (sideGroups[key] = sideGroups[key] || []).push({
                item, prop, node, side,
                sortKey: side === 'R' || side === 'L' ? getNodeCenter(other)[1] : getNodeCenter(other)[0]
            });
        });
    });

    Object.values(sideGroups).forEach(group => {
        group.sort((p, q) => p.sortKey - q.sortKey);
        group.forEach((entry, idx) => {
            entry.item[entry.prop] = getSidePort(entry.node, entry.side, idx, group.length);
        });
    });

    const result = {};
    routesList.forEach(item => {
        const p = item.pa, q = item.pb;
        const offset = (item.idx - (item.pairList.length - 1) / 2) * 14;
        let pts;
        if (item.isHorizontal) {
            const midX = (p[0] + q[0]) / 2 + offset;
            pts = [p, [midX, p[1]], [midX, q[1]], q];
        } else {
            const midY = (p[1] + q[1]) / 2 + offset;
            pts = [p, [p[0], midY], [q[0], midY], q];
        }
        result[item.id] = pts.filter((pt, i) => !i || pt[0] !== pts[i - 1][0] || pt[1] !== pts[i - 1][1]);
    });
    return result;
}

function getSidePort(node, side, index, total) {
    const [w, h] = getNodeDimensions(node);
    const ratio = CENTER_PORT_TYPES.has(AppState.project.els[node.ref].t) ? 0.5 : (index + 1) / (total + 1);
    if (side === 'R') return [node.x + w, node.y + h * ratio];
    if (side === 'L') return [node.x, node.y + h * ratio];
    if (side === 'T') return [node.x + w * ratio, node.y];
    return [node.x + w * ratio, node.y + h];
}

// Szekvenciadiagram aktivációs sávok
function renderActivationBars(diagram) {
    const msgs = diagram.edges.map(x => AppState.project.rels[x.ref]).filter(Boolean).sort((a, b) => (a.y || 130) - (b.y || 130));
    const intervals = {};
    const addInterval = (id, start, end) => (intervals[id] = intervals[id] || []).push([start, end]);
    let mainBars = '', nestedBars = '';

    msgs.forEach((msg, idx) => {
        const y = msg.y || 130;
        if (msg.t === 'Reply') return;
        if (msg.a === msg.b) {
            const node = findNode(msg.a);
            addInterval(msg.a, y - 8, y + 34);
            if (node) nestedBars += `<rect x="${node.x + node.w / 2}" y="${y + 14}" width="10" height="18" ${SHAPE_ATTR}/>`;
            return;
        }
        if (msg.t === 'Create') {
            addInterval(msg.a, y - 8, y + 20);
            return;
        }
        const reply = msgs.slice(idx + 1).find(q => q.t === 'Reply' && q.a === msg.b && q.b === msg.a);
        const subMsgs = reply
            ? msgs.slice(idx + 1).filter(q => (q.y || 130) < (reply.y || 130) && q.a === msg.b)
            : [];
        const lastSubY = subMsgs.length ? Math.max(...subMsgs.map(q => q.y || 130)) : y;
        const endY = reply ? (reply.y || 130) + 8 : Math.max(y + 30, lastSubY + 24);

        addInterval(msg.b, y - 8, endY);
        addInterval(msg.a, y - 8, endY);
    });

    for (const id in intervals) {
        const node = findNode(id);
        if (!node) continue;
        intervals[id].sort((a, b) => a[0] - b[0]).reduce((merged, seg) => {
            const last = merged[merged.length - 1];
            if (last && seg[0] <= last[1]) last[1] = Math.max(last[1], seg[1]);
            else merged.push(seg.slice());
            return merged;
        }, []).forEach(([start, end]) => {
            mainBars += `<rect x="${node.x + node.w / 2 - 5}" y="${start}" width="10" height="${end - start}" ${SHAPE_ATTR}/>`;
        });
    }
    return mainBars + nestedBars;
}

function getLifelineEnd(node, diagram) {
    const ys = diagram.edges.map(x => AppState.project.rels[x.ref]).filter(Boolean).map(r => r.y || 130);
    return Math.max(node.y + node.h + 80, Math.max(0, ...ys) + 50);
}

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