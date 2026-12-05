/**
 * Export: SVG előkészítése és PNG képernyőkép mentése
 */

function buildStandaloneSvg() {
    if (typeof flushPendingPropEdit === 'function') {
        flushPendingPropEdit();
    }
    const prevSel = AppState.selectedId;
    const prevSelIds = [...AppState.selectedIds];
    clearSelection();
    const markup = renderDiagramSvg(true);
    setSelection(prevSelIds, prevSel);

    const styles = getComputedStyle(document.documentElement);
    return markup.replace(/var\((--[\w-]+)\)/g, (_, varName) => styles.getPropertyValue(varName).trim());
}

function exportPng() {
    const svgCode = buildStandaloneSvg();
    const img = new Image();
    img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width * 2;
        canvas.height = img.height * 2;
        const ctx = canvas.getContext('2d');
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(blob => downloadFile(blob, 'diagram.png'));
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgCode);
}
