/**
 * Vászon-interakció: egér, drag & drop, elemelhelyezés, többszörös kijelölés és mozgatás
 */

const canvasWrap = $('cw');
let panState = null;
let dragState = null;
let previewPos = null;
let marqueeState = null;

// --- Koordináta-, rács- és középpont-igazítási segédek ---

const toModelPos = ev => {
    const rect = canvasWrap.firstChild.getBoundingClientRect();
    const v = AppState.view;
    return [(ev.clientX - rect.left - v.x) / v.z, (ev.clientY - rect.top - v.y) / v.z];
};

const isGridSnapEnabled = () => Boolean($('gr')?.checked);

const snapToGrid = val => (isGridSnapEnabled() ? Math.round(val / 10) * 10 : Math.round(val));

const getCenteredPlacementPos = (type, px, py) => {
    const [w, h] = getDefaultBoxSize(type);
    return [snapToGrid(px - w / 2), snapToGrid(py - h / 2)];
};

// Más elemek középpontjához való igazítás (snap) a rács mellett
function computeCenterSnap(diagram, movingNodes, rawX, rawY, anchorNode, snapThreshold = 7) {
    const guides = [];
    if (!anchorNode || !diagram) return { x: rawX, y: rawY, guides };

    const movingIds = new Set(movingNodes.map(m => m.node.id));
    const [aw, ah] = getNodeDimensions(anchorNode);
    const anchorCenterX = rawX + aw / 2;
    const anchorCenterY = rawY + ah / 2;

    let bestDx = null, bestDistX = snapThreshold + 1, guideX = null;
    let bestDy = null, bestDistY = snapThreshold + 1, guideY = null;

    diagram.nodes.forEach(other => {
        if (movingIds.has(other.id)) return;
        const elT = AppState.project.els[other.ref]?.t;
        if (BACKGROUND_TYPES.has(elT)) return;

        const [ox, oy] = getNodeCenter(other);
        const distX = Math.abs(ox - anchorCenterX);
        if (distX <= snapThreshold && distX < bestDistX) {
            bestDistX = distX;
            bestDx = ox - anchorCenterX;
            guideX = ox;
        }
        const distY = Math.abs(oy - anchorCenterY);
        if (distY <= snapThreshold && distY < bestDistY) {
            bestDistY = distY;
            bestDy = oy - anchorCenterY;
            guideY = oy;
        }
    });

    const snappedX = bestDx !== null ? Math.round(rawX + bestDx) : rawX;
    const snappedY = bestDy !== null ? Math.round(rawY + bestDy) : rawY;
    if (guideX !== null) guides.push({ axis: 'x', pos: guideX });
    if (guideY !== null) guides.push({ axis: 'y', pos: guideY });

    return { x: snappedX, y: snappedY, guides };
}

// --- Szekvenciadiagram-specifikus segédfüggvények ---

function resolveSequenceHostRef(diagram, targetNode, px, py, maxDist = 24) {
    if (targetNode) {
        const el = AppState.project.els[targetNode.ref];
        if (el) {
            if (el.t === 'Activation') return el.host || null;
            if (el.t === 'Lifeline' || el.t === 'Actor') return targetNode.ref;
        }
    }
    let best = null, bestDist = maxDist;
    diagram.nodes.forEach(n => {
        const t = AppState.project.els[n.ref]?.t;
        if (t !== 'Lifeline' && t !== 'Actor') return;
        const [nw] = getNodeDimensions(n);
        const d = Math.abs(px - (n.x + nw / 2));
        if (d <= bestDist && py >= n.y) {
            bestDist = d;
            best = n.ref;
        }
    });
    return best;
}

function findMatchingCallForReply(diagram, replyRel) {
    const msgs = diagram.edges
        .map(x => AppState.project.rels[x.ref])
        .filter(Boolean)
        .sort((a, b) => (a.y || 130) - (b.y || 130));
    const idx = msgs.indexOf(replyRel);
    for (let i = idx - 1; i >= 0; i--) {
        const m = msgs[i];
        if (m.t !== 'Reply' && m.t !== 'Create' && m.b === replyRel.a && m.a === replyRel.b) {
            return m;
        }
    }
    return null;
}

