/**
 * Konfiguráció: elemtípusok, diagramtípusok, alapméretek, kapcsolatstílusok
 */

// Magyar megnevezések
const LABELS = {
    Class: 'Osztály', Interface: 'Interfész', Enum: 'Felsorolás', Note: 'Jegyzet',
    Actor: 'Szereplő', UseCase: 'Használati eset', System: 'Rendszerhatár',
    Lifeline: 'Életvonal', Activation: 'Aktivációs sáv', Fragment: 'Kombinált töredék (alt, loop…)',
    Initial: 'Kezdőpont', Action: 'Tevékenység', TimeEvent: 'Időzítő', Decision: 'Elágazás/Merge', Fork: 'Fork/Join',
    Final: 'Végpont', FlowFinal: 'Ág vége', Object: 'Objektum', Swimlane: 'Úszósáv (szereplő)',
    State: 'Állapot', CState: 'Összetett állapot', Choice: 'Elágazás/Merge',
    HistoryS: 'Sekély előzmény (H)', HistoryD: 'Mély előzmény (H*)',
    Association: 'Asszociáció', Aggregation: 'Aggregáció', Composition: 'Kompozíció',
    Generalization: 'Öröklődés', Realization: 'Megvalósítás', Dependency: 'Függőség',
    Include: 'Include', Extend: 'Extend', Sync: 'Szinkron hívás', Async: 'Aszinkron hívás',
    Reply: 'Válasz', Create: 'Create', Self: 'Önhívás',
    Flow: 'Vezérlés', ObjectFlow: 'Adatfolyam', Transition: 'Átmenet'
};

// Diagramtípusonként engedélyezett csomópont- (nodes) és kapcsolattípusok (relations)
const DIAGRAM_RULES = {
    class: {
        nodes: ['Class', 'Interface', 'Enum'],
        relations: ['Association', 'Aggregation', 'Composition', 'Generalization', 'Realization', 'Dependency']
    },
    usecase: {
        nodes: ['Actor', 'UseCase', 'System'],
        relations: ['Association', 'Include', 'Extend', 'Generalization']
    },
    sequence: {
        nodes: ['Lifeline', 'Actor', 'Activation', 'Fragment'],
        relations: ['Sync', 'Async', 'Reply', 'Create', 'Self']
    },
    activity: {
        nodes: ['Swimlane', 'Initial', 'Action', 'TimeEvent', 'Decision', 'Fork', 'Final', 'FlowFinal', 'Object'],
        relations: ['Flow', 'ObjectFlow']
    },
    state: {
        nodes: ['Initial', 'State', 'CState', 'Choice', 'Fork', 'HistoryS', 'HistoryD', 'Final'],
        relations: ['Transition']
    }
};

// Alapméretek [szélesség, magasság]
const DEFAULT_SIZES = {
    Initial: [24, 24], Final: [30, 30], FlowFinal: [30, 30], Decision: [44, 44], Choice: [40, 40],
    Fork: [120, 8], Action: [130, 44], TimeEvent: [36, 44], State: [150, 64], Object: [100, 40], Actor: [50, 84],
    UseCase: [140, 58], System: [400, 320], Lifeline: [120, 34], Activation: [10, 50], Note: [130, 60],
    Class: [170, 60], Interface: [170, 60], Enum: [170, 60],
    Fragment: [320, 160], Swimlane: [640, 150], CState: [320, 200], HistoryS: [30, 30], HistoryD: [30, 30]
};

// Kategóriák (halmazok a gyors lekérdezéshez)
const NAMELESS_TYPES = new Set(['Initial', 'Final', 'FlowFinal', 'Fork', 'Choice', 'Decision', 'Fragment', 'HistoryS', 'HistoryD', 'Activation']);
const CLASS_LIKE_TYPES = new Set(['Class', 'Interface', 'Enum']);
const FIXED_SIZE_TYPES = new Set(['Initial', 'Final', 'FlowFinal', 'HistoryS', 'HistoryD', 'Activation', 'TimeEvent', 'Fork', 'Decision', 'Choice']);
const CONTAINER_TYPES = new Set(['System', 'Swimlane', 'CState']);
const BACKGROUND_TYPES = new Set(['System', 'Swimlane', 'CState', 'Fragment']);
const DIAMOND_TYPES = new Set(['Decision', 'Choice']);
const CENTER_PORT_TYPES = new Set(['Initial', 'Final', 'FlowFinal', 'HistoryS', 'HistoryD', 'TimeEvent']);

// Kapcsolatok vizuális stílusa: end/start = nyílhegy, dashed = szaggatott, stereo = sztereotípia
const EDGE_STYLES = {
    Association: { end: 'open' },
    Aggregation: { start: 'dia', end: 'open' },
    Composition: { start: 'diaf', end: 'open' },
    Generalization: { end: 'tri' },
    Realization: { end: 'tri', dashed: true },
    Dependency: { end: 'open', dashed: true },
    Include: { end: 'open', dashed: true, stereo: 'include' },
    Extend: { end: 'open', dashed: true, stereo: 'extend' },
    Sync: { end: 'trif' },
    Async: { end: 'open' },
    Reply: { end: 'open', dashed: true },
    Create: { end: 'open', dashed: true, stereo: 'create' },
    Self: { end: 'trif' },
    Flow: { end: 'open' },
    ObjectFlow: { end: 'open' },
    Transition: { end: 'open' }
};
