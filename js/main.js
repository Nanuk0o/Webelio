/**
 * Alkalmazás indítása és rétegek összekötése
 */

AppState.onChange = refreshUI;

// Korábbi automatikusan mentett projekt visszatöltése, vagy új projekt indítása
if (!loadSavedProjectState()) {
    initProject('Új projekt');
}

// Véletlen lapbezárás vagy navigáció előtti figyelmeztetés, ha van mentett munka
window.addEventListener('beforeunload', ev => {
    if (hasProjectContent()) {
        ev.preventDefault();
        ev.returnValue = '';
    }
});