function insertSequenceRelationAt(diagram, type, srcRef, dstRef, clickY) {
    const insertY = Math.max(100, snapToGrid(clickY));
    const shiftDown = type === 'Self' ? 56 : 40;
    const beforeIds = new Set(diagram.edges.map(e => e.ref));

    createRelation(type, srcRef, dstRef);

    const newEdge = diagram.edges.find(e => !beforeIds.has(e.ref));
    const newRel = newEdge && AppState.project.rels[newEdge.ref];
    if (!newRel) return;

    diagram.edges.forEach(e => {
        if (e.ref === newRel.id) return;
        const r = AppState.project.rels[e.ref];
        if (!r) return;
        const ry = r.y || 130;
        if (ry >= insertY) {
            r.y = ry + shiftDown;
            if (typeof r.actEnd === 'number') r.actEnd += shiftDown;
            if (r.t === 'Create') {
                const tn = findNode(r.b);
                if (tn) tn.y = r.y - 17;
            }
        } else if (typeof r.actEnd === 'number' && r.actEnd >= insertY) {
            r.actEnd += shiftDown;
        }
    });

    diagram.nodes.forEach(n => {
        const el = AppState.project.els[n.ref];
        if (!el || el.t !== 'Activation') return;
        if (n.y >= insertY) n.y += shiftDown;
        else if (n.y + n.h >= insertY) n.h += shiftDown;
    });

    newRel.y = insertY;
    if (type === 'Reply') {
        const callRel = findMatchingCallForReply(diagram, newRel);
        if (callRel) {
            const minEnd = (callRel.y || 130) + (callRel.a === callRel.b ? 34 : 12);
            const snappedEnd = Math.max(minEnd, insertY);
            callRel.actEnd = snappedEnd;
            newRel.y = snappedEnd;
        }
    } else if (type === 'Create') {
        const tn = findNode(dstRef);
        if (tn) tn.y = insertY - 17;
    }
    saveProjectState();
}

// --- Csoportos kijelölés és mozgatás gyűjtése ---

function collectGroupMoveTargets(diagram, selectedIds) {
    const movedNodesMap = new Map();
    const addNode = n => {
        if (n && !movedNodesMap.has(n.id)) {
            movedNodesMap.set(n.id, { node: n, x0: n.x, y0: n.y });
        }
    };

    selectedIds.forEach(ref => {
        const n = findNode(ref);
        if (!n) return;
        addNode(n);
        const t = AppState.project.els[n.ref]?.t;
        if (CONTAINER_TYPES.has(t)) {
            const [w, h] = getNodeDimensions(n);
            diagram.nodes.forEach(k => {
                const c = getNodeCenter(k);
                if (k !== n && c[0] > n.x && c[0] < n.x + w && c[1] > n.y && c[1] < n.y + h) {
                    addNode(k);
                }
            });
        }
        if (diagram.type === 'sequence' && (t === 'Lifeline' || t === 'Actor')) {
            diagram.nodes.forEach(k => {
                const elK = AppState.project.els[k.ref];
                if (elK && elK.t === 'Activation' && elK.host === n.ref) {
                    addNode(k);
                }
            });
        }
    });

    const movedNodeRefs = new Set([...movedNodesMap.values()].map(item => item.node.ref));
    const movedSeqRelsMap = new Map();
    const addSeqRel = rel => {
        if (rel && !movedSeqRelsMap.has(rel.id)) {
            movedSeqRelsMap.set(rel.id, {
                rel,
                y0: rel.y || 130,
                actEnd0: typeof rel.actEnd === 'number' ? rel.actEnd : null
            });
        }
    };

    if (diagram.type === 'sequence') {
        selectedIds.forEach(id => {
            const rel = AppState.project.rels[id];
            if (rel && diagram.edges.some(e => e.ref === rel.id)) addSeqRel(rel);
        });
        diagram.edges.forEach(e => {
            const rel = AppState.project.rels[e.ref];
            if (rel && movedNodeRefs.has(rel.a) && movedNodeRefs.has(rel.b)) addSeqRel(rel);
        });
    }

    return {
        nodes: [...movedNodesMap.values()],
        seqRels: [...movedSeqRelsMap.values()]
    };
}

