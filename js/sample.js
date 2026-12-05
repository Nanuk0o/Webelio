/**
 * Minta projekt (Webshop mind az 5 UML diagrammal)
 */

function createSampleProject() {
    const project = { name: 'Webshop', els: {}, rels: {}, ds: [] };

    const addEl = (type, name, props) => {
        const id = uid();
        project.els[id] = Object.assign({ id, t: type, n: name }, props);
        return id;
    };

    const addRel = (type, source, target, props) => {
        const id = uid();
        project.rels[id] = Object.assign({ id, t: type, a: source, b: target, l: '' }, props);
        return id;
    };

    const addDiag = (type, name, layout) => {
        const diagram = { id: uid(), type, name, nodes: [], edges: [] };
        layout.forEach(([ref, x, y, w, h]) => {
            const elType = project.els[ref].t;
            diagram.nodes.push({
                id: uid(),
                ref,
                x,
                y,
                w: w || DEFAULT_SIZES[elType][0],
                h: h || DEFAULT_SIZES[elType][1]
            });
        });
        syncEdges(project, diagram, () => true);
        project.ds.push(diagram);
    };

    // 1. Osztálydiagram
    const cu = addEl('Class', 'Customer', { ab: true, at: '-name: String\n-email: String', op: '+placeOrder(): Order' });
    const pc = addEl('Class', 'PremiumCustomer', { at: '-discount: int' });
    const or = addEl('Class', 'Order', { at: '-date: Date\n-status: OrderStatus', op: '+total(): Money' });
    const oi = addEl('Class', 'OrderItem', { at: '-qty: int' });
    const pr = addEl('Class', 'Product', { at: '-name: String\n-price: Money' });
    const os = addEl('Enum', 'OrderStatus', { at: 'NEW\nPAID\nSHIPPED' });
    const pay = addEl('Interface', 'Payment', { op: '+pay(a: Money): bool' });
    const cp = addEl('Class', 'CardPayment', { op: '+pay(a: Money): bool' });

    addRel('Generalization', pc, cu);
    addRel('Association', cu, or, { ma: '1', mb: '0..*', l: 'rendel' });
    addRel('Composition', or, oi, { ma: '1', mb: '1..*' });
    addRel('Association', oi, pr, { ma: '*', mb: '1' });
    addRel('Dependency', or, os);
    addRel('Realization', cp, pay);
    addRel('Association', or, pay, { ma: '*', mb: '1' });

    addDiag('class', 'Osztálydiagram', [
        [cu, 40, 40], [pc, 40, 230], [or, 330, 40], [oi, 330, 230, 170],
        [pr, 40, 380], [os, 620, 40], [pay, 620, 230], [cp, 620, 380]
    ]);

    // 2. Használati eset diagram
    const v = addEl('Actor', 'Vásárló');
    const ad = addEl('Actor', 'Admin');
    const sy = addEl('System', 'Webshop');
    const u1 = addEl('UseCase', 'Böngészés');
    const u2 = addEl('UseCase', 'Rendelés');
    const u3 = addEl('UseCase', 'Fizetés');
    const u4 = addEl('UseCase', 'Kupon használata');
    const u5 = addEl('UseCase', 'Termékkezelés');

    addRel('Association', v, u1);
    addRel('Association', v, u2);
    addRel('Include', u2, u3);
    addRel('Extend', u4, u2);
    addRel('Association', ad, u5);

    addDiag('usecase', 'Használati eset diagram', [
        [sy, 200, 20, 520, 480], [v, 40, 120], [ad, 40, 330],
        [u1, 300, 60], [u2, 300, 160], [u3, 480, 260], [u4, 300, 260], [u5, 300, 380]
    ]);

    // 3. Szekvenciadiagram
    const l1 = addEl('Actor', 'vásárló', { tr: cu });
    const l2 = addEl('Lifeline', 'kosár');
    const l3 = addEl('Lifeline', 'rendelés', { tr: or });

    addRel('Sync', l1, l2, { l: 'kosárba(termék)', y: 140 });
    addRel('Create', l2, l3, { y: 187 });
    addRel('Sync', l1, l3, { l: 'total()', y: 250 });
    addRel('Reply', l3, l1, { l: 'összeg', y: 290 });

    const fr = addEl('Fragment', '', { op: 'opt', g: 'van kuponkód' });
    addDiag('sequence', 'Szekvenciadiagram', [
        [l1, 60, 20], [l2, 280, 40], [l3, 520, 170], [fr, 40, 225, 620, 100]
    ]);

    // 4. Aktivitásdiagram
    const a0 = addEl('Initial', '');
    const a1 = addEl('Action', 'Kosár feltöltése');
    const a2 = addEl('Decision', '');
    const a3 = addEl('Action', 'Fizetés');
    const a4 = addEl('Fork', '');
    const a5 = addEl('Action', 'Csomagolás');
    const a6 = addEl('Action', 'Számlázás');
    const a7 = addEl('Fork', '');
    const a8 = addEl('Final', '');
    const a9 = addEl('Action', 'Hibaüzenet');
    const a10 = addEl('FlowFinal', '');

    addRel('Flow', a0, a1);
    addRel('Flow', a1, a2);
    addRel('Flow', a2, a3, { l: '[van készlet]' });
    addRel('Flow', a2, a9, { l: '[nincs készlet]' });
    addRel('Flow', a9, a10);
    addRel('Flow', a3, a4);
    addRel('Flow', a4, a5);
    addRel('Flow', a4, a6);
    addRel('Flow', a5, a7);
    addRel('Flow', a6, a7);
    addRel('Flow', a7, a8);

    const w1 = addEl('Swimlane', 'Vásárló');
    const w2 = addEl('Swimlane', 'Webshop');
    addDiag('activity', 'Aktivitásdiagram', [
        [w1, 0, 0, 940, 150], [w2, 0, 150, 940, 240],
        [a0, 40, 63], [a1, 90, 53], [a2, 300, 205], [a3, 560, 53],
        [a9, 110, 205], [a10, 45, 213], [a4, 555, 190, 140],
        [a5, 470, 255], [a6, 650, 255], [a7, 555, 320, 140], [a8, 615, 350]
    ]);

    // 5. Állapotgép
    const s0 = addEl('Initial', '');
    const s1 = addEl('State', 'Új', { at: 'entry / létrehozás()' });
    const s2 = addEl('State', 'Fizetve');
    const s3 = addEl('State', 'Kiszállítva');
    const s4 = addEl('Final', '');

    addRel('Transition', s0, s1);
    addRel('Transition', s1, s2, { l: 'fizetés [összeg>0] / számla()' });
    addRel('Transition', s2, s3, { l: 'szállítás()' });
    addRel('Transition', s3, s4, { l: 'átvétel' });
    addRel('Transition', s1, s1, { l: 'termék hozzáadása' });

    const cs = addEl('CState', 'Feldolgozás', { at: 'entry / naplózás()\nexit / lezárás()' });
    const hs = addEl('HistoryD', '');
    addRel('Transition', hs, s2, { l: 'visszatér' });

    addDiag('state', 'Állapotgép (Rendelés)', [
        [cs, 20, 100, 320, 360], [s0, 45, 212], [s1, 100, 200],
        [s2, 100, 340], [hs, 270, 215], [s3, 430, 340], [s4, 490, 460]
    ]);

    return project;
}