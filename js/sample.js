/**
 * Minta projekt (webshop mind az 5 diagrammal)
 */

// a minta projekt felépítése
function sample() {
    const s = { name: 'Webshop', els: {}, rels: {}, ds: [] };
    const E = (t, n, x) => {
        const id = uid();
        s.els[id] = Object.assign({ id, t, n }, x);
        return id;
    };
    const R = (t, a, b, x) => {
        const id = uid();
        s.rels[id] = Object.assign({ id, t, a, b, l: '' }, x);
        return id;
    };
    const D = (t, n, a) => {
        const d = { id: uid(), type: t, name: n, nodes: [], edges: [] };
        a.forEach(([r, x, y, w, h]) => d.nodes.push({ id: uid(), ref: r, x, y, w: w || SZ[s.els[r].t][0], h: h || SZ[s.els[r].t][1] }));
        SY(s, d, () => 1);
        s.ds.push(d);
    };
    const cu = E('Class', 'Customer', { ab: true, at: '-name: String\n-email: String', op: '+placeOrder(): Order' });
    const pc = E('Class', 'PremiumCustomer', { at: '-discount: int' });
    const or = E('Class', 'Order', { at: '-date: Date\n-status: OrderStatus', op: '+total(): Money' });
    const oi = E('Class', 'OrderItem', { at: '-qty: int' });
    const pr = E('Class', 'Product', { at: '-name: String\n-price: Money' });
    const os = E('Enum', 'OrderStatus', { at: 'NEW\nPAID\nSHIPPED' });
    const pay = E('Interface', 'Payment', { op: '+pay(a: Money): bool' });
    const cp = E('Class', 'CardPayment', { op: '+pay(a: Money): bool' });
    R('Generalization', pc, cu);
    R('Association', cu, or, { ma: '1', mb: '0..*', l: 'rendel' });
    R('Composition', or, oi, { ma: '1', mb: '1..*' });
    R('Association', oi, pr, { ma: '*', mb: '1' });
    R('Dependency', or, os);
    R('Realization', cp, pay);
    R('Association', or, pay, { ma: '*', mb: '1' });
    D('class', 'Osztálydiagram', [[cu, 40, 40], [pc, 40, 230], [or, 330, 40], [oi, 330, 230, 170], [pr, 40, 380], [os, 620, 40], [pay, 620, 230], [cp, 620, 380]]);
    const v = E('Actor', 'Vásárló');
    const ad = E('Actor', 'Admin');
    const sy = E('System', 'Webshop');
    const u1 = E('UseCase', 'Böngészés');
    const u2 = E('UseCase', 'Rendelés');
    const u3 = E('UseCase', 'Fizetés');
    const u4 = E('UseCase', 'Kupon használata');
    const u5 = E('UseCase', 'Termékkezelés');
    R('Association', v, u1);
    R('Association', v, u2);
    R('Include', u2, u3);
    R('Extend', u4, u2);
    R('Association', ad, u5);
    D('usecase', 'Használati eset diagram', [[sy, 200, 20, 520, 480], [v, 40, 120], [ad, 40, 330], [u1, 300, 60], [u2, 300, 160], [u3, 480, 260], [u4, 300, 260], [u5, 300, 380]]);
    const l1 = E('Actor', 'vásárló');
    const l2 = E('Lifeline', 'kosár');
    const l3 = E('Lifeline', 'rendelés', { tr: or });
    R('Sync', l1, l2, { l: 'kosárba(termék)', y: 140 });
    R('Create', l2, l3, { y: 187 });
    R('Sync', l1, l3, { l: 'total()', y: 250 });
    R('Reply', l3, l1, { l: 'összeg', y: 290 });
    const fr = E('Fragment', '', { op: 'opt', g: 'van kuponkód' });
D('sequence', 'Szekvenciadiagram', [[l1, 60, 20], [l2, 280, 40], [l3, 520, 170], [fr, 40, 225, 620, 100]]);
    const a0 = E('Initial', '');
    const a1 = E('Action', 'Kosár feltöltése');
    const a2 = E('Decision', '');
    const a3 = E('Action', 'Fizetés');
    const a4 = E('Fork', '');
    const a5 = E('Action', 'Csomagolás');
    const a6 = E('Action', 'Számlázás');
    const a7 = E('Fork', '');
    const a8 = E('Final', '');
    const a9 = E('Action', 'Hibaüzenet');
    const a10 = E('FlowFinal', '');
    R('Flow', a0, a1);
    R('Flow', a1, a2);
    R('Flow', a2, a3, { l: '[van készlet]' });
    R('Flow', a2, a9, { l: '[nincs készlet]' });
    R('Flow', a9, a10);
    R('Flow', a3, a4);
    R('Flow', a4, a5);
    R('Flow', a4, a6);
    R('Flow', a5, a7);
    R('Flow', a6, a7);
    R('Flow', a7, a8);
    const w1 = E('Swimlane', 'Vásárló');
const w2 = E('Swimlane', 'Webshop');
D('activity', 'Aktivitásdiagram', [[w1, 0, 0, 940, 150], [w2, 0, 150, 940, 240], [a0, 40, 63], [a1, 90, 53], [a2, 300, 205], [a3, 560, 53], [a9, 110, 205], [a10, 45, 213], [a4, 555, 190, 140], [a5, 470, 255], [a6, 650, 255], [a7, 555, 320, 140], [a8, 615, 350]]);
    const s0 = E('Initial', '');
    const s1 = E('State', 'Új', { at: 'entry / létrehozás()' });
    const s2 = E('State', 'Fizetve');
    const s3 = E('State', 'Kiszállítva');
    const s4 = E('Final', '');
    R('Transition', s0, s1);
    R('Transition', s1, s2, { l: 'fizetés [összeg>0] / számla()' });
    R('Transition', s2, s3, { l: 'szállítás()' });
    R('Transition', s3, s4, { l: 'átvétel' });
    R('Transition', s1, s1, { l: 'termék hozzáadása' });
    const cs = E('CState', 'Feldolgozás', { at: 'entry / naplózás()\nexit / lezárás()' });
const hs = E('HistoryD', '');
R('Transition', hs, s2, { l: 'visszatér' });
D('state', 'Állapotgép (Rendelés)', [[cs, 20, 100, 320, 360], [s0, 45, 212], [s1, 100, 200], [s2, 100, 340], [hs, 270, 215], [s3, 430, 340], [s4, 490, 460]]);
    return s;
}
