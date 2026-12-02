# Cancer Terminology Harmonizer & Autocoder (HL7 FHIR POC)

A 100% offline-capable Proof of Concept (POC) web application for harmonizing unstructured hospital oncology diagnoses (e.g., PGH, St. Jude, NKTI) to authoritative **HL7 FHIR / WHO ICD-10-CM**, **SNOMED-CT**, and **ICD-O-3** cancer standards with a **3-tier human-in-the-loop (HITL)** clinical governance workflow.

> **No Backend / Database Required:** All 1,283 WHO ICD-10 cancer standards (`C00`–`C96`, `D00`–`D09`), sample hospital datasets, and the deterministic Stage 1 autocoder are bundled locally. Uploaded JSON files, doctor approvals/denials, and audit logs are persisted in the browser's `localStorage`.

---

## Project Structure

```text
terminology-sync/
├── frontend/                   # React + Vite + Tailwind CSS web application
│   ├── src/
│   │   ├── App.jsx             # Main application (4 Tabs: Live Demo, Docs, Configure, Roadmap)
│   │   ├── components/
│   │   │   └── datatable/      # Reusable Universal DataTable, PageFilters, StatusFilterChips, Pagination
│   │   ├── data/               # Bundled FHIR standards (1,283 codes) & baseline hospital JSONs
│   │   └── utils/
│   │       └── autocoderEngine.js  # Offline deterministic matcher (Stage 1)
│   ├── package.json
│   └── vite.config.js          # Configured to run on port 5185
├── mock-data/                  # Sample JSON files ready for upload testing
│   ├── fhir-cancer-standards.json
│   ├── hospital-1-terms.json   # Sample upload file (PGH)
│   ├── hospital-2-terms.json   # Sample upload file (St. Jude)
│   └── README.md
└── README.md
```

---

## Quick Setup (Local Machine)

### Prerequisites
- **Node.js** `v18+` (recommended `v20+`)
- **npm** `v9+`

### Installation & Run

```bash
# 1. Navigate to the frontend directory
cd frontend

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Once running, open your browser to:
- **Local:** `http://localhost:5185`

*(Optional) To test a production build:*
```bash
npm run build
npm run preview
```

---

## Step-by-Step Testing Guide

### 1. Explore the Master FHIR Standards Catalog (`TAB 1: LIVE DEMO`)
- Browse the **1,283 WHO ICD-10 cancer standards** with pagination (`10 / 20 / 30 / 50 / 100` per page).
- **Test Inline Column Filters:** Type a code (e.g., `C50`) under **FHIR Standard Code** or a keyword (e.g., `breast`, `lung`, or a SNOMED code) under **Official FHIR Description**.
- **Test Category Chips:** Click quick facet chips (`Breast (C50)`, `Digestive Organs`, `Respiratory`, etc.) to filter by organ group.
- Click any row (or **View / Edit**) to inspect mapped hospital terms and the per-code audit history.

### 2. Test Hospital JSON Upload & Deduplication
1. In **TAB 1: LIVE DEMO**, click **Upload Hospital JSON** (or switch to the **Uploaded Hospital Files** subtab and click **Upload New Hospital File**).
2. Select [`mock-data/hospital-1-terms.json`](mock-data/hospital-1-terms.json) or [`mock-data/hospital-2-terms.json`](mock-data/hospital-2-terms.json).
3. **Deduplication Check:** Because Hospital 1 & 2 are pre-loaded in the baseline state, uploading them again will trigger a modal showing how many duplicate terms were skipped.
4. **Testing a New Upload:** To test fresh ingestion, copy `mock-data/hospital-1-terms.json`, change `hospitalId` (e.g., `"HOSP-03"`) and `localCode` values, and upload it. The offline autocoder (`autocoderEngine.js`) will immediately score and map each term.

### 3. Test Doctor QA Workflow (Approve, Deny, Assign, Re-evaluate)
1. Go to **Uploaded Hospital Files** subtab $\rightarrow$ click **Inspect Terms** on any batch (or click **View / Edit** on a FHIR code like `C50.9`).
2. **Approve a Pending Term:** Click **Approve** $\rightarrow$ select FHIR equivalence (`equivalent`, `narrower`, `wider`, `relatedto`) and enter a clinical note.
3. **Deny a Pending Term:** Click **Deny** $\rightarrow$ choose a standardized clinical rejection reason (e.g., `AMBIGUOUS_CLINICAL_TEXT`).
4. **Assign an Unassigned Term:** Locate an `UNASSIGNED` term (e.g., `SJRCI-NOTE-012`) $\rightarrow$ click **Assign FHIR** $\rightarrow$ use the live typeahead search (shows top 5 by default, filters all 1,283 standards as you type) to link and sign off.
5. **Re-evaluate / Re-assign:** On any Approved or Denied term, click **Re-evaluate** to return it to Pending QA, or **Re-assign** to move it to a different FHIR code.
6. **Add Custom Hospital Term:** Inside a FHIR code's **View / Edit** page, click **Add Custom Hospital Term** to manually encode a diagnosis with Laterality, AJCC TNM Stage, and Genomic Biomarkers (ER/PR/HER2, BRCA1, EGFR).

### 4. Inspect Forensic Audit Logs
- Switch to the **System Audit Log** subtab (or **Tab 2: Audit History** inside any FHIR code) to verify that every upload, approval, denial, and re-evaluation logs:
  - Doctor/Actor name & PRC license
  - State transition (`PENDING_QA` $\rightarrow$ `APPROVED` / `DENIED`)
  - Client IP, Browser, OS, and Terminal Device classification

### 5. Review Concept Docs, Reset Data, & Roadmap
- **TAB 2: CONCEPT DOCUMENTATION:** Switch between *Simple / Layman*, *Both Side-by-Side*, and *Deep Technical* views, including the 4-step offline matcher walkthrough.
- **TAB 3: CONFIGURE:** Click **Reset Everything (Except FHIR Standards)** to wipe all test uploads/approvals from `localStorage` and return to a clean demo state while preserving all 1,283 cancer standards.
- **TAB 4: ROADMAP:** Overview of how finalized `ConceptMap` payloads will push to a future **Aidbox / PostgreSQL** FHIR backend (`POST /fhir/ConceptMap`).

---

## Optional Online Features (Not Required for Offline Testing)
1. **Stage 2 AI Advisory:** Disabled by default. Clicking **Run AI Matching** without a key will safely prompt `MISSING_API_TOKEN`. You can optionally enter a Gemini or Claude API key in the top AI config bar to test advisory scoring.
2. **Refetch from FHIR API:** Queries the live NIH NLM ICD-10 API (`clinicaltables.nlm.nih.gov`) to refresh the catalog. If offline, the bundled 1,283-code JSON works out of the box.
