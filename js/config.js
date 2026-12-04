/**
 * Konfiguráció: elemtípusok, diagramtípusok, méretek, kapcsolatstílusok
 */

// magyar megnevezések
const L = {
    Class: 'Osztály', Interface: 'Interfész', Enum: 'Felsorolás', Note: 'Jegyzet',
    Actor: 'Szereplő', UseCase: 'Használati eset', System: 'Rendszerhatár',
    Lifeline: 'Életvonal', Fragment: 'Kombinált töredék (alt, loop…)',
    Initial: 'Kezdőpont', Action: 'Tevékenység', Decision: 'Elágazás/Merge', Fork: 'Fork/Join',
    Final: 'Végpont', FlowFinal: 'Ág vége', Object: 'Objektum', Swimlane: 'Úszósáv (szereplő)',
    State: 'Állapot', CState: 'Összetett állapot', Choice: 'Choice',
    HistoryS: 'Sekély előzmény (H)', HistoryD: 'Mély előzmény (H*)',
    Association: 'Asszociáció', Aggregation: 'Aggregáció', Composition: 'Kompozíció',
    Generalization: 'Öröklődés', Realization: 'Megvalósítás', Dependency: 'Függőség',
    Include: 'Include', Extend: 'Extend', Sync: 'Szinkron hívás', Async: 'Aszinkron hívás',
    Reply: 'Válasz', Create: 'Create', Self: 'Önhívás', Flow: 'Vezérlés', Transition: 'Átmenet'
};

// diagramtípusonként engedélyezett csomópont- (n) és kapcsolattípusok (r)
const DT = {
    class: { n: ['Class', 'Interface', 'Enum', 'Note'], r: ['Association', 'Aggregation', 'Composition', 'Generalization', 'Realization', 'Dependency'] },
    usecase: { n: ['Actor', 'UseCase', 'System'], r: ['Association', 'Include', 'Extend', 'Generalization'] },
    sequence: { n: ['Lifeline', 'Actor', 'Fragment'], r: ['Sync', 'Async', 'Reply', 'Create', 'Self'] },
    activity: { n: ['Swimlane', 'Initial', 'Action', 'Decision', 'Fork', 'Final', 'FlowFinal', 'Object'], r: ['Flow'] },
    state: { n: ['Initial', 'State', 'CState', 'Choice', 'Fork', 'HistoryS', 'HistoryD', 'Final'], r: ['Transition'] }
};

// alapméretek [szélesség, magasság]
const SZ = {
    Initial: [24, 24], Final: [30, 30], FlowFinal: [30, 30], Decision: [44, 44], Choice: [40, 40],
    Fork: [120, 8], Action: [130, 44], State: [150, 64], Object: [100, 40], Actor: [50, 84],
    UseCase: [140, 58], System: [400, 320], Lifeline: [120, 34], Note: [130, 60],
    Class: [170, 0], Interface: [170, 0], Enum: [170, 0],
    Fragment: [320, 160], Swimlane: [640, 150], CState: [320, 200], HistoryS: [30, 30], HistoryD: [30, 30]
};

// névtelen típusok (nem kap audit-figyelmeztetést)
const NN = new Set(['Initial', 'Final', 'FlowFinal', 'Fork', 'Choice', 'Decision', 'Fragment', 'HistoryS', 'HistoryD']);

// osztályszerű típusok (3 rekeszes doboz)
const CL = new Set(['Class', 'Interface', 'Enum']);

// átméretezhető típusok (jobb alsó sarokban fogantyú)
const RS = new Set(['System', 'Fragment', 'Swimlane', 'CState']);

// konténerek: a rajtuk belüli elemek velük együtt mozognak / alájuk rajzolódnak
const CT = new Set(['System', 'Swimlane', 'CState']);
const CTS = new Set(['System', 'Swimlane', 'CState', 'Fragment']);

// nem téglalap alakú csomópontok: a nyilak csak az oldal közepére érkezhetnek
const NS = new Set(['Initial', 'Final', 'FlowFinal', 'Decision', 'Choice', 'UseCase', 'Actor', 'HistoryS', 'HistoryD']);

// kapcsolatok stílusa: e/s = nyílhegy a cél/forrás végén, d = szaggatott, st = sztereotípia
const ES = {
    Association: { e: 'open' }, Aggregation: { s: 'dia', e: 'open' }, Composition: { s: 'diaf', e: 'open' },
    Generalization: { e: 'tri' }, Realization: { e: 'tri', d: 1 }, Dependency: { e: 'open', d: 1 },
    Include: { e: 'open', d: 1, st: 'include' }, Extend: { e: 'open', d: 1, st: 'extend' },
    Sync: { e: 'trif' }, Async: { e: 'open' }, Reply: { e: 'open', d: 1 }, Create: { e: 'open', d: 1, st: 'create' }, Self: { e: 'trif' },
    Flow: { e: 'open' }, Transition: { e: 'open' }
};
