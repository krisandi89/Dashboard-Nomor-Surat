# Dashboard Nomor Surat

A modern, lightweight web application (Google Drive inspired) for managing document index numbers (Nomor Surat) with a Google Apps Script (GAS) backend and a Google Sheets database.

## 🚀 Features
- Fast, single-page application (Vanilla JS + HTML + CSS)
- Drive-like UI with a responsive search bar, table/grid views, and sidebar filters
- Metadata saved securely to a Google Sheet
- Physical files stored in a fixed Google Drive folder
- Password-protected access (token-based session)

---

## 🏗 Setup Instructions & Deployment

### 1. Google Sheets Setup (Database)
1. Create a new Google Sheet.
2. Rename the first sheet tab to `Data` (or match the name in `Code.gs`).
3. Set the first row (headers) EXACTLY as follows:
   - `id` (A1)
   - `fileId` (B1)
   - `fileName` (C1)
   - `fileUrl` (D1)
   - `folderId` (E1)
   - `nomorSurat` (F1)
   - `perihal` (G1)
   - `tujuan` (H1)
   - `jenisDokumen` (I1)
   - `tanggalSurat` (J1)
   - `tags` (K1)
   - `catatan` (L1)
   - `uploadedAt` (M1)
   - `updatedAt` (N1)
   - `isDeleted` (O1)
4. Copy the **Sheet ID** from the URL (e.g., `https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/edit`).

### 2. Google Drive Setup (Storage)
1. Create a specific folder in your Google Drive where uploaded documents will be stored.
2. Copy the **Folder ID** from the folder URL (e.g., `https://drive.google.com/drive/folders/YOUR_FOLDER_ID`).

### 3. Google Apps Script Setup (Backend API)
1. Open [Google Apps Script](https://script.google.com/) and create a new project.
2. Name it "Dashboard Nomor Surat API".
3. Copy the contents of the `.gs` files in the `/backend` folder from this repo into Google Apps Script:
   - `Code.gs`
   - `api.gs`
   - `auth.gs`
   - `drive.gs`
   - `sheet.gs`
4. Go to **Project Settings** (the gear icon on the left).
5. Scroll down to **Script Properties** and click **Edit sheet properties**. Add the following:
   - `SHEET_ID`: (Your Google Sheet ID from step 1)
   - `FOLDER_ID`: (Your Google Drive Folder ID from step 2)
   - `PASSWORD`: (The password users will use to log in)
   - `TOKEN_SECRET`: (A random long string, e.g., `my_super_secret_key_123`)
6. Click **Deploy > New Deployment**.
   - Select **Web app** as the deployment type.
   - **Execute as**: Me
   - **Who has access**: Anyone (Note: Even though it says "Anyone", it's protected by your password login system).
7. Authorize the permissions.
8. Copy the **Web App URL**.

### 4. Frontend Setup
1. Open the `/frontend` folder locally.
2. Edit `frontend/app.js` and update the `API_BASE_URL` constant at the top with your **Web App URL** from step 3.
   ```javascript
   const API_BASE_URL = "YOUR_WEB_APP_URL_HERE";
   ```
3. You can either deploy the `/frontend` contents via GitHub Pages, Vercel, Netlify, or just run it via Live Server locally.
   - Using VS Code `Live Server` is the easiest way to run local web app during development.
   
---

## 📂 Project Structure
```
/frontend
  ├── index.html     (Main UI structure and layouts)
  ├── styles.css     (Custom CSS reflecting Google Drive aesthetics)
  └── app.js         (Vanilla JS for fetching API, rendering views, and router)
/backend
  ├── Code.gs        (Controller for HTTP GET and POST requests)
  ├── api.gs         (API routing logic)
  ├── auth.gs        (Token generation and validation logic)
  ├── drive.gs       (File upload logic and drive integrations)
  └── sheet.gs       (CRUD operations for Google Sheet)
README.md
```
