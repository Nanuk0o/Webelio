/**
 * Szekvenciadiagram elrendezési motor: aktivációs sávok mélysége és X-határai
 */

function buildSequenceState(diagram) {
    const msgs = diagram.edges
        .map(x => AppState.project.rels[x.ref])
        .filter(Boolean)
        .sort((a, b) => (a.y || 130) - (b.y || 130));

    const bars = [];
    const claimedReplies = new Set();

    const manualActs = diagram.nodes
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

    msgs.forEach((msg, idx) => {
        const y = msg.y || 130;
        if (msg.t === 'Reply' || msg.t === 'Create') return;

        const targetNode = findNode(msg.b);
        if (!targetNode) return;
        const cx = targetNode.x + targetNode.w / 2;

        if (msg.a === msg.b) {
            const activeCount = [
                ...bars.filter(b => b.nodeRef === msg.b && b.startY <= y + 22 && y + 22 <= b.endY),
                ...manualActs.filter(m => m.nodeRef === msg.b && m.startY <= y + 22 && y + 22 <= m.endY)
            ].length;
            const depth = Math.max(1, activeCount);
            const reply = msgs.slice(idx + 1).find(q => !claimedReplies.has(q.id) && q.t === 'Reply' && q.a === msg.b && q.b === msg.a);
            if (reply) claimedReplies.add(reply.id);

            const defaultEnd = reply ? Math.max(y + 34, reply.y || 130) : y + 46;
            const endY = Math.max(y + 34, typeof msg.actEnd === 'number' ? msg.actEnd : defaultEnd);
            if (reply && (reply.y || 130) !== endY) {
                reply.y = endY;
            }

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
            return;
        }

        const reply = msgs.slice(idx + 1).find(q => !claimedReplies.has(q.id) && q.t === 'Reply' && q.a === msg.b && q.b === msg.a);
        if (reply) claimedReplies.add(reply.id);

        const defaultEnd = reply ? (reply.y || 130) : y + 40;
        const endY = Math.max(y + 12, typeof msg.actEnd === 'number' ? msg.actEnd : defaultEnd);
        if (reply && (reply.y || 130) !== endY) {
            reply.y = endY;
        }

        bars.push({
            nodeRef: msg.b,
            x: cx - 5,
            startY: y,
            endY,
            msgId: msg.id,
            replyId: reply ? reply.id : null,
            isSelf: false,
            depth: 0
        });
    });

    const getActiveXBounds = (nodeRef, y, cx) => {
        const covering = [
            ...bars.filter(b => b.nodeRef === nodeRef && b.startY <= y && y <= b.endY),
            ...manualActs.filter(m => m.nodeRef === nodeRef && m.startY <= y && y <= m.endY)
        ];
        if (!covering.length) return { left: cx, right: cx };
        return {
            left: Math.min(...covering.map(b => b.x)),
            right: Math.max(...covering.map(b => b.x + 10))
        };
    };

    const getOuterBar = (nodeRef, y, maxDepth) => {
        const covering = [
            ...bars.filter(b => b.nodeRef === nodeRef && b.depth < maxDepth && b.startY <= y && y <= b.endY),
            ...manualActs.filter(m => m.nodeRef === nodeRef && m.depth < maxDepth && m.startY <= y && y <= m.endY)
        ].sort((p, q) => q.depth - p.depth);
        return covering[0] || null;
    };

    return { bars, getActiveXBounds, getOuterBar };
}

function renderActivationBars(seqState, isExport = false) {
    let svg = '';
    const sorted = [...seqState.bars].sort((a, b) => a.depth - b.depth);
    sorted.forEach(b => {
        const isSel = b.msgId && AppState.selectedId === b.msgId;
        const strokeAttr = isSel ? 'fill="var(--nd)" stroke="var(--ac)" stroke-width="2.2"' : SHAPE_ATTR;
        svg += `<rect x="${b.x}" y="${b.startY}" width="10" height="${b.endY - b.startY}" ${strokeAttr}/>`;
        if (!isExport && b.msgId) {
            svg += `<rect data-act-rz="${b.msgId}" ${b.replyId ? `data-act-reply="${b.replyId}"` : ''} x="${b.x - 2}" y="${b.endY - 5}" width="14" height="8" fill="var(--ac)" opacity="${isSel ? '0.9' : '0.35'}" rx="2" style="cursor:ns-resize"/>`;
        }
    });
    return svg;
}
