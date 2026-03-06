// ----------------------------------------------------
// CONFIGURATION
// ----------------------------------------------------
const API_BASE_URL = "https://script.google.com/macros/s/AKfycbzJoOFSstfGx9WOJlZLVpc3LNnhDfjbbDooU2uNvjr0vqGGv7HNjri5pwXVXcmGw4hB0w/exec"; // <-- REPLACE WITH YOUR DEPLOYED GAS URL

// ----------------------------------------------------
// STATE
// ----------------------------------------------------
let state = {
  token: localStorage.getItem('auth_token') || null,
  viewMode: 'list', // 'list' or 'grid'
  allDocs: [],
  docs: [],
  page: 1,
  pageSize: 25,
  total: 0,
  sortField: 'uploadedAt',
  sortOrder: 'desc',
  jenisList: [],
  filters: {
    search: '',
    jenis: '',
    startDate: '',
    endDate: '',
    tags: ''
  }
};

// ----------------------------------------------------
// DOM ELEMENTS
// ----------------------------------------------------
const DOM = {
  // Views
  loginView: document.getElementById('loginView'),
  dashboardView: document.getElementById('dashboardView'),
  loadingOverlay: document.getElementById('loadingOverlay'),

  // Login
  loginForm: document.getElementById('loginForm'),
  passwordInput: document.getElementById('passwordInput'),
  loginError: document.getElementById('loginError'),
  logoutBtn: document.getElementById('logoutBtn'),

  // Dashboard
  searchInput: document.getElementById('searchInput'),
  filterJenis: document.getElementById('filterJenis'),
  filterStartDate: document.getElementById('filterStartDate'),
  filterEndDate: document.getElementById('filterEndDate'),
  filterTags: document.getElementById('filterTags'),
  applyFiltersBtn: document.getElementById('applyFiltersBtn'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  docsContainer: document.getElementById('docsContainer'),

  // View Toggles
  toggleListBtn: document.getElementById('toggleListBtn'),
  toggleGridBtn: document.getElementById('toggleGridBtn'),

  // Pagination
  prevPageBtn: document.getElementById('prevPageBtn'),
  nextPageBtn: document.getElementById('nextPageBtn'),
  pageIndicator: document.getElementById('pageIndicator'),

  // Modal
  documentModal: document.getElementById('documentModal'),
  modalTitle: document.getElementById('modalTitle'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  cancelModalBtn: document.getElementById('cancelModalBtn'),
  documentForm: document.getElementById('documentForm'),
  fileGroup: document.getElementById('fileGroup'),

  // Form Inputs
  docId: document.getElementById('docId'),
  fileInput: document.getElementById('fileInput'),
  nomorSurat: document.getElementById('nomorSurat'),
  perihal: document.getElementById('perihal'),
  tujuan: document.getElementById('tujuan'),
  jenisDokumen: document.getElementById('jenisDokumen'),
  tanggalSurat: document.getElementById('tanggalSurat'),
  tags: document.getElementById('tags'),
  catatan: document.getElementById('catatan'),

  // Buttons
  openUploadModalBtn: document.getElementById('openUploadModalBtn'),

  // Jenis Dokumen Modal
  manageJenisBtn: document.getElementById('manageJenisBtn'),
  jenisModal: document.getElementById('jenisModal'),
  closeJenisModalBtn: document.getElementById('closeJenisModalBtn'),
  newJenisInput: document.getElementById('newJenisInput'),
  addJenisBtn: document.getElementById('addJenisBtn'),
  jenisListEl: document.getElementById('jenisList')
};

// ----------------------------------------------------
// INITIALIZATION
// ----------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  feather.replace(); // Initialize icons
  checkAuth();
  attachEventListeners();
});

