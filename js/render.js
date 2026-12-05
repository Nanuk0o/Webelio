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
            const endY = getLifelineEnd(node, diagram);
            return renderActorFigure(x, y, (el.n || '') + typeSuffix) +
                   `<line class="no-sel" x1="${cx}" y1="${y + h}" x2="${cx}" y2="${endY}" ${LINE_ATTR} stroke-dasharray="5 4"/>` +
                   `<line class="no-sel" x1="${cx}" y1="${y + h}" x2="${cx}" y2="${endY}" stroke="transparent" stroke-width="28"/>`;
        }
        return renderActorFigure(x, y, el.n);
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
        const isSel = AppState.selectedId === node.ref;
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
        svgText(x + 14, cy + 4, el.n, `transform="rotate(-90 ${x + 14} ${cy + 4})" font-weight="bold"`),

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
               (el.g ? `<text x="${x + 6}" y="${y + 34}">[${escapeHtml(el.g)}]</text>` : '') +
               (hasTwo ? `<line x1="${x}" x2="${x + w}" y1="${lineY}" y2="${lineY}" ${LINE_ATTR} stroke-dasharray="6 4"/>` +
                         (el.g2 ? `<text x="${x + 6}" y="${lineY + 15}">[${escapeHtml(el.g2)}]</text>` : '') : '');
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
    const ghostAttr = 'fill="var(--ac)" fill-opacity="0.12" stroke="var(--ac)" stroke-width="1.5" stroke-dasharray="5 3"';

    let shapeSvg = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${tool === 'Activation' ? 0 : 4}" ${ghostAttr}/>`;
    if (tool === 'UseCase') {
        shapeSvg = `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" ${ghostAttr}/>`;
    } else if (tool === 'Initial' || tool === 'Final' || tool === 'FlowFinal' || tool === 'HistoryS' || tool === 'HistoryD') {
        shapeSvg = `<circle cx="${cx}" cy="${cy}" r="${w / 2}" ${ghostAttr}/>`;
    } else if (tool === 'Decision' || tool === 'Choice') {
        shapeSvg = `<polygon points="${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}" ${ghostAttr}/>`;
    } else if (tool === 'TimeEvent') {
        shapeSvg = `<polygon points="${x + 4},${y + 4} ${x + w - 4},${y + 4} ${x + 4},${y + h - 4} ${x + w - 4},${y + h - 4}" ${ghostAttr}/>`;
    }

    return `<g pointer-events="none">${shapeSvg}` +
           svgText(cx, y - 6, LABELS[tool], 'fill="var(--ac)" font-size="11" font-weight="600"') +
           '</g>';
}

// Adatfolyam végpont-pin (kis négyzet benne iránynyíllal) kirajzolása
function renderPinBox(pt, dirVec) {
    const size = 12;
    const half = size / 2;
    const angle = Math.atan2(dirVec[1], dirVec[0]) * 180 / Math.PI;
    return `<g transform="translate(${pt[0]} ${pt[1]}) rotate(${angle})">` +
           `<rect x="${-half}" y="${-half}" width="${size}" height="${size}" ${SHAPE_ATTR}/>` +
           `<path d="M-3.5,0H3.5M1,-2.5L3.5,0L1,2.5" ${LINE_ATTR}/>` +
           `</g>`;
}