// 80%-os területi lefedettség alapján dönti el, hogy az elem bekerül-e a kijelölő téglalapba
function isNodeCoveredByBox(node, minX, minY, maxX, maxY, minCoverageRatio = 0.8) {
    const [w, h] = getNodeDimensions(node);
    const nx1 = node.x, ny1 = node.y;
    const nx2 = node.x + w, ny2 = node.y + h;

    const interW = Math.max(0, Math.min(nx2, maxX) - Math.max(nx1, minX));
    const interH = Math.max(0, Math.min(ny2, maxY) - Math.max(ny1, minY));
    const interArea = interW * interH;
    const nodeArea = Math.max(1, w * h);

    return (interArea / nodeArea) >= minCoverageRatio;
}

function getEdgesInsideBox(diagram, minX, minY, maxX, maxY, minCoverageRatio = 0.8) {
    const insideEdgeIds = [];
    const routed = diagram.type === 'sequence' ? {} : computeOrthogonalRoutes(diagram);

    diagram.edges.forEach(e => {
        const rel = AppState.project.rels[e.ref];
        if (!rel) return;
        const a = findNode(rel.a);
        const b = findNode(rel.b);
        if (!a || !b) return;

        if (diagram.type === 'sequence') {
            const y = rel.y || 130;
            const [aw] = getNodeDimensions(a);
            const [bw] = getNodeDimensions(b);
            const cxA = a.x + aw / 2;
            const cxB = b.x + bw / 2;
            const x1 = Math.min(cxA, cxB) - 5;
            const x2 = Math.max(cxA, cxB) + (a === b ? 30 : 5);
            const totalLen = Math.max(1, x2 - x1);
            const coveredLen = (y >= minY && y <= maxY)
                ? Math.max(0, Math.min(x2, maxX) - Math.max(x1, minX))
                : 0;
            if ((coveredLen / totalLen) >= minCoverageRatio) {
                insideEdgeIds.push(rel.id);
            }
        } else {
            const pts = routed[rel.id];
            if (!pts || pts.length < 2) return;
            let totalLen = 0, insideLen = 0;
            for (let i = 0; i < pts.length - 1; i++) {
                const p1 = pts[i], p2 = pts[i + 1];
                const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
                totalLen += segLen;
                const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2;
                const p1In = p1[0] >= minX && p1[0] <= maxX && p1[1] >= minY && p1[1] <= maxY;
                const p2In = p2[0] >= minX && p2[0] <= maxX && p2[1] >= minY && p2[1] <= maxY;
                const mIn = mx >= minX && mx <= maxX && my >= minY && my <= maxY;
                if (p1In && p2In) insideLen += segLen;
                else if (mIn) insideLen += segLen * 0.6;
                else if (p1In || p2In) insideLen += segLen * 0.3;
            }
            if (totalLen > 0 && (insideLen / totalLen) >= minCoverageRatio) {
                insideEdgeIds.push(rel.id);
            }
        }
    });

    return insideEdgeIds;
}

// --- Eszköz-elhelyezés és kapcsolatrajzolás ---

function handleActiveToolClick(diagram, targetNode, px, py) {
    const tool = AppState.activeTool;

    if (tool === 'Activation' && diagram.type === 'sequence') {
        const hostRef = resolveSequenceHostRef(diagram, targetNode, px, py, 60);
        const hostNode = hostRef && findNode(hostRef);
        if (hostNode) {
            const [hw, hh] = getNodeDimensions(hostNode);
            const cx = hostNode.x + hw / 2;
            const startY = Math.max(hostNode.y + hh + 10, snapToGrid(py));
            createElement('Activation', cx - 5, startY, { host: hostNode.ref });
            clearActiveTool();
            AppState.onChange();
        }
        return true;
    }

    if (DIAGRAM_RULES[diagram.type].nodes.includes(tool)) {
        if (!targetNode || BACKGROUND_TYPES.has(AppState.project.els[targetNode.ref].t)) {
            const [cx, cy] = getCenteredPlacementPos(tool, px, py);
            createElement(tool, cx, cy);
            clearActiveTool();
            AppState.onChange();
        }
        return true;
    }

    if (diagram.type === 'sequence') {
        const resolvedRef = resolveSequenceHostRef(diagram, targetNode, px, py, 28);
        if (!resolvedRef) return true;

        if (tool === 'Self') {
            insertSequenceRelationAt(diagram, 'Self', resolvedRef, resolvedRef, py);
            clearActiveTool();
        } else if (!AppState.pendingSourceId) {
            AppState.pendingSourceId = resolvedRef;
            AppState.pendingSourceY = py;
        } else {
            const targetY = tool === 'Reply'
                ? py
                : (typeof AppState.pendingSourceY === 'number' ? AppState.pendingSourceY : py);
            insertSequenceRelationAt(diagram, tool, AppState.pendingSourceId, resolvedRef, targetY);
            clearActiveTool();
        }
        AppState.onChange();
        return true;
    }

    if (!targetNode) return true;
    if (tool === 'Self') {
        createRelation('Self', targetNode.ref, targetNode.ref);
        clearActiveTool();
    } else if (!AppState.pendingSourceId) {
        AppState.pendingSourceId = targetNode.ref;
    } else {
        createRelation(tool, AppState.pendingSourceId, targetNode.ref);
        clearActiveTool();
    }
    AppState.onChange();
    return true;
}