// ----------------------------------------------------
// AUTHENTICATION & ROUTING
// ----------------------------------------------------
function checkAuth() {
  if (state.token) {
    DOM.loginView.classList.add('hidden');
    DOM.dashboardView.classList.remove('hidden');
    fetchJenisDokumen().then(() => fetchDocs());
  } else {
    DOM.dashboardView.classList.add('hidden');
    DOM.loginView.classList.remove('hidden');
  }
}

DOM.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const password = DOM.passwordInput.value;
  if (!password) return;

  showLoading();
  DOM.loginError.innerText = '';

  try {
    const res = await apiRequest('?route=login', 'POST', { password });
    if (res.status === 200 && res.data.token) {
      state.token = res.data.token;
      localStorage.setItem('auth_token', state.token);
      DOM.passwordInput.value = '';
      checkAuth();
    } else {
      DOM.loginError.innerText = res.data.error || 'Login failed';
    }
  } catch (err) {
    DOM.loginError.innerText = 'Network error. Check console for details.';
    console.error(err);
  } finally {
    hideLoading();
  }
});

DOM.logoutBtn.addEventListener('click', async () => {
  if (confirm('Are you sure you want to logout?')) {
    showLoading();
    try {
      if (state.token) {
        await apiRequest('?route=logout', 'POST');
      }
    } catch (e) { } // ignore fail
    state.token = null;
    localStorage.removeItem('auth_token');
    checkAuth();
    hideLoading();
  }
});

// ----------------------------------------------------
// API HELPER
// ----------------------------------------------------
async function apiRequest(params = '', method = 'GET', body = null) {
  let url = API_BASE_URL + params;

  // Always include token if available
  if (state.token) {
    if (body) {
      body.token = state.token;
    } else {
      url += (url.includes('?') ? '&' : '?') + 'token=' + state.token;
    }
  }

  const options = {
    method,
    headers: {} // don't set Content-Type header to avoid strict CORS preflight issues with GAS depending on setup, but mostly fetch handles plain text payload better.
  };

  if (body && ['POST', 'PUT'].includes(method)) {
    options.body = JSON.stringify(body);
  }

  // Standard redirect 'follow'
  options.redirect = 'follow';

  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  return await response.json();
}

// ----------------------------------------------------
// DATA FETCHING & RENDERING
// ----------------------------------------------------
DOM.searchInput.addEventListener('input', (e) => {
  state.filters.search = e.target.value;
  state.page = 1;
  applyClientFilters();
});

DOM.applyFiltersBtn.addEventListener('click', () => {
  state.filters.jenis = DOM.filterJenis.value;
  state.filters.startDate = DOM.filterStartDate.value;
  state.filters.endDate = DOM.filterEndDate.value;
  state.filters.tags = DOM.filterTags.value;
  state.page = 1;
  applyClientFilters();
});

DOM.resetFiltersBtn.addEventListener('click', () => {
  DOM.filterJenis.value = '';
  DOM.filterStartDate.value = '';
  DOM.filterEndDate.value = '';
  DOM.filterTags.value = '';
  DOM.searchInput.value = '';
  state.filters = { search: '', jenis: '', startDate: '', endDate: '', tags: '' };
  state.page = 1;
  applyClientFilters();
});

async function fetchDocs() {
  showLoading();
  try {
    // Fetch all documents up to a reasonable high limit in one go (e.g. 5000 items)
    let q = `?route=docs&page=1&pageSize=5000`;

    const res = await apiRequest(q, 'GET');
    if (res.status === 200) {
      state.allDocs = res.data.items;
      applyClientFilters();
    } else if (res.status === 401) {
      handleUnauthorized();
    }
  } catch (err) {
    console.error('Fetch docs error:', err);
    alert('Failed to fetch documents. Check server URL and network.');
  } finally {
    hideLoading();
  }
}