// Kapcsolat (él) SVG felépítése
function renderEdge(edgeRef, diagram, routedPaths, seqState) {
    const rel = AppState.project.rels[edgeRef.ref];
    const sourceNode = rel && findNode(rel.a);
    const targetNode = rel && findNode(rel.b);
    if (!sourceNode || !targetNode) return '';

    const style = Object.assign({}, EDGE_STYLES[rel.t]);
    if (rel.t === 'Create') delete style.dashed;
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

    let pts, labelX, labelY, multStart = '', multEnd = '', pinDecorations = '';

    if (diagram.type === 'sequence') {
        const y = rel.y || 130;
        const cxA = sourceNode.x + sourceNode.w / 2;
        const cxB = targetNode.x + targetNode.w / 2;

        if (sourceNode === targetNode) {
            if (rel.t === 'Reply') {
                // Önhívásból visszatérő válasznyíl: ragaszkodik az önhívás aktivációs sávjának végéhez (endY)
                const selfBar = seqState.bars
                    .filter(b => b.nodeRef === rel.a && b.isSelf && b.replyId === rel.id)[0]
                    || seqState.bars
                        .filter(b => b.nodeRef === rel.a && b.isSelf && b.startY <= y + 40)
                        .sort((p, q) => Math.abs(p.endY - y) - Math.abs(q.endY - y))[0];
                const barRight = selfBar ? selfBar.x + 10 : cxA + 10;
                const outerBar = seqState.getOuterBar(rel.a, selfBar ? selfBar.startY - 22 : y, selfBar ? selfBar.depth : 99);
                const targetX = outerBar ? outerBar.x + 10 : cxA;
                const replyTopY = selfBar ? selfBar.endY : y;
                const replyBotY = replyTopY + 18;
                pts = [[barRight, replyTopY], [barRight + 32, replyTopY], [barRight + 32, replyBotY], [targetX, replyBotY]];
                labelX = barRight + 38 + labelText.length * 3;
                labelY = (replyTopY + replyBotY) / 2 + 4;
            } else {
                // Önhívás (Self): az aktív sávról indul és a félig (+5px) besüllyesztett sáv jobb szélére érkezik
                const myBar = seqState.bars.find(b => b.msgId === rel.id);
                const barRight = myBar ? myBar.x + 10 : cxA + 10;
                const parentBar = seqState.getOuterBar(rel.a, y, myBar ? myBar.depth : 1);
                const startX = parentBar ? parentBar.x + 10 : cxA;
                pts = [[startX, y], [barRight + 32, y], [barRight + 32, y + 22], [barRight, y + 22]];
                labelX = barRight + 38 + labelText.length * 3;
                labelY = y + 15;
            }
        } else {
            const dir = cxB > cxA ? 1 : -1;
            const startBounds = seqState.getActiveXBounds(rel.a, y, cxA);
            const endBounds = seqState.getActiveXBounds(rel.b, y, cxB);
            const x1 = dir > 0 ? startBounds.right : startBounds.left;
            const x2 = rel.t === 'Create'
                ? (dir > 0 ? targetNode.x : targetNode.x + targetNode.w)
                : (dir > 0 ? endBounds.left : endBounds.right);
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

            if (rel.pa) multStart = renderLabel('pa', nearEnd(pStart, pNext, 16), rel.pa);
            if (rel.pb) multEnd = renderLabel('pb', nearEnd(pEnd, pPrev, 16), rel.pb);
        } else {
            if (rel.ma) multStart = renderLabel('a', nearEnd(pts[0], pts[1]), rel.ma);
            if (rel.mb) multEnd = renderLabel('b', nearEnd(pts[pts.length - 1], pts[pts.length - 2]), rel.mb);
        }
    }

    const pathD = 'M' + pts.map(p => p.join(',')).join('L');
    const isSelected = AppState.selectedId === rel.id;
    return `<g class="ed${isSelected ? ' sel' : ''}" data-e="${rel.id}">` +
           `<path d="${pathD}" ${LINE_ATTR} ${style.dashed ? 'stroke-dasharray="6 4"' : ''} ${style.end ? `marker-end="url(#${style.end})"` : ''} ${style.start ? `marker-start="url(#${style.start})"` : ''}/>` +
           `<path d="${pathD}" fill="none" stroke="transparent" stroke-width="12"/>` +
           pinDecorations +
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
    const seqState = diagram.type === 'sequence' ? buildSequenceState(diagram) : null;
    const box = getDiagramBounds(diagram);
    const v = AppState.view;

    const zOrder = node => {
        const t = AppState.project.els[node.ref]?.t;
        if (BACKGROUND_TYPES.has(t)) return -node.w * node.h;
        if (t === 'Activation') return 10;
        return 0;
    };
    const body = [...diagram.nodes].sort((a, b) => zOrder(a) - zOrder(b)).map(n => renderNode(n, diagram)).join('') +
                 (seqState ? renderActivationBars(seqState, isExport) : '') +
                 diagram.edges.map(e => renderEdge(e, diagram, routed, seqState)).join('') +
                 (isExport ? '' : renderPlacementPreview(diagram));

    if (isExport) {
        return `<svg ${svgHead} width="${box.w}" height="${box.h}" viewBox="${box.x} ${box.y} ${box.w} ${box.h}">${buildDefs(false)}<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="var(--bg)"/>${body}</svg>`;
    }
    const showGrid = $('gr')?.checked;
    return `<svg id="cv" ${svgHead} width="100%" height="100%">${buildDefs(true)}<rect width="100%" height="100%" fill="${showGrid ? 'url(#gp)' : 'var(--bg)'}"/><g transform="translate(${v.x} ${v.y}) scale(${v.z})">${body}</g></svg>`;
}

