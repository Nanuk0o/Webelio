/**
 * Alkalmazás indítása és rétegek összekötése
 */

AppState.onChange = refreshUI;
AppState.project = createSampleProject();
AppState.currentDiagramId = AppState.project.ds[0].id;

refreshUI(true);