// --- Fogantyúk (resize / port / aktiváció) indítása ---

function tryStartHandleDrag(ev, diagram, edgeGroup, px, py) {
    const nodeActHandle = ev.target.closest('[data-node-act-rz]');
    if (nodeActHandle && diagram.type === 'sequence') {
        const actNode = diagram.nodes.find(q => q.id === nodeActHandle.dataset.nodeActRz);
        if (actNode) {
            setSelection([actNode.ref], actNode.ref);
            dragState = { actNode, snapshot: JSON.stringify(AppState.project), moved: false };
            AppState.onChange();
        }
        return true;
    }

    const actHandle = ev.target.closest('[data-act-rz]');
    if (actHandle && diagram.type === 'sequence') {
        const msgRel = AppState.project.rels[actHandle.dataset.actRz];
        if (msgRel) {
            const replyRel = actHandle.dataset.actReply ? AppState.project.rels[actHandle.dataset.actReply] : null;
            const minOffset = msgRel.a === msgRel.b ? 34 : 12;
            setSelection([msgRel.id], msgRel.id);
            dragState = {
                actRel: msgRel,
                replyRel,
                minY: (msgRel.y || 130) + minOffset,
                snapshot: JSON.stringify(AppState.project),
                moved: false
            };
            AppState.onChange();
        }
        return true;
    }

    const resizeHandle = ev.target.closest('[data-rz]');
    if (resizeHandle) {
        const rNode = diagram.nodes.find(q => q.id === resizeHandle.dataset.rz);
        if (rNode) {
            const [curW, curH] = getNodeDimensions(rNode);
            rNode.w = curW;
            rNode.h = curH;
            dragState = {
                node: rNode,
                isResize: true,
                snapshot: JSON.stringify(AppState.project),
                moved: false
            };
        }
        return true;
    }

    const endPortHandle = ev.target.closest('[data-ep]');
    if (endPortHandle && edgeGroup && diagram.type !== 'sequence') {
        const rel = AppState.project.rels[edgeGroup.dataset.e];
        const endType = endPortHandle.dataset.ep;
        const hostNode = rel && findNode(endType === 'start' ? rel.a : rel.b);
        if (rel && hostNode) {
            setSelection([rel.id], rel.id);
            dragState = { edgePortRel: rel, endType, hostNode, snapshot: JSON.stringify(AppState.project), moved: false };
            AppState.onChange();
        }
        return true;
    }

    const labelEl = ev.target.closest('[data-lk]');
    if (labelEl && edgeGroup) {
        const rel = AppState.project.rels[edgeGroup.dataset.e];
        const key = labelEl.dataset.lk;
        setSelection([rel.id], rel.id);
        dragState = {
            labelRel: rel,
            key,
            sx: px,
            sy: py,
            originOffset: (rel.lo && rel.lo[key]) || [0, 0],
            snapshot: JSON.stringify(AppState.project),
            moved: false
        };
        AppState.onChange();
        return true;
    }

    return false;
}

// --- Egér eseménykezelők ---