// ============================================================================
// Akadálykerülő ortogonális élvezetés és egyenletes portkiosztás
// ============================================================================

function getSidePort(node, side, index, total) {
    const [w, h] = getNodeDimensions(node);
    const elType = AppState.project.els[node.ref]?.t;

    if (DIAMOND_TYPES.has(elType)) {
        if (side === 'R') return [node.x + w, node.y + h / 2];
        if (side === 'L') return [node.x, node.y + h / 2];
        if (side === 'T') return [node.x + w / 2, node.y];
        return [node.x + w / 2, node.y + h];
    }

    const ratio = CENTER_PORT_TYPES.has(elType) ? 0.5 : (index + 1) / (total + 1);

    if (elType === 'UseCase') {
        const cx = node.x + w / 2, cy = node.y + h / 2;
        const rx = w / 2, ry = h / 2;
        const t = (ratio - 0.5) * 1.45;
        if (side === 'R') return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
        if (side === 'L') return [cx - rx * Math.cos(t), cy + ry * Math.sin(t)];
        if (side === 'T') return [cx + rx * Math.sin(t), cy - ry * Math.cos(t)];
        return [cx + rx * Math.sin(t), cy + ry * Math.cos(t)];
    }

    if (side === 'R') return [node.x + w, node.y + h * ratio];
    if (side === 'L') return [node.x, node.y + h * ratio];
    if (side === 'T') return [node.x + w * ratio, node.y];
    return [node.x + w * ratio, node.y + h];
}

function getPortStub(pt, side, dist = 24) {
    if (side === 'R') return [pt[0] + dist, pt[1]];
    if (side === 'L') return [pt[0] - dist, pt[1]];
    if (side === 'T') return [pt[0], pt[1] - dist];
    return [pt[0], pt[1] + dist];
}

function segmentHitsRect(p1, p2, r) {
    const minX = Math.min(p1[0], p2[0]), maxX = Math.max(p1[0], p2[0]);
    const minY = Math.min(p1[1], p2[1]), maxY = Math.max(p1[1], p2[1]);
    if (maxX <= r.x1 || minX >= r.x2 || maxY <= r.y1 || minY >= r.y2) return false;
    return true;
}

