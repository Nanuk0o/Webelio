/**
 * Alkalmazás indítása és rétegek összekötése (Composition Root)
 */

AppState.onChange = refreshUI;
AppState.onBeforeMutate = flushPendingPropEdit;

if (!loadSavedProjectState()) {
    initProject('Új projekt');
}

window.addEventListener('beforeunload', ev => {
    if (hasProjectContent()) {
        ev.preventDefault();
        ev.returnValue = '';
    }
});
