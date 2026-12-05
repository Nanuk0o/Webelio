/**
 * Megjelenítés: modell -> SVG generálás (Strategy / Registry minta az elemtípusokhoz)
 */

const SHAPE_ATTR = 'fill="var(--nd)" stroke="var(--tx)" stroke-width="1.4"';
const LINE_ATTR = 'fill="none" stroke="var(--tx)" stroke-width="1.4"';

const svgText = (x, y, text, extraAttrs = '') =>
    `<text x="${x}" y="${y}" text-anchor="middle" ${extraAttrs}>${escapeHtml(text)}</text>`;

function renderCanvas() {
    canvasWrap.innerHTML = renderDiagramSvg();
}

// Pálcikaember segédrajzoló
function renderActorFigure(x, y, w, h, label) {
    const cx = x + w / 2;
    const scaleY = Math.max(0.6, h / 84);
    const r = Math.min(10, Math.max(6, 8 * scaleY));
    const headY = y + r + 2;
    const neckY = headY + r;
    const hipY = neckY + 26 * scaleY;
    const armY = neckY + 10 * scaleY;
    const footY = hipY + 24 * scaleY;
    const armSpan = Math.min(w * 0.42, 24);
    const legSpan = Math.min(w * 0.36, 18);

    return `<circle cx="${cx}" cy="${headY}" r="${r}" ${SHAPE_ATTR}/>` +
           `<path d="M${cx},${neckY}V${hipY}M${cx - armSpan},${armY}H${cx + armSpan}M${cx},${hipY}L${cx - legSpan},${footY}M${cx},${hipY}L${cx + legSpan},${footY}" ${LINE_ATTR}/>` +
           svgText(cx, footY + 14, label);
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

    Actor: ({ el, diagram, node, x, y, w, h, cx }) => {
        if (diagram.type === 'sequence') {
            const typeSuffix = el.tr && AppState.project.els[el.tr] ? ' : ' + AppState.project.els[el.tr].n : '';
            const endY = getLifelineEnd(node, diagram);
            return renderActorFigure(x, y, w, h, (el.n || '') + typeSuffix) +
                   `<line class="no-sel" x1="${cx}" y1="${y + h}" x2="${cx}" y2="${endY}" ${LINE_ATTR} stroke-dasharray="5 4"/>` +
                   `<line class="no-sel" x1="${cx}" y1="${y + h}" x2="${cx}" y2="${endY}" stroke="transparent" stroke-width="28"/>`;
        }
        return renderActorFigure(x, y, w, h, el.n);
    },

    Lifeline: ({ el, diagram, node, x, y, w, h, cx, cy }) => {
        const typeSuffix = el.tr && AppState.project.els[el.tr] ? ' : ' + AppState.project.els[el.tr].n : '';
        const endY = getLifelineEnd(node, diagram);
        return `<line class="no-sel" x1="${cx}" y1="${y + h}" x2="${cx}" y2="${endY}" ${LINE_ATTR} stroke-dasharray="5 4"/>` +
               `<line class="no-sel" x1="${cx}" y1="${y + h}" x2="${cx}" y2="${endY}" stroke="transparent" stroke-width="28"/>` +
               `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${SHAPE_ATTR}/>` +
               svgText(cx, cy + 4, (el.n || '') + typeSuffix);
    },

    Activation: ({ node, x, y, w, h, cx }) => {
        const isSel = isSelectedId(node.ref);
        return `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${SHAPE_ATTR}/>` +
               `<rect class="no-sel" data-node-act-rz="${node.id}" x="${cx - 7}" y="${y + h - 5}" width="14" height="8" fill="var(--ac)" opacity="${isSel ? '0.9' : '0.35'}" rx="2" style="cursor:ns-resize"/>`;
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
        svgText(x + 14, cy, el.n, `transform="rotate(-90 ${x + 14} ${cy})" dominant-baseline="central" font-weight="bold"`),

    CState: ({ el, x, y, w, h, cx }) => {
        const lines = splitLines(el.at);
        const headerH = lines.length ? 28 + lines.length * 14 : 26;
        let g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${LINE_ATTR}/>` +
                `<path d="M${x},${y + 14} A14,14 0 0,1 ${x + 14},${y} H${x + w - 14} A14,14 0 0,1 ${x + w},${y + 14} V${y + headerH} H${x} Z" ${SHAPE_ATTR}/>` +
                svgText(cx, y + 17, el.n, 'font-weight="bold"');
        if (lines.length) {
            g += `<line x1="${x}" x2="${x + w}" y1="${y + 23}" y2="${y + 23}" ${LINE_ATTR}/>`;
            lines.forEach((line, idx) => {
                g += `<text x="${x + 10}" y="${y + 37 + idx * 14}" font-size="11">${escapeHtml(line)}</text>`;
            });
        }
        return g;
    },

    Fragment: ({ el, x, y, w, h }) => {
        const lineY = y + h * (el.sp || 50) / 100;
        const hasTwo = el.op === 'alt' || el.op === 'par';
        return `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${LINE_ATTR}/>` +
               `<polygon points="${x},${y} ${x + 64},${y} ${x + 64},${y + 8} ${x + 52},${y + 20} ${x},${y + 20}" ${SHAPE_ATTR}/>` +
               `<text x="${x + 6}" y="${y + 14}" font-weight="bold">${escapeHtml(el.op || 'alt')}</text>` +
               (hasTwo ? `<line x1="${x}" x2="${x + w}" y1="${lineY}" y2="${lineY}" ${LINE_ATTR} stroke-dasharray="6 4"/>` : '');
    },

    Initial: ({ cx, cy }) => `<circle cx="${cx}" cy="${cy}" r="11" fill="var(--tx)" stroke="var(--tx)"/>`,
    Final: ({ cx, cy }) => `<circle cx="${cx}" cy="${cy}" r="14" ${SHAPE_ATTR}/><circle cx="${cx}" cy="${cy}" r="8" fill="var(--tx)" stroke="var(--tx)"/>`,
    FlowFinal: ({ cx, cy }) => `<circle cx="${cx}" cy="${cy}" r="14" ${SHAPE_ATTR}/><path d="M${cx - 8},${cy - 8}l16,16M${cx + 8},${cy - 8}l-16,16" ${LINE_ATTR}/>`,
    TimeEvent: ({ el, x, y, w, h, cx }) =>
        `<polygon points="${x + 4},${y + 4} ${x + w - 4},${y + 4} ${x + 4},${y + h - 4} ${x + w - 4},${y + h - 4}" ${SHAPE_ATTR}/>` +
        (el.n ? svgText(cx, y + h + 14, el.n) : ''),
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

function renderNode(node, diagram) {
    const el = AppState.project.els[node.ref];
    if (!el) return '';
    const [w, h] = getNodeDimensions(node);
    const ctx = { node, diagram, el, x: node.x, y: node.y, w, h, cx: node.x + w / 2, cy: node.y + h / 2 };
    const renderer = NODE_RENDERERS[el.t] || (({ el: e, x, y, w: rw, h: rh, cx, cy }) =>
        `<rect x="${x}" y="${y}" width="${rw}" height="${rh}" ${SHAPE_ATTR}/>` + svgText(cx, cy + 4, e.n)
    );
    const inner = renderer(ctx);
    const isSelected = isSelectedId(el.id);
    // Minden elem méretezhető manuálisan (kivéve a rögzített méretű jelölőket: Initial, Final, stb.)
    const resizeHandle = isSelected && AppState.selectedIds.length === 1 && !FIXED_SIZE_TYPES.has(el.t)
        ? `<rect data-rz="${node.id}" x="${node.x + w - 10}" y="${node.y + h - 10}" width="10" height="10" fill="var(--ac)" stroke="var(--pn)" stroke-width="1.2" rx="2" style="cursor:nwse-resize"/>`
        : '';

    return `<g class="nd${isSelected ? ' sel' : ''}" data-n="${node.id}">${inner}${resizeHandle}</g>`;
}

// Guard feltételek kirajzolása legfelülre (a kapcsolatok és elemek fölé)
function renderFragmentGuardsOverlay(diagram) {
    let svg = '';
    diagram.nodes.forEach(node => {
        const el = AppState.project.els[node.ref];
        if (!el || el.t !== 'Fragment') return;
        const [w, h] = getNodeDimensions(node);
        const lineY = node.y + h * (el.sp || 50) / 100;
        const hasTwo = el.op === 'alt' || el.op === 'par';
        if (el.g) {
            svg += `<text x="${node.x + 6}" y="${node.y + 34}" stroke="var(--pn)" stroke-width="3" paint-order="stroke">[${escapeHtml(el.g)}]</text>`;
        }
        if (hasTwo && el.g2) {
            svg += `<text x="${node.x + 6}" y="${lineY + 15}" stroke="var(--pn)" stroke-width="3" paint-order="stroke">[${escapeHtml(el.g2)}]</text>`;
        }
    });
    return svg;
}

// Segédvonalak rajzolása középpontokhoz történő illesztéskor (alignment guides)
function renderSnapGuides() {
    if (!dragState || !Array.isArray(dragState.snapGuides) || !dragState.snapGuides.length) return '';
    return dragState.snapGuides.map(g =>
        g.axis === 'x'
            ? `<line x1="${g.pos}" y1="-5000" x2="${g.pos}" y2="5000" stroke="var(--ac)" stroke-width="1" stroke-dasharray="4 3" pointer-events="none"/>`
            : `<line x1="-5000" y1="${g.pos}" x2="5000" y2="${g.pos}" stroke="var(--ac)" stroke-width="1" stroke-dasharray="4 3" pointer-events="none"/>`
    ).join('');
}

function renderPlacementPreview(diagram) {
    const tool = AppState.activeTool;
    if (!tool || !DIAGRAM_RULES[diagram.type].nodes.includes(tool) || !previewPos) return '';

    const [w, h] = getDefaultBoxSize(tool);
    const x = previewPos[0];
    const y = diagram.type === 'sequence' && tool === 'Actor' ? 20 : previewPos[1];
    const cx = x + w / 2;
    const cy = y + h / 2;
    const ghostAttr = 'fill="var(--ac)" fill-opacity="0.12" stroke="var(--ac)" stroke-width="1.5" stroke-dasharray="5 3"';

    let shapeSvg = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${tool === 'Activation' ? 0 : 4}" ${ghostAttr}/>`;
    if (tool === 'UseCase') {
        shapeSvg = `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" ${ghostAttr}/>`;
    } else if (['Initial', 'Final', 'FlowFinal', 'HistoryS', 'HistoryD'].includes(tool)) {
        shapeSvg = `<circle cx="${cx}" cy="${cy}" r="${w / 2}" ${ghostAttr}/>`;
    } else if (DIAMOND_TYPES.has(tool)) {
        shapeSvg = `<polygon points="${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}" ${ghostAttr}/>`;
    } else if (tool === 'TimeEvent') {
        shapeSvg = `<polygon points="${x + 4},${y + 4} ${x + w - 4},${y + 4} ${x + 4},${y + h - 4} ${x + w - 4},${y + h - 4}" ${ghostAttr}/>`;
    }

    return `<g pointer-events="none">${shapeSvg}` +
           svgText(cx, y - 6, LABELS[tool], 'fill="var(--ac)" font-size="11" font-weight="600"') +
           '</g>';
}

function renderMarqueeBox() {
    if (!marqueeState) return '';
    const x = Math.min(marqueeState.x0, marqueeState.x1);
    const y = Math.min(marqueeState.y0, marqueeState.y1);
    const w = Math.abs(marqueeState.x1 - marqueeState.x0);
    const h = Math.abs(marqueeState.y1 - marqueeState.y0);
    if (w < 2 && h < 2) return '';
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--ac)" fill-opacity="0.1" stroke="var(--ac)" stroke-width="1.2" stroke-dasharray="4 3" pointer-events="none"/>`;
}

function renderPinBox(pt, dirVec) {
    const size = 12;
    const half = size / 2;
    const angle = Math.atan2(dirVec[1], dirVec[0]) * 180 / Math.PI;
    return `<g transform="translate(${pt[0]} ${pt[1]}) rotate(${angle})">` +
           `<rect x="${-half}" y="${-half}" width="${size}" height="${size}" ${SHAPE_ATTR}/>` +
           `<path d="M-3.5,0H3.5M1,-2.5L3.5,0L1,2.5" ${LINE_ATTR}/>` +
           `</g>`;
}

function computeSequenceEdgeLayout(rel, sourceNode, targetNode, seqState, labelText) {
    const y = rel.y || 130;
    const [sw] = getNodeDimensions(sourceNode);
    const [tw] = getNodeDimensions(targetNode);
    const cxA = sourceNode.x + sw / 2;
    const cxB = targetNode.x + tw / 2;

    if (sourceNode === targetNode) {
        if (rel.t === 'Reply') {
            const selfBar = seqState.bars.find(b => b.nodeRef === rel.a && b.isSelf && b.replyId === rel.id)
                || seqState.bars
                    .filter(b => b.nodeRef === rel.a && b.isSelf && b.startY <= y + 40)
                    .sort((p, q) => Math.abs(p.endY - y) - Math.abs(q.endY - y))[0];
            const barRight = selfBar ? selfBar.x + 10 : cxA + 10;
            const outerBar = seqState.getOuterBar(rel.a, selfBar ? selfBar.startY - 22 : y, selfBar ? selfBar.depth : 99);
            const targetX = outerBar ? outerBar.x + 10 : cxA;
            const replyTopY = selfBar ? selfBar.endY : y;
            const replyBotY = replyTopY + 18;
            return {
                pts: [[barRight, replyTopY], [barRight + 32, replyTopY], [barRight + 32, replyBotY], [targetX, replyBotY]],
                labelX: barRight + 38 + labelText.length * 3,
                labelY: (replyTopY + replyBotY) / 2 + 4
            };
        }
        const myBar = seqState.bars.find(b => b.msgId === rel.id);
        const barRight = myBar ? myBar.x + 10 : cxA + 10;
        const parentBar = seqState.getOuterBar(rel.a, y, myBar ? myBar.depth : 1);
        const startX = parentBar ? parentBar.x + 10 : cxA;
        return {
            pts: [[startX, y], [barRight + 32, y], [barRight + 32, y + 22], [barRight, y + 22]],
            labelX: barRight + 38 + labelText.length * 3,
            labelY: y + 15
        };
    }

    const dir = cxB > cxA ? 1 : -1;
    const startBounds = seqState.getActiveXBounds(rel.a, y, cxA);
    const x1 = dir > 0 ? startBounds.right : startBounds.left;

    // Cél X meghatározása: ha ezen az Y-on már futott aktivációs sáv (beágyazott hívás), az új sáv bal széléhez csatlakozik
    const myBar = seqState.bars.find(b => b.msgId === rel.id);
    let x2;
    if (rel.t === 'Create') {
        x2 = dir > 0 ? targetNode.x : targetNode.x + tw;
    } else if (myBar && myBar.depth > 0) {
        x2 = dir > 0 ? myBar.x : myBar.x + 10;
    } else {
        const endBounds = seqState.getActiveXBounds(rel.b, y, cxB);
        x2 = dir > 0 ? endBounds.left : endBounds.right;
    }

    return { pts: [[x1, y], [x2, y]], labelX: (x1 + x2) / 2, labelY: y - 5 };
}

// Külön számítja az él geometriáját (vonalak + címkék), hogy a címkék a legfelső SVG rétegre kerülhessenek!
function buildEdgeRenderData(edgeRef, diagram, routedPaths, seqState, isExport = false) {
    const rel = AppState.project.rels[edgeRef.ref];
    const sourceNode = rel && findNode(rel.a);
    const targetNode = rel && findNode(rel.b);
    if (!sourceNode || !targetNode) return null;

    const style = Object.assign({}, EDGE_STYLES[rel.t]);
    if (rel.t === 'Create') delete style.dashed;
    if (diagram.type === 'usecase' && rel.t === 'Association') delete style.end;
    const labelText = (style.stereo ? '«' + style.stereo + '» ' : '') + (rel.l || '');

    const makeLabelObj = (key, pos, text) => {
        const offset = (rel.lo && rel.lo[key]) || [0, 0];
        return {
            relId: rel.id,
            key,
            x: pos[0] + offset[0],
            y: pos[1] + offset[1],
            text
        };
    };

    let pts, labelX, labelY, pinDecorations = '';
    const labels = [];

    if (diagram.type === 'sequence') {
        ({ pts, labelX, labelY } = computeSequenceEdgeLayout(rel, sourceNode, targetNode, seqState, labelText));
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
        if (!pts) return null;
        let bestIdx = 0, bestLen = -1;
        for (let i = 0; i < pts.length - 1; i++) {
            const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
            if (len > bestLen) {
                bestLen = len;
                bestIdx = i;
            }
        }
        labelX = (pts[bestIdx][0] + pts[bestIdx + 1][0]) / 2;
        labelY = (pts[bestIdx][1] + pts[bestIdx + 1][1]) / 2 - 6;

        const nearEnd = (p, q, dist = 22) => {
            const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
            return [p[0] + dx / len * dist + (dy ? 14 : 0), p[1] + dy / len * dist - (dy ? 0 : 9)];
        };

        if (rel.t === 'ObjectFlow' && pts.length >= 2) {
            const pStart = pts[0], pNext = pts[1];
            const pEnd = pts[pts.length - 1], pPrev = pts[pts.length - 2];
            const dStart = [pNext[0] - pStart[0], pNext[1] - pStart[1]];
            const dEnd = [pEnd[0] - pPrev[0], pEnd[1] - pPrev[1]];
            pinDecorations = renderPinBox(pStart, dStart) + renderPinBox(pEnd, dEnd);

            const lenEnd = Math.hypot(dEnd[0], dEnd[1]) || 1;
            if (lenEnd > 8) {
                pts = pts.map(pt => pt.slice());
                pts[pts.length - 1] = [pEnd[0] - dEnd[0] / lenEnd * 6, pEnd[1] - dEnd[1] / lenEnd * 6];
            }

            if (rel.pa) labels.push(makeLabelObj('pa', nearEnd(pStart, pNext, 16), rel.pa));
            if (rel.pb) labels.push(makeLabelObj('pb', nearEnd(pEnd, pPrev, 16), rel.pb));
        } else {
            if (rel.ma) labels.push(makeLabelObj('a', nearEnd(pts[0], pts[1]), rel.ma));
            if (rel.mb) labels.push(makeLabelObj('b', nearEnd(pts[pts.length - 1], pts[pts.length - 2]), rel.mb));
        }
    }

    if (labelText) labels.push(makeLabelObj('l', [labelX, labelY], labelText));

    const pathD = 'M' + pts.map(p => p.join(',')).join('L');
    const isSelected = isSelectedId(rel.id);

    let endHandles = '';
    if (!isExport && isSelected && AppState.selectedIds.length === 1 && diagram.type !== 'sequence' && sourceNode !== targetNode && pts.length >= 2) {
        const pStart = pts[0];
        const pEnd = pts[pts.length - 1];
        endHandles =
            `<circle class="no-sel" data-ep="start" cx="${pStart[0]}" cy="${pStart[1]}" r="5" fill="var(--nd)" stroke="var(--ac)" stroke-width="1.8" style="cursor:pointer"/>` +
            `<circle class="no-sel" data-ep="end" cx="${pEnd[0]}" cy="${pEnd[1]}" r="5" fill="var(--ac)" stroke="var(--pn)" stroke-width="1.5" style="cursor:pointer"/>`;
    }

    const lineSvg = `<g class="ed${isSelected ? ' sel' : ''}" data-e="${rel.id}">` +
                    `<path d="${pathD}" ${LINE_ATTR} ${style.dashed ? 'stroke-dasharray="6 4"' : ''} ${style.end ? `marker-end="url(#${style.end})"` : ''} ${style.start ? `marker-start="url(#${style.start})"` : ''}/>` +
                    `<path d="${pathD}" fill="none" stroke="transparent" stroke-width="12" style="cursor:grab"/>` +
                    pinDecorations +
                    endHandles +
                    '</g>';

    return { lineSvg, labels };
}

function renderEdgeLabelsOverlay(edgeDataList) {
    let svg = '';
    edgeDataList.forEach(item => {
        if (!item || !item.labels.length) return;
        const isSelected = isSelectedId(item.labels[0].relId);
        svg += `<g class="ed-lbl${isSelected ? ' sel' : ''}" data-e="${item.labels[0].relId}">`;
        item.labels.forEach(lbl => {
            svg += svgText(
                lbl.x,
                lbl.y,
                lbl.text,
                `data-lk="${lbl.key}" style="cursor:move" stroke="var(--pn)" stroke-width="3.5" paint-order="stroke"`
            );
        });
        svg += '</g>';
    });
    return svg;
}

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
    const seqState = diagram.type === 'sequence' ? buildSequenceState(diagram) : null;
    const box = getDiagramBounds(diagram);
    const v = AppState.view;

    const zOrder = node => {
        const t = AppState.project.els[node.ref]?.t;
        if (BACKGROUND_TYPES.has(t)) return -node.w * node.h;
        if (t === 'Activation') return 10;
        return 0;
    };

    const nodesSvg = [...diagram.nodes].sort((a, b) => zOrder(a) - zOrder(b)).map(n => renderNode(n, diagram)).join('');
    const actsSvg = seqState ? renderActivationBars(seqState, isExport) : '';
    const edgeDataList = diagram.edges.map(e => buildEdgeRenderData(e, diagram, routed, seqState, isExport)).filter(Boolean);
    const edgeLinesSvg = edgeDataList.map(d => d.lineSvg).join('');
    // A címkék és guard feltételek minden más réteg fölé kerülnek!
    const topLabelsSvg = renderEdgeLabelsOverlay(edgeDataList) + renderFragmentGuardsOverlay(diagram);

    const body = nodesSvg +
                 actsSvg +
                 edgeLinesSvg +
                 topLabelsSvg +
                 (isExport ? '' : renderSnapGuides() + renderPlacementPreview(diagram) + renderMarqueeBox());

    if (isExport) {
        return `<svg ${svgHead} width="${box.w}" height="${box.h}" viewBox="${box.x} ${box.y} ${box.w} ${box.h}">${buildDefs(false)}<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="var(--bg)"/>${body}</svg>`;
    }
    const showGrid = $('gr')?.checked;
    return `<svg id="cv" ${svgHead} width="100%" height="100%">${buildDefs(true)}<rect width="100%" height="100%" fill="${showGrid ? 'url(#gp)' : 'var(--bg)'}"/><g transform="translate(${v.x} ${v.y}) scale(${v.z})">${body}</g></svg>`;
}
