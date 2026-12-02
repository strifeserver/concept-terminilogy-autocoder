# Cancer Terminology Syncing Mock Datasets

Created: 2026-11-28
Location: `terminology-sync/mock-data/`

## 1. FHIR Cancer Standards (`fhir-cancer-standards.json`)
Contains official HL7 FHIR `CodeSystem` entries covering the most prevalent cancer types across the Philippines:
- **Breast Cancer**: `C50.9` (ICD-10) / `8500/3` (ICD-O-3) / `254837009` (SNOMED-CT)
- **Lung Cancer**: `C34.9` (ICD-10) / `8046/3` (ICD-O-3 Non-small cell) / `363358000` (SNOMED-CT)
- **Colon Cancer**: `C18.9` (ICD-10) / `8140/3` (ICD-O-3 Adenocarcinoma) / `363406005` (SNOMED-CT)
- **Prostate Cancer**: `C61` (ICD-10) / `399068003` (SNOMED-CT)
- **Liver Cancer (HCC)**: `C22.0` (ICD-10) / `8170/3` (ICD-O-3) / `109841003` (SNOMED-CT)
- **Cervical Cancer**: `C53.9` (ICD-10) / `8070/3` (ICD-O-3 Squamous) / `363354003` (SNOMED-CT)
- **Thyroid Cancer**: `C73` (ICD-10) / `8260/3` (ICD-O-3 Papillary) / `363478007` (SNOMED-CT)
- **Leukemia (ALL)**: `C91.0` (ICD-10) / `9835/3` (ICD-O-3) / `91857003` (SNOMED-CT)

## 2. Hospital 1: Metro General Hospital (`hospital-1-terms.json`)
EHR System: Legacy MedTech EMR
- `MGH-CA-101`: "Infiltrating Ductal Ca of Breast, Left Outer" -> maps to `C50.9` (High Confidence)
- `MGH-CA-102`: "NSCLC (Non-Small Cell Lung CA) Stage IIIB" -> maps to `C34.9` (High Confidence)
- `MGH-CA-103`: "HCC with portal hypertension" -> maps to `C22.0` (Medium Confidence, clinical abbreviation)
- `MGH-CA-104`: "Mass, Thyroid Lobe right side suspicious for Papillary" -> maps to `C73` (Medium Confidence, descriptive query)
- `MGH-LAB-999`: "Post-chemo peripheral blood smear atypical blast cells present" -> Unmatched (Flagged for review)

## 3. Hospital 2: St. Jude Regional Cancer Institute (`hospital-2-terms.json`)
EHR System: Custom ClinicalDB Postgres
- `SJRCI-DX-882`: "Malignancy of Colon / Adenocarcinoma of Sigmoid" -> maps to `C18.9` (High Confidence)
- `SJRCI-DX-441`: "Prostatic Adenocarcinoma Gleason 4+3" -> maps to `C61` (High Confidence)
- `SJRCI-DX-209`: "Cervical Squamous Cell Neoplasm (Invasive)" -> maps to `C53.9` (High Confidence)
- `SJRCI-DX-711`: "Acute Leukemia Precursor B-cell type" -> maps to `C91.0` (Medium Confidence)
- `SJRCI-NOTE-012`: "Pelvic fullness query recurrence or post-radiation fibrosis" -> Unmatched (Flagged for review)