function applyClientFilters() {
  const { search, jenis, startDate, endDate, tags } = state.filters;
  let filtered = state.allDocs;

  if (search) {
    const s = search.toLowerCase();
    filtered = filtered.filter(doc =>
      String(doc.nomorSurat || '').toLowerCase().includes(s) ||
      String(doc.perihal || '').toLowerCase().includes(s) ||
      String(doc.tujuan || '').toLowerCase().includes(s) ||
      String(doc.fileName || '').toLowerCase().includes(s) ||
      String(doc.tags || '').toLowerCase().includes(s)
    );
  }

  if (jenis) {
    filtered = filtered.filter(doc => String(doc.jenisDokumen) === jenis);
  }

  if (startDate) {
    filtered = filtered.filter(doc => new Date(doc.tanggalSurat) >= new Date(startDate));
  }

  if (endDate) {
    filtered = filtered.filter(doc => new Date(doc.tanggalSurat) <= new Date(endDate));
  }

  if (tags) {
    const tagList = tags.split(',').map(t => t.trim().toLowerCase());
    filtered = filtered.filter(doc => {
      const docTags = String(doc.tags || '').toLowerCase();
      return tagList.some(t => docTags.includes(t));
    });
  }

  // Sorting
  filtered.sort((a, b) => {
    let valA = a[state.sortField] || '';
    let valB = b[state.sortField] || '';

    // Date fields
    if (['uploadedAt', 'tanggalSurat'].includes(state.sortField)) {
      valA = new Date(valA).getTime() || 0;
      valB = new Date(valB).getTime() || 0;
    } else {
      valA = String(valA).toLowerCase();
      valB = String(valB).toLowerCase();
    }

    if (valA < valB) return state.sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return state.sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  state.total = filtered.length;

  // Pagination
  const start = (state.page - 1) * state.pageSize;
  const end = start + state.pageSize;
  state.docs = filtered.slice(start, end);

  renderDocs();
  updatePagination();
}

function renderDocs() {
  DOM.docsContainer.innerHTML = '';
  DOM.docsContainer.className = `docs-list ${state.viewMode}-view`;

  if (state.docs.length === 0) {
    DOM.docsContainer.innerHTML = `<div style="padding: 2rem; text-align: center; color: var(--text-muted); width: 100%;">No documents found.</div>`;
    return;
  }

  // Header for list view with sortable columns
  function sortIcon(field) {
    if (state.sortField !== field) return '<i data-feather="chevrons-up-down" class="sort-icon"></i>';
    return state.sortOrder === 'asc'
      ? '<i data-feather="chevron-up" class="sort-icon active"></i>'
      : '<i data-feather="chevron-down" class="sort-icon active"></i>';
  }

  const headerHtml = `
    <div class="doc-item header">
      <div class="col-main sortable" onclick="sortColumn('fileName')">Nama File ${sortIcon('fileName')}</div>
      <div class="col sortable" onclick="sortColumn('nomorSurat')">No. Surat ${sortIcon('nomorSurat')}</div>
      <div class="col sortable" onclick="sortColumn('perihal')">Perihal ${sortIcon('perihal')}</div>
      <div class="col sortable" onclick="sortColumn('tujuan')">Tujuan ${sortIcon('tujuan')}</div>
      <div class="col sortable" onclick="sortColumn('tanggalSurat')">Tanggal ${sortIcon('tanggalSurat')}</div>
      <div class="col sortable" onclick="sortColumn('jenisDokumen')">Jenis ${sortIcon('jenisDokumen')}</div>
      <div class="actions">Actions</div>
    </div>
  `;
  DOM.docsContainer.insertAdjacentHTML('beforeend', headerHtml);

  state.docs.forEach(doc => {
    // format tags
    const tagsHtml = doc.tags ? doc.tags.split(',').map(t => `<span class="tag-badge">${t.trim()}</span>`).join('') : '';
    const jenisClass = String(doc.jenisDokumen).toLowerCase();

    // date
    const tgl = doc.tanggalSurat ? new Date(doc.tanggalSurat).toLocaleDateString() : '-';

    // icon based on type (roughly)
    const ext = String(doc.fileName).split('.').pop().toLowerCase();
    let icon = 'file-text';
    if (['jpg', 'jpeg', 'png', 'gif'].includes(ext)) icon = 'image';
    if (ext === 'pdf') icon = 'file';
    if (['zip', 'rar'].includes(ext)) icon = 'archive';

    const html = `
      <div class="doc-item">
        <div class="col-main">
          <div class="doc-title"><i data-feather="${icon}"></i> ${doc.fileName || '-'}</div>
        </div>
        <div class="col"><strong>${doc.nomorSurat || '-'}</strong></div>
        <div class="col">${doc.perihal || '-'}</div>
        <div class="col">${doc.tujuan || '-'}</div>
        <div class="col">${tgl}</div>
        <div class="col">
          <span class="tag-badge ${jenisClass}">${doc.jenisDokumen || '-'}</span>
          ${tagsHtml}
        </div>
        <div class="actions">
          <a href="${doc.fileUrl || '#'}" target="_blank" class="btn-icon" title="View in Drive"><i data-feather="external-link"></i></a>
          <button class="btn-icon" title="Edit Metadata" onclick="openEditModal('${doc.id}')"><i data-feather="edit-2"></i></button>
          <button class="btn-icon" style="color:var(--danger)" title="Delete" onclick="deleteDocument('${doc.id}')"><i data-feather="trash-2"></i></button>
        </div>
      </div>
    `;
    DOM.docsContainer.insertAdjacentHTML('beforeend', html);
  });

  feather.replace(); // re-init icons
}

// ----------------------------------------------------
// PAGINATION & VIEWS
// ----------------------------------------------------
function updatePagination() {
  const totalPages = Math.ceil(state.total / state.pageSize) || 1;
  DOM.pageIndicator.innerText = `Page ${state.page} of ${totalPages} (${state.total} items)`;
  DOM.prevPageBtn.disabled = state.page <= 1;
  DOM.nextPageBtn.disabled = state.page >= totalPages;
}

DOM.prevPageBtn.addEventListener('click', () => {
  if (state.page > 1) {
    state.page--;
    applyClientFilters();
  }
});

DOM.nextPageBtn.addEventListener('click', () => {
  const totalPages = Math.ceil(state.total / state.pageSize);
  if (state.page < totalPages) {
    state.page++;
    applyClientFilters();
  }
});

DOM.toggleListBtn.addEventListener('click', () => {
  state.viewMode = 'list';
  DOM.toggleListBtn.classList.add('active');
  DOM.toggleGridBtn.classList.remove('active');
  renderDocs();
});

DOM.toggleGridBtn.addEventListener('click', () => {
  state.viewMode = 'grid';
  DOM.toggleGridBtn.classList.add('active');
  DOM.toggleListBtn.classList.remove('active');
  renderDocs();
});

// ----------------------------------------------------
// MODAL & ACTIONS
// ----------------------------------------------------
DOM.openUploadModalBtn.addEventListener('click', () => {
  DOM.documentForm.reset();
  DOM.docId.value = '';
  DOM.fileGroup.classList.remove('hidden');
  DOM.fileInput.required = true;
  DOM.modalTitle.innerText = 'Upload Document';
  DOM.documentModal.classList.remove('hidden');
});

DOM.closeModalBtn.addEventListener('click', () => DOM.documentModal.classList.add('hidden'));
DOM.cancelModalBtn.addEventListener('click', () => DOM.documentModal.classList.add('hidden'));

// Helper to open Edit Modal
window.openEditModal = function (id) {
  const doc = state.allDocs.find(d => d.id === id);
  if (!doc) return;

  DOM.documentForm.reset();
  DOM.docId.value = doc.id;

  // Hide file input because we are only editing metadata
  DOM.fileGroup.classList.add('hidden');
  DOM.fileInput.required = false;

  DOM.nomorSurat.value = doc.nomorSurat;
  DOM.perihal.value = doc.perihal;
  DOM.tujuan.value = doc.tujuan;
  DOM.jenisDokumen.value = doc.jenisDokumen;
  DOM.tanggalSurat.value = doc.tanggalSurat ? doc.tanggalSurat.substring(0, 10) : '';
  DOM.tags.value = doc.tags;
  DOM.catatan.value = doc.catatan;

  DOM.modalTitle.innerText = 'Edit Metadata - ' + doc.fileName;
  DOM.documentModal.classList.remove('hidden');
};

DOM.documentForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = DOM.docId.value;
  const isEdit = !!id;

  const metadata = {
    nomorSurat: DOM.nomorSurat.value,
    perihal: DOM.perihal.value,
    tujuan: DOM.tujuan.value,
    jenisDokumen: DOM.jenisDokumen.value,
    tanggalSurat: DOM.tanggalSurat.value,
    tags: DOM.tags.value,
    catatan: DOM.catatan.value
  };

  showLoading();

  try {
    if (isEdit) {
      // Setup payload for EDIT
      const payload = { id: id, data: metadata };
      const res = await apiRequest('?route=update', 'POST', payload);
      if (res.status === 200) {
        DOM.documentModal.classList.add('hidden');
        fetchDocs(); // Refresh
      } else if (res.status === 401) {
        handleUnauthorized();
      } else {
        alert('Update failed: ' + res.data.error);
      }
    } else {
      // Setup payload for UPLOAD
      const file = DOM.fileInput.files[0];
      if (!file) {
        alert('Please select a file.');
        hideLoading();
        return;
      }

      const reader = new FileReader();
      reader.onload = async function () {
        const base64Data = reader.result.split(',')[1];

        const payload = {
          ...metadata,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          fileBase64: base64Data
        };

        try {
          const res = await apiRequest('?route=upload', 'POST', payload);
          if (res.status === 200) {
            DOM.documentModal.classList.add('hidden');
            fetchDocs(); // Refresh
          } else if (res.status === 401) {
            handleUnauthorized();
          } else {
            alert('Upload failed: ' + res.data.error);
          }
        } catch (e) {
          alert('Upload failed. ' + e.toString());
        } finally {
          hideLoading();
        }
      };
      reader.readAsDataURL(file);
      return; // return to avoid clearing loading which happens in onload
    }
  } catch (err) {
    console.error(err);
    alert('An error occurred.');
  }
  hideLoading();
});

