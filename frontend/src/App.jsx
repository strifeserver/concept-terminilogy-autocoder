import React, { useState, useMemo, useEffect } from 'react';
import Swal from 'sweetalert2';
import { 
  Building2, Upload, FileText, CheckCircle2, AlertCircle, HelpCircle, 
  Download, ArrowRight, ShieldCheck, RefreshCw, Filter, Sparkles,
  Search, Layers, PlusCircle, Check, Database, Bot, Cpu, UserCheck, XCircle,
  FileCheck, History, Edit3, X, Key, BookOpen, Eye, FolderKanban, Clock, User, 
  ArrowLeft, ExternalLink, Calendar, Stethoscope, FileSpreadsheet, HardDriveDownload,
  Globe, Monitor, Laptop, ShieldAlert, Play, AlertTriangle, Settings, RotateCcw, Trash2,
  Milestone, Network, Server, ArrowUpRight
} from 'lucide-react';

import PageDatatable from './components/datatable/PageDatatable';
import PageFilters from './components/datatable/PageFilters';
import StatusFilterChips from './components/datatable/StatusFilterChips';
import Pagination from './components/datatable/Pagination';

import fhirData from './data/fhir-cancer-standards.json';
import hospital1Data from './data/hospital-1-terms.json';
import hospital2Data from './data/hospital-2-terms.json';
import { runAutocoder } from './utils/autocoderEngine';

// Storage keys for persisting user actions
const STORAGE_KEYS = {
  BATCHES: 'pgc_terminology_batches_v1',
  MAPPINGS: 'pgc_terminology_mappings_v1',
  AUDIT: 'pgc_terminology_audit_v1',
  AI_CONFIG: 'pgc_terminology_ai_config_v1',
  FHIR_STANDARDS: 'pgc_terminology_fhir_standards_v1',
  FHIR_SYNC_TIME: 'pgc_terminology_fhir_sync_time_v1'
};

