/**
 * Segédfüggvények
 */

// rövid getElementById
const $ = i => document.getElementById(i);
const uid = () => 'i' + Math.random().toString(36).slice(2, 9);
const ln = s => (s || '').split('\n').filter(Boolean);

// HTML-escape
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// fájl letöltése
function dl(data, name, type) {
    const a = document.createElement('a');
    a.href = data instanceof Blob ? URL.createObjectURL(data) : URL.createObjectURL(new Blob([data], { type }));
    a.download = name;
    a.click();
}
