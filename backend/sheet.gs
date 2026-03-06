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
// SETTINGS SHEET (Jenis Dokumen Management)
// ==========================================
function getSettingsSheet() {
  const props = PropertiesService.getScriptProperties();
  const sheetId = props.getProperty('SHEET_ID');
  if (!sheetId) throw new Error("Server configuration error: SHEET_ID not set.");
  
  const ss = SpreadsheetApp.openById(sheetId);
  let sheet = ss.getSheetByName('Settings');
  
  // Auto-create if not exists
  if (!sheet) {
    sheet = ss.insertSheet('Settings');
    sheet.getRange(1, 1, 1, 2).setValues([["category", "value"]]);
    sheet.getRange(1, 1, 1, 2).setFontWeight("bold").setBackground("#f3f3f3");
    sheet.setFrozenRows(1);
    
    // Insert defaults
    const defaults = ["Penawaran", "Kontrak", "Invoice", "Lainnya"];
    const rows = defaults.map(d => ["jenisDokumen", d]);
    sheet.getRange(2, 1, rows.length, 2).setValues(rows);
  }
  
  return sheet;
}

function getJenisDokumenList() {
  const sheet = getSettingsSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  
  const data = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  return data
    .filter(row => row[0] === 'jenisDokumen' && String(row[1]).trim() !== '')
    .map(row => String(row[1]).trim());
}

function addJenisDokumen(name) {
  if (!name || String(name).trim() === '') {
    throw new Error("Nama jenis dokumen tidak boleh kosong.");
  }
  
  const trimmed = String(name).trim();
  const existing = getJenisDokumenList();
  
  if (existing.map(e => e.toLowerCase()).includes(trimmed.toLowerCase())) {
    throw new Error("Jenis dokumen '" + trimmed + "' sudah ada.");
  }
  
  const sheet = getSettingsSheet();
  sheet.appendRow(["jenisDokumen", trimmed]);
  
  return { added: trimmed, list: getJenisDokumenList() };
}

function deleteJenisDokumen(name) {
  if (!name || String(name).trim() === '') {
    throw new Error("Nama jenis dokumen tidak boleh kosong.");
  }
  
  const trimmed = String(name).trim();
  const sheet = getSettingsSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) throw new Error("Jenis dokumen tidak ditemukan.");
  
  const data = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  
  // Find the row (search from bottom to top to avoid index shift)
  for (let i = data.length - 1; i >= 0; i--) {
    if (data[i][0] === 'jenisDokumen' && String(data[i][1]).trim().toLowerCase() === trimmed.toLowerCase()) {
      sheet.deleteRow(i + 2); // +2 because data starts at row 2
      return { deleted: trimmed, list: getJenisDokumenList() };
    }
  }
  
  throw new Error("Jenis dokumen '" + trimmed + "' tidak ditemukan.");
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
  
  // Also setup Settings sheet (auto-creates with defaults)
  getSettingsSheet();
  
  Logger.log("✅ Database Setup Complete! You can now use the app.");
}
