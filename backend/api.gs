function getDocs(params) {
  const search = (params.search || "").toLowerCase();
  const jenis = params.jenis || "";
  const startDate = params.startDate || "";
  const endDate = params.endDate || "";
  const tags = params.tags || "";
  
  const page = parseInt(params.page || 1, 10);
  const pageSize = parseInt(params.pageSize || 25, 10);
  
  let rows = getAllRows().filter(r => r.isDeleted !== 'TRUE');
  
  // Filtering
  rows = rows.filter(r => {
    // Search
    if (search) {
      const matchSearch = 
        String(r.nomorSurat).toLowerCase().includes(search) ||
        String(r.perihal).toLowerCase().includes(search) ||
        String(r.tujuan).toLowerCase().includes(search) ||
        String(r.fileName).toLowerCase().includes(search) ||
        String(r.tags).toLowerCase().includes(search);
        
      if (!matchSearch) return false;
    }
    
    // Jenis
    if (jenis && String(r.jenisDokumen) !== jenis) return false;
    
    // Date Range
    if (startDate && r.tanggalSurat) {
      if (new Date(r.tanggalSurat) < new Date(startDate)) return false;
    }
    if (endDate && r.tanggalSurat) {
      if (new Date(r.tanggalSurat) > new Date(endDate)) return false;
    }
    
    // Tags
    if (tags) {
      const tagList = tags.split(',').map(t => t.trim().toLowerCase());
      const rowTags = String(r.tags).toLowerCase();
      const hasTag = tagList.some(t => rowTags.includes(t));
      if (!hasTag) return false;
    }
    
    return true;
  });
  
  // Sorting (uploadedAt desc default)
  rows.sort((a, b) => {
    const sortField = params.sort || 'uploadedAt';
    const sortOrder = params.order || 'desc';
    
    let valA = a[sortField] || "";
    let valB = b[sortField] || "";
    
    if (sortField === 'uploadedAt' || sortField === 'tanggalSurat') {
      valA = new Date(valA).getTime() || 0;
      valB = new Date(valB).getTime() || 0;
    }
    
    if (valA < valB) return sortOrder === 'desc' ? 1 : -1;
    if (valA > valB) return sortOrder === 'desc' ? -1 : 1;
    return 0;
  });
  
  const total = rows.length;
  
  // Pagination
  const startIndex = (page - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedRows = rows.slice(startIndex, endIndex);
  
  // Strip internal _rowIndex before sending to client
  const items = paginatedRows.map(r => {
    const { _rowIndex, ...cleanRow } = r;
    return cleanRow;
  });
  
  return { items, total, page, pageSize };
}

function updateDocument(id, updateData) {
  if (!id) throw new Error("ID required");
  return updateRow(id, updateData);
}

function deleteDocument(id) {
  if (!id) throw new Error("ID required");
  return softDeleteRow(id);
}
