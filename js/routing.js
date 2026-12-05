/**
 * Akadálykerülő ortogonális élvezetés és ki/bemeneti oldal-választás (A*)
 */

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

// Kattintott/húzott pont alapján meghatározza a csomópont legközelebbi engedélyezett oldalát
function getNearestNodeSide(node, px, py) {
    const [w, h] = getNodeDimensions(node);
    const allowed = getAllowedSidesForNode(node);
    const cx = node.x + w / 2;
    const cy = node.y + h / 2;

    const sideCenters = {
        R: [node.x + w, cy],
        L: [node.x, cy],
        T: [cx, node.y],
        B: [cx, node.y + h]
    };

    let bestSide = allowed[0];
    let bestDist = Infinity;
    for (const side of allowed) {
        const [sx, sy] = sideCenters[side];
        const d = Math.hypot(px - sx, py - sy);
        if (d < bestDist) {
            bestDist = d;
            bestSide = side;
        }
    }
    return bestSide;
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

// Ellenőrzi, hogy az él egyetlen szakasza sem metsz bele saját végponti elemeinek belső téglalapjába
function pathEntersEndpointInterior(pts, rectA, rectB) {
    for (let i = 0; i < pts.length - 1; i++) {
        // Az első szakasz a 'p'-ből indul (a pereméről), a többi szakasz nem érhet bele A belsejébe
        if (i > 0 && segmentHitsRect(pts[i], pts[i + 1], rectA)) return true;
        // Az utolsó szakasz a 'q'-ba érkezik (b peremére), a korábbi szakaszok nem érhetnek bele B belsejébe
        if (i < pts.length - 2 && segmentHitsRect(pts[i], pts[i + 1], rectB)) return true;
    }
    return false;
}

function findObstacleFreePath(start, end, obstacles, usedSegments, laneOffset = 0) {
    const margin = 16;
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
    xsSet.add(midX - 24);
    xsSet.add(midX + 24);
    ysSet.add(midY);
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

    // Rombusz csúcsok foglaltsága: minden csúcson összesen max 1 kapcsolat (akár be, akár ki)
    const diamondUsage = {};
    const reserveDiamondSlot = (node, preferredSides) => {
        const elType = AppState.project.els[node.ref]?.t;
        if (!DIAMOND_TYPES.has(elType)) return null;
        const usage = (diamondUsage[node.id] = diamondUsage[node.id] || { R: 0, L: 0, T: 0, B: 0 });
        const candidates = [...new Set([...preferredSides, ...allSides])];
        const chosen = candidates.find(s => usage[s] === 0) || candidates[0];
        usage[chosen]++;
        return chosen;
    };

    const pickSideForNode = (node, preferredSides, manualSide) => {
        const elType = AppState.project.els[node.ref]?.t;
        const allowed = getAllowedSidesForNode(node);

        if (DIAMOND_TYPES.has(elType)) {
            const prefs = (manualSide && allowed.includes(manualSide))
                ? [manualSide, ...preferredSides.filter(s => allowed.includes(s))]
                : preferredSides.filter(s => allowed.includes(s));
            return reserveDiamondSlot(node, prefs);
        }

        if (manualSide && allowed.includes(manualSide)) {
            return manualSide;
        }
        return preferredSides.find(s => allowed.includes(s)) || allowed[0];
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

        const sideA = pickSideForNode(a, prefA, rel.sa);
        const sideB = pickSideForNode(b, prefB, rel.sb);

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

        const [aw, ah] = getNodeDimensions(item.a);
        const [bw, bh] = getNodeDimensions(item.b);
        const rectA = { x: item.a.x, y: item.a.y, w: aw, h: ah, x1: item.a.x + 2, y1: item.a.y + 2, x2: item.a.x + aw - 2, y2: item.a.y + ah - 2 };
        const rectB = { x: item.b.x, y: item.b.y, w: bw, h: bh, x1: item.b.x + 2, y1: item.b.y + 2, x2: item.b.x + bw - 2, y2: item.b.y + bh - 2 };

        // A saját végpontokat is akadályként kezeljük, hogy a vonal ne fordulhasson vissza az elem belsejébe!
        const allObstacles = [
            ...solidNodes.filter(o => o.id !== item.a.id && o.id !== item.b.id),
            rectA,
            rectB
        ];

        const stubA = getPortStub(p, item.sideA, 22);
        const stubB = getPortStub(q, item.sideB, 22);
        const pairOffset = (item.idx - (item.pairList.length - 1) / 2) * 28;
        const spreadOffset = pairOffset + ((routeIdx % 5) - 2) * 14;

        let innerPath = findObstacleFreePath(stubA, stubB, allObstacles, usedSegments, spreadOffset);
        let finalPts = simplifyOrthoPath([p, ...innerPath, q]);

        // Biztonsági ellenőrzés: ha bármelyik szakasz mégis metszené az elem belsejét, nagyobb kivezető csonkkal újraszámoljuk
        if (pathEntersEndpointInterior(finalPts, rectA, rectB)) {
            const safeStubA = getPortStub(p, item.sideA, 34);
            const safeStubB = getPortStub(q, item.sideB, 34);
            innerPath = findObstacleFreePath(safeStubA, safeStubB, allObstacles, usedSegments, spreadOffset);
            finalPts = simplifyOrthoPath([p, ...innerPath, q]);
        }

        result[item.id] = finalPts;

        for (let i = 0; i < finalPts.length - 1; i++) {
            usedSegments.push([finalPts[i], finalPts[i + 1]]);
        }
    });
    return result;
}
