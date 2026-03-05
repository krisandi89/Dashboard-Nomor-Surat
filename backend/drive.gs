function uploadDocument(body) {
  if (!body.fileName || !body.fileBase64 || !body.nomorSurat) {
    throw new Error("Missing required fields: fileName, fileBase64, or nomorSurat");
  }

  // 1. Upload to Drive
  const props = PropertiesService.getScriptProperties();
  const folderId = props.getProperty('FOLDER_ID');
  if (!folderId) throw new Error("Server configuration error: FOLDER_ID not set.");
  
  const folder = DriveApp.getFolderById(folderId);
  const blob = Utilities.newBlob(Utilities.base64Decode(body.fileBase64), body.mimeType, body.fileName);
  const file = folder.createFile(blob);
  
  // 2. Prepare Data Row
  const generateId = Utilities.getUuid();
  const now = new Date().toISOString();
  
  const rowData = {
    id: generateId,
    fileId: file.getId(),
    fileName: file.getName(),
    fileUrl: file.getUrl(),
    folderId: folderId,
    nomorSurat: body.nomorSurat,
    perihal: body.perihal || "",
    tujuan: body.tujuan || "",
    jenisDokumen: body.jenisDokumen || "",
    tanggalSurat: body.tanggalSurat || "",
    tags: body.tags || "",
    catatan: body.catatan || "",
    uploadedAt: now,
    updatedAt: now,
    isDeleted: "FALSE"
  };
  
  // 3. Save to Sheet
  insertRow(rowData);
  
  return rowData;
}