function segmentOverlapPenalty(p1, p2, usedSegments) {
    let penalty = 0;
    const isH1 = Math.abs(p1[1] - p2[1]) < 0.5;
    const isV1 = Math.abs(p1[0] - p2[0]) < 0.5;

    for (const [q1, q2] of usedSegments) {
        const isH2 = Math.abs(q1[1] - q2[1]) < 0.5;
        const isV2 = Math.abs(q1[0] - q2[0]) < 0.5;

        if (isH1 && isH2) {
            const dy = Math.abs(p1[1] - q1[1]);
            if (dy < 16) {
                const a1 = Math.min(p1[0], p2[0]), a2 = Math.max(p1[0], p2[0]);
                const b1 = Math.min(q1[0], q2[0]), b2 = Math.max(q1[0], q2[0]);
                const overlap = Math.min(a2, b2) - Math.max(a1, b1);
                if (overlap > -8) penalty += (16 - dy) * 350 + Math.max(0, overlap) * 20;
            }
        } else if (isV1 && isV2) {
            const dx = Math.abs(p1[0] - q1[0]);
            if (dx < 16) {
                const a1 = Math.min(p1[1], p2[1]), a2 = Math.max(p1[1], p2[1]);
                const b1 = Math.min(q1[1], q2[1]), b2 = Math.max(q1[1], q2[1]);
                const overlap = Math.min(a2, b2) - Math.max(a1, b1);
                if (overlap > -8) penalty += (16 - dx) * 350 + Math.max(0, overlap) * 20;
            }
        }
    }
    return penalty;
}

function simplifyOrthoPath(pts) {
    const clean = [];
    for (const pt of pts) {
        if (!clean.length || Math.hypot(pt[0] - clean[clean.length - 1][0], pt[1] - clean[clean.length - 1][1]) > 0.5) {
            clean.push(pt);
        }
    }
    const out = [];
    for (let i = 0; i < clean.length; i++) {
        if (i > 0 && i < clean.length - 1) {
            const a = out[out.length - 1], b = clean[i], c = clean[i + 1];
            if ((Math.abs(a[0] - b[0]) < 0.5 && Math.abs(b[0] - c[0]) < 0.5) ||
                (Math.abs(a[1] - b[1]) < 0.5 && Math.abs(b[1] - c[1]) < 0.5)) {
                continue;
            }
        }
        out.push(clean[i]);
    }
    return out;
}