canvasWrap.onmousedown = ev => {
    const diagram = currentDiagram();
    if (!diagram) return;

    if (ev.button === 1) {
        ev.preventDefault();
        panState = { sx: ev.clientX, sy: ev.clientY, vx: AppState.view.x, vy: AppState.view.y };
        return;
    }
    if (ev.button !== 0) return;

    const [px, py] = toModelPos(ev);
    const nodeGroup = ev.target.closest('[data-n]');
    const edgeGroup = ev.target.closest('[data-e]');
    const targetNode = nodeGroup && diagram.nodes.find(q => q.id === nodeGroup.dataset.n);

    if (tryStartHandleDrag(ev, diagram, edgeGroup, px, py)) return;
    if (AppState.activeTool && handleActiveToolClick(diagram, targetNode, px, py)) return;

    const additive = ev.shiftKey || ev.ctrlKey || ev.metaKey;

    if (targetNode) {
        if (additive) {
            toggleSelection(targetNode.ref);
            AppState.onChange();
            return;
        }
        if (!isSelectedId(targetNode.ref)) setSelection([targetNode.ref], targetNode.ref);
        else AppState.selectedId = targetNode.ref;

        const targets = collectGroupMoveTargets(diagram, AppState.selectedIds);
        const targetType = AppState.project.els[targetNode.ref]?.t;

        dragState = {
            groupMove: true,
            anchorNode: targetNode,
            anchorX0: targetNode.x,
            anchorY0: targetNode.y,
            lockX: targets.nodes.length === 1 && targetType === 'Activation',
            ox: px - targetNode.x,
            oy: py - targetNode.y,
            items: targets.nodes,
            seqRels: targets.seqRels,
            snapGuides: [],
            snapshot: JSON.stringify(AppState.project),
            moved: false
        };
    } else if (edgeGroup) {
        const relId = edgeGroup.dataset.e;
        if (additive) {
            toggleSelection(relId);
            AppState.onChange();
            return;
        }
        if (!isSelectedId(relId)) setSelection([relId], relId);
        else AppState.selectedId = relId;

        if (AppState.selectedIds.length > 1) {
            const targets = collectGroupMoveTargets(diagram, AppState.selectedIds);
            if (targets.nodes.length > 0 || targets.seqRels.length > 0) {
                const refNode = targets.nodes[0]?.node || null;
                dragState = {
                    groupMove: true,
                    anchorNode: refNode,
                    anchorX0: refNode ? refNode.x : 0,
                    anchorY0: refNode ? refNode.y : 0,
                    lockX: false,
                    ox: px - (refNode ? refNode.x : 0),
                    oy: py - (refNode ? refNode.y : 0),
                    items: targets.nodes,
                    seqRels: targets.seqRels,
                    snapGuides: [],
                    snapshot: JSON.stringify(AppState.project),
                    moved: false
                };
                AppState.onChange();
                return;
            }
        }

        const rel = AppState.project.rels[relId];
        if (diagram.type === 'sequence') {
            dragState = { seqRel: rel, oy: py - (rel.y || 130), snapshot: JSON.stringify(AppState.project), moved: false };
        }
    } else {
        const baseSelection = additive ? [...AppState.selectedIds] : [];
        if (!additive) clearSelection();
        marqueeState = { x0: px, y0: py, x1: px, y1: py, baseSelection };
    }
    AppState.onChange();
};

let renderRafId = null;
function scheduleCanvasRender() {
    if (renderRafId !== null) return;
    renderRafId = requestAnimationFrame(() => {
        renderRafId = null;
        renderCanvas();
    });
}

canvasWrap.onmousemove = ev => {
    const diagram = currentDiagram();
    if (!diagram || !AppState.activeTool || !DIAGRAM_RULES[diagram.type].nodes.includes(AppState.activeTool)) return;
    if (panState || dragState || marqueeState) return;

    const [px, py] = toModelPos(ev);
    let nextPreview;
    if (AppState.activeTool === 'Activation' && diagram.type === 'sequence') {
        const hostRef = resolveSequenceHostRef(diagram, null, px, py, 80);
        const hostNode = hostRef && findNode(hostRef);
        if (hostNode) {
            const [hw, hh] = getNodeDimensions(hostNode);
            nextPreview = [hostNode.x + hw / 2 - 5, Math.max(hostNode.y + hh + 10, snapToGrid(py))];
        } else {
            nextPreview = getCenteredPlacementPos('Activation', px, py);
        }
    } else {
        nextPreview = getCenteredPlacementPos(AppState.activeTool, px, py);
    }
    if (!previewPos || previewPos[0] !== nextPreview[0] || previewPos[1] !== nextPreview[1]) {
        previewPos = nextPreview;
        scheduleCanvasRender();
    }
};

