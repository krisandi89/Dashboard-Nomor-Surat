function getSpreadsheet() {
  const props = PropertiesService.getScriptProperties();
  const sheetId = props.getProperty('SHEET_ID');
  if (!sheetId) throw new Error("Server configuration error: SHEET_ID not set.");
  
  return SpreadsheetApp.openById(sheetId).getSheetByName('Data');
}

function getSheetHeaders() {
  const sheet = getSpreadsheet();
  if (!sheet) throw new Error("Sheet 'Data' not found.");
  
  const [headers] = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues();
  return headers;
}

function getAllRows() {
  const sheet = getSpreadsheet();
  if (!sheet) return [];
  
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  
  if (lastRow <= 1) return []; // Only headers
  
  const data = sheet.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();
  const headers = getSheetHeaders();
  
  return data.map((row, rowIndex) => {
    let obj = { _rowIndex: rowIndex + 2 }; // 1-based + 1 for header
    headers.forEach((h, i) => {
      const headerName = String(h).trim();
      if (headerName) {
        obj[headerName] = row[i];
      }
    });
    return obj;
  }).filter(row => {
    // Abaikan baris yang isinya kosong semua (abaikan '_rowIndex')
    const keys = Object.keys(row).filter(k => k !== '_rowIndex');
    return keys.some(k => String(row[k]).trim() !== '');
  });
}

function insertRow(rowData) {
  const sheet = getSpreadsheet();
  const headers = getSheetHeaders();
  
  const newRow = headers.map(h => rowData[h] !== undefined ? rowData[h] : "");
  sheet.appendRow(newRow);
  return true;
}

function updateRow(id, updateData) {
  const rows = getAllRows();
  const rowIndex = rows.findIndex(r => r.id === id && r.isDeleted !== 'TRUE');
  
  if (rowIndex === -1) throw new Error("Document not found");
  
  const row = rows[rowIndex];
  const sheet = getSpreadsheet();
  const headers = getSheetHeaders();
  
  // Merge data
  const merged = { ...row, ...updateData, updatedAt: new Date().toISOString() };
  
  const newRowValues = headers.map(h => merged[h] !== undefined ? merged[h] : "");
  sheet.getRange(row._rowIndex, 1, 1, headers.length).setValues([newRowValues]);
  
  return merged;
}

function softDeleteRow(id) {
  const rows = getAllRows();
  const rowIndex = rows.findIndex(r => r.id === id && r.isDeleted !== 'TRUE');
  
  if (rowIndex === -1) throw new Error("Document not found");
  
  const row = rows[rowIndex];
  const sheet = getSpreadsheet();
  const headers = getSheetHeaders();
  
  const colIndex = headers.indexOf('isDeleted') + 1;
  if (colIndex > 0) {
    sheet.getRange(row._rowIndex, colIndex).setValue('TRUE');
    
    // update updatedAt
    const updatedColIndex = headers.indexOf('updatedAt') + 1;
    if (updatedColIndex > 0) {
      sheet.getRange(row._rowIndex, updatedColIndex).setValue(new Date().toISOString());
    }
  }
  
  return { id: id, deleted: true };
}

// ==========================================
// RUN THIS ONCE TO SETUP YOUR GOOGLE SHEET
// ==========================================
function setupDatabase() {
  const sheet = getSpreadsheet();
  if (!sheet) {
    Logger.log("Error: Please set SHEET_ID in Script Properties first.");
    return;
  }
  
  // Array of correct headers
  const headers = [
    "id", "fileId", "fileName", "fileUrl", "folderId", 
    "nomorSurat", "perihal", "tujuan", "jenisDokumen", 
    "tanggalSurat", "tags", "catatan", "uploadedAt", 
    "updatedAt", "isDeleted"
  ];
  
  // Clear everything to avoid conflicts
  sheet.clear();
  
  // Set headers horizontally on Row 1
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  
  // Format Header nicely (bold, grey background)
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setFontWeight("bold");
  headerRange.setBackground("#f3f3f3");
  
  // Freeze the first row so it stays visible when scrolling
  sheet.setFrozenRows(1);
  
  Logger.log("✅ Database Setup Complete! You can now use the app.");
}