function findObstacleFreePath(start, end, obstacles, usedSegments, laneOffset = 0) {
    const margin = 18;
    const rects = obstacles.map(r => ({
        x1: r.x - margin,
        y1: r.y - margin,
        x2: r.x + r.w + margin,
        y2: r.y + r.h + margin
    }));

    const xsSet = new Set([start[0], end[0]]);
    const ysSet = new Set([start[1], end[1]]);
    const midX = (start[0] + end[0]) / 2 + laneOffset;
    const midY = (start[1] + end[1]) / 2 + laneOffset;
    xsSet.add(midX);
    ysSet.add(midY);
    xsSet.add(midX - 24);
    xsSet.add(midX + 24);
    ysSet.add(midY - 24);
    ysSet.add(midY + 24);

    rects.forEach(r => {
        xsSet.add(r.x1);
        xsSet.add(r.x2);
        xsSet.add(r.x1 - 22);
        xsSet.add(r.x2 + 22);
        ysSet.add(r.y1);
        ysSet.add(r.y2);
        ysSet.add(r.y1 - 22);
        ysSet.add(r.y2 + 22);
    });

    const xs = [...xsSet].sort((a, b) => a - b);
    const ys = [...ysSet].sort((a, b) => a - b);
    const nx = xs.length, ny = ys.length;
    const si = xs.indexOf(start[0]), sj = ys.indexOf(start[1]);
    const ei = xs.indexOf(end[0]), ej = ys.indexOf(end[1]);

    const key = (i, j) => i * ny + j;
    const startK = key(si, sj), endK = key(ei, ej);
    const dist = new Map([[startK, 0]]);
    const parent = new Map();
    const closed = new Set();
    const open = [[Math.abs(start[0] - end[0]) + Math.abs(start[1] - end[1]), startK]];

    while (open.length) {
        open.sort((a, b) => a[0] - b[0]);
        const [, curr] = open.shift();
        if (curr === endK) {
            const path = [];
            let k = endK;
            while (k !== undefined) {
                const i = Math.floor(k / ny), j = k % ny;
                path.unshift([xs[i], ys[j]]);
                k = parent.get(k);
            }
            return path;
        }
        if (closed.has(curr)) continue;
        closed.add(curr);

        const ci = Math.floor(curr / ny), cj = curr % ny;
        const p1 = [xs[ci], ys[cj]];
        const pPrevK = parent.get(curr);
        const pPrev = pPrevK !== undefined ? [xs[Math.floor(pPrevK / ny)], ys[pPrevK % ny]] : null;

        const neighbors = [];
        if (ci > 0) neighbors.push([ci - 1, cj]);
        if (ci + 1 < nx) neighbors.push([ci + 1, cj]);
        if (cj > 0) neighbors.push([ci, cj - 1]);
        if (cj + 1 < ny) neighbors.push([ci, cj + 1]);

        for (const [ni, nj] of neighbors) {
            const nk = key(ni, nj);
            if (closed.has(nk)) continue;
            const p2 = [xs[ni], ys[nj]];

            let hits = 0;
            for (const r of rects) {
                if (segmentHitsRect(p1, p2, r)) hits++;
            }

            let turnPenalty = 0;
            if (pPrev) {
                const sameDir = (Math.abs(pPrev[0] - p1[0]) < 0.5 && Math.abs(p1[0] - p2[0]) < 0.5) ||
                                (Math.abs(pPrev[1] - p1[1]) < 0.5 && Math.abs(p1[1] - p2[1]) < 0.5);
                if (!sameDir) turnPenalty = 22;
            }

            const overlapCost = segmentOverlapPenalty(p1, p2, usedSegments);
            const stepCost = Math.abs(p1[0] - p2[0]) + Math.abs(p1[1] - p2[1]) + turnPenalty + overlapCost + hits * 100000;
            const g = dist.get(curr) + stepCost;
            if (!dist.has(nk) || g < dist.get(nk)) {
                dist.set(nk, g);
                parent.set(nk, curr);
                const h = Math.abs(p2[0] - end[0]) + Math.abs(p2[1] - end[1]);
                open.push([g + h, nk]);
            }
        }
    }
    return [start, [midX, start[1]], [midX, end[1]], end];
}