window.deleteDocument = async function (id) {
  if (confirm('Are you sure you want to delete this document?')) {
    showLoading();
    try {
      const res = await apiRequest('?route=delete', 'POST', { id });
      if (res.status === 200) {
        // Option to reset to page 1 or fetch current
        fetchDocs();
      } else if (res.status === 401) {
        handleUnauthorized();
      } else {
        alert('Delete failed: ' + res.data.error);
      }
    } catch (err) {
      alert('Delete failed.');
    }
    hideLoading();
  }
};

// ----------------------------------------------------
// COLUMN SORTING
// ----------------------------------------------------
window.sortColumn = function (field) {
  if (state.sortField === field) {
    state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
  } else {
    state.sortField = field;
    state.sortOrder = 'asc';
  }
  state.page = 1;
  applyClientFilters();
};

// ----------------------------------------------------
// UTILS
// ----------------------------------------------------
function showLoading() { DOM.loadingOverlay.classList.remove('hidden'); }
function hideLoading() { DOM.loadingOverlay.classList.add('hidden'); }
function attachEventListeners() { }

function handleUnauthorized() {
  alert('Session expired. Please login again.');
  localStorage.removeItem('auth_token');
  state.token = null;
  checkAuth();
}

// ----------------------------------------------------
// JENIS DOKUMEN MANAGEMENT
// ----------------------------------------------------
async function fetchJenisDokumen() {
  try {
    const res = await apiRequest('?route=jenisDokumen', 'GET');
    if (res.status === 200) {
      state.jenisList = res.data.list || [];
      populateJenisDropdowns();
    } else if (res.status === 401) {
      handleUnauthorized();
    }
  } catch (err) {
    console.error('Fetch jenis dokumen error:', err);
    // Fallback to empty list
    state.jenisList = [];
  }
}

