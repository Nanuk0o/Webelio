/**
 * Akadálykerülő ortogonális élvezetés és ki/bemeneti oldal-választás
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

function getPortStub(pt, side, dist = 16) {
    if (side === 'R') return [pt[0] + dist, pt[1]];
    if (side === 'L') return [pt[0] - dist, pt[1]];
    if (side === 'T') return [pt[0], pt[1] - dist];
    return [pt[0], pt[1] + dist];
}

function segmentHitsRect(p1, p2, r) {
    const minX = Math.min(p1[0], p2[0]), maxX = Math.max(p1[0], p2[0]);
    const minY = Math.min(p1[1], p2[1]), maxY = Math.max(p1[1], p2[1]);
    return !(maxX <= r.x1 || minX >= r.x2 || maxY <= r.y1 || minY >= r.y2);
}

function pathHitsAnyRect(pts, rects) {
    for (let i = 0; i < pts.length - 1; i++) {
        for (let j = 0; j < rects.length; j++) {
            if (segmentHitsRect(pts[i], pts[i + 1], rects[j])) return true;
        }
    }
    return false;
}

function pathOverlapPenalty(pts, usedSegments) {
    if (!usedSegments.length) return 0;
    let penalty = 0;
    for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i], p2 = pts[i + 1];
        const isH1 = Math.abs(p1[1] - p2[1]) < 0.5;
        const isV1 = Math.abs(p1[0] - p2[0]) < 0.5;
        for (let j = 0; j < usedSegments.length; j++) {
            const [q1, q2] = usedSegments[j];
            const isH2 = Math.abs(q1[1] - q2[1]) < 0.5;
            const isV2 = Math.abs(q1[0] - q2[0]) < 0.5;
            if (isH1 && isH2) {
                const dy = Math.abs(p1[1] - q1[1]);
                if (dy < 10) {
                    const a1 = Math.min(p1[0], p2[0]), a2 = Math.max(p1[0], p2[0]);
                    const b1 = Math.min(q1[0], q2[0]), b2 = Math.max(q1[0], q2[0]);
                    const overlap = Math.min(a2, b2) - Math.max(a1, b1);
                    if (overlap > 2) penalty += (10 - dy) * 200 + overlap * 15;
                }
            } else if (isV1 && isV2) {
                const dx = Math.abs(p1[0] - q1[0]);
                if (dx < 10) {
                    const a1 = Math.min(p1[1], p2[1]), a2 = Math.max(p1[1], p2[1]);
                    const b1 = Math.min(q1[1], q2[1]), b2 = Math.max(q1[1], q2[1]);
                    const overlap = Math.min(a2, b2) - Math.max(a1, b1);
                    if (overlap > 2) penalty += (10 - dx) * 200 + overlap * 15;
                }
            }
        }
    }
    return penalty;
}

// Összevonja a kollineáris pontokat és kiegyenesíti az apró (<= 14px) lépcsőket, ha az egyenes út akadálymentes
function simplifyOrthoPath(pts, rects = []) {
    const clean = [];
    for (const pt of pts) {
        if (!clean.length || Math.hypot(pt[0] - clean[clean.length - 1][0], pt[1] - clean[clean.length - 1][1]) > 0.5) {
            clean.push([pt[0], pt[1]]);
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

function pathLength(pts) {
    let len = 0;
    for (let i = 0; i < pts.length - 1; i++) {
        len += Math.abs(pts[i + 1][0] - pts[i][0]) + Math.abs(pts[i + 1][1] - pts[i][1]);
    }
    return len;
}

// Kiszámítja, mennyire egyenes / tiszta egy útvonal (erős büntetés a felesleges törésekre és apró lépcsőkre)
function pathShapePenalty(pts) {
    const turns = Math.max(0, pts.length - 2);
    let penalty = turns * 180;
    for (let i = 0; i < pts.length - 1; i++) {
        const segLen = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        // A belső rövid lépcsőszakaszokat (< 14px) különösen bünteti
        if (i > 0 && i < pts.length - 2 && segLen < 14) {
            penalty += (14 - segLen) * 40;
        }
    }
    return penalty;
}

// Közvetlen, lépcsőmentes (0, 1 vagy 2 töréspontos) ortogonális útvonalak generálása
function buildDirectOrthoCandidates(p, sideA, q, sideB, stubLen, laneOffset) {
    const dirA = sideA === 'R' ? [1, 0] : sideA === 'L' ? [-1, 0] : sideA === 'B' ? [0, 1] : [0, -1];
    const dirB = sideB === 'R' ? [1, 0] : sideB === 'L' ? [-1, 0] : sideB === 'B' ? [0, 1] : [0, -1];
    const sA = getPortStub(p, sideA, stubLen);
    const sB = getPortStub(q, sideB, stubLen);
    const candidates = [];

    // 0. Tiszta egyenes szakasz, ha a két port szinte pontosan egy vonalban van (< 3px eltérés) és szemben állnak
    if (dirA[0] !== 0 && dirB[0] === -dirA[0] && (q[0] - p[0]) * dirA[0] >= 4 && Math.abs(p[1] - q[1]) <= 3 && Math.abs(laneOffset) < 1) {
        const avgY = (p[1] + q[1]) / 2;
        candidates.push([[p[0], avgY], [q[0], avgY]]);
    }
    if (dirA[1] !== 0 && dirB[1] === -dirA[1] && (q[1] - p[1]) * dirA[1] >= 4 && Math.abs(p[0] - q[0]) <= 3 && Math.abs(laneOffset) < 1) {
        const avgX = (p[0] + q[0]) / 2;
        candidates.push([[avgX, p[1]], [avgX, q[1]]]);
    }

    // A) 1 töréspontos tiszta L-kanyar (merőleges oldalaknál)
    if (dirA[0] !== 0 && dirB[1] !== 0) {
        if ((q[0] - p[0]) * dirA[0] >= 6 && (q[1] - p[1]) * (-dirB[1]) >= 6) {
            candidates.push([p, [q[0], p[1]], q]);
        }
    } else if (dirA[1] !== 0 && dirB[0] !== 0) {
        if ((q[1] - p[1]) * dirA[1] >= 6 && (q[0] - p[0]) * (-dirB[0]) >= 6) {
            candidates.push([p, [p[0], q[1]], q]);
        }
    }

    // B) 2 töréspontos Z-kanyar szemben lévő oldalaknál (már kis távolságnál, akár 6px-nél is!)
    if (dirA[0] !== 0 && dirB[0] === -dirA[0] && (q[0] - p[0]) * dirA[0] >= 6) {
        const minX = Math.min(p[0], q[0]) + 3;
        const maxX = Math.max(p[0], q[0]) - 3;
        const midX = (p[0] + q[0]) / 2 + laneOffset;
        const clampedX = Math.max(minX, Math.min(maxX, midX));
        candidates.push([p, [clampedX, p[1]], [clampedX, q[1]], q]);
    }
    if (dirA[1] !== 0 && dirB[1] === -dirA[1] && (q[1] - p[1]) * dirA[1] >= 6) {
        const minY = Math.min(p[1], q[1]) + 3;
        const maxY = Math.max(p[1], q[1]) - 3;
        const midY = (p[1] + q[1]) / 2 + laneOffset;
        const clampedY = Math.max(minY, Math.min(maxY, midY));
        candidates.push([p, [p[0], clampedY], [q[0], clampedY], q]);
    }

    // C) 2 töréspontos U-kanyar azonos oldalaknál (pl. mindkettő jobbra vagy mindkettő lefelé)
    if (dirA[0] !== 0 && dirB[0] === dirA[0]) {
        const outerX = dirA[0] > 0
            ? Math.max(sA[0], sB[0]) + Math.abs(laneOffset)
            : Math.min(sA[0], sB[0]) - Math.abs(laneOffset);
        candidates.push([p, [outerX, p[1]], [outerX, q[1]], q]);
    }
    if (dirA[1] !== 0 && dirB[1] === dirA[1]) {
        const outerY = dirA[1] > 0
            ? Math.max(sA[1], sB[1]) + Math.abs(laneOffset)
            : Math.min(sA[1], sB[1]) - Math.abs(laneOffset);
        candidates.push([p, [p[0], outerY], [q[0], outerY], q]);
    }

    // D) Csonkos kerülő, ha visszafelé kell fordulni (pl. R -> L, de q balrább van mint p)
    if (dirA[0] !== 0 && dirB[0] !== 0) {
        const midY = (p[1] + q[1]) / 2 + laneOffset;
        candidates.push([p, sA, [sA[0], midY], [sB[0], midY], sB, q]);
    } else if (dirA[1] !== 0 && dirB[1] !== 0) {
        const midX = (p[0] + q[0]) / 2 + laneOffset;
        candidates.push([p, sA, [midX, sA[1]], [midX, sB[1]], sB, q]);
    } else if (dirA[0] !== 0 && dirB[1] !== 0) {
        candidates.push([p, sA, [sA[0], sB[1]], sB, q]);
    } else if (dirA[1] !== 0 && dirB[0] !== 0) {
        candidates.push([p, sA, [sB[0], sA[1]], sB, q]);
    }

    return candidates.map(c => simplifyOrthoPath(c));
}

// A* útvonalkereső a láthatósági rácson, ha a közvetlen útvonal akadályba ütközik
function findAStarBypassPath(p, sideA, q, sideB, rects, usedSegments, laneOffset) {
    const stubLen = 16;
    const sA = getPortStub(p, sideA, stubLen);
    const sB = getPortStub(q, sideB, stubLen);

    // Kivezető és bevezető irányok, hogy ne forduljon vissza közvetlenül a csonknál
    const dirA = sideA === 'R' ? [1, 0] : sideA === 'L' ? [-1, 0] : sideA === 'B' ? [0, 1] : [0, -1];
    const inDirB = sideB === 'R' ? [-1, 0] : sideB === 'L' ? [1, 0] : sideB === 'B' ? [0, -1] : [0, 1];

    const pad = 220;
    const minBx = Math.min(sA[0], sB[0]) - pad;
    const maxBx = Math.max(sA[0], sB[0]) + pad;
    const minBy = Math.min(sA[1], sB[1]) - pad;
    const maxBy = Math.max(sA[1], sB[1]) + pad;

    const xsSet = new Set([sA[0], sB[0], (sA[0] + sB[0]) / 2 + laneOffset]);
    const ysSet = new Set([sA[1], sB[1], (sA[1] + sB[1]) / 2 + laneOffset]);

    rects.forEach(r => {
        if (r.x2 < minBx || r.x1 > maxBx || r.y2 < minBy || r.y1 > maxBy) return;
        xsSet.add(r.x1 - 4);
        xsSet.add(r.x2 + 4);
        ysSet.add(r.y1 - 4);
        ysSet.add(r.y2 + 4);
    });

    const xs = [...xsSet].sort((a, b) => a - b);
    const ys = [...ysSet].sort((a, b) => a - b);
    const nx = xs.length, ny = ys.length;
    const total = nx * ny;
    const si = xs.indexOf(sA[0]), sj = ys.indexOf(sA[1]);
    const ei = xs.indexOf(sB[0]), ej = ys.indexOf(sB[1]);
    if (si < 0 || sj < 0 || ei < 0 || ej < 0) return null;

    const startK = si * ny + sj;
    const endK = ei * ny + ej;
    const dist = new Float64Array(total).fill(Infinity);
    const parent = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    dist[startK] = 0;

    // Egyszerű prioritási sor (A* open lista)
    const open = [[Math.abs(sA[0] - sB[0]) + Math.abs(sA[1] - sB[1]), startK]];

    let steps = 0;
    while (open.length > 0 && steps++ < 5000) {
        let bestIdx = 0;
        for (let k = 1; k < open.length; k++) {
            if (open[k][0] < open[bestIdx][0]) bestIdx = k;
        }
        const [, curr] = open[bestIdx];
        open[bestIdx] = open[open.length - 1];
        open.pop();

        if (curr === endK) {
            const raw = [];
            let k = endK;
            while (k !== -1) {
                raw.unshift([xs[(k / ny) | 0], ys[k % ny]]);
                k = parent[k];
            }
            const full = simplifyOrthoPath([p, ...raw, q]);
            if (!pathHitsAnyRect(full, rects)) return full;
            return null;
        }
        if (closed[curr]) continue;
        closed[curr] = 1;

        const ci = (curr / ny) | 0, cj = curr % ny;
        const p1 = [xs[ci], ys[cj]];
        const prevK = parent[curr];
        const prevPt = prevK !== -1 ? [xs[(prevK / ny) | 0], ys[prevK % ny]] : p;
        const prevDx = Math.sign(p1[0] - prevPt[0]);
        const prevDy = Math.sign(p1[1] - prevPt[1]);

        const neighbors = [];
        if (ci > 0) neighbors.push([ci - 1, cj]);
        if (ci + 1 < nx) neighbors.push([ci + 1, cj]);
        if (cj > 0) neighbors.push([ci, cj - 1]);
        if (cj + 1 < ny) neighbors.push([ci, cj + 1]);

        for (const [ni, nj] of neighbors) {
            const nk = ni * ny + nj;
            if (closed[nk]) continue;
            const p2 = [xs[ni], ys[nj]];

            if (pathHitsAnyRect([p1, p2], rects)) continue;

            const stepDx = Math.sign(p2[0] - p1[0]);
            const stepDy = Math.sign(p2[1] - p1[1]);

            // Tilos 180 fokban visszafordulni!
            if (stepDx === -prevDx && stepDy === -prevDy) continue;

            let turnCost = (stepDx !== prevDx || stepDy !== prevDy) ? 160 : 0;
            if (curr === startK && stepDx === -dirA[0] && stepDy === -dirA[1]) continue;
            if (nk === endK && stepDx === -inDirB[0] && stepDy === -inDirB[1]) continue;

            const overlapCost = usedSegments.length ? pathOverlapPenalty([p1, p2], usedSegments) : 0;
            const segLen = Math.abs(p2[0] - p1[0]) + Math.abs(p2[1] - p1[1]);
            const g = dist[curr] + segLen + turnCost + overlapCost;
            if (g < dist[nk]) {
                dist[nk] = g;
                parent[nk] = curr;
                const h = Math.abs(p2[0] - sB[0]) + Math.abs(p2[1] - sB[1]);
                open.push([g + h, nk]);
            }
        }
    }
    return null;
}

// Akadálykerülő útvonalválasztás: először a lépcsőmentes közvetlen utakat nézi, akadály esetén A*-gal kerül
function routeAroundObstacles(p, sideA, q, sideB, obstacles, usedSegments, laneOffset) {
    const margin = 12;
    // A belső ütközésvizsgálathoz használt téglalapok; p és q a saját dobozuk szélén ülnek,
    // ezért a saját dobozokból kilépő/belépő szakaszokat külön ellenőrizzük
    const rects = obstacles.map(r => ({
        x1: r.x - margin,
        y1: r.y - margin,
        x2: r.x + r.w + margin,
        y2: r.y + r.h + margin,
        isEndpoint: Boolean(r.isEndpoint)
    }));

    const otherRects = rects.filter(r => !r.isEndpoint);
    const endpointRects = rects.filter(r => r.isEndpoint);

    const isValidPath = pts => {
        if (!pts || pts.length < 2) return false;
        // Más dobozokba egyetlen szakasz sem ütközhet bele
        if (pathHitsAnyRect(pts, otherRects)) return false;
        // A saját végponti dobozok belső szakaszain sem haladhat át (csak az első/utolsó szakasz érintheti a portot)
        for (let i = 0; i < pts.length - 1; i++) {
            for (const er of endpointRects) {
                if (i > 0 && i < pts.length - 2 && segmentHitsRect(pts[i], pts[i + 1], er)) return false;
            }
        }
        return true;
    };

    const directCandidates = buildDirectOrthoCandidates(p, sideA, q, sideB, 16, laneOffset);

    let bestPath = null;
    let bestScore = Infinity;

    directCandidates.forEach(pts => {
        if (!isValidPath(pts)) return;
        const score = pathLength(pts) + pathShapePenalty(pts) + pathOverlapPenalty(pts, usedSegments);
        if (score < bestScore) {
            bestScore = score;
            bestPath = pts;
        }
    });

    if (bestPath) return bestPath;

    // Ha a közvetlen utak akadályba ütköztek, A* útvonalkeresővel kerüljük ki az akadályokat
    const aStarPath = findAStarBypassPath(p, sideA, q, sideB, otherRects, usedSegments, laneOffset);
    if (aStarPath && isValidPath(aStarPath)) {
        return aStarPath;
    }

    // Végső tartalék
    return directCandidates[0] || [p, q];
}

// Histerézissel ellátott oldalválasztás: kis mozgatásoknál nem ugrál, de természetes irányból köt be
function chooseStableSides(a, b, prevSideA, prevSideB) {
    const [ax, ay, aw, ah] = getNodeCenter(a);
    const [bx, by, bw, bh] = getNodeCenter(b);
    const dx = bx - ax;
    const dy = by - ay;
    const gapX = Math.abs(dx) - (aw + bw) / 2;
    const gapY = Math.abs(dy) - (ah + bh) / 2;

    // 18px hiszterézis: csak az átlós határ tényleges átlépésekor vált főtengelyt
    let preferHorizontal;
    if (prevSideA === 'L' || prevSideA === 'R') {
        preferHorizontal = gapX >= gapY - 18;
    } else if (prevSideA === 'T' || prevSideA === 'B') {
        preferHorizontal = gapX > gapY + 18;
    } else {
        preferHorizontal = gapX >= gapY;
    }

    const outH = dx >= 0 ? 'R' : 'L';
    const inH = dx >= 0 ? 'L' : 'R';
    const outV = dy >= 0 ? 'B' : 'T';
    const inV = dy >= 0 ? 'T' : 'B';

    if (preferHorizontal) {
        return {
            prefA: [outH, outV, dy >= 0 ? 'T' : 'B', inH],
            prefB: [inH, inV, outV, outH]
        };
    } else {
        return {
            prefA: [outV, outH, inH, inV],
            prefB: [inV, inH, outH, outV]
        };
    }
}

const lastChosenSides = new Map();

function computeOrthogonalRoutes(diagram) {
    const routesList = [], sideGroups = {}, nodePairs = {};
    const allSides = ['R', 'L', 'B', 'T'];

    const diamondUsage = {};
    const reserveDiamondSlot = (node, preferredSides, prevSide) => {
        const elType = AppState.project.els[node.ref]?.t;
        if (!DIAMOND_TYPES.has(elType)) return null;
        const usage = (diamondUsage[node.id] = diamondUsage[node.id] || { R: 0, L: 0, T: 0, B: 0 });
        const ordered = prevSide && preferredSides.slice(0, 2).includes(prevSide)
            ? [prevSide, ...preferredSides, ...allSides]
            : [...preferredSides, ...allSides];
        const candidates = [...new Set(ordered)];
        const chosen = candidates.find(s => usage[s] === 0) || candidates[0];
        usage[chosen]++;
        return chosen;
    };

    const pickSideForNode = (node, preferredSides, manualSide, prevSide) => {
        const elType = AppState.project.els[node.ref]?.t;
        const allowed = getAllowedSidesForNode(node);

        if (DIAMOND_TYPES.has(elType)) {
            const prefs = (manualSide && allowed.includes(manualSide))
                ? [manualSide, ...preferredSides.filter(s => allowed.includes(s))]
                : preferredSides.filter(s => allowed.includes(s));
            return reserveDiamondSlot(node, prefs, prevSide);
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

        const prev = lastChosenSides.get(rel.id) || {};
        const { prefA, prefB } = chooseStableSides(a, b, prev.sa, prev.sb);
        const sideA = pickSideForNode(a, prefA, rel.sa, prev.sa);
        const sideB = pickSideForNode(b, prefB, rel.sb, prev.sb);
        lastChosenSides.set(rel.id, { sa: sideA, sb: sideB });

        const pairKey = [a.id, b.id].sort().join(':');
        const pairList = (nodePairs[pairKey] = nodePairs[pairKey] || []);
        const item = { id: rel.id, rel, a, b, sideA, sideB, idx: pairList.length, pairList };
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

    routesList.forEach(item => {
        const p = item.pa, q = item.pb;

        if (item.rel.t === 'Include' || item.rel.t === 'Extend') {
            result[item.id] = [p, q];
            return;
        }

        const [aw, ah] = getNodeDimensions(item.a);
        const [bw, bh] = getNodeDimensions(item.b);
        const rectA = { x: item.a.x, y: item.a.y, w: aw, h: ah, isEndpoint: true };
        const rectB = { x: item.b.x, y: item.b.y, w: bw, h: bh, isEndpoint: true };

        const allObstacles = [
            ...solidNodes.filter(o => o.id !== item.a.id && o.id !== item.b.id),
            rectA,
            rectB
        ];

        const pairOffset = (item.idx - (item.pairList.length - 1) / 2) * 18;
        const finalPts = routeAroundObstacles(p, item.sideA, q, item.sideB, allObstacles, usedSegments, pairOffset);

        result[item.id] = finalPts;

        for (let i = 0; i < finalPts.length - 1; i++) {
            usedSegments.push([finalPts[i], finalPts[i + 1]]);
        }
    });
    return result;
}