function computeOrthogonalRoutes(diagram) {
    const routesList = [], sideGroups = {}, nodePairs = {};
    const allSides = ['R', 'L', 'B', 'T'];

    const diamondUsage = {};
    const getDiamondSlot = (node, preferredSides, dir) => {
        const elType = AppState.project.els[node.ref]?.t;
        if (!DIAMOND_TYPES.has(elType)) return preferredSides[0];
        const usage = (diamondUsage[node.id] = diamondUsage[node.id] || {
            R: { in: 0, out: 0 }, L: { in: 0, out: 0 }, T: { in: 0, out: 0 }, B: { in: 0, out: 0 }
        });
        const candidates = [...new Set([...preferredSides, ...allSides])];
        const chosen = candidates.find(s => usage[s][dir] === 0) || candidates[0];
        usage[chosen][dir]++;
        return chosen;
    };

    diagram.edges.forEach(edgeRef => {
        const rel = AppState.project.rels[edgeRef.ref];
        const a = rel && findNode(rel.a);
        const b = rel && findNode(rel.b);
        if (!a || !b || a === b) return;

        const [ax, ay, aw, ah] = getNodeCenter(a);
        const [bx, by, bw, bh] = getNodeCenter(b);
        const dx = bx - ax, dy = by - ay;
        const isHorizontal = Math.abs(dx) - (aw + bw) / 2 >= Math.abs(dy) - (ah + bh) / 2;

        const prefA = isHorizontal
            ? [dx > 0 ? 'R' : 'L', dy > 0 ? 'B' : 'T', dy > 0 ? 'T' : 'B', dx > 0 ? 'L' : 'R']
            : [dy > 0 ? 'B' : 'T', dx > 0 ? 'R' : 'L', dx > 0 ? 'L' : 'R', dy > 0 ? 'T' : 'B'];
        const prefB = isHorizontal
            ? [dx > 0 ? 'L' : 'R', dy > 0 ? 'T' : 'B', dy > 0 ? 'B' : 'T', dx > 0 ? 'R' : 'L']
            : [dy > 0 ? 'T' : 'B', dx > 0 ? 'L' : 'R', dx > 0 ? 'R' : 'L', dy > 0 ? 'B' : 'T'];

        const sideA = getDiamondSlot(a, prefA, 'out');
        const sideB = getDiamondSlot(b, prefB, 'in');

        const pairKey = [a.id, b.id].sort().join(':');
        const pairList = (nodePairs[pairKey] = nodePairs[pairKey] || []);
        const item = { id: rel.id, rel, a, b, sideA, sideB, isHorizontal, idx: pairList.length, pairList };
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

    const solidNodes = diagram.nodes
        .filter(n => !CONTAINER_TYPES.has(AppState.project.els[n.ref]?.t))
        .map(n => {
            const [w, h] = getNodeDimensions(n);
            return { id: n.id, x: n.x, y: n.y, w, h };
        });

    const result = {};
    const usedSegments = [];

    routesList.forEach((item, routeIdx) => {
        const p = item.pa, q = item.pb;

        if (item.rel.t === 'Include' || item.rel.t === 'Extend') {
            result[item.id] = [p, q];
            return;
        }

        const stubA = getPortStub(p, item.sideA, 24);
        const stubB = getPortStub(q, item.sideB, 24);
        const pairOffset = (item.idx - (item.pairList.length - 1) / 2) * 28;
        const spreadOffset = pairOffset + ((routeIdx % 5) - 2) * 14;

        const obstacles = solidNodes.filter(o => o.id !== item.a.id && o.id !== item.b.id);
        const innerPath = findObstacleFreePath(stubA, stubB, obstacles, usedSegments, spreadOffset);
        const finalPts = simplifyOrthoPath([p, ...innerPath, q]);
        result[item.id] = finalPts;

        for (let i = 0; i < finalPts.length - 1; i++) {
            usedSegments.push([finalPts[i], finalPts[i + 1]]);
        }
    });
    return result;
}

// ============================================================================
// Szekvenciadiagram aktivációs sávok (hívott sávok + félig rálógó halmozott Self)
// ============================================================================

function buildSequenceState(diagram) {
    const msgs = diagram.edges
        .map(x => AppState.project.rels[x.ref])
        .filter(Boolean)
        .sort((a, b) => (a.y || 130) - (b.y || 130));

    const bars = [];
    const claimedReplies = new Set();

    const manualActs = diagram.nodes
        .filter(n => AppState.project.els[n.ref]?.t === 'Activation')
        .map(n => ({
            nodeRef: AppState.project.els[n.ref].host,
            x: n.x,
            startY: n.y,
            endY: n.y + n.h,
            isManual: true,
            depth: 0
        }))
        .filter(m => m.nodeRef);

    msgs.forEach((msg, idx) => {
        const y = msg.y || 130;
        if (msg.t === 'Reply' || msg.t === 'Create') return;

        const targetNode = findNode(msg.b);
        if (!targetNode) return;
        const cx = targetNode.x + targetNode.w / 2;

        if (msg.a === msg.b) {
            // Az önhívás sávja akkor is legalább 1-es mélységgel (+5px eltolva) indul,
            // ha előtte csak a manuális fő aktivációs sáv van az életvonalon!
            const activeCount = [
                ...bars.filter(b => b.nodeRef === msg.b && b.startY <= y + 22 && y + 22 <= b.endY),
                ...manualActs.filter(m => m.nodeRef === msg.b && m.startY <= y + 22 && y + 22 <= m.endY)
            ].length;
            const depth = Math.max(1, activeCount);
            const reply = msgs.slice(idx + 1).find(q => !claimedReplies.has(q.id) && q.t === 'Reply' && q.a === msg.b && q.b === msg.a);
            if (reply) claimedReplies.add(reply.id);

            const defaultEnd = reply ? Math.max(y + 34, reply.y || 130) : y + 46;
            const endY = Math.max(y + 34, typeof msg.actEnd === 'number' ? msg.actEnd : defaultEnd);
            if (reply && (reply.y || 130) !== endY) {
                reply.y = endY;
            }

            bars.push({
                nodeRef: msg.b,
                x: cx - 5 + depth * 5,
                startY: y + 22,
                endY,
                msgId: msg.id,
                replyId: reply ? reply.id : null,
                isSelf: true,
                depth
            });
            return;
        }

        const reply = msgs.slice(idx + 1).find(q => !claimedReplies.has(q.id) && q.t === 'Reply' && q.a === msg.b && q.b === msg.a);
        if (reply) claimedReplies.add(reply.id);

        const defaultEnd = reply ? (reply.y || 130) : y + 40;
        const endY = Math.max(y + 12, typeof msg.actEnd === 'number' ? msg.actEnd : defaultEnd);
        if (reply && (reply.y || 130) !== endY) {
            reply.y = endY;
        }

        bars.push({
            nodeRef: msg.b,
            x: cx - 5,
            startY: y,
            endY,
            msgId: msg.id,
            replyId: reply ? reply.id : null,
            isSelf: false,
            depth: 0
        });
    });

    const getActiveXBounds = (nodeRef, y, cx) => {
        const covering = [
            ...bars.filter(b => b.nodeRef === nodeRef && b.startY <= y && y <= b.endY),
            ...manualActs.filter(m => m.nodeRef === nodeRef && m.startY <= y && y <= m.endY)
        ];
        if (!covering.length) return { left: cx, right: cx };
        return {
            left: Math.min(...covering.map(b => b.x)),
            right: Math.max(...covering.map(b => b.x + 10))
        };
    };

    const getOuterBar = (nodeRef, y, maxDepth) => {
        const covering = [
            ...bars.filter(b => b.nodeRef === nodeRef && b.depth < maxDepth && b.startY <= y && y <= b.endY),
            ...manualActs.filter(m => m.nodeRef === nodeRef && m.depth < maxDepth && m.startY <= y && y <= m.endY)
        ].sort((p, q) => q.depth - p.depth);
        return covering[0] || null;
    };

    return { bars, getActiveXBounds, getOuterBar };
}

function renderActivationBars(seqState, isExport = false) {
    let svg = '';
    const sorted = [...seqState.bars].sort((a, b) => a.depth - b.depth);
    sorted.forEach(b => {
        const isSel = b.msgId && AppState.selectedId === b.msgId;
        const strokeAttr = isSel ? 'fill="var(--nd)" stroke="var(--ac)" stroke-width="2.2"' : SHAPE_ATTR;
        svg += `<rect x="${b.x}" y="${b.startY}" width="10" height="${b.endY - b.startY}" ${strokeAttr}/>`;
        if (!isExport && b.msgId) {
            svg += `<rect data-act-rz="${b.msgId}" ${b.replyId ? `data-act-reply="${b.replyId}"` : ''} x="${b.x - 2}" y="${b.endY - 5}" width="14" height="8" fill="var(--ac)" opacity="${isSel ? '0.9' : '0.35'}" rx="2" style="cursor:ns-resize"/>`;
        }
    });
    return svg;
}

function getLifelineEnd(node, diagram) {
    const rels = diagram.edges.map(x => AppState.project.rels[x.ref]).filter(Boolean);
    const ys = rels.map(r => Math.max(r.y || 130, r.actEnd || 0));
    const actNodes = diagram.nodes.filter(n => AppState.project.els[n.ref]?.t === 'Activation');
    const actYs = actNodes.map(n => n.y + n.h);
    return Math.max(node.y + node.h + 80, Math.max(0, ...ys, ...actYs) + 50);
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