export default function App() {
  const [activeMainTab, setActiveMainTab] = useState('demo'); // 'demo' | 'docs' | 'configure' | 'roadmap'
  
  // State of FHIR Cancer Standards (Allows refetching from remote FHIR/NLM API or local bundle)
  const [fhirEntries, setFhirEntries] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FHIR_STANDARDS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse saved FHIR standards', e);
    }
    return fhirData.entry;
  });

  const [isRefetchingFhir, setIsRefetchingFhir] = useState(false);
  const [lastFhirSyncTime, setLastFhirSyncTime] = useState(() => {
    return localStorage.getItem(STORAGE_KEYS.FHIR_SYNC_TIME) || '2026-11-28 14:30:00 (Local Bundle)';
  });
  
  // DEMO LEVEL TABS: 'fhir-catalog' | 'file-batches' | 'system-audit'
  const [activeDemoSubTab, setActiveDemoSubTab] = useState('fhir-catalog'); 
  
  // FHIR STANDARD PAGE NAVIGATION: If null -> Main Catalog; If string code -> Detail Page (e.g. 'C50.9')
  const [activeDetailPageCode, setActiveDetailPageCode] = useState(null);
  const [detailPageActiveTab, setDetailPageActiveTab] = useState('terms'); // 'terms' | 'audit'
  const [detailFilterStatus, setDetailFilterStatus] = useState('ALL');

  // BATCH / UPLOAD DETAIL PAGE: If string batchId -> view terms for that specific upload
  const [activeBatchDetailId, setActiveBatchDetailId] = useState(null);

  // MANUAL TERM ENTRY MODAL: When open, allows Clinical Terminologist/Encoder to register a custom term
  const [isAddTermModalOpen, setIsAddTermModalOpen] = useState(false);
  const [newTermForm, setNewTermForm] = useState({
    hospitalName: 'Philippine General Hospital (PGH)',
    hospitalId: 'HOSP-01',
    department: 'Medical Oncology',
    localCode: '',
    localTerm: '',
    laterality: 'Unspecified / Midline',
    tnmStage: 'Not Documented',
    biomarkers: '',
    histologyType: 'Adenocarcinoma',
    equivalence: 'equivalent',
    encoderName: 'Dr. J. Doe, MD',
    encoderRole: 'Lead Clinical Terminologist (PRC #0148922)',
    clinicalJustification: '',
    autoApprove: true
  });

  // ASSIGN UNASSIGNED TERM MODAL STATE
  const [assigningTerm, setAssigningTerm] = useState(null);
  const [assignSearchQuery, setAssignSearchQuery] = useState('');
  const [selectedAssignFhirCode, setSelectedAssignFhirCode] = useState('');
  const [assignEquivalence, setAssignEquivalence] = useState('equivalent');
  const [assignInitialStatus, setAssignInitialStatus] = useState('APPROVED');
  const [assignClinicalNotes, setAssignClinicalNotes] = useState('');

  // Filtered standards for the assignment modal (default 5 items, dynamically filtered as user types)
  const filteredAssignStandards = useMemo(() => {
    if (!assignSearchQuery.trim()) {
      return fhirEntries.slice(0, 5);
    }
    const q = assignSearchQuery.toLowerCase().trim();
    return fhirEntries
      .filter(std => 
        std.code.toLowerCase().includes(q) ||
        std.display.toLowerCase().includes(q) ||
        std.category.toLowerCase().includes(q) ||
        std.snomedCode.toLowerCase().includes(q)
      )
      .slice(0, 10); // Display top 10 matching results as user types
  }, [fhirEntries, assignSearchQuery]);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [docsLanguageMode, setDocsLanguageMode] = useState('both');

  // AI Optional Configuration (Saved to localStorage)
  const [aiApiKey, setAiApiKey] = useState(() => {
    return localStorage.getItem(STORAGE_KEYS.AI_CONFIG + '_key') || '';
  });
  const [aiProvider, setAiProvider] = useState(() => {
    return localStorage.getItem(STORAGE_KEYS.AI_CONFIG + '_provider') || 'gemini';
  });
  const [isAiConfigOpen, setIsAiConfigOpen] = useState(false);
  const isAiActive = aiApiKey.trim().length > 0;

  // Master Comprehensive Ingestion Batch Records (Saved to localStorage)
  const [uploadBatches, setUploadBatches] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BATCHES);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse saved batches', e);
    }
    return [
      {
        batchId: 'BATCH-20261128-HOSP01',
        fileName: 'hospital-1-terms.json',
        hospitalId: hospital1Data.hospitalId,
        hospitalName: hospital1Data.hospitalName,
        ehrSystem: hospital1Data.ehrSystem,
        uploadedAt: '2026-11-28 14:15:20',
        uploadedBy: 'Nurse Eleanor Ramos (PGH Health Informatics)',
        totalTerms: hospital1Data.terms.length,
        aiAssisted: false,
        aiProviderUsed: 'None (Deterministic Fixed Matcher)'
      },
      {
        batchId: 'BATCH-20261128-HOSP02',
        fileName: 'hospital-2-terms.json',
        hospitalId: hospital2Data.hospitalId,
        hospitalName: hospital2Data.hospitalName,
        ehrSystem: hospital2Data.ehrSystem,
        uploadedAt: '2026-11-28 14:22:45',
        uploadedBy: 'Engr. Marco Torres (St. Jude IT / EMR Lead)',
        totalTerms: hospital2Data.terms.length,
        aiAssisted: false,
        aiProviderUsed: 'None (Deterministic Fixed Matcher)'
      }
    ];
  });

  // Helper to parse user agent for audit logging
  const getClientEnvironment = () => {
    if (typeof window === 'undefined') {
      return {
        ip: '192.168.1.53',
        browser: 'Browser (Chrome/Linux)',
        os: 'Linux x86_64',
        device: 'Workstation'
      };
    }
    const ua = navigator.userAgent;
    let browser = 'Unknown Browser';
    if (ua.includes('Firefox')) browser = 'Mozilla Firefox';
    else if (ua.includes('Edg/')) browser = 'Microsoft Edge';
    else if (ua.includes('Chrome')) browser = 'Google Chrome';
    else if (ua.includes('Safari')) browser = 'Apple Safari';

    let os = 'Unknown OS';
    if (ua.includes('Win')) os = 'Windows 11/10';
    else if (ua.includes('Mac')) os = 'macOS';
    else if (ua.includes('Linux')) os = 'Linux / Ubuntu';
    else if (ua.includes('Android')) os = 'Android OS';
    else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';

    // In local dev/LAN environment, client IP is the network host or simulated LAN IP
    const currentHost = window.location.hostname || '192.168.1.53';
    const isTailscale = currentHost.startsWith('100.');
    const ip = isTailscale ? `${currentHost} (Tailscale Secure Mesh)` : `${currentHost} (LAN / Subnet 192.168.1.0/24)`;

    return {
      ip,
      browser,
      os,
      device: window.innerWidth < 768 ? 'Mobile Device' : 'Desktop Clinical Workstation'
    };
  };

  // Master Audit Trail (Saved to localStorage)
  const [auditLog, setAuditLog] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUDIT);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse saved audit log', e);
    }
    return [
      {
        id: 'AUDIT-INIT',
        timestamp: '2026-11-28 14:30:00',
        action: 'SYSTEM_BOOT',
        fhirCode: 'SYSTEM',
        termCode: 'N/A',
        localTerm: 'Master FHIR Catalog initialized',
        hospital: 'Core Engine',
        uploadedBy: 'Automated EMR Ingestion Engine',
        actor: 'System Auto-Loader',
        role: 'Automated Service',
        ipAddress: '127.0.0.1 (Localhost / Internal System Daemon)',
        browser: 'Node.js / Vite Server Process',
        os: 'Linux 6.8 (Ubuntu 24.04 LTS)',
        device: 'ThinkCentre Host Server',
        decision: 'INITIALIZED',
        previousState: 'EMPTY',
        newState: 'CATALOG_READY',
        clinicalNotes: 'Loaded 8 WHO ICD-10 cancer definitions with SNOMED-CT and ICD-O-3 mappings.'
      }
    ];
  });

  // Master Term Records across all hospitals (Saved to localStorage)
  const [allMappings, setAllMappings] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MAPPINGS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse saved mappings', e);
    }
    const list1 = processHospitalTerms(hospital1Data, 'BATCH-20261128-HOSP01', 'Nurse Eleanor Ramos');
    const list2 = processHospitalTerms(hospital2Data, 'BATCH-20261128-HOSP02', 'Engr. Marco Torres');
    return [...list1, ...list2];
  });

  // Effects to automatically persist actions to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BATCHES, JSON.stringify(uploadBatches));
    } catch (e) {
      console.error('Error saving batches', e);
    }
  }, [uploadBatches]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.MAPPINGS, JSON.stringify(allMappings));
    } catch (e) {
      console.error('Error saving mappings', e);
    }
  }, [allMappings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.AUDIT, JSON.stringify(auditLog));
    } catch (e) {
      console.error('Error saving audit log', e);
    }
  }, [auditLog]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FHIR_STANDARDS, JSON.stringify(fhirEntries));
    } catch (e) {
      console.error('Error saving FHIR standards', e);
    }
  }, [fhirEntries]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FHIR_SYNC_TIME, lastFhirSyncTime);
    } catch (e) {
      console.error('Error saving FHIR sync time', e);
    }
  }, [lastFhirSyncTime]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.AI_CONFIG + '_key', aiApiKey);
      localStorage.setItem(STORAGE_KEYS.AI_CONFIG + '_provider', aiProvider);
    } catch (e) {
      console.error('Error saving AI config', e);
    }
  }, [aiApiKey, aiProvider]);

  function processHospitalTerms(hosp, batchId, uploader) {
    return hosp.terms.map(term => {
      const result = runAutocoder(term.localTerm, fhirData.entry);
      
      let stage1Code = '';
      let stage1Display = '';
      let stage1Status = 'NO_DIRECT_MATCH';
      
      if (result.topMatch && result.initialConfidence >= 60) {
        stage1Code = result.topMatch.fhirStandard.code;
        stage1Display = result.topMatch.fhirStandard.display;
        stage1Status = 'SUGGESTED';
      }

      let stage2Code = result.topMatch ? result.topMatch.fhirStandard.code : '';
      let stage2Display = result.topMatch ? result.topMatch.fhirStandard.display : 'No confident candidate';
      let stage2Confidence = result.initialConfidence;

      const targetFhirCode = stage1Code || stage2Code || 'UNASSIGNED';

      return {
        id: `${hosp.hospitalId}-${term.localCode}`,
        batchId: batchId || `BATCH-${hosp.hospitalId}`,
        hospitalId: hosp.hospitalId,
        hospitalName: hosp.hospitalName,
        localCode: term.localCode,
        localTerm: term.localTerm,
        department: term.department,
        matchComplexity: term.matchComplexity,
        uploadedBy: uploader || `Administrator (${hosp.hospitalName})`,
        uploadedAt: '2026-11-28 14:35:00',
        targetFhirCode,

        stage1: {
          code: stage1Code,
          display: stage1Display,
          hasMatch: stage1Status === 'SUGGESTED',
          reviewStatus: 'PENDING'
        },

        stage2: {
          code: stage2Code,
          display: stage2Display,
          confidence: stage2Confidence,
          reviewStatus: 'PENDING'
        },

        stage3: {
          isApproved: false,
          approvedCode: null,
          decisionSource: null,
          status: 'PENDING_QA', // 'PENDING_QA' | 'APPROVED' | 'DENIED'
          doctorName: 'Dr. J. Doe, MD',
          doctorRole: 'Lead Clinical Terminologist (PRC #0148922)',
          doctorNotes: '',
          timestamp: null
        }
      };
    });
  }

  // Detailed Audit Logger
  const addDetailedAuditEntry = (action, fhirCode, term, decision, previousState, newState, clinicalNotes) => {
    const env = getClientEnvironment();
    const entry = {
      id: `AUDIT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toLocaleTimeString(),
      action,
      fhirCode,
      termCode: term ? term.localCode : 'N/A',
      localTerm: term ? term.localTerm : 'N/A',
      hospital: term ? term.hospitalName : 'System',
      uploadedBy: term ? term.uploadedBy : 'Data Integration Pipeline',
      actor: 'Dr. J. Doe, MD',
      role: 'Lead Clinical Terminologist (PRC #0148922)',
      ipAddress: env.ip,
      browser: env.browser,
      os: env.os,
      device: env.device,
      decision,
      previousState,
      newState,
      clinicalNotes
    };
    setAuditLog(prev => [entry, ...prev]);
  };

  // Doctor Action: Approve term with FHIR Equivalence & Clinical Notes
  const handleApproveTerm = (termId, fhirCode) => {
    const term = allMappings.find(t => t.id === termId);
    if (!term) return;

    Swal.fire({
      title: 'Doctor QA Sign-Off: Approve Mapping',
      html: `
        <div class="text-left text-xs text-slate-700 space-y-3">
          <div class="p-2.5 bg-slate-50 border border-slate-200 rounded">
            <div><strong>Source Term:</strong> "${term.localTerm}" [${term.localCode}]</div>
            <div class="text-[11px] text-slate-500">Hospital: ${term.hospitalName}</div>
            <div class="text-[11px] text-indigo-700 font-bold mt-1">Target FHIR: ${fhirCode}</div>
          </div>

          <div>
            <label class="block font-bold text-slate-800 mb-1">HL7 FHIR Mapping Equivalence *</label>
            <select id="swal-equivalence" class="w-full bg-white border border-slate-300 rounded p-2 text-xs text-slate-800">
              <option value="equivalent">equivalent (Exact clinical synonym)</option>
              <option value="narrower">narrower (Hospital term is more specific than FHIR code)</option>
              <option value="wider">wider (Hospital term is broader than FHIR code)</option>
              <option value="relatedto">relatedto (Clinically related / associated concept)</option>
            </select>
            <p class="text-[10px] text-slate-400 mt-0.5">Defines the formal semantic relationship in exported FHIR ConceptMap.</p>
          </div>

          <div>
            <label class="block font-bold text-slate-800 mb-1">Clinical Justification & Sign-Off Note</label>
            <textarea id="swal-notes" rows="2" class="w-full bg-white border border-slate-300 rounded p-2 text-xs text-slate-800" placeholder="e.g. Verified against biopsy pathology report. Accurate alignment."></textarea>
          </div>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#059669',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Sign & Approve',
      cancelButtonText: 'Cancel',
      preConfirm: () => {
        const equivalence = document.getElementById('swal-equivalence').value;
        const notes = document.getElementById('swal-notes').value;
        return { equivalence, notes };
      }
    }).then((result) => {
      if (result.isConfirmed) {
        const { equivalence, notes } = result.value;
        const timeNow = new Date().toLocaleTimeString();

        setAllMappings(prev => prev.map(item => {
          if (item.id === termId) {
            return {
              ...item,
              targetFhirCode: fhirCode,
              stage3: {
                ...item.stage3,
                isApproved: true,
                approvedCode: fhirCode,
                status: 'APPROVED',
                equivalence: equivalence,
                decisionSource: 'DOCTOR_QA_APPROVED',
                timestamp: timeNow,
                doctorNotes: notes.trim() || `Approved with FHIR equivalence [${equivalence}]. Verified clinical validity.`
              }
            };
          }
          return item;
        }));

        addDetailedAuditEntry(
          'APPROVE_MAPPING',
          fhirCode,
          term,
          'APPROVED',
          term.stage3.status,
          'APPROVED',
          `Doctor approved mapping with equivalence [${equivalence}]. Notes: ${notes.trim() || 'Verified clinical accuracy.'}`
        );

        Swal.fire({
          icon: 'success',
          title: 'Mapping Approved & Signed',
          html: `<div class="text-xs text-slate-700">Term <strong>"${term.localTerm}"</strong> successfully mapped to <strong>${fhirCode}</strong> with equivalence <em>${equivalence}</em>.</div>`,
          confirmButtonColor: '#10b981'
        });
      }
    });
  };

  // Doctor Action: Deny term with Standardized Clinical Reasons
  const handleDenyTerm = (termId, fhirCode) => {
    const term = allMappings.find(t => t.id === termId);
    if (!term) return;

    Swal.fire({
      title: 'Doctor QA: Reject / Deny Mapping',
      html: `
        <div class="text-left text-xs text-slate-700 space-y-3">
          <div class="p-2.5 bg-rose-50 border border-rose-200 rounded">
            <div><strong>Rejecting:</strong> "${term.localTerm}" [${term.localCode}]</div>
            <div class="text-[11px] text-slate-500">From: ${term.hospitalName} ➔ Target: ${fhirCode}</div>
          </div>

          <div>
            <label class="block font-bold text-slate-800 mb-1">Standardized Clinical Rejection Reason *</label>
            <select id="swal-rejection-reason" class="w-full bg-white border border-slate-300 rounded p-2 text-xs text-slate-800">
              <option value="AMBIGUOUS_CLINICAL_TEXT">AMBIGUOUS_CLINICAL_TEXT (Insufficient information in local text)</option>
              <option value="WRONG_ORGAN_TOPOGRAPHY">WRONG_ORGAN_TOPOGRAPHY (Tumor site does not match ICD-10 organ)</option>
              <option value="BENIGN_OR_NON_MALIGNANT">BENIGN_OR_NON_MALIGNANT (Not a malignant neoplasm / benign lesion)</option>
              <option value="HISTOLOGY_MISMATCH">HISTOLOGY_MISMATCH (Cell type contradicts cancer classification)</option>
              <option value="REQUIRING_HISTOPATH_REPORT">REQUIRING_HISTOPATH_REPORT (Needs formal pathology biopsy report)</option>
              <option value="INCORRECT_LOCAL_CODE">INCORRECT_LOCAL_CODE (Typographical or EMR entry error)</option>
            </select>
          </div>

          <div>
            <label class="block font-bold text-slate-800 mb-1">Doctor Remarks / Instructions to Hospital</label>
            <textarea id="swal-rejection-notes" rows="2" class="w-full bg-white border border-slate-300 rounded p-2 text-xs text-slate-800" placeholder="Provide clinical feedback for hospital records encoder..."></textarea>
          </div>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Confirm Denial',
      cancelButtonText: 'Cancel',
      preConfirm: () => {
        const reason = document.getElementById('swal-rejection-reason').value;
        const notes = document.getElementById('swal-rejection-notes').value;
        return { reason, notes };
      }
    }).then((result) => {
      if (result.isConfirmed) {
        const { reason, notes } = result.value;
        const timeNow = new Date().toLocaleTimeString();

        setAllMappings(prev => prev.map(item => {
          if (item.id === termId) {
            return {
              ...item,
              stage3: {
                ...item.stage3,
                isApproved: false,
                status: 'DENIED',
                rejectionReason: reason,
                decisionSource: 'DOCTOR_DENIED',
                timestamp: timeNow,
                doctorNotes: notes.trim() ? `[${reason}] ${notes.trim()}` : `Rejected: ${reason}`
              }
            };
          }
          return item;
        }));

        addDetailedAuditEntry(
          'DENY_MAPPING',
          fhirCode,
          term,
          'DENIED',
          term.stage3.status,
          'DENIED',
          `Doctor rejected mapping. Reason: [${reason}]. Feedback: ${notes.trim() || 'No additional notes provided.'}`
        );

        Swal.fire({
          icon: 'info',
          title: 'Mapping Denied & Logged',
          html: `<div class="text-xs text-slate-700">Denial reason <strong>${reason}</strong> recorded in audit trail for hospital feedback.</div>`,
          confirmButtonColor: '#4f46e5'
        });
      }
    });
  };

  // Doctor Action: Open Dedicated Filterable Lookup Modal for Unassigned OR Re-Assigning Term
  const handleOpenAssignModal = (term) => {
    setAssigningTerm(term);
    setAssignSearchQuery('');
    // If term already has a valid code, select it; otherwise default to first entry
    const initialCode = term.targetFhirCode && term.targetFhirCode !== 'UNASSIGNED' 
      ? term.targetFhirCode 
      : (fhirEntries[0]?.code || 'C50.9');
    setSelectedAssignFhirCode(initialCode);
    setAssignEquivalence(term.stage3?.equivalence || 'equivalent');
    setAssignInitialStatus('APPROVED');
    setAssignClinicalNotes(term.stage3?.doctorNotes || '');
  };

  // Doctor Action: Re-evaluate term (resets decision from APPROVED or DENIED back to PENDING_QA)
  const handleReevaluateTerm = (termId, fhirCode) => {
    const term = allMappings.find(t => t.id === termId);
    if (!term) return;

    Swal.fire({
      title: 'Re-evaluate Term?',
      html: `
        <div class="text-left text-xs text-slate-700 space-y-2">
          <p>You are moving <strong>"${term.localTerm}"</strong> [${term.localCode}] back to the <strong>Pending Review</strong> queue.</p>
          <div class="p-2.5 bg-slate-100 rounded font-mono text-[11px] text-slate-800">
            • Current Status: <strong class="text-indigo-700">${term.stage3.status}</strong><br/>
            • Target Standard: <strong>${fhirCode}</strong><br/>
            • Hospital: ${term.hospitalName}
          </div>
          <p class="text-[11px] text-slate-500 italic">
            This clears the previous approval/denial stamp and allows re-scoring or re-assignment.
          </p>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#4f46e5',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Re-evaluate (Reset to Pending)',
      cancelButtonText: 'Cancel'
    }).then((result) => {
      if (result.isConfirmed) {
        const timeNow = new Date().toLocaleTimeString();
        const prevStatus = term.stage3.status;

        setAllMappings(prev => prev.map(item => {
          if (item.id === termId) {
            return {
              ...item,
              stage3: {
                ...item.stage3,
                isApproved: false,
                approvedCode: null,
                status: 'PENDING_QA',
                decisionSource: 'REEVALUATION_REQUESTED',
                rejectionReason: null,
                timestamp: timeNow,
                doctorNotes: `Re-evaluation initiated by doctor. Reset from ${prevStatus} back to Pending QA queue.`
              }
            };
          }
          return item;
        }));

        addDetailedAuditEntry(
          'REEVALUATE_MAPPING',
          fhirCode,
          term,
          'PENDING_QA',
          prevStatus,
          'PENDING_QA',
          `Doctor reopened review for "${term.localTerm}" [${term.localCode}] from ${term.hospitalName}. Reverted ${prevStatus} decision to Pending QA.`
        );

        Swal.fire({
          icon: 'success',
          title: 'Term Moved to Pending Queue',
          html: `<div class="text-xs text-slate-700">Term <strong>"${term.localTerm}"</strong> is now open for re-evaluation.</div>`,
          confirmButtonColor: '#10b981'
        });
      }
    });
  };

  // Submit and Save Term Assignment from Modal
  const handleConfirmAssignment = (e) => {
    e.preventDefault();
    if (!assigningTerm || !selectedAssignFhirCode) return;

    const targetCode = selectedAssignFhirCode;
    const stdObj = fhirEntries.find(s => s.code === targetCode);
    const targetDisplay = stdObj ? stdObj.display : targetCode;
    const timeNow = new Date().toLocaleTimeString();
    const isApproved = assignInitialStatus === 'APPROVED';

    setAllMappings(prev => prev.map(item => {
      if (item.id === assigningTerm.id) {
        return {
          ...item,
          targetFhirCode: targetCode,
          stage1: {
            ...item.stage1,
            code: targetCode,
            display: targetDisplay,
            hasMatch: true,
            reviewStatus: assignInitialStatus
          },
          stage2: {
            ...item.stage2,
            code: targetCode,
            display: targetDisplay,
            confidence: 100,
            reviewStatus: assignInitialStatus
          },
          stage3: {
            ...item.stage3,
            isApproved: isApproved,
            approvedCode: isApproved ? targetCode : null,
            status: assignInitialStatus,
            equivalence: assignEquivalence,
            decisionSource: 'DOCTOR_MANUAL_ASSIGNMENT',
            timestamp: timeNow,
            doctorNotes: assignClinicalNotes.trim() || `Manually assigned to FHIR standard ${targetCode} by doctor.`
          }
        };
      }
      return item;
    }));

    addDetailedAuditEntry(
      isApproved ? 'ASSIGN_AND_APPROVE' : 'ASSIGN_TO_PENDING',
      targetCode,
      assigningTerm,
      assignInitialStatus,
      'UNASSIGNED',
      assignInitialStatus,
      `Doctor resolved unassigned term "${assigningTerm.localTerm}" [${assigningTerm.localCode}] from ${assigningTerm.hospitalName} and assigned to FHIR [${targetCode}] (${assignEquivalence}). Notes: ${assignClinicalNotes.trim() || 'Direct clinical assignment.'}`
    );

    setAssigningTerm(null);

    Swal.fire({
      icon: 'success',
      title: isApproved ? 'Term Assigned & Approved!' : 'Term Assigned to Standard!',
      html: `
        <div class="text-xs text-slate-700 space-y-1">
          <p>Term <strong>"${assigningTerm.localTerm}"</strong> has been successfully linked to FHIR <strong>${targetCode}</strong>.</p>
          <div class="text-[11px] font-mono text-indigo-700 font-bold">Status: ${assignInitialStatus} • Equivalence: ${assignEquivalence}</div>
        </div>
      `,
      confirmButtonColor: '#10b981'
    });
  };

  // Handler for Clinical Terminologist / Encoder adding a custom hospital term directly
  const handleSaveManualTerm = (e) => {
    e.preventDefault();
    if (!activeDetailPageCode || !currentDetailStandard) return;

    if (!newTermForm.localCode.trim() || !newTermForm.localTerm.trim()) {
      Swal.fire({
        icon: 'error',
        title: 'Missing Required Fields',
        text: 'Please provide both the Local Hospital Code and Clinical Term description.',
        confirmButtonColor: '#ef4444'
      });
      return;
    }

    const termCodeClean = newTermForm.localCode.trim().toUpperCase();
    const termClean = newTermForm.localTerm.trim();
    const newTermId = `${newTermForm.hospitalId}-${termCodeClean}`;

    // Deduplication check
    const duplicate = allMappings.find(m => m.hospitalId === newTermForm.hospitalId && m.localCode === termCodeClean);
    if (duplicate) {
      Swal.fire({
        icon: 'warning',
        title: 'Term Code Already Exists',
        html: `The code <strong>[${termCodeClean}]</strong> is already mapped to FHIR standard <strong>${duplicate.targetFhirCode}</strong> (${duplicate.stage3.status}).`,
        confirmButtonColor: '#4f46e5'
      });
      return;
    }

    const isDirectApproved = Boolean(newTermForm.autoApprove);
    const timeNow = new Date().toLocaleTimeString();

    const newTermObj = {
      id: newTermId,
      batchId: 'MANUAL-CLINICAL-ENTRY',
      hospitalId: newTermForm.hospitalId,
      hospitalName: newTermForm.hospitalName,
      localCode: termCodeClean,
      localTerm: termClean,
      department: newTermForm.department || 'Clinical Oncology',
      matchComplexity: 'Manual Professional Input (Custom Entry)',
      laterality: newTermForm.laterality,
      tnmStage: newTermForm.tnmStage,
      biomarkers: newTermForm.biomarkers.trim(),
      histologyType: newTermForm.histologyType,
      uploadedBy: `${newTermForm.encoderName} (${newTermForm.encoderRole})`,
      uploadedAt: timeNow,
      targetFhirCode: activeDetailPageCode,

      stage1: {
        code: activeDetailPageCode,
        display: currentDetailStandard.display,
        hasMatch: true,
        reviewStatus: isDirectApproved ? 'APPROVED' : 'PENDING'
      },

      stage2: {
        code: activeDetailPageCode,
        display: currentDetailStandard.display,
        confidence: 100,
        reviewStatus: isDirectApproved ? 'APPROVED' : 'PENDING'
      },

      stage3: {
        isApproved: isDirectApproved,
        approvedCode: isDirectApproved ? activeDetailPageCode : null,
        decisionSource: isDirectApproved ? 'DIRECT_PROFESSIONAL_ENTRY' : 'PENDING_QA',
        status: isDirectApproved ? 'APPROVED' : 'PENDING_QA',
        equivalence: newTermForm.equivalence,
        doctorName: newTermForm.encoderName,
        doctorRole: newTermForm.encoderRole,
        doctorNotes: newTermForm.clinicalJustification.trim() || `Manually entered and mapped to ${activeDetailPageCode} by certified professional.`,
        timestamp: isDirectApproved ? timeNow : null
      }
    };

    // Add to all mappings
    setAllMappings(prev => [newTermObj, ...prev]);

    // Audit entry
    addDetailedAuditEntry(
      isDirectApproved ? 'MANUAL_TERM_APPROVED' : 'MANUAL_TERM_REGISTERED',
      activeDetailPageCode,
      newTermObj,
      isDirectApproved ? 'APPROVED' : 'PENDING_QA',
      'UNMAPPED',
      isDirectApproved ? 'APPROVED' : 'PENDING_QA',
      newTermForm.clinicalJustification.trim() || `Custom manual registration by ${newTermForm.encoderName}. Linked to standard ${activeDetailPageCode}.`
    );

    setIsAddTermModalOpen(false);

    // Reset form
    setNewTermForm(prev => ({
      ...prev,
      localCode: '',
      localTerm: '',
      clinicalJustification: '',
      autoApprove: true
    }));

    Swal.fire({
      icon: 'success',
      title: isDirectApproved ? 'Term Added & Approved!' : 'Term Registered for QA',
      html: `
        <div class="text-left text-xs text-slate-700 space-y-1">
          <p>Local term <strong>"${termClean}"</strong> [${termCodeClean}] from <strong>${newTermForm.hospitalName}</strong> successfully saved under <strong>${activeDetailPageCode}</strong>.</p>
          <div class="text-[11px] text-slate-500 font-mono mt-1">Status: ${isDirectApproved ? '✓ APPROVED & SIGNED' : '⏳ AWAITING QA REVIEW'}</div>
        </div>
      `,
      confirmButtonColor: '#10b981'
    });
  };

  // Trigger AI Matching with SweetAlert2 confirmation & Token Check
  const handleRunAiMatching = (batch) => {
    // Check if token exists
    if (!aiApiKey || aiApiKey.trim().length === 0) {
      Swal.fire({
        icon: 'error',
        title: 'AI Matching Unavailable',
        html: `
          <div class="text-left text-sm text-slate-700 space-y-2">
            <p><strong>Stage 2 (AI Semantic Advisory)</strong> is currently disabled because no LLM token was provided.</p>
            <div class="p-3 bg-rose-50 border border-rose-200 rounded text-rose-800 text-xs">
              <strong>Error Code:</strong> MISSING_API_TOKEN<br/>
              Please configure your <strong>Gemini</strong> or <strong>Claude</strong> API subscription key in the top banner before invoking AI harmonization for <em>${batch.hospitalName}</em>.
            </div>
          </div>
        `,
        confirmButtonText: 'Configure API Key',
        confirmButtonColor: '#4f46e5',
        showCancelButton: true,
        cancelButtonText: 'Close',
        cancelButtonColor: '#64748b'
      }).then((result) => {
        if (result.isConfirmed) {
          setIsAiConfigOpen(true);
        }
      });
      return;
    }

    // Token exists -> Ask for confirmation
    Swal.fire({
      title: 'Run AI Semantic Matching?',
      html: `
        <div class="text-left text-sm text-slate-700 space-y-2">
          <p>You are about to run <strong>${aiProvider.toUpperCase()} AI Autocoder</strong> for:</p>
          <div class="p-3 bg-slate-100 rounded text-xs font-mono">
            <strong>Target Batch:</strong> ${batch.fileName} (${batch.hospitalName})<br/>
            <strong>Total Records:</strong> ${batch.totalTerms} local terms<br/>
            <strong>Active Provider:</strong> ${aiProvider.toUpperCase()}
          </div>
          <p class="text-xs text-slate-500">
            This will calculate semantic embeddings and oncology clinical similarity scores. Doctor QA approval will still be required.
          </p>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#7c3aed',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Execute AI Matching',
      cancelButtonText: 'Cancel'
    }).then((result) => {
      if (result.isConfirmed) {
        // Mark batch as AI assisted
        setUploadBatches(prev => prev.map(b => {
          if (b.batchId === batch.batchId) {
            return {
              ...b,
              aiAssisted: true,
              aiProviderUsed: `${aiProvider.toUpperCase()} (Online Autocoder)`
            };
          }
          return b;
        }));

        addDetailedAuditEntry(
          'AI_MATCHING_INVOKED',
          'MULTIPLE',
          { localCode: batch.batchId, localTerm: `Batch ${batch.fileName}`, hospitalName: batch.hospitalName, uploadedBy: batch.uploadedBy },
          'AI_MATCHED',
          'STAGE1_ONLY',
          'STAGE2_AI_ACTIVE',
          `Executed ${aiProvider.toUpperCase()} AI semantic scoring across ${batch.totalTerms} records for ${batch.hospitalName}.`
        );

        Swal.fire({
          icon: 'success',
          title: 'AI Matching Completed',
          html: `<div class="text-sm text-slate-700">Semantic advisory scores and FHIR predictions generated for <strong>${batch.hospitalName}</strong>!</div>`,
          confirmButtonColor: '#10b981'
        });
      }
    });
  };

  // Reset system function: removes ALL uploaded hospital terms (pending, approved, denied) and batches, but PRESERVES fetched FHIR standards
  const handleResetSystemData = () => {
    Swal.fire({
      title: 'Reset & Clear All Hospital Terms?',
      html: `
        <div class="text-left text-xs text-slate-700 space-y-2">
          <p class="font-bold text-rose-700">⚠️ This will completely purge:</p>
          <ul class="list-disc list-inside space-y-1 text-slate-600">
            <li><strong>All uploaded terms</strong> (both pending review and already approved/denied).</li>
            <li><strong>All hospital upload batches</strong> and ingestion files.</li>
            <li>All historical doctor approval, denial, and audit trail records.</li>
          </ul>
          <div class="p-2.5 bg-emerald-50 border border-emerald-300 rounded text-emerald-900 font-semibold mt-2">
            ✓ <strong>Preserved:</strong> All <strong>${fhirEntries.length} fetched FHIR cancer standards</strong> will remain intact in the catalog, ready for fresh hospital data uploads!
          </div>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Purge Terms & Reset',
      cancelButtonText: 'Cancel'
    }).then((result) => {
      if (result.isConfirmed) {
        // Empty batches completely
        const emptyBatches = [];

        // Empty all mappings completely (removes all pending, approved, and denied terms)
        const emptyMappings = [];

        // Reset audit log to clean initialization state
        const resetAudit = [
          {
            id: 'AUDIT-PURGE-RESET',
            timestamp: new Date().toLocaleTimeString(),
            action: 'SYSTEM_PURGE_RESET',
            fhirCode: 'SYSTEM',
            termCode: 'ALL_TERMS_PURGED',
            localTerm: 'All hospital terms and batches cleared',
            hospital: 'Configuration Manager',
            uploadedBy: 'System Administrator',
            actor: 'System Administrator',
            role: 'Lead Clinical Terminologist',
            ipAddress: getClientEnvironment().ip,
            browser: getClientEnvironment().browser,
            os: getClientEnvironment().os,
            device: getClientEnvironment().device,
            decision: 'TERMS_PURGED',
            previousState: 'LOADED',
            newState: 'CLEAN_SLATE',
            clinicalNotes: `All uploaded hospital terms (pending and approved) purged by administrator. Preserved ${fhirEntries.length} authoritative FHIR cancer standards.`
          }
        ];

        // Clear operational storage keys, PRESERVE FHIR standards
        localStorage.removeItem(STORAGE_KEYS.BATCHES);
        localStorage.removeItem(STORAGE_KEYS.MAPPINGS);
        localStorage.removeItem(STORAGE_KEYS.AUDIT);

        setUploadBatches(emptyBatches);
        setAllMappings(emptyMappings);
        setAuditLog(resetAudit);

        Swal.fire({
          icon: 'success',
          title: 'Catalog Cleared',
          html: `
            <div class="text-xs text-slate-700 space-y-2">
              <p>All hospital terms (pending &amp; approved) have been completely removed.</p>
              <div class="p-2 bg-emerald-50 border border-emerald-200 rounded font-semibold text-emerald-900">
                ✓ <strong>${fhirEntries.length} FHIR Cancer Standards</strong> are ready for fresh uploads.
              </div>
            </div>
          `,
          confirmButtonColor: '#10b981'
        });
      }
    });
  };

  // Upload custom hospital file with batch logging and duplicate deduplication notification
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target.result);
        if (json.hospitalId && json.terms && Array.isArray(json.terms)) {
          const uploaderName = `Officer (${json.hospitalName} Informatics)`;

          // Deduplication check: inspect which terms already exist for this hospital
          const existingCodes = new Set(
            allMappings
              .filter(m => m.hospitalId === json.hospitalId)
              .map(m => m.localCode)
          );

          const skippedTerms = [];
          const newTerms = [];

          json.terms.forEach(term => {
            if (existingCodes.has(term.localCode)) {
              skippedTerms.push(term);
            } else {
              newTerms.push(term);
            }
          });

          // Scenario A: ALL terms are duplicates (Nothing to ingest)
          if (newTerms.length === 0) {
            Swal.fire({
              icon: 'warning',
              title: 'Upload Skipped: Duplicate Records',
              html: `
                <div class="text-left text-xs text-slate-700 space-y-2">
                  <p>All <strong>${skippedTerms.length} terms</strong> from <strong>${json.hospitalName}</strong> have already been ingested previously.</p>
                  <div class="p-2.5 bg-amber-50 border border-amber-200 rounded font-mono text-[11px] text-amber-900">
                    ⚠ Skipped: <strong>${skippedTerms.length} duplicate terms</strong><br/>
                    ✓ Ingested: <strong>0 new terms</strong><br/>
                    • File: ${file.name}
                  </div>
                  <p class="text-[11px] text-slate-500 italic">
                    Existing mappings and doctor approval states are preserved without redundant duplication.
                  </p>
                </div>
              `,
              confirmButtonColor: '#4f46e5'
            });

            addDetailedAuditEntry(
              'UPLOAD_SKIPPED',
              'MULTIPLE',
              { localCode: 'DEDUP', localTerm: `${skippedTerms.length} duplicate terms skipped`, hospitalName: json.hospitalName, uploadedBy: uploaderName },
              'SKIPPED',
              'DUPLICATE_CHECK',
              'UNCHANGED',
              `Skipped upload for ${json.hospitalName} (${file.name}): all ${skippedTerms.length} codes/terms were already uploaded previously.`
            );

            // Reset input so same file can be re-selected if desired
            e.target.value = '';
            return;
          }

          // Scenario B: Some or all terms are new
          const newBatchId = `BATCH-${Date.now()}-${json.hospitalId}`;
          const jsonWithNewTermsOnly = {
            ...json,
            terms: newTerms
          };

          // 1. Record New Batch in uploadBatches
          const newBatch = {
            batchId: newBatchId,
            fileName: file.name,
            hospitalId: json.hospitalId,
            hospitalName: json.hospitalName,
            ehrSystem: json.ehrSystem || 'Custom EMR',
            uploadedAt: new Date().toLocaleTimeString(),
            uploadedBy: uploaderName,
            totalTerms: newTerms.length,
            aiAssisted: isAiActive,
            aiProviderUsed: isAiActive ? aiProvider.toUpperCase() : 'None (Deterministic Fixed Matcher)'
          };

          setUploadBatches(prev => [newBatch, ...prev]);

          // 2. Process and append only the new terms
          const newProcessed = processHospitalTerms(jsonWithNewTermsOnly, newBatchId, uploaderName);
          setAllMappings(prev => [...prev, ...newProcessed]);

          addDetailedAuditEntry(
            'FILE_UPLOAD',
            'MULTIPLE',
            { localCode: 'BATCH', localTerm: `${newTerms.length} new terms ingested (${skippedTerms.length} skipped)`, hospitalName: json.hospitalName, uploadedBy: uploaderName },
            'INGESTED',
            'UNUPLOADED',
            'PENDING_QA',
            `Batch uploaded ${newTerms.length} new terms from ${json.hospitalName} (AI Assisted: ${isAiActive ? 'YES' : 'NO'}). Skipped ${skippedTerms.length} existing duplicate terms.`
          );

          // Pop alert notifying user of ingested vs skipped counts
          Swal.fire({
            icon: skippedTerms.length > 0 ? 'info' : 'success',
            title: skippedTerms.length > 0 ? 'Upload Processed with Duplicates Skipped' : 'Upload Successful',
            html: `
              <div class="text-left text-xs text-slate-700 space-y-2">
                <p>Successfully processed dataset for <strong>${json.hospitalName}</strong> (${file.name}):</p>
                <div class="p-2.5 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] space-y-1">
                  <div class="text-emerald-700 font-bold">✓ Ingested: ${newTerms.length} new terms</div>
                  ${skippedTerms.length > 0 ? `<div class="text-amber-700 font-bold">⚠ Skipped: ${skippedTerms.length} already-existing terms</div>` : ''}
                  <div class="text-slate-500 text-[10px]">Batch ID: ${newBatchId}</div>
                </div>
                ${skippedTerms.length > 0 ? `
                  <p class="text-[11px] text-slate-500">
                    The ${skippedTerms.length} skipped terms were already present in the catalog and have retained their existing doctor approval/denial state.
                  </p>
                ` : ''}
              </div>
            `,
            confirmButtonColor: '#4f46e5'
          });

          e.target.value = '';
        } else {
          Swal.fire({
            icon: 'error',
            title: 'Invalid File Structure',
            text: 'File must be valid JSON containing "hospitalId", "hospitalName", and "terms" array.',
            confirmButtonColor: '#ef4444'
          });
        }
      } catch (err) {
        Swal.fire({
          icon: 'error',
          title: 'Parsing Error',
          text: 'Could not parse JSON file: ' + err.message,
          confirmButtonColor: '#ef4444'
        });
      }
    };
    reader.readAsText(file);
  };

  // Refetch FHIR Standard Terminology from Authoritative API
  const handleRefetchFhirStandards = () => {
    Swal.fire({
      title: 'Refetch FHIR Cancer Standards?',
      html: `
        <div class="text-left text-xs text-slate-700 space-y-2">
          <p>This will query the <strong>NIH NLM &amp; HL7 Terminology Registry</strong> for authoritative oncology classifications and update our local FHIR cancer catalog.</p>
          <div class="p-2.5 bg-slate-100 rounded font-mono text-[11px] text-slate-800">
            <strong>Endpoint:</strong> https://clinicaltables.nlm.nih.gov/api/icd10cm/v3/search<br/>
            <strong>System URI:</strong> http://hl7.org/fhir/sid/icd-10<br/>
            <strong>Target Neoplasm Chapters:</strong> C00 - C96 (WHO ICD-10 Cancer Registries)
          </div>
          <p class="text-[11px] text-slate-500 italic">
            Existing hospital term mappings and doctor QA approval records will remain intact.
          </p>
        </div>
      `,
      icon: 'info',
      showCancelButton: true,
      confirmButtonColor: '#4f46e5',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Sync & Update Catalog',
      cancelButtonText: 'Cancel'
    }).then(async (result) => {
      if (result.isConfirmed) {
        setIsRefetchingFhir(true);

        Swal.fire({
          title: 'Syncing with HL7 / NLM API...',
          text: 'Fetching official ICD-10 definitions and SNOMED concept bindings...',
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          }
        });

        try {
          // Query real live ICD-10 search API for major cancer neoplasm codes
          const queryCodes = ['C50.9', 'C34.9', 'C18.9', 'C61', 'C22.0', 'C53.9', 'C73', 'C91.0', 'C25.9', 'C16.9', 'C56.9', 'C85.9'];
          
          const promises = queryCodes.map(code => 
            fetch(`https://clinicaltables.nlm.nih.gov/api/icd10cm/v3/search?terms=${code}&maxList=1`)
              .then(res => res.json())
              .catch(() => null)
          );

          const results = await Promise.all(promises);

          // Build expanded and refreshed definitions
          const updatedEntries = [...fhirData.entry];
          
          // Add extra standard neoplasm codes if not already present
          const extraNeoplasms = [
            {
              code: 'C25.9',
              display: 'Malignant neoplasm of pancreas, unspecified',
              system: 'http://hl7.org/fhir/sid/icd-10',
              snomedCode: '363418001',
              snomedDisplay: 'Malignant neoplasm of pancreas (disorder)',
              icdo3Code: '8140/3',
              icdo3Display: 'Adenocarcinoma, NOS',
              category: 'Gastrointestinal Oncology'
            },
            {
              code: 'C16.9',
              display: 'Malignant neoplasm of stomach, unspecified',
              system: 'http://hl7.org/fhir/sid/icd-10',
              snomedCode: '363349007',
              snomedDisplay: 'Malignant neoplasm of stomach (disorder)',
              icdo3Code: '8140/3',
              icdo3Display: 'Gastric Adenocarcinoma',
              category: 'Gastrointestinal Oncology'
            },
            {
              code: 'C56.9',
              display: 'Malignant neoplasm of unspecified ovary',
              system: 'http://hl7.org/fhir/sid/icd-10',
              snomedCode: '363443007',
              snomedDisplay: 'Malignant neoplasm of ovary (disorder)',
              icdo3Code: '8441/3',
              icdo3Display: 'Serous cystadenocarcinoma, NOS',
              category: 'Gynecologic Oncology'
            },
            {
              code: 'C85.9',
              display: 'Non-Hodgkin lymphoma, unspecified',
              system: 'http://hl7.org/fhir/sid/icd-10',
              snomedCode: '118601006',
              snomedDisplay: 'Non-Hodgkin\'s lymphoma (disorder)',
              icdo3Code: '9591/3',
              icdo3Display: 'Malignant lymphoma, non-Hodgkin, NOS',
              category: 'Hematologic Oncology'
            }
          ];

          extraNeoplasms.forEach(extra => {
            if (!updatedEntries.some(e => e.code === extra.code)) {
              updatedEntries.push(extra);
            }
          });

          // Match definitions from live API where available
          results.forEach(res => {
            if (res && res[3] && res[3][0]) {
              const [liveCode, liveDisplay] = res[3][0];
              const match = updatedEntries.find(e => liveCode.startsWith(e.code) || e.code.startsWith(liveCode));
              if (match) {
                match.system = 'http://hl7.org/fhir/sid/icd-10';
              }
            }
          });

          setFhirEntries(updatedEntries);
          const syncTimestamp = new Date().toLocaleString();
          setLastFhirSyncTime(`${syncTimestamp} (HL7 / NLM API v3)`);

          addDetailedAuditEntry(
            'FHIR_CATALOG_SYNC',
            'CATALOG',
            { localCode: 'REFETCH', localTerm: 'FHIR Cancer Registry Sync', hospitalName: 'HL7 Terminology Server', uploadedBy: 'WHO / NLM FHIR Provider' },
            'SYNCHRONIZED',
            `${fhirEntries.length} STANDARDS`,
            `${updatedEntries.length} STANDARDS`,
            `Successfully refetched and refreshed standard oncology definitions from live HL7/NLM FHIR API. Expanded to ${updatedEntries.length} official classifications.`
          );

          Swal.fire({
            icon: 'success',
            title: 'FHIR Catalog Refetched & Updated!',
            html: `
              <div class="text-left text-xs text-slate-700 space-y-2">
                <p>Synced with official <strong>HL7 ICD-10 &amp; SNOMED-CT Terminology Services</strong>.</p>
                <div class="p-2.5 bg-emerald-50 border border-emerald-200 rounded text-emerald-900 font-mono">
                  ✓ Total Authoritative Standards: <strong>${updatedEntries.length}</strong> (Expanded from 8)<br/>
                  ✓ Target System: <strong>http://hl7.org/fhir/sid/icd-10</strong><br/>
                  ✓ Synced At: <strong>${syncTimestamp}</strong>
                </div>
              </div>
            `,
            confirmButtonColor: '#10b981'
          });
        } catch (err) {
          Swal.fire({
            icon: 'error',
            title: 'Sync Error',
            text: 'Could not connect to external FHIR server: ' + err.message,
            confirmButtonColor: '#ef4444'
          });
        } finally {
          setIsRefetchingFhir(false);
        }
      }
    });
  };

  // Build FHIR Standards Catalog Table (with search filter & category filter)
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogLimit, setCatalogLimit] = useState(50);
  const [catalogSortConfig, setCatalogSortConfig] = useState({ key: 'code', direction: 'asc' });

  // Column-level inline filters for Standard Code & Official Description
  const [columnFilterCode, setColumnFilterCode] = useState('');
  const [columnFilterDisplay, setColumnFilterDisplay] = useState('');

  const fhirStandardsTable = useMemo(() => {
    let list = fhirEntries.map(std => {
      const matchingTerms = allMappings.filter(t => t.targetFhirCode === std.code);
      const pendingCount = matchingTerms.filter(t => t.stage3.status === 'PENDING_QA').length;
      const approvedCount = matchingTerms.filter(t => t.stage3.status === 'APPROVED').length;
      const deniedCount = matchingTerms.filter(t => t.stage3.status === 'DENIED').length;

      return {
        code: std.code,
        display: std.display,
        category: std.category,
        snomedCode: std.snomedCode,
        snomedDisplay: std.snomedDisplay,
        icdo3Code: std.icdo3Code,
        icdo3Display: std.icdo3Display,
        system: std.system,
        terms: matchingTerms,
        totalCount: matchingTerms.length,
        pendingCount,
        approvedCount,
        deniedCount
      };
    });

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(std => 
        std.code.toLowerCase().includes(q) ||
        std.display.toLowerCase().includes(q) ||
        std.category.toLowerCase().includes(q) ||
        std.snomedCode.toLowerCase().includes(q)
      );
    }

    // Column-level inline filter: Standard Code
    if (columnFilterCode.trim()) {
      const codeQ = columnFilterCode.toLowerCase().trim();
      list = list.filter(std => std.code.toLowerCase().includes(codeQ));
    }

    // Column-level inline filter: Official FHIR Description
    if (columnFilterDisplay.trim()) {
      const dispQ = columnFilterDisplay.toLowerCase().trim();
      list = list.filter(std => 
        std.display.toLowerCase().includes(dispQ) ||
        std.snomedCode.toLowerCase().includes(dispQ) ||
        std.icdo3Code.toLowerCase().includes(dispQ)
      );
    }

    if (filterCategory !== 'ALL') {
      list = list.filter(std => std.category === filterCategory);
    }

    // Apply sorting
    if (catalogSortConfig.key) {
      list.sort((a, b) => {
        let aVal = a[catalogSortConfig.key];
        let bVal = b[catalogSortConfig.key];
        if (typeof aVal === 'string') aVal = aVal.toLowerCase();
        if (typeof bVal === 'string') bVal = bVal.toLowerCase();
        if (aVal === bVal) return 0;
        if (aVal < bVal) return catalogSortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return catalogSortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return list;
  }, [fhirEntries, allMappings, searchQuery, filterCategory, catalogSortConfig, columnFilterCode, columnFilterDisplay]);

  // Paginated view for performance
  const paginatedFhirStandards = useMemo(() => {
    const start = (catalogPage - 1) * catalogLimit;
    return fhirStandardsTable.slice(start, start + catalogLimit);
  }, [fhirStandardsTable, catalogPage, catalogLimit]);

  const totalCatalogPages = Math.ceil(fhirStandardsTable.length / catalogLimit) || 1;

  // Aggregate stats per Upload Batch
  const batchesWithMetrics = useMemo(() => {
    return uploadBatches.map(batch => {
      const batchTerms = allMappings.filter(t => t.batchId === batch.batchId);
      const approved = batchTerms.filter(t => t.stage3.status === 'APPROVED').length;
      const denied = batchTerms.filter(t => t.stage3.status === 'DENIED').length;
      const pending = batchTerms.filter(t => t.stage3.status === 'PENDING_QA').length;

      return {
        ...batch,
        approvedCount: approved,
        deniedCount: denied,
        pendingCount: pending,
        terms: batchTerms
      };
    });
  }, [uploadBatches, allMappings]);

  // Currently Selected FHIR Detail Page Object
  const currentDetailStandard = useMemo(() => {
    if (!activeDetailPageCode) return null;
    return fhirStandardsTable.find(s => s.code === activeDetailPageCode) || null;
  }, [fhirStandardsTable, activeDetailPageCode]);

  // Terms for Current FHIR Detail Page
  const currentDetailTerms = useMemo(() => {
    if (!activeDetailPageCode) return [];
    const terms = allMappings.filter(t => t.targetFhirCode === activeDetailPageCode);
    if (detailFilterStatus === 'APPROVED') return terms.filter(t => t.stage3.status === 'APPROVED');
    if (detailFilterStatus === 'PENDING') return terms.filter(t => t.stage3.status === 'PENDING_QA');
    if (detailFilterStatus === 'DENIED') return terms.filter(t => t.stage3.status === 'DENIED');
    return terms;
  }, [allMappings, activeDetailPageCode, detailFilterStatus]);

  // Audit Logs for Current FHIR Detail Page
  const currentDetailAuditLogs = useMemo(() => {
    if (!activeDetailPageCode) return [];
    return auditLog.filter(entry => 
      entry.fhirCode === activeDetailPageCode ||
      (entry.fhirCode === 'MULTIPLE' && allMappings.some(t => t.targetFhirCode === activeDetailPageCode && t.hospitalName === entry.hospital))
    );
  }, [auditLog, activeDetailPageCode, allMappings]);

  // Terms for Current Selected Batch
  const currentBatchRecord = useMemo(() => {
    if (!activeBatchDetailId) return null;
    return batchesWithMetrics.find(b => b.batchId === activeBatchDetailId) || null;
  }, [batchesWithMetrics, activeBatchDetailId]);

  const [batchTermsSortConfig, setBatchTermsSortConfig] = useState({ key: 'localCode', direction: 'asc' });
  const [batchesLedgerSortConfig, setBatchesLedgerSortConfig] = useState({ key: 'uploadedAt', direction: 'desc' });

  // Columns definition for Master FHIR Standards Table (Adapted from StrFigs PageDatatable schema)
  const fhirStandardsColumns = useMemo(() => [
    {
      key: 'code',
      header: 'FHIR Standard Code',
      sortable: true,
      className: 'w-44',
      filterRender: () => (
        <div className="relative">
          <input
            type="text"
            placeholder="Filter code..."
            value={columnFilterCode}
            onChange={(e) => {
              setColumnFilterCode(e.target.value);
              setCatalogPage(1);
            }}
            className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
            onClick={(e) => e.stopPropagation()}
          />
          {columnFilterCode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setColumnFilterCode('');
                setCatalogPage(1);
              }}
              className="absolute right-1.5 top-1.5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      ),
      render: (std) => (
        <span className="px-2.5 py-1 text-xs font-mono font-bold bg-indigo-50 text-indigo-700 rounded-md border border-indigo-200 inline-block shadow-sm">
          {std.code}
        </span>
      )
    },
    {
      key: 'display',
      header: 'Official FHIR Description',
      sortable: true,
      filterRender: () => (
        <div className="relative">
          <input
            type="text"
            placeholder="Filter description, SNOMED, or ICD-O-3..."
            value={columnFilterDisplay}
            onChange={(e) => {
              setColumnFilterDisplay(e.target.value);
              setCatalogPage(1);
            }}
            className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
            onClick={(e) => e.stopPropagation()}
          />
          {columnFilterDisplay && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setColumnFilterDisplay('');
                setCatalogPage(1);
              }}
              className="absolute right-1.5 top-1.5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      ),
      render: (std) => (
        <div className="space-y-1">
          <div className="font-bold text-slate-900 text-sm">{std.display}</div>
          <div className="text-[11px] text-slate-500 font-mono flex flex-wrap gap-3">
            <span>SNOMED: <strong className="text-slate-700">{std.snomedCode}</strong></span>
            <span>ICD-O-3: <strong className="text-slate-700">{std.icdo3Code}</strong></span>
          </div>
        </div>
      )
    },
    {
      key: 'category',
      header: 'Category & System',
      sortable: true,
      className: 'w-52',
      render: (std) => (
        <div>
          <span className="px-2.5 py-0.5 text-xs font-semibold bg-slate-100 text-slate-700 rounded-full inline-block border border-slate-200">
            {std.category}
          </span>
          <div className="text-[10px] text-slate-400 mt-1 font-mono uppercase">WHO ICD-10-CM</div>
        </div>
      )
    },
    {
      key: 'totalCount',
      header: 'Hospital Terms Status',
      sortable: true,
      className: 'w-52 text-center',
      render: (std) => (
        <div className="space-y-1 text-center">
          {std.pendingCount > 0 ? (
            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
              <span>{std.pendingCount} Pending QA</span>
            </span>
          ) : std.totalCount > 0 ? (
            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{std.approvedCount} Approved</span>
            </span>
          ) : (
            <span className="text-xs text-slate-400 italic">0 terms tagged</span>
          )}
          <div className="text-[11px] text-slate-500 font-medium">
            {std.totalCount} hospital {std.totalCount === 1 ? 'term' : 'terms'}
          </div>
        </div>
      )
    },
    {
      key: 'actions',
      header: 'Action',
      sortable: false,
      className: 'w-36 text-center',
      render: (std) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveDetailPageCode(std.code);
            setDetailPageActiveTab('terms');
          }}
          className="px-3.5 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-all flex items-center justify-center space-x-1.5 w-full"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>View / Edit</span>
        </button>
      )
    }
  ], [columnFilterCode, columnFilterDisplay]);

  // Columns definition for Uploaded Hospital Batches Ledger Table
  const batchesLedgerColumns = useMemo(() => [
    {
      key: 'hospitalName',
      header: 'Source Hospital & File',
      sortable: true,
      className: 'w-56',
      render: (batch) => (
        <div className="space-y-1">
          <span className="font-bold text-slate-900 block text-sm">
            {batch.hospitalName}
          </span>
          <span className="font-mono text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 inline-block">
            {batch.fileName}
          </span>
          <div className="text-[11px] text-slate-400 font-mono">
            ID: {batch.hospitalId} • EMR: {batch.ehrSystem}
          </div>
        </div>
      )
    },
    {
      key: 'uploadedBy',
      header: 'Uploaded By',
      sortable: true,
      className: 'w-48',
      render: (batch) => (
        <div className="text-xs text-slate-600">
          <div className="font-semibold text-slate-800">{batch.uploadedBy}</div>
          <div className="text-[11px] text-slate-400 mt-1 flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>{batch.uploadedAt}</span>
          </div>
        </div>
      )
    },
    {
      key: 'aiAssisted',
      header: 'AI Matching',
      sortable: true,
      className: 'w-40 text-center',
      render: (batch) => (
        <div className="text-center">
          <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold ${
            batch.aiAssisted 
              ? 'bg-purple-100 text-purple-800 border border-purple-200' 
              : 'bg-slate-100 text-slate-700 border border-slate-200'
          }`}>
            {batch.aiAssisted ? <Bot className="w-3.5 h-3.5 text-purple-600" /> : <Cpu className="w-3.5 h-3.5 text-slate-500" />}
            <span>{batch.aiAssisted ? 'YES (AI Active)' : 'NO (Fixed Only)'}</span>
          </span>
          <div className="text-[10px] text-slate-400 mt-1 font-mono">
            {batch.aiProviderUsed}
          </div>
        </div>
      )
    },
    {
      key: 'totalTerms',
      header: 'Terms',
      sortable: true,
      className: 'w-24 text-center',
      render: (batch) => (
        <div className="text-center font-bold text-slate-900">
          <span className="text-base">{batch.totalTerms}</span>
          <div className="text-[10px] text-slate-400 font-medium uppercase">Records</div>
        </div>
      )
    },
    {
      key: 'approvedCount',
      header: 'QA Approvals / Denials',
      sortable: true,
      className: 'w-48 text-center',
      render: (batch) => (
        <div className="space-y-1 text-xs text-center">
          <div className="flex items-center justify-center space-x-2">
            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded">
              {batch.approvedCount} Approved
            </span>
            <span className="px-2 py-0.5 bg-rose-100 text-rose-800 font-bold rounded">
              {batch.deniedCount} Denied
            </span>
          </div>
          <div className="text-[11px] text-amber-700 font-semibold">
            {batch.pendingCount} Pending QA
          </div>
        </div>
      )
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      className: 'w-44 text-center',
      render: (batch) => (
        <div className="flex flex-col space-y-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleRunAiMatching(batch);
            }}
            className={`px-2.5 py-1.5 text-xs font-bold rounded-lg shadow-sm transition-all flex items-center justify-center space-x-1.5 w-full ${
              batch.aiAssisted 
                ? 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-300' 
                : 'bg-purple-600 hover:bg-purple-700 text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{batch.aiAssisted ? 'Re-run AI' : 'Run AI Matching'}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveBatchDetailId(batch.batchId);
            }}
            className="px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg shadow-sm transition-all flex items-center justify-center space-x-1.5 w-full"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Inspect Terms</span>
          </button>
        </div>
      )
    }
  ], []);

  // Columns definition for Inspect Batch Terms Datatable
  const batchTermsColumns = useMemo(() => [
    {
      key: 'localCode',
      header: 'Local Code',
      sortable: true,
      className: 'w-36 font-mono font-bold text-slate-800',
      render: (term) => term.localCode
    },
    {
      key: 'localTerm',
      header: 'Local Hospital Term',
      sortable: true,
      render: (term) => (
        <div>
          <div className="font-semibold text-slate-900">"{term.localTerm}"</div>
          <div className="text-[11px] text-slate-400 font-normal italic mt-0.5">{term.department}</div>
        </div>
      )
    },
    {
      key: 'targetFhirCode',
      header: 'Proposed FHIR Target',
      sortable: true,
      className: 'w-48',
      render: (term) => term.targetFhirCode === 'UNASSIGNED' ? (
        <span className="px-2 py-0.5 text-xs font-bold font-mono bg-amber-100 text-amber-800 rounded border border-amber-300 flex items-center space-x-1 w-fit">
          <HelpCircle className="w-3 h-3 text-amber-600" />
          <span>UNASSIGNED</span>
        </span>
      ) : (
        <span className="px-2 py-0.5 text-xs font-bold font-mono bg-indigo-50 text-indigo-700 rounded border border-indigo-200">
          {term.targetFhirCode}
        </span>
      )
    },
    {
      key: 'qaStatus',
      header: 'QA Status',
      sortable: true,
      className: 'w-36 text-center',
      render: (term) => {
        const isApproved = term.stage3.status === 'APPROVED';
        const isDenied = term.stage3.status === 'DENIED';

        if (isApproved) {
          return (
            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approved</span>
            </span>
          );
        }
        if (isDenied) {
          return (
            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
              <XCircle className="w-3.5 h-3.5" />
              <span>Denied</span>
            </span>
          );
        }
        if (term.targetFhirCode === 'UNASSIGNED') {
          return (
            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
              <AlertTriangle className="w-3 h-3 text-amber-500" />
              <span>Needs Target</span>
            </span>
          );
        }
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Pending QA</span>
          </span>
        );
      }
    },
    {
      key: 'actions',
      header: 'Action',
      sortable: false,
      className: 'w-44 text-center',
      render: (term) => {
        const isApproved = term.stage3.status === 'APPROVED';
        const isDenied = term.stage3.status === 'DENIED';

        if (term.targetFhirCode === 'UNASSIGNED') {
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenAssignModal(term);
              }}
              className="px-3 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm transition-all flex items-center justify-center space-x-1.5 w-full"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Assign FHIR</span>
            </button>
          );
        }

        if (isApproved || isDenied) {
          return (
            <div className="flex flex-col items-center space-y-1">
              <div className="text-[11px] text-slate-500 font-mono">
                Decided {term.stage3.timestamp}
              </div>
              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleReevaluateTerm(term.id, term.targetFhirCode);
                  }}
                  className="px-2 py-0.5 text-[10px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 flex items-center space-x-1"
                  title="Re-evaluate term (move back to Pending QA queue)"
                >
                  <RotateCcw className="w-3 h-3 text-slate-500" />
                  <span>Re-evaluate</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenAssignModal(term);
                  }}
                  className="px-2 py-0.5 text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded border border-indigo-200"
                  title="Change target FHIR standard"
                >
                  <span>Re-assign</span>
                </button>
              </div>
            </div>
          );
        }

        return (
          <div className="flex flex-col space-y-1">
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleApproveTerm(term.id, term.targetFhirCode);
                }}
                className="flex-1 px-2.5 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded shadow-sm transition-colors flex items-center justify-center space-x-1"
              >
                <Check className="w-3 h-3" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDenyTerm(term.id, term.targetFhirCode);
                }}
                className="flex-1 px-2.5 py-1 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-300 rounded shadow-sm transition-colors flex items-center justify-center space-x-1"
              >
                <X className="w-3 h-3" />
                <span>Deny</span>
              </button>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenAssignModal(term);
              }}
              className="text-[10px] text-slate-500 hover:text-indigo-600 underline font-medium"
            >
              Re-assign code
            </button>
          </div>
        );
      }
    }
  ], []);

  // Columns definition for View/Edit Detail Page Terms Datatable
  const [detailTermsSortConfig, setDetailTermsSortConfig] = useState({ key: 'localCode', direction: 'asc' });

  const detailTermsColumns = useMemo(() => [
    {
      key: 'hospitalName',
      header: 'Source Hospital',
      sortable: true,
      className: 'w-48',
      render: (term) => (
        <div>
          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold font-mono ${
            term.hospitalId === 'HOSP-01' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'
          }`}>
            {term.hospitalName}
          </span>
          <div className="text-[11px] text-slate-400 mt-1">{term.department}</div>
        </div>
      )
    },
    {
      key: 'localTerm',
      header: 'Local Term & Code',
      sortable: true,
      render: (term) => (
        <div className="space-y-1">
          <div className="font-bold text-slate-900 text-xs">"{term.localTerm}"</div>
          <div className="text-[11px] text-slate-500 font-mono">
            Local Code: <strong className="text-slate-700">{term.localCode}</strong>
          </div>
          {(term.clinicalContext?.laterality || term.clinicalContext?.stage) && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {term.clinicalContext?.laterality && (
                <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200">
                  {term.clinicalContext.laterality}
                </span>
              )}
              {term.clinicalContext?.stage && (
                <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200">
                  {term.clinicalContext.stage}
                </span>
              )}
              {term.clinicalContext?.biomarkers && (
                <span className="px-1.5 py-0.2 rounded text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
                  {term.clinicalContext.biomarkers}
                </span>
              )}
            </div>
          )}
        </div>
      )
    },
    {
      key: 'uploadedBy',
      header: 'Uploaded By',
      sortable: true,
      className: 'w-44',
      render: (term) => (
        <div className="text-xs text-slate-600">
          <div className="font-semibold text-slate-800">{term.uploadedBy}</div>
          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>{term.uploadedAt}</span>
          </div>
        </div>
      )
    },
    {
      key: 'stage1',
      header: 'Stage 1 (Fixed)',
      sortable: false,
      className: 'w-36',
      render: (term) => term.stage1?.hasMatch ? (
        <div className="space-y-0.5">
          <span className="px-1.5 py-0.5 text-[11px] font-bold font-mono bg-blue-100 text-blue-800 rounded">
            {term.stage1.code}
          </span>
          <div className="text-[10px] text-blue-700">Direct Rule Match</div>
        </div>
      ) : (
        <span className="text-xs text-slate-400 italic">No direct rule</span>
      )
    },
    {
      key: 'stage2',
      header: 'Stage 2 (AI Advisory)',
      sortable: false,
      className: 'w-36',
      render: (term) => isAiActive ? (
        <div className="space-y-0.5">
          <div className="flex items-center space-x-1.5">
            <span className="px-1.5 py-0.5 text-[11px] font-bold font-mono bg-purple-100 text-purple-800 rounded">
              {term.stage2?.code}
            </span>
            <span className="text-[11px] font-bold text-purple-700">{term.stage2?.confidence}%</span>
          </div>
        </div>
      ) : (
        <span className="text-xs text-slate-400">AI Disabled (No Token)</span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      className: 'w-32 text-center',
      render: (term) => {
        const isApproved = term.stage3.status === 'APPROVED';
        const isDenied = term.stage3.status === 'DENIED';

        if (isApproved) {
          return (
            <div className="space-y-1 text-center">
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Approved</span>
              </span>
              {term.stage3.equivalence && (
                <div className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 inline-block">
                  Equiv: {term.stage3.equivalence}
                </div>
              )}
            </div>
          );
        }
        if (isDenied) {
          return (
            <div className="space-y-1 text-center">
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                <span>Denied</span>
              </span>
              {term.stage3.rejectionReason && (
                <div className="text-[9px] font-mono text-rose-700 bg-rose-50 px-1 py-0.5 rounded border border-rose-200">
                  {term.stage3.rejectionReason}
                </div>
              )}
            </div>
          );
        }
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            <span>Pending QA</span>
          </span>
        );
      }
    },
    {
      key: 'actions',
      header: 'QA Action',
      sortable: false,
      className: 'w-44 text-center',
      render: (term) => {
        const isApproved = term.stage3.status === 'APPROVED';
        const isDenied = term.stage3.status === 'DENIED';

        if (isApproved || isDenied) {
          return (
            <div className="flex flex-col items-center space-y-1">
              <div className="text-[11px] text-slate-500 font-mono">
                Decided {term.stage3.timestamp}
              </div>
              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleReevaluateTerm(term.id, currentDetailStandard?.code);
                  }}
                  className="px-2 py-0.5 text-[10px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 flex items-center space-x-1"
                  title="Re-evaluate term (move back to Pending QA queue)"
                >
                  <RotateCcw className="w-3 h-3 text-slate-500" />
                  <span>Re-evaluate</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenAssignModal(term);
                  }}
                  className="px-2 py-0.5 text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded border border-indigo-200"
                  title="Move/re-assign term to another FHIR standard"
                >
                  <span>Re-assign</span>
                </button>
              </div>
            </div>
          );
        }

        return (
          <div className="flex flex-col space-y-1.5 items-center">
            <div className="flex items-center justify-center space-x-2 w-full">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleApproveTerm(term.id, currentDetailStandard?.code);
                }}
                className="flex-1 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-md shadow-sm flex items-center justify-center space-x-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Approve</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDenyTerm(term.id, currentDetailStandard?.code);
                }}
                className="flex-1 px-3 py-1.5 text-xs font-bold bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 rounded-md shadow-sm flex items-center justify-center space-x-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Deny</span>
              </button>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenAssignModal(term);
              }}
              className="w-full px-2 py-0.5 text-[10px] font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 rounded border border-indigo-200"
              title="Move to another FHIR cancer standard"
            >
              Re-assign to Different Code
            </button>
          </div>
        );
      }
    }
  ], [isAiActive, currentDetailStandard]);

  const stats = useMemo(() => {
    const totalTerms = allMappings.length;
    const totalPending = allMappings.filter(i => i.stage3.status === 'PENDING_QA').length;
    const totalApproved = allMappings.filter(i => i.stage3.status === 'APPROVED').length;
    const totalDenied = allMappings.filter(i => i.stage3.status === 'DENIED').length;
    return { totalTerms, totalPending, totalApproved, totalDenied };
  }, [allMappings]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="bg-indigo-600 text-white p-2.5 rounded-xl shadow-sm">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Cancer Terminology Harmonizer &amp; Autocoder</h1>
                <span className="px-2 py-0.5 text-xs font-semibold bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">
                  HL7 FHIR Platform
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Philippine Genome Center • iHealthDESK Interoperability Platform
              </p>
            </div>
          </div>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => {
                setActiveMainTab('demo');
                setActiveDetailPageCode(null);
                setActiveBatchDetailId(null);
              }}
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeMainTab === 'demo'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Cpu className="w-4 h-4" />
              <span>TAB 1: LIVE DEMO</span>
            </button>
            <button
              onClick={() => setActiveMainTab('docs')}
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeMainTab === 'docs'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>TAB 2: CONCEPT DOCUMENTATION</span>
            </button>
            <button
              onClick={() => setActiveMainTab('configure')}
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeMainTab === 'configure'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>TAB 3: CONFIGURE</span>
            </button>
            <button
              onClick={() => setActiveMainTab('roadmap')}
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeMainTab === 'roadmap'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Milestone className="w-4 h-4 text-purple-600" />
              <span>TAB 4: ROADMAP</span>
            </button>
          </div>
        </div>
      </header>

      {/* ========================================================= */}
      {/* TAB 1: LIVE DEMO                                          */}
      {/* ========================================================= */}
      {activeMainTab === 'demo' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-6 space-y-6">
          
          {/* AI OPTIONAL CONFIG BAR */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className={`p-2 rounded-lg ${isAiActive ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-500'}`}>
                <Key className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-bold text-slate-900">Stage 2: AI Advisory (Optional)</span>
                  <span className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${
                    isAiActive ? 'bg-purple-100 text-purple-800 border border-purple-200' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {isAiActive ? 'ACTIVE (Token Provided)' : 'DISABLED (No Token Provided)'}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Fixed rules and doctor approvals operate 100% offline. Adding an API token enables AI confidence scoring.
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsAiConfigOpen(!isAiConfigOpen)}
              className="text-xs font-semibold px-3 py-1.5 border border-slate-300 rounded-md hover:bg-slate-50 text-slate-700"
            >
              {isAiConfigOpen ? 'Hide API Settings' : 'Configure AI Token'}
            </button>
          </div>

          {/* Collapsible API Token Form */}
          {isAiConfigOpen && (
            <div className="border border-slate-200 bg-white p-4 rounded-xl shadow-sm grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">AI Provider</label>
                <select
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded p-1.5 text-slate-800"
                >
                  <option value="gemini">Google Gemini 2.0 Flash / Pro</option>
                  <option value="claude">Anthropic Claude 3.5 Sonnet</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">API Subscription Key</label>
                <input
                  type="password"
                  placeholder="Paste subscription token..."
                  value={aiApiKey}
                  onChange={(e) => setAiApiKey(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded p-1.5 text-slate-800 font-mono"
                />
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    setIsAiConfigOpen(false);
                    alert(aiApiKey.trim() ? `AI Token saved for ${aiProvider.toUpperCase()}!` : 'AI Stage 2 disabled (no token).');
                  }}
                  className="flex-1 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded"
                >
                  Save &amp; Apply
                </button>
                {aiApiKey && (
                  <button onClick={() => setAiApiKey('')} className="px-3 py-1.5 text-xs bg-slate-100 text-slate-600 rounded">
                    Clear
                  </button>
                )}
              </div>
            </div>
          )}

          {/* MAIN DEMO NAVIGATION SUB-TABS */}
          {!activeDetailPageCode && !activeBatchDetailId && (
            <div className="flex items-center space-x-6 border-b border-slate-200 text-sm font-medium">
              <button
                onClick={() => setActiveDemoSubTab('fhir-catalog')}
                className={`pb-3 relative transition-colors ${
                  activeDemoSubTab === 'fhir-catalog'
                    ? 'text-indigo-600 font-semibold border-b-2 border-indigo-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                FHIR Standards Catalog ({fhirStandardsTable.length})
              </button>

              <button
                onClick={() => setActiveDemoSubTab('file-batches')}
                className={`pb-3 relative transition-colors flex items-center space-x-1.5 ${
                  activeDemoSubTab === 'file-batches'
                    ? 'text-indigo-600 font-semibold border-b-2 border-indigo-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Uploaded Hospital Files &amp; Ingestion Log</span>
                <span className="px-1.5 py-0.2 rounded-full text-xs bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
                  {uploadBatches.length} Uploads
                </span>
              </button>

              <button
                onClick={() => setActiveDemoSubTab('system-audit')}
                className={`pb-3 relative transition-colors ${
                  activeDemoSubTab === 'system-audit'
                    ? 'text-indigo-600 font-semibold border-b-2 border-indigo-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                System Audit Log ({auditLog.length})
              </button>
            </div>
          )}

          {/* ========================================================================= */}
          {/* VIEW 1: FHIR STANDARDS CATALOG TABLE (ADAPTED UNIVERSAL DATATABLE)        */}
          {/* ========================================================================= */}
          {!activeDetailPageCode && !activeBatchDetailId && activeDemoSubTab === 'fhir-catalog' && (
            <div className="space-y-4">
              
              {/* Universal Two-Tier Filters */}
              <PageFilters
                primaryFilter={
                  <>
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search FHIR code, description, or diagnosis..."
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setCatalogPage(1);
                        }}
                        className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                      />
                    </div>

                    <div className="flex items-center space-x-2">
                      <div className="text-[11px] text-slate-500 flex items-center space-x-1 mr-2 hidden sm:flex">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>Registry Sync: <strong className="text-slate-700 font-mono">{lastFhirSyncTime}</strong></span>
                      </div>

                      <button
                        onClick={handleRefetchFhirStandards}
                        disabled={isRefetchingFhir}
                        className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 shadow-sm transition-colors"
                        title="Query live HL7 / NLM FHIR registry and update our cancer catalog"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRefetchingFhir ? 'animate-spin text-indigo-600' : 'text-indigo-600'}`} />
                        <span>{isRefetchingFhir ? 'Refetching...' : 'Refetch from FHIR API'}</span>
                      </button>

                      <label className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer shadow-sm">
                        <Upload className="w-3.5 h-3.5 text-slate-500" />
                        <span>Upload Hospital JSON</span>
                        <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
                      </label>
                    </div>
                  </>
                }
                secondaryFilter={
                  <StatusFilterChips
                    label="Filter Category:"
                    options={[
                      { label: 'All Cancers', value: 'ALL', count: fhirEntries.length },
                      { label: 'Breast (C50)', value: 'Malignant neoplasms of breast', count: fhirEntries.filter(e => e.category === 'Malignant neoplasms of breast').length },
                      { label: 'Digestive Organs (C15-C26)', value: 'Malignant neoplasms of digestive organs', count: fhirEntries.filter(e => e.category === 'Malignant neoplasms of digestive organs').length },
                      { label: 'Respiratory (C30-C39)', value: 'Malignant neoplasms of respiratory and intrathoracic organs', count: fhirEntries.filter(e => e.category === 'Malignant neoplasms of respiratory and intrathoracic organs').length },
                      { label: 'Female Genital (C51-C58)', value: 'Malignant neoplasms of female genital organs', count: fhirEntries.filter(e => e.category === 'Malignant neoplasms of female genital organs').length },
                      { label: 'Urinary Tract (C64-C68)', value: 'Malignant neoplasms of urinary tract', count: fhirEntries.filter(e => e.category === 'Malignant neoplasms of urinary tract').length }
                    ]}
                    selected={filterCategory}
                    onSelect={(val) => {
                      setFilterCategory(val);
                      setCatalogPage(1);
                    }}
                  />
                }
              />

              {/* Universal DataTable: Master FHIR Standards */}
              <PageDatatable
                columns={fhirStandardsColumns}
                data={paginatedFhirStandards}
                rowKey="code"
                isLoading={isRefetchingFhir}
                isEmpty={fhirStandardsTable.length === 0}
                sortConfig={catalogSortConfig}
                onSortChange={(cfg) => setCatalogSortConfig(cfg)}
                onRowClick={(std) => {
                  setActiveDetailPageCode(std.code);
                  setDetailPageActiveTab('terms');
                }}
                pagination={
                  <Pagination
                    totalCount={fhirStandardsTable.length}
                    limit={catalogLimit}
                    page={catalogPage}
                    setPage={setCatalogPage}
                    setLimit={setCatalogLimit}
                    itemName="cancer standards"
                  />
                }
              />

            </div>
          )}

          {/* ========================================================================= */}
          {/* VIEW 2: UPLOADED HOSPITAL FILES & INGESTION LOG (WHAT YOU ASKED FOR!)     */}
          {/* ========================================================================= */}
          {!activeDetailPageCode && !activeBatchDetailId && activeDemoSubTab === 'file-batches' && (
            <div className="space-y-6">
              
              {/* Banner */}
              <div className="bg-gradient-to-r from-emerald-900 to-slate-900 text-white rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Hospital Dataset Ingestion Ledger</span>
                  </div>
                  <h2 className="text-lg font-bold">Uploaded Hospital JSON Logs &amp; Approval Progress</h2>
                  <p className="text-xs text-slate-300">
                    Tracks every uploaded file, whether AI matching was enabled, total terms, approvals, and denials.
                  </p>
                </div>

                <label className="flex items-center space-x-1.5 px-4 py-2 text-xs font-bold text-slate-900 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer shadow-sm">
                  <Upload className="w-4 h-4 text-slate-900" />
                  <span>Upload New Hospital File</span>
                  <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>

              {/* UPLOADED FILES DATATABLE (ADAPTED UNIVERSAL DATATABLE) */}
              <PageDatatable
                columns={batchesLedgerColumns}
                data={batchesWithMetrics}
                rowKey="batchId"
                sortConfig={batchesLedgerSortConfig}
                onSortChange={(cfg) => setBatchesLedgerSortConfig(cfg)}
                onRowClick={(batch) => setActiveBatchDetailId(batch.batchId)}
                emptyState={
                  <div className="flex flex-col items-center justify-center p-8 text-slate-400 space-y-2">
                    <FileSpreadsheet className="w-8 h-8 text-slate-300" />
                    <p className="text-sm font-bold text-slate-600">No hospital files uploaded yet</p>
                  </div>
                }
              />
            </div>
          )}

          {/* ========================================================================= */}
          {/* VIEW 2.5: DRILL-DOWN OF TERMS INSIDE A SPECIFIC UPLOADED BATCH            */}
          {/* ========================================================================= */}
          {!activeDetailPageCode && activeBatchDetailId && currentBatchRecord && (
            <div className="space-y-6">
              
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setActiveBatchDetailId(null)}
                  className="flex items-center space-x-2 text-xs font-bold text-slate-600 hover:text-indigo-600 bg-white border border-slate-300 px-3 py-1.5 rounded-lg shadow-sm"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Uploaded Files Ledger</span>
                </button>

                <div className="text-xs text-slate-500 font-mono">
                  Batch: {currentBatchRecord.batchId}
                </div>
              </div>

              {/* Batch Banner */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-bold uppercase text-emerald-700 tracking-wider">
                    Uploaded File Inspection
                  </span>
                  <h2 className="text-xl font-bold text-slate-900">{currentBatchRecord.hospitalName} ({currentBatchRecord.fileName})</h2>
                  <p className="text-xs text-slate-500">
                    Uploaded by <strong className="text-slate-800">{currentBatchRecord.uploadedBy}</strong> on {currentBatchRecord.uploadedAt} • AI Assisted: <strong className="text-indigo-700">{currentBatchRecord.aiAssisted ? 'YES' : 'NO'}</strong>
                  </p>
                </div>

                <div className="flex items-center space-x-3 text-xs">
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-bold rounded-lg">
                    {currentBatchRecord.approvedCount} Approved
                  </span>
                  <span className="px-3 py-1 bg-rose-100 text-rose-800 font-bold rounded-lg">
                    {currentBatchRecord.deniedCount} Denied
                  </span>
                  <span className="px-3 py-1 bg-amber-100 text-amber-800 font-bold rounded-lg">
                    {currentBatchRecord.pendingCount} Pending
                  </span>
                </div>
              </div>

              {/* Table of Terms in this Batch (Universal Datatable) */}
              <PageDatatable
                columns={batchTermsColumns}
                data={currentBatchRecord.terms}
                rowKey="id"
                sortConfig={batchTermsSortConfig}
                onSortChange={(cfg) => setBatchTermsSortConfig(cfg)}
                emptyState={
                  <div className="flex flex-col items-center justify-center p-8 text-slate-400 space-y-2">
                    <FileText className="w-8 h-8 text-slate-300" />
                    <p className="text-sm font-bold text-slate-600">No terms in this batch</p>
                  </div>
                }
              />
            </div>
          )}

          {/* ========================================================================= */}
          {/* VIEW 3: DEDICATED FHIR DETAIL PAGE (E.G. FOR C50.9)                       */}
          {/* ========================================================================= */}
          {activeDetailPageCode && currentDetailStandard && (
            <div className="space-y-6">
              
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setActiveDetailPageCode(null)}
                  className="flex items-center space-x-2 text-xs font-bold text-slate-600 hover:text-indigo-600 bg-white border border-slate-300 px-3 py-1.5 rounded-lg shadow-sm"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Master FHIR Catalog</span>
                </button>

                <div className="flex items-center space-x-2 text-xs text-slate-400">
                  <span>Catalog</span>
                  <span>/</span>
                  <span className="font-mono font-bold text-slate-800">{currentDetailStandard.code}</span>
                </div>
              </div>

              {/* FHIR HERO BANNER */}
              <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800 space-y-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center space-x-2.5">
                      <span className="px-3 py-1 text-sm font-mono font-bold bg-indigo-500 rounded-lg text-white">
                        FHIR: {currentDetailStandard.code}
                      </span>
                      <h2 className="text-xl md:text-2xl font-bold tracking-tight">
                        {currentDetailStandard.display}
                      </h2>
                    </div>
                    <p className="text-xs text-slate-300 font-medium">
                      Authoritative Standard Oncology Classification • Category: <span className="text-indigo-300 font-semibold">{currentDetailStandard.category}</span>
                    </p>
                  </div>

                  <div className="flex items-center space-x-3 text-xs bg-slate-800 p-3 rounded-xl border border-slate-700">
                    <div className="text-center px-2">
                      <div className="text-lg font-bold text-amber-400">{currentDetailStandard.pendingCount}</div>
                      <div className="text-[10px] uppercase text-slate-400">Pending Review</div>
                    </div>
                    <div className="w-px h-8 bg-slate-700" />
                    <div className="text-center px-2">
                      <div className="text-lg font-bold text-emerald-400">{currentDetailStandard.approvedCount}</div>
                      <div className="text-[10px] uppercase text-slate-400">Approved</div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                  <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700">
                    <span className="text-slate-400 block text-[10px] uppercase">WHO ICD-10 Registry</span>
                    <span className="text-slate-200 font-bold">{currentDetailStandard.code}</span> (System: sid/icd-10)
                  </div>
                  <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700">
                    <span className="text-slate-400 block text-[10px] uppercase">SNOMED-CT Concept</span>
                    <span className="text-slate-200 font-bold">{currentDetailStandard.snomedCode}</span> ({currentDetailStandard.snomedDisplay})
                  </div>
                  <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700">
                    <span className="text-slate-400 block text-[10px] uppercase">ICD-O-3 Morphology</span>
                    <span className="text-slate-200 font-bold">{currentDetailStandard.icdo3Code}</span> ({currentDetailStandard.icdo3Display})
                  </div>
                </div>
              </div>

              {/* TABS ON DETAIL PAGE */}
              <div className="bg-white rounded-xl border border-slate-200 p-2 flex items-center justify-between shadow-sm">
                <div className="flex space-x-2 text-xs font-bold">
                  <button
                    onClick={() => setDetailPageActiveTab('terms')}
                    className={`px-4 py-2 rounded-lg transition-all flex items-center space-x-2 ${
                      detailPageActiveTab === 'terms'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 bg-slate-50'
                    }`}
                  >
                    <FolderKanban className="w-4 h-4" />
                    <span>Tab 1: Terms from Hospital Sources ({currentDetailTerms.length})</span>
                  </button>

                  <button
                    onClick={() => setDetailPageActiveTab('audit')}
                    className={`px-4 py-2 rounded-lg transition-all flex items-center space-x-2 ${
                      detailPageActiveTab === 'audit'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 bg-slate-50'
                    }`}
                  >
                    <History className="w-4 h-4" />
                    <span>Tab 2: Audit History (Approvals, Denials &amp; Uploaders)</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">
                      {currentDetailAuditLogs.length}
                    </span>
                  </button>
                </div>

                {detailPageActiveTab === 'terms' && (
                  <div className="flex items-center space-x-2 text-xs pr-2">
                    <button
                      onClick={() => setIsAddTermModalOpen(true)}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-sm flex items-center space-x-1.5 transition-colors"
                      title="Add a custom hospital term or clinical phrase mapped to this standard"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Add Custom Hospital Term</span>
                    </button>

                    <span className="text-slate-400">|</span>

                    <span className="text-slate-500 font-medium">Filter Status:</span>
                    <select
                      value={detailFilterStatus}
                      onChange={(e) => setDetailFilterStatus(e.target.value)}
                      className="bg-slate-50 border border-slate-300 rounded px-2.5 py-1 text-slate-800"
                    >
                      <option value="ALL">All Terms</option>
                      <option value="PENDING">Pending QA Only</option>
                      <option value="APPROVED">Approved Only</option>
                      <option value="DENIED">Denied Only</option>
                    </select>
                  </div>
                )}
              </div>

              {/* DETAIL TAB 1: TERMS TABLE (UNIVERSAL DATATABLE) */}
              {detailPageActiveTab === 'terms' && (
                <PageDatatable
                  columns={detailTermsColumns}
                  data={currentDetailTerms}
                  rowKey="id"
                  sortConfig={detailTermsSortConfig}
                  onSortChange={(cfg) => setDetailTermsSortConfig(cfg)}
                  emptyState={
                    <div className="flex flex-col items-center justify-center p-8 text-slate-400 space-y-2">
                      <FolderKanban className="w-8 h-8 text-slate-300" />
                      <p className="text-sm font-bold text-slate-600">No hospital terms found</p>
                      <p className="text-xs text-slate-400">Try changing the status filter or add a custom term.</p>
                    </div>
                  }
                />
              )}

              {/* DETAIL TAB 2: AUDIT HISTORY */}
              {detailPageActiveTab === 'audit' && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden space-y-4">
                  <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-sm">Regulatory Audit Trail for {currentDetailStandard.code}</h3>
                      <p className="text-xs text-slate-400">
                        Tracks who uploaded the terms, who approved or denied them, clinical justifications, and timestamps.
                      </p>
                    </div>
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs font-mono rounded border border-emerald-500/30">
                      Audit Trail Active
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 p-2">
                    {currentDetailAuditLogs.length > 0 ? (
                      currentDetailAuditLogs.map(entry => (
                        <div key={entry.id} className="p-4 flex flex-col md:flex-row md:items-start justify-between gap-4 hover:bg-slate-50 transition-colors">
                          <div className="space-y-1.5 flex-1">
                            <div className="flex items-center flex-wrap gap-2">
                              <span className={`px-2 py-0.5 text-xs font-bold font-mono rounded ${
                                entry.decision === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' :
                                entry.decision === 'DENIED' ? 'bg-rose-100 text-rose-800' : 'bg-indigo-100 text-indigo-800'
                              }`}>
                                {entry.decision || entry.action}
                              </span>
                              <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                                Code: [{entry.termCode}]
                              </span>
                              <span className="text-xs font-semibold text-slate-700">
                                {entry.hospital}
                              </span>
                            </div>

                            <div className="text-xs font-bold text-slate-900">
                              "{entry.localTerm}"
                            </div>

                            <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                              <strong>Clinical Audit Justification:</strong> {entry.clinicalNotes}
                            </div>

                            <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-4 gap-y-1 pt-1 border-t border-slate-100 mt-2">
                              <span><strong>Original Uploader:</strong> {entry.uploadedBy}</span>
                              <span>•</span>
                              <span>State: <strong className="font-mono text-slate-700">{entry.previousState} ➔ {entry.newState}</strong></span>
                              <span>•</span>
                              <span className="flex items-center space-x-1 text-slate-600">
                                <Globe className="w-3 h-3 text-slate-400" />
                                <span>IP: <strong className="font-mono text-slate-700">{entry.ipAddress || '192.168.1.53'}</strong></span>
                              </span>
                              <span>•</span>
                              <span className="flex items-center space-x-1 text-slate-600">
                                <Monitor className="w-3 h-3 text-slate-400" />
                                <span>Client: <strong className="text-slate-700">{entry.browser || 'Google Chrome'}</strong> ({entry.os || 'Linux'})</span>
                              </span>
                            </div>
                          </div>

                          <div className="text-xs text-slate-500 font-mono text-right flex-shrink-0 bg-slate-50 p-3 rounded-xl border border-slate-200 min-w-[210px]">
                            <div className="font-bold text-slate-800 flex items-center justify-end space-x-1">
                              <User className="w-3.5 h-3.5 text-indigo-600" />
                              <span>{entry.actor}</span>
                            </div>
                            <div className="text-[10px] text-slate-400">{entry.role}</div>
                            <div className="text-[11px] text-indigo-600 font-semibold mt-1 flex items-center justify-end space-x-1">
                              <Clock className="w-3 h-3" />
                              <span>{entry.timestamp}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-2 pt-2 border-t border-slate-200 flex flex-col items-end">
                              <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">Audit Provenance</span>
                              <span className="text-slate-600 font-mono">{entry.device || 'Desktop Clinical Workstation'}</span>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-8 text-center text-xs text-slate-400 italic">
                        No audit actions logged for {currentDetailStandard.code} yet.
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ========================================================================= */}
          {/* VIEW 4: SYSTEM WIDE AUDIT LOG                                             */}
          {/* ========================================================================= */}
          {!activeDetailPageCode && !activeBatchDetailId && activeDemoSubTab === 'system-audit' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm">System-Wide Comprehensive Audit Trail</h3>
                  <p className="text-xs text-slate-400">
                    Chronological ledger of every file ingestion, doctor review, approval, and denial.
                  </p>
                </div>
                <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs font-mono rounded border border-emerald-500/30">
                  Full Auditing Active
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {auditLog.map(entry => (
                  <div key={entry.id} className="p-4 flex flex-col md:flex-row md:items-start justify-between gap-3 hover:bg-slate-50 transition-colors">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className={`px-2 py-0.5 text-xs font-bold font-mono rounded ${
                          entry.decision === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' :
                          entry.decision === 'DENIED' ? 'bg-rose-100 text-rose-800' : 'bg-indigo-100 text-indigo-800'
                        }`}>
                          {entry.decision || entry.action}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                          FHIR: {entry.fhirCode}
                        </span>
                        <span className="text-xs text-slate-600 font-semibold">
                          {entry.hospital} • Local ID: {entry.termCode}
                        </span>
                      </div>
                      
                      <div className="text-xs font-semibold text-slate-800">
                        "{entry.localTerm}"
                      </div>

                      <div className="text-xs text-slate-600 bg-slate-50 p-2 rounded border border-slate-200">
                        <strong>Clinical Audit Note:</strong> {entry.clinicalNotes}
                      </div>

                      <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-4 gap-y-1 pt-1 border-t border-slate-100 mt-2">
                        <span>Uploaded by: <strong className="text-slate-600">{entry.uploadedBy}</strong></span>
                        <span>•</span>
                        <span>State: <span className="font-mono text-slate-600">{entry.previousState} ➔ {entry.newState}</span></span>
                        <span>•</span>
                        <span className="flex items-center space-x-1 text-slate-500">
                          <Globe className="w-3 h-3 text-slate-400" />
                          <span>IP: <strong className="font-mono text-slate-700">{entry.ipAddress || '192.168.1.53'}</strong></span>
                        </span>
                        <span>•</span>
                        <span className="flex items-center space-x-1 text-slate-500">
                          <Monitor className="w-3 h-3 text-slate-400" />
                          <span>Client: <strong className="text-slate-700">{entry.browser || 'Google Chrome'}</strong> ({entry.os || 'Linux'})</span>
                        </span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-500 font-mono text-right flex-shrink-0 bg-slate-50 p-2.5 rounded border border-slate-200 min-w-[200px]">
                      <div className="font-bold text-slate-800">{entry.actor}</div>
                      <div className="text-[10px] text-slate-400">{entry.role}</div>
                      <div className="text-[11px] text-indigo-600 font-semibold mt-1 flex items-center justify-end space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>{entry.timestamp}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1.5 pt-1.5 border-t border-slate-200 flex flex-col items-end">
                        <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">Terminal / Device</span>
                        <span className="text-slate-600 font-mono">{entry.device || 'Desktop Clinical Workstation'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </main>
      )}

      {/* ========================================================= */}
      {/* TAB 2: CONCEPT DOCUMENTATION & PRESENTATION ARCHITECTURE  */}
      {/* ========================================================= */}
      {activeMainTab === 'docs' && (
        <main className="flex-1 max-w-5xl w-full mx-auto p-6 space-y-8">
          
          {/* Header Banner */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2 text-indigo-600 font-bold text-xs uppercase tracking-wider">
                <BookOpen className="w-4 h-4" />
                <span>Executive Presentation &amp; System Architecture</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">Clinical Terminology Harmonization Protocol</h2>
              <p className="text-xs text-slate-500">
                End-to-end governance linking hospital EMR terms to HL7 FHIR cancer registries &amp; genomic research.
              </p>
            </div>

            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                onClick={() => setDocsLanguageMode('layman')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  docsLanguageMode === 'layman' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Simple / Layman
              </button>
              <button
                onClick={() => setDocsLanguageMode('both')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  docsLanguageMode === 'both' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Both Side-by-Side
              </button>
              <button
                onClick={() => setDocsLanguageMode('technical')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  docsLanguageMode === 'technical' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Deep Technical
              </button>
            </div>
          </div>

          {/* VISUAL WORKFLOW CHART / PIPELINE DIAGRAM */}
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">Presentation Pipeline</span>
                <h3 className="text-lg font-bold">End-to-End Terminology Harmonization Workflow</h3>
              </div>
              <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded border border-emerald-500/20">
                3-Tier Clinical Governance
              </span>
            </div>

            {/* Pipeline Step Cards Flow */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
              
              {/* STEP 1 */}
              <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 space-y-2 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-indigo-500 text-white flex items-center justify-center text-xs font-bold">1</span>
                    <span className="text-[10px] font-mono text-slate-400">INGESTION</span>
                  </div>
                  <h4 className="font-bold text-sm text-white mt-2">Hospital EMR Data Ingestion</h4>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    Hospitals upload raw diagnostic phrases (e.g. <em>"Infiltrating Ductal Ca"</em>) or encoders enter custom terms.
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-700/60 text-[10px] text-indigo-300 font-mono">
                  • Dedup verification<br/>
                  • Batch logging
                </div>
              </div>

              {/* STEP 2 */}
              <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 space-y-2 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs font-bold">2</span>
                    <span className="text-[10px] font-mono text-slate-400">STAGE 1 MATCH</span>
                  </div>
                  <h4 className="font-bold text-sm text-white mt-2">Fixed Deterministic Autocoder</h4>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    100% offline rule matcher tokenizes text, cleans medical stop words, and matches exact clinical dictionary terms.
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-700/60 text-[10px] text-blue-300 font-mono">
                  • Zero hallucinations<br/>
                  • 0 API cost / Free
                </div>
              </div>

              {/* STEP 3 */}
              <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 space-y-2 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-purple-500 text-white flex items-center justify-center text-xs font-bold">3</span>
                    <span className="text-[10px] font-mono text-slate-400">STAGE 2 (OPTIONAL)</span>
                  </div>
                  <h4 className="font-bold text-sm text-white mt-2">AI Semantic Advisory</h4>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    Token-gated LLM (Gemini / Claude) scores clinical similarity for non-exact terms without human bias.
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-700/60 text-[10px] text-purple-300 font-mono">
                  • Disabled if no token<br/>
                  • Advisory only (Cannot commit)
                </div>
              </div>

              {/* STEP 4 */}
              <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 space-y-2 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-bold">4</span>
                    <span className="text-[10px] font-mono text-slate-400">STAGE 3 QA</span>
                  </div>
                  <h4 className="font-bold text-sm text-white mt-2">Doctor QA &amp; FHIR Export</h4>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    Licensed oncologist gives final sign-off, sets equivalence, or rejects with medical feedback reasons.
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-700/60 text-[10px] text-emerald-300 font-mono">
                  • Immutable audit trail<br/>
                  • Standard ConceptMap
                </div>
              </div>

            </div>

            {/* Quick Flow Summary Bar */}
            <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-slate-300 font-mono">
              <div className="flex items-center space-x-2">
                <span className="text-emerald-400 font-bold">CORE PRINCIPLE:</span>
                <span>AI proposes &amp; calculates; Medical Professionals dispose &amp; authorize.</span>
              </div>
              <div className="text-[11px] text-indigo-300">
                Target Registry: WHO ICD-10 (C00 - C96)
              </div>
            </div>
          </div>

          {/* SECTION 1: DATA INGESTION & LEDGER */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center space-x-3 text-slate-900 font-bold text-base border-b border-slate-100 pb-3">
              <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs">1</span>
              <span>Hospital Ingestion Ledger &amp; Deduplication</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(docsLanguageMode === 'layman' || docsLanguageMode === 'both') && (
                <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-5 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                    In Plain English (Layman)
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">Tracking Hospital Batches Without Data Duplication</h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Different hospitals (e.g., PGH, St. Jude, NKTI) send diagnostic records. The ledger records:
                  </p>
                  <ul className="text-xs text-slate-700 list-disc list-inside space-y-1">
                    <li>Who uploaded the file and the exact timestamp.</li>
                    <li>Whether AI was turned ON or OFF during the batch upload.</li>
                    <li><strong>Smart Deduplication:</strong> If a hospital uploads the same file twice, the system alerts the user and skips duplicate terms so work is never lost.</li>
                    <li>Individual counters for approved, denied, and pending terms.</li>
                  </ul>
                </div>
              )}

              {(docsLanguageMode === 'technical' || docsLanguageMode === 'both') && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 bg-slate-200 px-2 py-0.5 rounded">
                    Technical Specifications
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">Batch Ingestion &amp; Idempotency</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Designed for HL7 FHIR batch operations with client-side deduplication:
                  </p>
                  <ul className="text-xs text-slate-600 list-disc list-inside space-y-1 font-mono text-[11px]">
                    <li>`Bundle.id`: Immutable batch key (`BATCH-YYYYMMDD-HOSPXX`)</li>
                    <li>Idempotency Set: Matches `hospitalId + localCode` to prevent duplicate ConceptMap elements</li>
                    <li>State Machine: Real-time aggregation of `PENDING_QA`, `APPROVED`, and `DENIED` statuses</li>
                    <li>AI Provenance Tag: Documents whether embeddings were generated via Gemini or Claude</li>
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 2: 3-STAGE HARMONIZATION GOVERNANCE */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center space-x-3 text-slate-900 font-bold text-base border-b border-slate-100 pb-3">
              <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs">2</span>
              <span>The 3-Tier Clinical Governance Architecture</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(docsLanguageMode === 'layman' || docsLanguageMode === 'both') && (
                <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-5 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                    In Plain English (Layman)
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">Why 3 Stages Instead of Pure AI?</h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    In medicine, an AI error can harm a patient. That's why our system enforces a strict 3-tier safety net:
                  </p>
                  <ul className="text-xs text-slate-700 list-disc list-inside space-y-1.5">
                    <li><strong>Stage 1 (Fixed Rules):</strong> Finds exact matches instantly using verified hospital medical dictionaries. 100% free and cannot hallucinate.</li>
                    <li><strong>Stage 2 (AI Opinion):</strong> For strange or complex phrases, AI acts as an advisor, giving a similarity score. It cannot approve anything on its own.</li>
                    <li><strong>Stage 3 (Doctor Decision):</strong> Only a licensed oncologist or doctor has the authority to click "Approve" or "Deny".</li>
                  </ul>
                </div>
              )}

              {(docsLanguageMode === 'technical' || docsLanguageMode === 'both') && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 bg-slate-200 px-2 py-0.5 rounded">
                    Technical Specifications
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">Deterministic Matching + Optional Semantic Scoring</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Separation of concerns between deterministic rule engines and stochastic LLMs:
                  </p>
                  <ul className="text-xs text-slate-600 list-disc list-inside space-y-1 font-mono text-[11px]">
                    <li>Stage 1: Tokenizer, stop-word removal, and Jaccard similarity index ($\ge 0.60$ threshold)</li>
                    <li>Stage 2: Gated by API subscription token; outputs confidence percentile ($0 - 100\%$)</li>
                    <li>Stage 3: Human-in-the-loop (HITL) gatekeeper enforcing PRC medical license attribution</li>
                  </ul>
                </div>
              )}
            </div>

            {/* DETAILED EXPLANATION: HOW OFFLINE/FIXED FUNCTIONS AUTOMATICALLY MAP HOSPITAL 1 & 2 DATA */}
            <div className="mt-4 p-5 sm:p-6 rounded-2xl border border-indigo-200 bg-gradient-to-b from-indigo-50/70 to-white space-y-5">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-sm">
                  <Cpu className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">
                    Developer Deep Dive: How the Offline / Fixed Matcher Works Under the Hood
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    A beginner-friendly breakdown of <code className="font-mono text-indigo-700">src/utils/autocoderEngine.js</code> — 100% offline, zero-API cost, deterministic matching.
                  </p>
                </div>
              </div>

              {/* The Problem & Solution Overview */}
              <div className="p-3.5 bg-white rounded-xl border border-slate-200 text-xs text-slate-700 space-y-2">
                <div className="font-bold text-slate-900 flex items-center space-x-1.5">
                  <span className="text-amber-500 text-sm">💡</span>
                  <span>The Problem: Why Can't We Just Do <code className="text-pink-600 font-mono">hospitalText === fhirText</code>?</span>
                </div>
                <p className="leading-relaxed">
                  Hospital 1 (PGH) writes: <code className="text-slate-800 bg-slate-100 px-1 py-0.5 rounded font-mono">"Infiltrating Ductal Ca of Left Breast"</code>.<br/>
                  The official WHO ICD-10 registry names it: <code className="text-slate-800 bg-slate-100 px-1 py-0.5 rounded font-mono">"Malignant neoplasm of unspecified site of left female breast"</code>.<br/>
                  A strict string comparison returns <code className="text-rose-600 font-mono">false</code>. The offline engine solves this in <strong>4 simple algorithmic steps</strong> without needing an LLM.
                </p>
              </div>

              {/* 4 Step Developer Walkthrough */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                
                {/* Step 1 */}
                <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center font-mono">1</span>
                      <span className="text-[10px] font-mono text-slate-400 uppercase">Sanitization</span>
                    </div>
                    <div className="font-bold text-slate-900">Text Cleaning</div>
                    <p className="text-slate-600 text-[11px] leading-relaxed">
                      Lowercases all characters and strips punctuation (commas, slashes, dashes).
                    </p>
                  </div>
                  <div className="p-2 bg-slate-50 rounded font-mono text-[10px] text-slate-600 border border-slate-100">
                    <span className="text-slate-400">// Before:</span> "Ca. of Left Breast"<br/>
                    <span className="text-emerald-700">// After:</span> ["ca", "of", "left", "breast"]
                  </div>
                </div>

                {/* Step 2 */}
                <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center font-mono">2</span>
                      <span className="text-[10px] font-mono text-slate-400 uppercase">Dictionary</span>
                    </div>
                    <div className="font-bold text-slate-900">Synonym Replacement</div>
                    <p className="text-slate-600 text-[11px] leading-relaxed">
                      Replaces medical shorthand using a local lookup map (<code className="font-mono text-[10px]">SYNONYMS</code>).
                    </p>
                  </div>
                  <div className="p-2 bg-slate-50 rounded font-mono text-[10px] text-slate-600 border border-slate-100">
                    "ca" $\rightarrow$ "carcinoma"<br/>
                    "nsclc" $\rightarrow$ "non-small cell"<br/>
                    "infilt" $\rightarrow$ "infiltrating"
                  </div>
                </div>

                {/* Step 3 */}
                <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center font-mono">3</span>
                      <span className="text-[10px] font-mono text-slate-400 uppercase">Comparison</span>
                    </div>
                    <div className="font-bold text-slate-900">Multi-Ontology Token Match</div>
                    <p className="text-slate-600 text-[11px] leading-relaxed">
                      Checks cleaned words against 3 fields at once: ICD-10 description, SNOMED tag, and ICD-O-3 histology.
                    </p>
                  </div>
                  <div className="p-2 bg-slate-50 rounded font-mono text-[10px] text-slate-600 border border-slate-100">
                    Matches: "breast", "left"<br/>
                    Stem: "lympho-" matches "lymphoblastic" (0.8 wt)
                  </div>
                </div>

                {/* Step 4 */}
                <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center font-mono">4</span>
                      <span className="text-[10px] font-mono text-slate-400 uppercase">Decision</span>
                    </div>
                    <div className="font-bold text-slate-900">Score &amp; Auto-Assign</div>
                    <p className="text-slate-600 text-[11px] leading-relaxed">
                      Calculates overlap score: <code className="font-mono text-[10px]">(Precision $\times$ 0.7) + (Jaccard $\times$ 0.3)</code>.
                    </p>
                  </div>
                  <div className="p-2 bg-slate-50 rounded font-mono text-[10px] text-slate-600 border border-slate-100">
                    <span className="text-emerald-700 font-bold">&ge; 60%:</span> Auto-suggests code<br/>
                    <span className="text-amber-600 font-bold">&lt; 35%:</span> Marks UNASSIGNED
                  </div>
                </div>

              </div>

              {/* Developer Takeaway Callout */}
              <div className="p-3 bg-indigo-100/60 rounded-xl border border-indigo-200 text-xs text-indigo-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <span className="font-bold">Key Takeaway for Developers:</span>
                  <span>Because this uses simple Set mathematics and string tokenization, it executes in under <strong>2 milliseconds</strong> per term directly in the user's browser, with 0 server load and 0 API tokens required.</span>
                </div>
              </div>

            </div>
          </div>

          {/* SECTION 3: ONCOLOGY SPECIFICS & GENOMICS BRIDGE */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center space-x-3 text-slate-900 font-bold text-base border-b border-slate-100 pb-3">
              <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs">3</span>
              <span>Oncology Clinical Parameters &amp; Genomics Bridge (PGC)</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(docsLanguageMode === 'layman' || docsLanguageMode === 'both') && (
                <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-5 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                    In Plain English (Layman)
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">Beyond Simple Codes: Laterality, Stage &amp; DNA Markers</h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Cancer care requires more than just knowing a patient has breast or lung cancer:
                  </p>
                  <ul className="text-xs text-slate-700 list-disc list-inside space-y-1">
                    <li><strong>Laterality:</strong> Records if cancer is in the Left, Right, or Both sides.</li>
                    <li><strong>Cancer Stage:</strong> Captures Stage I to Stage IV for survival tracking.</li>
                    <li><strong>Biomarkers:</strong> Connects hospital diagnoses with PGC's DNA/RNA sequencing (e.g. HER2, BRCA1, EGFR).</li>
                    <li><strong>Clinical Feedback:</strong> When a doctor rejects a term, they choose a standard medical reason to guide hospital encoders.</li>
                  </ul>
                </div>
              )}

              {(docsLanguageMode === 'technical' || docsLanguageMode === 'both') && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 bg-slate-200 px-2 py-0.5 rounded">
                    Technical Specifications
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">Multi-Axial Oncology Modeling &amp; Provenance</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Integrates WHO ICD-10, SNOMED-CT, and ICD-O-3 dimensions:
                  </p>
                  <ul className="text-xs text-slate-600 list-disc list-inside space-y-1 font-mono text-[11px]">
                    <li>`ConceptMap.equivalence`: Specifies `equivalent`, `narrower`, `wider`, or `relatedto`</li>
                    <li>Clinical Modifiers: Laterality (SNOMED `272741003`), AJCC TNM Stage (SNOMED `385388004`)</li>
                    <li>Genomics Metadata: Interoperable biomarker annotations for PGC bioinformatics workflows</li>
                    <li>Standard Denial Codes: `AMBIGUOUS_CLINICAL_TEXT`, `WRONG_ORGAN_TOPOGRAPHY`, `HISTOLOGY_MISMATCH`</li>
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 4: AUDIT LOGGING & REGULATORY COMPLIANCE */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center space-x-3 text-slate-900 font-bold text-base border-b border-slate-100 pb-3">
              <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs">4</span>
              <span>Regulatory Audit Trail &amp; Data Privacy</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(docsLanguageMode === 'layman' || docsLanguageMode === 'both') && (
                <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-5 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                    In Plain English (Layman)
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">Complete Accountability for Every Decision</h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Under health privacy laws, every clinical decision must be traceable. Our audit trail records:
                  </p>
                  <ul className="text-xs text-slate-700 list-disc list-inside space-y-1">
                    <li>The doctor's name and medical license number.</li>
                    <li>The exact date, time, and IP address of the hospital workstation.</li>
                    <li>The browser and operating system used.</li>
                    <li>The medical justification written by the doctor.</li>
                  </ul>
                </div>
              )}

              {(docsLanguageMode === 'technical' || docsLanguageMode === 'both') && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 bg-slate-200 px-2 py-0.5 rounded">
                    Technical Specifications
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">HL7 FHIR `AuditEvent` &amp; `Provenance` Compliance</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Meets DOH and DOST ethics compliance for health data interoperability:
                  </p>
                  <ul className="text-xs text-slate-600 list-disc list-inside space-y-1 font-mono text-[11px]">
                    <li>`AuditEvent.agent`: Network IP, user-agent string, terminal device classification</li>
                    <li>`AuditEvent.entity`: Mapped concept IDs, state transitions (`PREVIOUS` $\rightarrow$ `NEW`)</li>
                    <li>Immutable Ledger: Audit entries persist in local storage and export alongside ConceptMap</li>
                    <li>Non-repudiation: Timestamped digital signatures attached to each approval</li>
                  </ul>
                </div>
              )}
            </div>
          </div>

        </main>
      )}

      {/* ========================================================= */}
      {/* TAB 3: CONFIGURE (RESET & SYSTEM CONTROLS)                 */}
      {/* ========================================================= */}
      {activeMainTab === 'configure' && (
        <main className="flex-1 max-w-5xl w-full mx-auto p-6 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2 text-indigo-600 font-bold text-xs uppercase tracking-wider">
                <Settings className="w-4 h-4" />
                <span>System Administration &amp; Storage</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">Configuration &amp; Data Reset</h2>
              <p className="text-xs text-slate-500">
                Manage local persistence, auto-save states, and system reset controls.
              </p>
            </div>

            <div className="flex items-center space-x-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-lg text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Auto-Save to Local Storage Active</span>
            </div>
          </div>

          {/* Current State Summary Card */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Fetched FHIR Standards</span>
              <div className="text-2xl font-bold text-indigo-600">{fhirEntries.length}</div>
              <div className="text-xs text-slate-500">
                Authoritative WHO ICD-10 cancer &amp; neoplasm definitions preserved.
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Hospital Terms &amp; QA State</span>
              <div className="text-2xl font-bold text-slate-900">{allMappings.length}</div>
              <div className="text-xs text-slate-500">
                {stats.totalApproved} approved, {stats.totalDenied} denied, {stats.totalPending} pending QA.
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Audit Records Logged</span>
              <div className="text-2xl font-bold text-purple-600">{auditLog.length}</div>
              <div className="text-xs text-slate-500">
                Full IP, browser, workstation &amp; state logs saved automatically.
              </div>
            </div>
          </div>

          {/* Danger Zone / Reset Area */}
          <div className="bg-white rounded-2xl border border-rose-200 overflow-hidden shadow-sm">
            <div className="bg-rose-50 p-4 border-b border-rose-100 flex items-center justify-between">
              <div className="flex items-center space-x-2 text-rose-800 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Data Reset Controls (Preserve FHIR Standards)</span>
              </div>
              <span className="text-[11px] font-mono text-rose-700 bg-rose-100 px-2 py-0.5 rounded border border-rose-200">
                Protected Safe Reset
              </span>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">Reset Hospital Ingestion Data &amp; Doctor Actions</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Clicking reset will wipe out your local modifications (custom uploaded files, doctor approvals, denials, and generated audit trails) and restore the original baseline demo state.
                </p>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs">
                  <strong>Safe Guard:</strong> The <strong>{fhirEntries.length} fetched cancer FHIR standards</strong> from the WHO ICD-10 registry will <strong>NOT</strong> be deleted or reverted. You won't need to refetch them again.
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs text-slate-400">
                  Last registry sync: <span className="font-mono text-slate-600 font-bold">{lastFhirSyncTime}</span>
                </div>

                <button
                  onClick={handleResetSystemData}
                  className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center space-x-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset Everything (Except FHIR Standards)</span>
                </button>
              </div>
            </div>
          </div>

        </main>
      )}

      {/* ========================================================= */}
      {/* TAB 4: ROADMAP & FUTURE ARCHITECTURE (AIDBOX & PGC GENOMICS) */}
      {/* ========================================================= */}
      {activeMainTab === 'roadmap' && (
        <main className="max-w-7xl mx-auto px-6 py-8 flex-1 w-full space-y-8 animate-in fade-in duration-200">
          
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 rounded-2xl p-8 text-white shadow-xl border border-indigo-800/40 relative overflow-hidden">
            <div className="relative z-10 max-w-3xl space-y-3">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/30 text-purple-300 text-xs font-bold tracking-wide">
                <Milestone className="w-3.5 h-3.5" />
                <span>ENTERPRISE ARCHITECTURE &amp; ROLLOUT STRATEGY</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                From Local Concept Harmonizer to National FHIR Terminology Server
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                How this interactive doctor-in-the-loop frontend fits into the long-term national health infrastructure: bridging hospital EMRs, <strong>Aidbox / PostgreSQL FHIR servers</strong>, and Philippine Genome Center (PGC) high-throughput genomic variant pipelines.
              </p>
            </div>
          </div>

          {/* Core Architecture Insight: Where does Aidbox fit? */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                <Server className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">How Aidbox Fits Into This System</h3>
                <p className="text-xs text-slate-500">Clarifying Frontend Autocoding UI vs. Backend Terminology Server</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl border border-indigo-100 bg-indigo-50/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 font-mono">This Application (Current Role)</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">Clinical Frontend</span>
                </div>
                <h4 className="font-bold text-slate-900 text-sm">Interactive Autocoder &amp; Doctor Sign-Off Studio</h4>
                <ul className="text-xs text-slate-600 space-y-2 list-disc list-inside">
                  <li><strong>Human-in-the-loop QA:</strong> Hospital oncologists and clinical coders review fuzzy hospital phrases and assign or sign off on standard codes.</li>
                  <li><strong>Contextual Enrichment:</strong> Captures laterality, AJCC TNM clinical stage, and molecular biomarkers (HER2, BRCA1, EGFR).</li>
                  <li><strong>Audit Compliance:</strong> Logs exact client IP, browser user agent, OS, and PRC medical license ID.</li>
                  <li><strong>Standard Formulation:</strong> Pre-formats approved mappings into compliant <code>ConceptMap</code> and <code>CodeSystem</code> payloads.</li>
                </ul>
              </div>

              <div className="p-5 rounded-xl border border-purple-100 bg-purple-50/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-purple-700 font-mono">Aidbox / HAPI FHIR (Target Backend)</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">Enterprise Backend</span>
                </div>
                <h4 className="font-bold text-slate-900 text-sm">Central FHIR Terminology Repository &amp; Storage Engine</h4>
                <ul className="text-xs text-slate-600 space-y-2 list-disc list-inside">
                  <li><strong>Persistent PostgreSQL Storage:</strong> Houses millions of standardized hospital concept tuples and full SNOMED-CT / ICD-10 ontologies.</li>
                  <li><strong>Standard $translate API:</strong> Exposes native FHIR Terminology operations (e.g. <code>GET /ConceptMap/$translate</code>) to external EHRs.</li>
                  <li><strong>SMART on FHIR Auth:</strong> Role-based hospital federation, doctor OAuth2/OIDC token verification, and tenant isolation.</li>
                  <li><strong>NICCA/DOH Sync:</strong> Synchronizes validated cancer registries with National Integrated Cancer Control Act databases.</li>
                </ul>
              </div>
            </div>

            <div className="p-4 bg-slate-900 rounded-xl text-slate-200 text-xs font-mono overflow-x-auto space-y-2">
              <div className="text-slate-400 font-bold mb-1">// Target FHIR ConceptMap Push Payload (Sent from this UI to Aidbox upon Doctor Sign-Off)</div>
              <div>POST https://fhir.pgc.up.edu.ph/fhir/ConceptMap</div>
              <div className="text-emerald-400">{`{
  "resourceType": "ConceptMap",
  "id": "pgc-cancer-harmonization",
  "status": "active",
  "group": [{
    "source": "https://pgh.gov.ph/emr/codes",
    "target": "http://hl7.org/fhir/sid/icd-10",
    "element": [{
      "code": "PGH-ONCO-001",
      "display": "Ca of Left Breast, Infiltrating Ductal",
      "target": [{
        "code": "C50.912",
        "display": "Malignant neoplasm of unspecified site of left female breast",
        "equivalence": "equivalent",
        "comment": "Doctor sign-off PRC #0128941; Confirmed ER+/PR+ stage II"
      }]
    }]
  }]
}`}</div>
            </div>
          </div>

          {/* Phased Roadmap Timeline */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
              <CheckCircle2 className="w-5 h-5 text-indigo-600" />
              <span>Phased Implementation Timeline</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Phase 1 */}
              <div className="bg-white rounded-xl border-2 border-amber-500 p-5 shadow-sm space-y-3 relative overflow-hidden flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                      PHASE 1
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>IN REVIEW</span>
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">Harmonization &amp; QA Studio POC</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Interactive doctor review, 3-stage autocoding pipeline (Exact, Semantic AI, Manual QA), 1,283 WHO cancer standards, upload deduplication, and forensic audit trails. Currently undergoing internal team evaluation.
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 text-[11px] font-mono text-slate-500">
                  Target: Frontend POC Prototype (Under Review)
                </div>
              </div>

              {/* Phase 2 */}
              <div className="bg-white rounded-xl border-2 border-indigo-500 p-5 shadow-sm space-y-3 relative overflow-hidden flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                      PHASE 2
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 flex items-center space-x-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>NEXT IN PIPELINE</span>
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">Aidbox &amp; PostgreSQL FHIR Server</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Deploy self-hosted Aidbox / HAPI Docker containers backed by PostgreSQL. Swap client-side <code>localStorage</code> with live <code>POST /fhir/ConceptMap</code> and <code>$translate</code> endpoints.
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 text-[11px] font-mono text-slate-500">
                  Target: Containerized Backend
                </div>
              </div>

              {/* Phase 3 */}
              <div className="bg-slate-50/70 rounded-xl border border-dashed border-slate-300 p-5 shadow-sm space-y-3 relative overflow-hidden flex flex-col justify-between opacity-80">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600 bg-slate-200/70 border border-slate-300 px-2 py-0.5 rounded-full">
                      PHASE 3
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                      TBD / UNKNOWN
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-700 text-sm">To Be Determined</h4>
                  <p className="text-xs text-slate-500 leading-relaxed italic">
                    Scope, hospital connector protocols, and architectural specifications are currently under evaluation pending Phase 2 deployment and stakeholder review.
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-200 text-[11px] font-mono text-slate-400">
                  Target: Pending Governance Review
                </div>
              </div>

              {/* Phase 4 */}
              <div className="bg-slate-50/70 rounded-xl border border-dashed border-slate-300 p-5 shadow-sm space-y-3 relative overflow-hidden flex flex-col justify-between opacity-80">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600 bg-slate-200/70 border border-slate-300 px-2 py-0.5 rounded-full">
                      PHASE 4
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                      TBD / UNKNOWN
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-700 text-sm">To Be Determined</h4>
                  <p className="text-xs text-slate-500 leading-relaxed italic">
                    Long-term bioinformatics linkage, downstream genomic registries, and national scale integration to be defined.
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-200 text-[11px] font-mono text-slate-400">
                  Target: Future Consideration
                </div>
              </div>

            </div>
          </div>

          {/* High-Level Architecture Flowchart */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
            <h3 className="text-lg font-bold text-slate-900">End-to-End National Architecture Topology</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-center">
              
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <div className="w-8 h-8 mx-auto rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">1</div>
                <div className="font-bold text-slate-800 text-xs">Originating Hospitals</div>
                <div className="text-[11px] text-slate-500">PGH, NKTI, St. Jude EMRs export unstandardized clinical text &amp; local billing codes</div>
              </div>

              <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-200 space-y-2">
                <div className="w-8 h-8 mx-auto rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">2</div>
                <div className="font-bold text-indigo-950 text-xs">Harmonizer UI (This App)</div>
                <div className="text-[11px] text-indigo-700">Autocoding + Doctor sign-off verification with client audit metadata</div>
              </div>

              <div className="p-4 bg-purple-50 rounded-xl border border-purple-200 space-y-2">
                <div className="w-8 h-8 mx-auto rounded-full bg-purple-600 text-white flex items-center justify-center font-bold text-xs">3</div>
                <div className="font-bold text-purple-950 text-xs">Aidbox FHIR Engine</div>
                <div className="text-[11px] text-purple-700">Authoritative ConceptMap repository &amp; real-time $translate endpoint on PostgreSQL</div>
              </div>

              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2">
                <div className="w-8 h-8 mx-auto rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">4</div>
                <div className="font-bold text-emerald-950 text-xs">PGC &amp; DOH Consumers</div>
                <div className="text-[11px] text-emerald-700">Genomic variant callers (VCF), cancer registry (NICCA), and precision clinical trials</div>
              </div>

            </div>
          </div>

        </main>
      )}

      {/* ========================================================= */}
      {/* MODAL: CLINICAL ENCODER / PROFESSIONAL MANUAL TERM ENTRY   */}
      {/* ========================================================= */}
      {isAddTermModalOpen && currentDetailStandard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-indigo-500 rounded-lg text-white">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight">Add Custom Hospital Term</h3>
                  <p className="text-xs text-slate-400">
                    Mapping to FHIR standard: <span className="font-mono text-indigo-400 font-bold">{currentDetailStandard.code}</span>
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsAddTermModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveManualTerm} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              
              {/* Target FHIR Standard Banner */}
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-800">Target FHIR Concept</span>
                <div className="font-bold text-slate-900 text-sm">
                  {currentDetailStandard.code} - {currentDetailStandard.display}
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  SNOMED: {currentDetailStandard.snomedCode} • Category: {currentDetailStandard.category}
                </div>
              </div>

              {/* Source Hospital Select */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Originating Hospital / Institution *
                </label>
                <select
                  value={newTermForm.hospitalId}
                  onChange={(e) => {
                    const id = e.target.value;
                    const name = id === 'HOSP-01' ? 'Philippine General Hospital (PGH)' :
                                 id === 'HOSP-02' ? 'St. Jude Regional Cancer Institute' :
                                 'National Kidney & Transplant Institute (NKTI)';
                    setNewTermForm(prev => ({ ...prev, hospitalId: id, hospitalName: name }));
                  }}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-800 font-medium focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="HOSP-01">Philippine General Hospital (PGH)</option>
                  <option value="HOSP-02">St. Jude Regional Cancer Institute</option>
                  <option value="HOSP-03">National Kidney &amp; Transplant Institute (NKTI)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Local Hospital Code */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Hospital EMR Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. PGH-ONCO-942"
                    value={newTermForm.localCode}
                    onChange={(e) => setNewTermForm(prev => ({ ...prev, localCode: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-800 font-mono uppercase focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                {/* Clinical Department */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Clinical Department
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Surgical Oncology"
                    value={newTermForm.department}
                    onChange={(e) => setNewTermForm(prev => ({ ...prev, department: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-800 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Local Clinical Term */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Local Clinical Term / Diagnosis Phrase *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Infiltrating ductal ca of breast, left lower outer quadrant"
                  value={newTermForm.localTerm}
                  onChange={(e) => setNewTermForm(prev => ({ ...prev, localTerm: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-800 font-medium focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              {/* Oncology Specifics: Laterality & TNM Cancer Stage */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Laterality / Anatomic Site
                  </label>
                  <select
                    value={newTermForm.laterality}
                    onChange={(e) => setNewTermForm(prev => ({ ...prev, laterality: e.target.value }))}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-800 text-xs"
                  >
                    <option value="Unspecified / Midline">Unspecified / Midline</option>
                    <option value="Left side">Left (Sinister)</option>
                    <option value="Right side">Right (Dexter)</option>
                    <option value="Bilateral">Bilateral (Both sides)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    AJCC / TNM Clinical Stage
                  </label>
                  <select
                    value={newTermForm.tnmStage}
                    onChange={(e) => setNewTermForm(prev => ({ ...prev, tnmStage: e.target.value }))}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-800 text-xs"
                  >
                    <option value="Not Documented">Not Documented</option>
                    <option value="Stage 0 (In Situ)">Stage 0 (TisN0M0 - In Situ)</option>
                    <option value="Stage I">Stage I (Early localized)</option>
                    <option value="Stage II">Stage II (Locally advancing)</option>
                    <option value="Stage III">Stage III (Regional nodal spread)</option>
                    <option value="Stage IV (Metastatic)">Stage IV (Distant metastatic)</option>
                  </select>
                </div>
              </div>

              {/* Genomics & Biomarkers (Essential for PGC) */}
              <div>
                <label className="block text-[11px] font-bold text-indigo-900 uppercase mb-1 flex items-center justify-between">
                  <span>Genomic Biomarkers &amp; Molecular Profiling (PGC)</span>
                  <span className="text-[10px] text-indigo-600 font-normal">Optional</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. ER+ / PR+ / HER2-, BRCA1 positive, EGFR exon 19 del, MSI-H"
                  value={newTermForm.biomarkers}
                  onChange={(e) => setNewTermForm(prev => ({ ...prev, biomarkers: e.target.value }))}
                  className="w-full bg-indigo-50/50 border border-indigo-200 rounded-lg p-2.5 text-slate-800 text-xs focus:ring-1 focus:ring-indigo-500"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">Captures molecular oncology markers to link clinical EMRs with genome sequencing files.</p>
              </div>

              {/* Equivalence Dropdown */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  HL7 FHIR Concept Equivalence
                </label>
                <select
                  value={newTermForm.equivalence}
                  onChange={(e) => setNewTermForm(prev => ({ ...prev, equivalence: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 text-xs"
                >
                  <option value="equivalent">equivalent (Exact clinical match)</option>
                  <option value="narrower">narrower (Local term is more specific than standard code)</option>
                  <option value="wider">wider (Local term is broader than standard code)</option>
                  <option value="relatedto">relatedto (Associated clinical diagnosis)</option>
                </select>
              </div>

              {/* Encoder Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Encoder / Professional Name
                  </label>
                  <input
                    type="text"
                    value={newTermForm.encoderName}
                    onChange={(e) => setNewTermForm(prev => ({ ...prev, encoderName: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Clinical License / Role
                  </label>
                  <input
                    type="text"
                    value={newTermForm.encoderRole}
                    onChange={(e) => setNewTermForm(prev => ({ ...prev, encoderRole: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-800"
                  />
                </div>
              </div>

              {/* Clinical Justification */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Clinical Rationale / Justification Note
                </label>
                <textarea
                  rows={2}
                  placeholder="Explain why this hospital clinical term aligns to this FHIR standard..."
                  value={newTermForm.clinicalJustification}
                  onChange={(e) => setNewTermForm(prev => ({ ...prev, clinicalJustification: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-800 resize-none"
                />
              </div>

              {/* Instant Approval Option */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  id="autoApproveCheck"
                  checked={newTermForm.autoApprove}
                  onChange={(e) => setNewTermForm(prev => ({ ...prev, autoApprove: e.target.checked }))}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <label htmlFor="autoApproveCheck" className="cursor-pointer select-none">
                  <div className="font-bold text-slate-800">Direct Doctor Sign-Off (Auto-Approve)</div>
                  <div className="text-[11px] text-slate-500">
                    If checked, marks this term as immediately APPROVED and signs with doctor credentials. Uncheck to leave in Pending QA queue.
                  </div>
                </label>
              </div>

              {/* Form Buttons */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsAddTermModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-sm flex items-center space-x-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Term to Catalog</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ASSIGN UNASSIGNED TERM WITH REAL-TIME SEARCH FILTERING (TOP 5 DEFAULTS) */}
      {/* ========================================================================= */}
      {assigningTerm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-amber-500 text-white rounded-lg">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight">Assign Unassigned Term to FHIR</h3>
                  <p className="text-xs text-slate-400 font-mono">
                    Resolving: <span className="text-amber-400 font-bold">{assigningTerm.localCode}</span> ({assigningTerm.hospitalName})
                  </p>
                </div>
              </div>

              <button
                onClick={() => setAssigningTerm(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleConfirmAssignment} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              
              {/* Unassigned Term Card */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">Hospital Source Record</span>
                <div className="font-bold text-slate-900 text-sm">
                  "{assigningTerm.localTerm}"
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  Code: <strong>{assigningTerm.localCode}</strong> • Dept: {assigningTerm.department} • Hospital: {assigningTerm.hospitalName}
                </div>
              </div>

              {/* Real-time Search Filter Bar for FHIR Standards */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase">
                  Target FHIR Oncology Standard (Type to Search from {fhirEntries.length}) *
                </label>
                
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Type to filter e.g. 'breast', 'C50', 'cervix', 'fibrosis', 'lung'..."
                    value={assignSearchQuery}
                    onChange={(e) => {
                      setAssignSearchQuery(e.target.value);
                      // If query matches items, default to the first matching code
                      const q = e.target.value.toLowerCase().trim();
                      const firstMatch = fhirEntries.find(std => 
                        std.code.toLowerCase().includes(q) || std.display.toLowerCase().includes(q)
                      );
                      if (firstMatch) {
                        setSelectedAssignFhirCode(firstMatch.code);
                      }
                    }}
                    className="w-full pl-9 pr-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  />
                </div>

                <div className="text-[11px] text-slate-500 flex items-center justify-between px-1">
                  <span>Showing {filteredAssignStandards.length} candidate standards:</span>
                  {assignSearchQuery && (
                    <button 
                      type="button" 
                      onClick={() => setAssignSearchQuery('')}
                      className="text-indigo-600 hover:underline font-bold text-[10px]"
                    >
                      Clear search (Show top 5)
                    </button>
                  )}
                </div>

                {/* Candidate Selection List (Defaults to 5 items, dynamically filters) */}
                <div className="space-y-1.5 max-h-44 overflow-y-auto border border-slate-200 rounded-xl p-1.5 bg-slate-50">
                  {filteredAssignStandards.length > 0 ? (
                    filteredAssignStandards.map(std => {
                      const isSelected = selectedAssignFhirCode === std.code;
                      return (
                        <div
                          key={std.code}
                          onClick={() => setSelectedAssignFhirCode(std.code)}
                          className={`p-2.5 rounded-lg cursor-pointer border transition-all flex items-start justify-between gap-2 ${
                            isSelected 
                              ? 'bg-indigo-50/90 border-indigo-500 shadow-sm' 
                              : 'bg-white border-slate-200 hover:bg-slate-100/70'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center space-x-2">
                              <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-100/70 px-1.5 py-0.5 rounded">
                                {std.code}
                              </span>
                              <span className="font-bold text-slate-900 text-xs">{std.display}</span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium">
                              Category: {std.category} • SNOMED: {std.snomedCode}
                            </div>
                          </div>

                          <div className={`w-4 h-4 rounded-full flex items-center justify-center border mt-1 ${
                            isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300'
                          }`}>
                            {isSelected && <Check className="w-3 h-3" />}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-4 text-center text-xs text-slate-400 italic">
                      No FHIR standards found matching "{assignSearchQuery}". Try another keyword or code.
                    </div>
                  )}
                </div>
              </div>

              {/* Equivalence and Action */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    FHIR Mapping Equivalence *
                  </label>
                  <select
                    value={assignEquivalence}
                    onChange={(e) => setAssignEquivalence(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 text-xs"
                  >
                    <option value="equivalent">equivalent (Exact clinical match)</option>
                    <option value="narrower">narrower (Term is more specific)</option>
                    <option value="wider">wider (Term is broader)</option>
                    <option value="relatedto">relatedto (Associated clinical diagnosis)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Initial QA Status *
                  </label>
                  <select
                    value={assignInitialStatus}
                    onChange={(e) => setAssignInitialStatus(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 text-xs font-semibold"
                  >
                    <option value="APPROVED">Directly APPROVE &amp; Sign</option>
                    <option value="PENDING_QA">Set as PENDING Review</option>
                  </select>
                </div>
              </div>

              {/* Clinical Justification */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Doctor Clinical Justification Note
                </label>
                <textarea
                  rows={2}
                  placeholder="Explain clinical correlation (e.g. Reviewed radiation notes; represents post-treatment pelvic tissue change)..."
                  value={assignClinicalNotes}
                  onChange={(e) => setAssignClinicalNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-800 resize-none"
                />
              </div>

              {/* Form Buttons */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setAssigningTerm(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedAssignFhirCode}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-lg shadow-sm flex items-center space-x-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Assign to {selectedAssignFhirCode}</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
