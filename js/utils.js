/**
 * Általános segédfüggvények (DOM, szövegkezelés, fájlműveletek)
 */

const $ = id => document.getElementById(id);

const uid = () => 'i' + Math.random().toString(36).slice(2, 9);

const splitLines = str => (str || '').split('\n').filter(Boolean);

const escapeHtml = str => String(str ?? '').replace(/[&<>"]/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;'
}[ch]));

function downloadFile(data, filename, mimeType) {
    const link = document.createElement('a');
    const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}