canvasWrap.onmouseleave = () => {
    if (previewPos) {
        previewPos = null;
        scheduleCanvasRender();
    }
};

function updateGroupDrag(diagram, px, py) {
    const gridOn = isGridSnapEnabled();
    const rawX = dragState.lockX ? dragState.anchorX0 : snapToGrid(px - dragState.ox);
    const rawY = snapToGrid(py - dragState.oy);

    let finalX = rawX;
    let finalY = rawY;

    if (gridOn && !dragState.lockX) {
        const snapResult = computeCenterSnap(diagram, dragState.items, rawX, rawY, dragState.anchorNode, 5);
        finalX = snapResult.guides.some(g => g.axis === 'x') ? snapResult.x : rawX;
        finalY = snapResult.guides.some(g => g.axis === 'y') ? snapResult.y : rawY;
        dragState.snapGuides = snapResult.guides;
    } else {
        dragState.snapGuides = [];
    }
    const dx = finalX - dragState.anchorX0;
    const dy = finalY - dragState.anchorY0;

    if (dx === 0 && dy === 0 && !dragState.moved) {
        scheduleCanvasRender();
        return;
    }

    let changed = false;
    const movedNodeRefs = new Set();

    dragState.items.forEach(item => {
        movedNodeRefs.add(item.node.ref);
        const elT = AppState.project.els[item.node.ref]?.t;
        const targetX = (elT === 'Activation' && dragState.items.length === 1) ? item.x0 : item.x0 + dx;
        const targetY = item.y0 + dy;
        if (item.node.x !== targetX || item.node.y !== targetY) {
            item.node.x = targetX;
            item.node.y = targetY;
            changed = true;
        }
    });

    if (diagram.type === 'sequence' && Array.isArray(dragState.seqRels)) {
        dragState.seqRels.forEach(sItem => {
            const targetY = Math.max(100, sItem.y0 + dy);
            if (sItem.rel.y !== targetY) {
                const actualDy = targetY - sItem.y0;
                sItem.rel.y = targetY;
                if (typeof sItem.actEnd0 === 'number') sItem.rel.actEnd = sItem.actEnd0 + actualDy;
                if (sItem.rel.t === 'Create') {
                    const tn = findNode(sItem.rel.b);
                    if (tn) tn.y = targetY - 17;
                }
                changed = true;
            }
        });
        diagram.edges.forEach(x => {
            const r = AppState.project.rels[x.ref];
            if (r && r.t === 'Create' && movedNodeRefs.has(r.b) && !dragState.seqRels.some(s => s.rel.id === r.id)) {
                const tn = findNode(r.b);
                if (tn) r.y = tn.y + 17;
            }
        });
    }

    if (changed || dragState.snapGuides.length > 0) {
        if (changed) dragState.moved = true;
        scheduleCanvasRender();
    }
}

