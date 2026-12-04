// Grids are created once at module scope (per the /lite docs).
import {
  columnAutosizeFeature,
  columnMenuFeature,
  createSpreadsheetGrid,
  filteringFeature,
  serverSideFeature,
  standardFeatures,
  toolPanelFeature,
} from '@ishibashi0112/spreadsheet-grid/lite'

// standardFeatures = filtering / columnMenu / toolPanel / columnAutosize / export
export const OrdersGrid = createSpreadsheetGrid({ features: { ...standardFeatures, serverSide: serverSideFeature } })

// The same grid without exportFeature (to see what the read tools do without it)
export const OrdersGridNoExport = createSpreadsheetGrid({
  features: {
    filtering: filteringFeature,
    columnMenu: columnMenuFeature,
    toolPanel: toolPanelFeature,
    columnAutosize: columnAutosizeFeature,
    serverSide: serverSideFeature,
  },
})
