/**
 * Nézetvezérlés és billentyűparancsok: nagyítás, illesztés, gyorsbillentyűk
 */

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
            if (AppState.selectedIds.length && confirm('Törlöd a kijelölt elem(ek)et a teljes modellből (minden diagramról)?')) {
                deleteSelectedFromModel();
            }
        } else {
            hideSelectedFromDiagram();
        }
    } else if (ev.key === 'Escape') {
        AppState.activeTool = null;
        AppState.pendingSourceId = null;
        AppState.pendingSourceY = null;
        previewPos = null;
        clearSelection();
        AppState.onChange();
    }
};
