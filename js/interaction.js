/**
 * Vászon-interakció: egér, drag & drop, nagyítás, mozgatás, billentyűparancsok
 */

const canvasWrap = $('cw');
let panState = null;
let dragState = null;
let previewPos = null;

// Képernyőkoordináta átalakítása modellkoordinátává
const toModelPos = ev => {
    const rect = canvasWrap.firstChild.getBoundingClientRect();
    const v = AppState.view;
    return [(ev.clientX - rect.left - v.x) / v.z, (ev.clientY - rect.top - v.y) / v.z];
};

// Rácshoz igazítás
const snapToGrid = val => ($('gr').checked ? Math.round(val / 10) * 10 : Math.round(val));

// Kurzor közepéhez igazított bal-felső sarok kiszámítása
const getCenteredPlacementPos = (type, px, py) => {
    const [w, h] = getDefaultBoxSize(type);
    return [snapToGrid(px - w / 2), snapToGrid(py - h / 2)];
};

// Egér lenyomása a vásznon
canvasWrap.onmousedown = ev => {
    const diagram = currentDiagram();
    if (!diagram) return;

    if (ev.button === 1) {
        ev.preventDefault();
        panState = { sx: ev.clientX, sy: ev.clientY, vx: AppState.view.x, vy: AppState.view.y };
        return;
    }
    if (ev.button !== 0) return;

    const nodeGroup = ev.target.closest('[data-n]');
    const edgeGroup = ev.target.closest('[data-e]');
    const resizeHandle = ev.target.closest('[data-rz]');
    const [px, py] = toModelPos(ev);
    const targetNode = nodeGroup && diagram.nodes.find(q => q.id === nodeGroup.dataset.n);

    if (resizeHandle) {
        dragState = {
            node: diagram.nodes.find(q => q.id === resizeHandle.dataset.rz),
            isResize: true,
            snapshot: JSON.stringify(AppState.project),
            moved: false
        };
        return;
    }

    // Új elem elhelyezése a kurzor közepéhez igazítva
    if (AppState.activeTool && DIAGRAM_RULES[diagram.type].nodes.includes(AppState.activeTool)) {
        if (!targetNode || BACKGROUND_TYPES.has(AppState.project.els[targetNode.ref].t)) {
            const [cx, cy] = getCenteredPlacementPos(AppState.activeTool, px, py);
            createElement(AppState.activeTool, cx, cy);
            AppState.activeTool = null;
            previewPos = null;
            AppState.onChange();
        }
        return;
    }

    // Új kapcsolat rajzolása
    if (AppState.activeTool) {
        if (!targetNode) return;
        if (AppState.activeTool === 'Self') {
            createRelation('Self', targetNode.ref, targetNode.ref);
            AppState.activeTool = null;
        } else if (!AppState.pendingSourceId) {
            AppState.pendingSourceId = targetNode.ref;
        } else {
            createRelation(AppState.activeTool, AppState.pendingSourceId, targetNode.ref);
            AppState.pendingSourceId = null;
            AppState.activeTool = null;
        }
        AppState.onChange();
        return;
    }

    // Él címkéjének mozgatása
    const labelEl = ev.target.closest('[data-lk]');
    if (labelEl && edgeGroup) {
        const rel = AppState.project.rels[edgeGroup.dataset.e];
        const key = labelEl.dataset.lk;
        AppState.selectedId = rel.id;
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
        return;
    }

    // Csomópont kijelölése és mozgatásának indítása
    if (targetNode) {
        AppState.selectedId = targetNode.ref;
        dragState = {
            node: targetNode,
            ox: px - targetNode.x,
            oy: py - targetNode.y,
            snapshot: JSON.stringify(AppState.project),
            moved: false,
            children: []
        };
        if (CONTAINER_TYPES.has(AppState.project.els[targetNode.ref].t)) {
            const [w, h] = getNodeDimensions(targetNode);
            diagram.nodes.forEach(k => {
                const c = getNodeCenter(k);
                if (k !== targetNode && c[0] > targetNode.x && c[0] < targetNode.x + w && c[1] > targetNode.y && c[1] < targetNode.y + h) {
                    dragState.children.push([k, k.x - targetNode.x, k.y - targetNode.y]);
                }
            });
        }
    } else if (edgeGroup) {
        AppState.selectedId = edgeGroup.dataset.e;
        if (diagram.type === 'sequence') {
            const rel = AppState.project.rels[AppState.selectedId];
            dragState = {
                seqRel: rel,
                oy: py - (rel.y || 130),
                snapshot: JSON.stringify(AppState.project),
                moved: false
            };
        }
    } else {
        AppState.selectedId = null;
    }
    AppState.onChange();
};

// Vászon feletti mozgás: szellem-előnézet frissítése a kurzor közepéhez igazítva
canvasWrap.onmousemove = ev => {
    const diagram = currentDiagram();
    if (!diagram) return;
    if (AppState.activeTool && DIAGRAM_RULES[diagram.type].nodes.includes(AppState.activeTool) && !panState && !dragState) {
        const [px, py] = toModelPos(ev);
        previewPos = getCenteredPlacementPos(AppState.activeTool, px, py);
        canvasWrap.innerHTML = renderDiagramSvg();
    }
};

