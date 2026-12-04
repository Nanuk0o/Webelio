/**
 * Export: PNG képernyőkép
 */

// önálló SVG az exporthoz: csak az elemek területe, a színek feloldva, kijelölés nélkül
function svgStr() {
    const s = sel;
    sel = null;
    const m = svgMarkup(true);
    sel = s;
    const cs = getComputedStyle(document.documentElement);
    return m.replace(/var\((--[\w-]+)\)/g, (_, k) => cs.getPropertyValue(k).trim());
}
// PNG export
function png() {
    const s = svgStr();
    const im = new Image();
    im.onload = () => {
        const c = document.createElement('canvas');
        c.width = im.width * 2;
        c.height = im.height * 2;
        const x = c.getContext('2d');
        x.scale(2, 2);
        x.drawImage(im, 0, 0);
        c.toBlob(b => dl(b, 'diagram.png'));
    };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}