function populateJenisDropdowns() {
  // Filter dropdown (sidebar)
  const currentFilter = DOM.filterJenis.value;
  DOM.filterJenis.innerHTML = '<option value="">All Types</option>';
  state.jenisList.forEach(j => {
    const opt = document.createElement('option');
    opt.value = j;
    opt.textContent = j;
    DOM.filterJenis.appendChild(opt);
  });
  DOM.filterJenis.value = currentFilter;

  // Form dropdown (upload/edit modal)
  const currentForm = DOM.jenisDokumen.value;
  DOM.jenisDokumen.innerHTML = '';
  state.jenisList.forEach(j => {
    const opt = document.createElement('option');
    opt.value = j;
    opt.textContent = j;
    DOM.jenisDokumen.appendChild(opt);
  });
  // Restore selection if still valid
  if (state.jenisList.includes(currentForm)) {
    DOM.jenisDokumen.value = currentForm;
  }
}

function renderJenisList() {
  DOM.jenisListEl.innerHTML = '';
  state.jenisList.forEach(j => {
    const li = document.createElement('li');
    li.className = 'jenis-list-item';
    li.innerHTML = `
      <span class="jenis-name">${j}</span>
      <button class="btn-icon btn-delete-jenis" title="Hapus" data-name="${j}">
        <i data-feather="trash-2"></i>
      </button>
    `;
    DOM.jenisListEl.appendChild(li);
  });
  feather.replace();

  // Attach delete handlers
  DOM.jenisListEl.querySelectorAll('.btn-delete-jenis').forEach(btn => {
    btn.addEventListener('click', async () => {
      const name = btn.getAttribute('data-name');
      if (!confirm(`Hapus jenis dokumen "${name}"?`)) return;
      showLoading();
      try {
        const res = await apiRequest('?route=deleteJenis', 'POST', { name });
        if (res.status === 200) {
          state.jenisList = res.data.list || [];
          populateJenisDropdowns();
          renderJenisList();
        } else if (res.status === 401) {
          handleUnauthorized();
        } else {
          alert('Gagal menghapus: ' + (res.data.error || 'Unknown error'));
        }
      } catch (err) {
        alert('Gagal menghapus: ' + err.toString());
      }
      hideLoading();
    });
  });
}

