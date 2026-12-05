/**
 * Szekvenciadiagram elrendezési motor: aktivációs sávok mélysége, X-határai és megjelenítése
 */

function collectManualActivations(diagram) {
    return diagram.nodes
        .filter(n => AppState.project.els[n.ref]?.t === 'Activation')
        .map(n => ({
            nodeRef: AppState.project.els[n.ref].host,
            x: n.x,
            startY: n.y,
            endY: n.y + n.h,
            isManual: true,
            depth: 0
        }))
        .filter(m => m.nodeRef);
}

function findMatchingReply(msgs, startIndex, callerRef, calleeRef, claimedReplies) {
    for (let i = startIndex; i < msgs.length; i++) {
        const candidate = msgs[i];
        if (!claimedReplies.has(candidate.id) && candidate.t === 'Reply' && candidate.a === calleeRef && candidate.b === callerRef) {
            return candidate;
        }
    }
    return null;
}

function buildSequenceState(diagram) {
    const msgs = diagram.edges
        .map(x => AppState.project.rels[x.ref])
        .filter(Boolean)
        .sort((a, b) => (a.y || 130) - (b.y || 130));

    const bars = [];
    const claimedReplies = new Set();
    const manualActs = collectManualActivations(diagram);

    const isCoveringAt = (items, nodeRef, y) =>
        items.filter(item => item.nodeRef === nodeRef && item.startY <= y && y <= item.endY);

    msgs.forEach((msg, idx) => {
        if (msg.t === 'Reply' || msg.t === 'Create') return;

        const targetNode = findNode(msg.b);
        if (!targetNode) return;

        const y = msg.y || 130;
        const [tw] = getNodeDimensions(targetNode);
        const cx = targetNode.x + tw / 2;
        const isSelf = msg.a === msg.b;

        const reply = findMatchingReply(msgs, idx + 1, msg.a, msg.b, claimedReplies);
        if (reply) claimedReplies.add(reply.id);

        if (isSelf) {
            const activeCount = isCoveringAt(bars, msg.b, y + 22).length + isCoveringAt(manualActs, msg.b, y + 22).length;
            const depth = Math.max(1, activeCount);
            const defaultEnd = reply ? Math.max(y + 34, reply.y || 130) : y + 46;
            const endY = Math.max(y + 34, typeof msg.actEnd === 'number' ? msg.actEnd : defaultEnd);
            if (reply && (reply.y || 130) !== endY) reply.y = endY;

            bars.push({
                nodeRef: msg.b,
                x: cx - 5 + depth * 5,
                startY: y + 22,
                endY,
                msgId: msg.id,
                replyId: reply ? reply.id : null,
                isSelf: true,
                depth
            });
        } else {
            // Ha már van aktív sáv a cél életvonalon ezen az Y-on, rekurzív/beágyazott aktivációként eltolva rajzoljuk
            const activeCount = isCoveringAt(bars, msg.b, y).length + isCoveringAt(manualActs, msg.b, y).length;
            const depth = activeCount;
            const defaultEnd = reply ? (reply.y || 130) : y + 40;
            const endY = Math.max(y + 12, typeof msg.actEnd === 'number' ? msg.actEnd : defaultEnd);
            if (reply && (reply.y || 130) !== endY) reply.y = endY;

            bars.push({
                nodeRef: msg.b,
                x: cx - 5 + depth * 5,
                startY: y,
                endY,
                msgId: msg.id,
                replyId: reply ? reply.id : null,
                isSelf: false,
                depth
            });
        }
    });

    const getActiveXBounds = (nodeRef, y, cx) => {
        const covering = [...isCoveringAt(bars, nodeRef, y), ...isCoveringAt(manualActs, nodeRef, y)];
        if (!covering.length) return { left: cx, right: cx };
        return {
            left: Math.min(...covering.map(b => b.x)),
            right: Math.max(...covering.map(b => b.x + 10))
        };
    };

    const getOuterBar = (nodeRef, y, maxDepth) => {
        const covering = [...isCoveringAt(bars, nodeRef, y), ...isCoveringAt(manualActs, nodeRef, y)]
            .filter(b => b.depth < maxDepth)
            .sort((p, q) => q.depth - p.depth);
        return covering[0] || null;
    };

    return { bars, getActiveXBounds, getOuterBar };
}

function renderActivationBars(seqState, isExport = false) {
    let svg = '';
    const sorted = [...seqState.bars].sort((a, b) => a.depth - b.depth);
    sorted.forEach(b => {
        const isSel = Boolean(b.msgId && isSelectedId(b.msgId));
        const strokeAttr = isSel ? 'fill="var(--nd)" stroke="var(--ac)" stroke-width="2.2"' : SHAPE_ATTR;
        svg += `<rect x="${b.x}" y="${b.startY}" width="10" height="${b.endY - b.startY}" ${strokeAttr}/>`;
        if (!isExport && b.msgId) {
            svg += `<rect data-act-rz="${b.msgId}" ${b.replyId ? `data-act-reply="${b.replyId}"` : ''} x="${b.x - 2}" y="${b.endY - 5}" width="14" height="8" fill="var(--ac)" opacity="${isSel ? '0.9' : '0.35'}" rx="2" style="cursor:ns-resize"/>`;
        }
    });
    return svg;
}