document.onmousemove = ev => {
    if (panState) {
        AppState.view.x = panState.vx + ev.clientX - panState.sx;
        AppState.view.y = panState.vy + ev.clientY - panState.sy;
        scheduleCanvasRender();
        return;
    }

    const diagram = currentDiagram();
    if (!diagram) return;

    if (marqueeState) {
        const [px, py] = toModelPos(ev);
        marqueeState.x1 = px;
        marqueeState.y1 = py;
        const minX = Math.min(marqueeState.x0, marqueeState.x1);
        const maxX = Math.max(marqueeState.x0, marqueeState.x1);
        const minY = Math.min(marqueeState.y0, marqueeState.y1);
        const maxY = Math.max(marqueeState.y0, marqueeState.y1);

        const insideNodeRefs = diagram.nodes
            .filter(n => isNodeCoveredByBox(n, minX, minY, maxX, maxY, 0.8))
            .map(n => n.ref);

        const insideEdgeIds = getEdgesInsideBox(diagram, minX, minY, maxX, maxY, 0.8);
        setSelection([...marqueeState.baseSelection, ...insideNodeRefs, ...insideEdgeIds]);
        scheduleCanvasRender();
        return;
    }

    if (!dragState) return;
    const [px, py] = toModelPos(ev);

    if (dragState.actNode) {
        const nextH = Math.max(12, snapToGrid(py - dragState.actNode.y));
        if (dragState.actNode.h !== nextH) {
            dragState.actNode.h = nextH;
            dragState.moved = true;
            scheduleCanvasRender();
        }
    } else if (dragState.actRel) {
        const nextEnd = Math.max(dragState.minY, snapToGrid(py));
        if (dragState.actRel.actEnd !== nextEnd) {
            dragState.actRel.actEnd = nextEnd;
            if (dragState.replyRel) dragState.replyRel.y = nextEnd;
            dragState.moved = true;
            scheduleCanvasRender();
        }
    } else if (dragState.edgePortRel) {
        const nextSide = getNearestNodeSide(dragState.hostNode, px, py);
        const prop = dragState.endType === 'start' ? 'sa' : 'sb';
        if (dragState.edgePortRel[prop] !== nextSide) {
            dragState.edgePortRel[prop] = nextSide;
            dragState.moved = true;
            scheduleCanvasRender();
        }
    } else if (dragState.labelRel) {
        dragState.labelRel.lo = dragState.labelRel.lo || {};
        dragState.labelRel.lo[dragState.key] = [
            dragState.originOffset[0] + px - dragState.sx,
            dragState.originOffset[1] + py - dragState.sy
        ];
        dragState.moved = true;
        scheduleCanvasRender();
    } else if (dragState.isResize) {
        const n = dragState.node;
        const el = AppState.project.els[n.ref];
        const [minW, minH] = getMinTextDimensions(el);
        const w = Math.max(minW, 24, snapToGrid(px - n.x));
        const h = Math.max(minH, 8, snapToGrid(py - n.y));
        if (w !== n.w || h !== n.h) {
            n.w = w;
            n.h = h;
            dragState.moved = true;
            scheduleCanvasRender();
        }
    } else if (dragState.seqRel) {
        const oldY = dragState.seqRel.y || 130;
        const y = Math.max(100, snapToGrid(py - dragState.oy));
        if (y !== oldY) {
            const dy = y - oldY;
            dragState.seqRel.y = y;
            if (typeof dragState.seqRel.actEnd === 'number') dragState.seqRel.actEnd += dy;
            if (dragState.seqRel.t === 'Reply') {
                const callRel = findMatchingCallForReply(diagram, dragState.seqRel);
                if (callRel) {
                    const minEnd = (callRel.y || 130) + (callRel.a === callRel.b ? 34 : 12);
                    callRel.actEnd = Math.max(minEnd, y);
                }
            }
            if (dragState.seqRel.t === 'Create') {
                const targetNode = findNode(dragState.seqRel.b);
                if (targetNode) targetNode.y = y - 17;
            }
            dragState.moved = true;
            scheduleCanvasRender();
        }
    } else if (dragState.groupMove) {
        updateGroupDrag(diagram, px, py);
    }
};

function finishDrag() {
    if (renderRafId !== null) {
        cancelAnimationFrame(renderRafId);
        renderRafId = null;
    }
    if (panState) {
        panState = null;
        return;
    }
    if (marqueeState) {
        marqueeState = null;
        AppState.onChange();
        return;
    }
    if (!dragState) return;
    if (dragState.moved) {
        AppState.history.push(dragState.snapshot);
        AppState.future = [];
        saveProjectState();
    }
    dragState = null;
    AppState.onChange();
}

document.onmouseup = finishDrag;
window.onblur = finishDrag;

canvasWrap.onwheel = ev => {
    ev.preventDefault();
    if (!currentDiagram()) return;
    const rect = canvasWrap.getBoundingClientRect();
    zoomAt(ev.clientX - rect.left, ev.clientY - rect.top, ev.deltaY < 0 ? 1.1 : 1 / 1.1);
};
canvasWrap.onauxclick = ev => ev.preventDefault();

canvasWrap.ondragover = ev => {
    if (currentDiagram()) ev.preventDefault();
};
canvasWrap.ondrop = ev => {
    ev.preventDefault();
    const diagram = currentDiagram();
    if (!diagram) return;
    const elementId = ev.dataTransfer.getData('text/plain');
    const el = AppState.project.els[elementId];
    if (!el) return;
    const [px, py] = toModelPos(ev);
    const dropType = diagram.type === 'sequence' && el.t === 'Class' ? 'Lifeline' : el.t;
    const [cx, cy] = getCenteredPlacementPos(dropType, px, py);
    placeExistingElement(elementId, cx, cy);
};