// Open Jenis Modal
DOM.manageJenisBtn.addEventListener('click', () => {
  renderJenisList();
  DOM.jenisModal.classList.remove('hidden');
  DOM.newJenisInput.value = '';
  DOM.newJenisInput.focus();
});

// Close Jenis Modal
DOM.closeJenisModalBtn.addEventListener('click', () => {
  DOM.jenisModal.classList.add('hidden');
});

// Add new Jenis
DOM.addJenisBtn.addEventListener('click', async () => {
  const name = DOM.newJenisInput.value.trim();
  if (!name) {
    DOM.newJenisInput.focus();
    return;
  }
  showLoading();
  try {
    const res = await apiRequest('?route=addJenis', 'POST', { name });
    if (res.status === 200) {
      state.jenisList = res.data.list || [];
      populateJenisDropdowns();
      renderJenisList();
      DOM.newJenisInput.value = '';
      DOM.newJenisInput.focus();
    } else if (res.status === 401) {
      handleUnauthorized();
    } else {
      alert('Gagal menambah: ' + (res.data.error || 'Unknown error'));
    }
  } catch (err) {
    alert('Gagal menambah: ' + err.toString());
  }
  hideLoading();
});

// Allow Enter key to add jenis
DOM.newJenisInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    DOM.addJenisBtn.click();
  }
});