canvasWrap.onmouseleave = () => {
    if (previewPos) {
        previewPos = null;
        canvasWrap.innerHTML = renderDiagramSvg();
    }
};

// Egér mozgatása (húzás / eltolás)
document.onmousemove = ev => {
    if (panState) {
        AppState.view.x = panState.vx + ev.clientX - panState.sx;
        AppState.view.y = panState.vy + ev.clientY - panState.sy;
        canvasWrap.innerHTML = renderDiagramSvg();
        return;
    }
    if (!dragState) return;

    const [px, py] = toModelPos(ev);
    const diagram = currentDiagram();
    if (!diagram) return;

    if (dragState.labelRel) {
        dragState.labelRel.lo = dragState.labelRel.lo || {};
        dragState.labelRel.lo[dragState.key] = [
            dragState.originOffset[0] + px - dragState.sx,
            dragState.originOffset[1] + py - dragState.sy
        ];
        dragState.moved = true;
        canvasWrap.innerHTML = renderDiagramSvg();
    } else if (dragState.isResize) {
        const n = dragState.node;
        const w = Math.max(60, snapToGrid(px - n.x));
        const h = Math.max(40, snapToGrid(py - n.y));
        if (w !== n.w || h !== n.h) {
            n.w = w;
            n.h = h;
            dragState.moved = true;
            canvasWrap.innerHTML = renderDiagramSvg();
        }
    } else if (dragState.seqRel) {
        const y = Math.max(100, snapToGrid(py - dragState.oy));
        if (y !== dragState.seqRel.y) {
            dragState.seqRel.y = y;
            dragState.moved = true;
            if (dragState.seqRel.t === 'Create') {
                const targetNode = findNode(dragState.seqRel.b);
                if (targetNode) targetNode.y = y - 17;
            }
            canvasWrap.innerHTML = renderDiagramSvg();
        }
    } else {
        const n = dragState.node;
        const nx = snapToGrid(px - dragState.ox);
        const ny = snapToGrid(py - dragState.oy);
        if (nx !== n.x || ny !== n.y) {
            dragState.moved = true;
            n.x = nx;
            n.y = ny;
            dragState.children.forEach(([child, dx, dy]) => {
                child.x = nx + dx;
                child.y = ny + dy;
            });
            if (diagram.type === 'sequence') {
                diagram.edges.forEach(x => {
                    const r = AppState.project.rels[x.ref];
                    if (r && r.t === 'Create' && r.b === n.ref) r.y = ny + 17;
                });
            }
            canvasWrap.innerHTML = renderDiagramSvg();
        }
    }
};

function finishDrag() {
    if (panState) {
        panState = null;
        return;
    }
    if (!dragState) return;
    if (dragState.moved) {
        AppState.history.push(dragState.snapshot);
        AppState.future = [];
    }
    dragState = null;
    AppState.onChange();
}

document.onmouseup = finishDrag;
window.onblur = finishDrag;

// Nagyítás és illesztés
function zoomAt(mx, my, factor) {
    if (!currentDiagram()) return;
    const v = AppState.view;
    const nextZ = Math.min(3, Math.max(0.2, v.z * factor));
    v.x = mx - (mx - v.x) * nextZ / v.z;
    v.y = my - (my - v.y) * nextZ / v.z;
    v.z = nextZ;
    canvasWrap.innerHTML = renderDiagramSvg();
}

function zoomCenter(delta) {
    zoomAt(canvasWrap.clientWidth / 2, canvasWrap.clientHeight / 2, 1 + delta);
}

function fitViewToDiagram() {
    const diagram = currentDiagram();
    if (!diagram || !diagram.nodes.length) {
        AppState.view = { x: 20, y: 20, z: 1 };
        return;
    }
    const box = getDiagramBounds(diagram);
    const W = canvasWrap.clientWidth || 800;
    const H = canvasWrap.clientHeight || 500;
    const z = Math.min(1, W / box.w, H / box.h);
    AppState.view = {
        z,
        x: (W - box.w * z) / 2 - box.x * z,
        y: (H - box.h * z) / 2 - box.y * z
    };
}

canvasWrap.onwheel = ev => {
    ev.preventDefault();
    if (!currentDiagram()) return;
    const rect = canvasWrap.getBoundingClientRect();
    zoomAt(ev.clientX - rect.left, ev.clientY - rect.top, ev.deltaY < 0 ? 1.1 : 1 / 1.1);
};
canvasWrap.onauxclick = ev => ev.preventDefault();

// Drag & Drop a modellböngészőből (kurzor közepéhez igazítva)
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

// Globális billentyűparancsok
document.onkeydown = ev => {
    if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    const key = ev.key.toLowerCase();
    const mod = ev.ctrlKey || ev.metaKey;

    if (mod && key === 'z') {
        ev.preventDefault();
        ev.shiftKey ? redo() : undo();
    } else if (mod && key === 'y') {
        ev.preventDefault();
        redo();
    } else if (ev.key === 'Delete') {
        if (ev.shiftKey) {
            if (AppState.selectedId && confirm('Törlöd a teljes modellből (minden diagramról)?')) {
                deleteSelectedFromModel();
            }
        } else {
            hideSelectedFromDiagram();
        }
    } else if (ev.key === 'Escape') {
        AppState.activeTool = null;
        AppState.pendingSourceId = null;
        previewPos = null;
        AppState.onChange();
    }
};