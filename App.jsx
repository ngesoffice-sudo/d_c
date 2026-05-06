import { useState, useEffect, useMemo, useRef, useCallback } from "react";

// ─── Constants & Seed Data ────────────────────────────────────────────────────
const DEFAULT_COMPANY = {
  name: "Sunrise Finance Ltd.",
  tagline: "Trusted • Transparent • Together",
  branch: "Main Branch",
  address: "42 Commerce Road, Mumbai - 400001",
  phone: "+91 98765 43210",
  email: "info@sunrisefinance.in",
  logo: null,
  primaryColor: "#f5c842",
  regNo: "RBI/2019/MFC/00142",
};

const INITIAL_USERS = [
  { id: 1, username: "admin", password: "admin123", role: "admin", name: "System Admin", active: true, branch: "Main Branch" },
  { id: 2, username: "mgr1", password: "mgr123", role: "manager", name: "Priya Sharma", active: true, branch: "Main Branch" },
  { id: 3, username: "mgr2", password: "mgr456", role: "manager", name: "Arjun Mehta", active: true, branch: "East Branch" },
  { id: 4, username: "agent1", password: "agent123", role: "agent", name: "Ravi Kumar", managerId: 2, active: true, branch: "Main Branch" },
  { id: 5, username: "agent2", password: "agent456", role: "agent", name: "Sneha Patil", managerId: 2, active: true, branch: "Main Branch" },
  { id: 6, username: "agent3", password: "agent789", role: "agent", name: "Deepak Singh", managerId: 3, active: true, branch: "East Branch" },
];

const INITIAL_CUSTOMERS = [
  { id: 101, name: "Amit Verma", accountNo: "ACC001", agentId: 4, targetAmount: 200, balance: 4800, joinDate: "2024-01-15", phone: "9876543001", email: "amit@email.com", address: "12 MG Road, Mumbai", dob: "1985-06-15", aadhar: "1234-5678-9012", pan: "ABCPV1234D", kycStatus: "verified", kycDocs: [], photo: null, branch: "Main Branch", nominee: "Sunita Verma", occupation: "Shopkeeper" },
  { id: 102, name: "Sunita Rao", accountNo: "ACC002", agentId: 4, targetAmount: 300, balance: 7200, joinDate: "2024-02-10", phone: "9876543002", email: "sunita@email.com", address: "45 Hill St, Pune", dob: "1990-03-22", aadhar: "2345-6789-0123", pan: "BCQSR4567E", kycStatus: "verified", kycDocs: [], photo: null, branch: "Main Branch", nominee: "Rajan Rao", occupation: "Teacher" },
  { id: 103, name: "Mohan Lal", accountNo: "ACC003", agentId: 5, targetAmount: 150, balance: 3600, joinDate: "2024-03-05", phone: "9876543003", email: "", address: "78 Lake View, Thane", dob: "1978-11-08", aadhar: "3456-7890-1234", pan: "", kycStatus: "pending", kycDocs: [], photo: null, branch: "Main Branch", nominee: "", occupation: "Farmer" },
  { id: 104, name: "Kavita Joshi", accountNo: "ACC004", agentId: 6, targetAmount: 500, balance: 12000, joinDate: "2024-01-20", phone: "9876543004", email: "kavita@email.com", address: "9 Park Avenue, Nashik", dob: "1982-07-30", aadhar: "4567-8901-2345", pan: "CDRPJ7890F", kycStatus: "verified", kycDocs: [], photo: null, branch: "East Branch", nominee: "Suresh Joshi", occupation: "Business" },
  { id: 105, name: "Rajesh Gupta", accountNo: "ACC005", agentId: 6, targetAmount: 250, balance: 6000, joinDate: "2024-02-28", phone: "9876543005", email: "rajesh@email.com", address: "22 Station Road, Nagpur", dob: "1975-09-12", aadhar: "5678-9012-3456", pan: "DERQG2345G", kycStatus: "rejected", kycDocs: [], photo: null, branch: "East Branch", nominee: "Meena Gupta", occupation: "Driver" },
];

function generateCollections() {
  const cols = [];
  let id = 1;
  const today = new Date();
  INITIAL_CUSTOMERS.forEach(c => {
    for (let m = 0; m < 5; m++) {
      const y = today.getFullYear(), mo = today.getMonth() - m;
      const daysInMonth = new Date(y, mo + 1, 0).getDate();
      const deposited = Math.floor(Math.random() * (daysInMonth + 1));
      for (let d = 1; d <= Math.min(deposited, daysInMonth); d++) {
        const date = new Date(y, mo, d);
        if (date > today) continue;
        const ds = date.toISOString().split("T")[0];
        cols.push({ id: id++, customerId: c.id, agentId: c.agentId, amount: c.targetAmount, date: ds, month: date.getMonth() + 1, year: date.getFullYear(), branch: c.branch });
      }
    }
  });
  return cols;
}

// ─── Utils ────────────────────────────────────────────────────────────────────
const fmt = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 });
const today = () => new Date().toISOString().split("T")[0];
const monthName = m => ["","Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][m];

function calcInterest(balance, rate) { return (balance * (rate / 100)) / 12; }

function didEarnInterest(collections, customerId, year, month) {
  const daysInMonth = new Date(year, month, 0).getDate();
  const minDays = Math.ceil(daysInMonth * 0.75);
  const days = collections.filter(c => c.customerId === customerId && c.year === year && c.month === month).length;
  return { earned: days >= minDays, days, daysInMonth, minDays };
}

function getFinancialYear(date = new Date()) {
  const m = date.getMonth();
  const y = date.getFullYear();
  return m >= 3 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

function getFYMonths(fy) {
  const [start] = fy.split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const month = ((3 + i) % 12) + 1;
    const year = i < 9 ? start : start + 1;
    return { month, year, label: `${monthName(month)} ${year}` };
  });
}

// ─── CSV Export ───────────────────────────────────────────────────────────────
function exportCSV(data, filename) {
  if (!data.length) return;
  const keys = Object.keys(data[0]);
  const csv = [keys.join(","), ...data.map(r => keys.map(k => `"${r[k] ?? ""}"`).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
}

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#0d1117;--surface:#161b22;--surface2:#1c2333;--surface3:#21262d;
  --gold:#f5c842;--gold2:#e0b320;--gold-dim:rgba(245,200,66,0.12);
  --teal:#2dd4bf;--teal-dim:rgba(45,212,191,0.12);
  --red:#f87171;--red-dim:rgba(248,113,113,0.12);
  --blue:#60a5fa;--blue-dim:rgba(96,165,250,0.12);
  --orange:#fb923c;
  --text:#e6edf3;--muted:#8b949e;--border:rgba(255,255,255,0.08);
  --radius:14px;--shadow:0 8px 32px rgba(0,0,0,0.4);
}
body{font-family:'Nunito',sans-serif;background:var(--bg);color:var(--text);min-height:100vh;overflow-x:hidden}

/* ─ SCROLLBAR ─ */
::-webkit-scrollbar{width:5px;height:5px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.1);border-radius:99px}

/* ─ LOGIN ─ */
.login-bg{min-height:100vh;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(ellipse 80% 60% at 20% 50%,rgba(245,200,66,0.07),transparent),
             radial-gradient(ellipse 60% 80% at 80% 20%,rgba(45,212,191,0.05),transparent),var(--bg);
  padding:16px}
.login-card{background:var(--surface);border:1px solid var(--border);border-radius:22px;
  padding:40px 36px;width:100%;max-width:420px;box-shadow:var(--shadow)}
.company-header{text-align:center;margin-bottom:32px}
.company-logo-wrap{width:72px;height:72px;border-radius:18px;background:var(--gold);
  display:flex;align-items:center;justify-content:center;font-size:32px;margin:0 auto 14px;
  box-shadow:0 0 30px rgba(245,200,66,0.3);overflow:hidden}
.company-logo-img{width:100%;height:100%;object-fit:cover}
.company-name{font-size:20px;font-weight:900;letter-spacing:-.3px}
.company-tag{font-size:12px;color:var(--muted);margin-top:3px}
.divider{height:1px;background:var(--border);margin:20px 0}
.form-label{font-size:11px;font-weight:700;color:var(--muted);letter-spacing:.8px;text-transform:uppercase;display:block;margin-bottom:7px}
.form-input{width:100%;background:var(--surface2);border:1.5px solid var(--border);border-radius:10px;
  padding:11px 14px;color:var(--text);font-family:'Nunito',sans-serif;font-size:14px;outline:none;transition:border-color .2s}
.form-input:focus{border-color:var(--gold)}
.form-select{width:100%;background:var(--surface2);border:1.5px solid var(--border);border-radius:10px;
  padding:11px 14px;color:var(--text);font-family:'Nunito',sans-serif;font-size:14px;outline:none}
.form-textarea{width:100%;background:var(--surface2);border:1.5px solid var(--border);border-radius:10px;
  padding:11px 14px;color:var(--text);font-family:'Nunito',sans-serif;font-size:14px;outline:none;
  resize:vertical;min-height:80px}
.btn-login{width:100%;background:var(--gold);color:#0d1117;font-family:'Nunito',sans-serif;
  font-weight:800;font-size:15px;border:none;border-radius:10px;padding:13px;cursor:pointer;
  margin-top:6px;transition:all .2s;letter-spacing:.3px}
.btn-login:hover{background:var(--gold2);transform:translateY(-1px)}
.login-demo{background:rgba(255,255,255,0.03);border-radius:10px;padding:12px 14px;
  margin-top:18px;font-size:12px;color:var(--muted);line-height:2}
.login-error{background:var(--red-dim);border:1px solid rgba(248,113,113,0.3);
  border-radius:8px;padding:10px 13px;font-size:13px;color:var(--red);margin-bottom:14px}

/* ─ LAYOUT ─ */
.app{display:flex;min-height:100vh}
.sidebar{width:240px;background:var(--surface);border-right:1px solid var(--border);
  display:flex;flex-direction:column;position:fixed;height:100vh;overflow-y:auto;z-index:50;transition:transform .3s}
.sidebar-top{padding:18px 16px 14px;border-bottom:1px solid var(--border)}
.s-company{display:flex;align-items:center;gap:10px}
.s-logo{width:36px;height:36px;border-radius:10px;background:var(--gold);
  display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0;overflow:hidden}
.s-logo img{width:100%;height:100%;object-fit:cover}
.s-name{font-size:13px;font-weight:800;line-height:1.2}
.s-branch{font-size:10px;color:var(--muted)}
.nav{padding:12px 10px;flex:1}
.nav-section-label{font-size:10px;font-weight:700;color:var(--muted);letter-spacing:1px;
  text-transform:uppercase;padding:0 8px;margin:12px 0 5px;display:block}
.nav-item{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:10px;
  cursor:pointer;font-size:13px;font-weight:600;color:var(--muted);transition:all .18s;margin-bottom:1px}
.nav-item:hover{background:rgba(255,255,255,0.04);color:var(--text)}
.nav-item.active{background:var(--gold-dim);color:var(--gold)}
.nav-icon{font-size:15px;width:20px;text-align:center;flex-shrink:0}
.nav-badge{margin-left:auto;background:var(--gold);color:#0d1117;font-size:10px;font-weight:800;
  padding:2px 6px;border-radius:20px}
.sidebar-footer{padding:14px 14px 18px;border-top:1px solid var(--border)}
.user-row{display:flex;align-items:center;gap:9px;margin-bottom:10px}
.user-av{width:32px;height:32px;border-radius:50%;background:var(--gold);
  display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;color:#0d1117;flex-shrink:0}
.user-nm{font-size:12px;font-weight:700;line-height:1.2}
.user-rl{font-size:10px;color:var(--muted);text-transform:capitalize}
.btn-logout{width:100%;background:var(--red-dim);border:1px solid rgba(248,113,113,0.2);
  color:var(--red);border-radius:8px;padding:8px;font-family:'Nunito',sans-serif;
  font-size:12px;font-weight:700;cursor:pointer;transition:all .2s}
.btn-logout:hover{background:rgba(248,113,113,0.25)}

.main{margin-left:240px;flex:1;min-height:100vh;display:flex;flex-direction:column}
.topbar{background:var(--surface);border-bottom:1px solid var(--border);
  padding:12px 20px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:40}
.topbar-title{font-size:16px;font-weight:800}
.topbar-sub{font-size:11px;color:var(--muted)}
.hamburger{display:none;background:none;border:none;color:var(--text);font-size:20px;cursor:pointer;padding:4px}
.content{padding:20px;flex:1}

/* ─ CARDS ─ */
.stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:20px}
.stat-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);
  padding:18px;position:relative;overflow:hidden}
.stat-card::before{content:'';position:absolute;right:-10px;top:-10px;width:60px;height:60px;
  border-radius:50%;opacity:.06}
.stat-icon{font-size:22px;margin-bottom:10px}
.stat-label{font-size:11px;color:var(--muted);font-weight:600;letter-spacing:.3px}
.stat-val{font-size:22px;font-weight:900;font-family:'JetBrains Mono',monospace;margin-top:4px;letter-spacing:-1px}
.stat-sub{font-size:11px;color:var(--muted);margin-top:4px}
.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;margin-bottom:18px}
.card-hd{padding:16px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.card-title{font-size:14px;font-weight:800}
.card-body{padding:20px}

/* ─ TABLE ─ */
.tbl-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;min-width:500px}
thead th{font-size:10px;font-weight:700;letter-spacing:.7px;text-transform:uppercase;
  color:var(--muted);padding:11px 16px;text-align:left;border-bottom:1px solid var(--border);
  background:rgba(255,255,255,0.02);white-space:nowrap}
tbody td{padding:12px 16px;font-size:13px;border-bottom:1px solid var(--border);vertical-align:middle}
tbody tr:last-child td{border-bottom:none}
tbody tr:hover{background:rgba(255,255,255,0.02)}
.mono{font-family:'JetBrains Mono',monospace;font-size:12px}

/* ─ PILLS & BADGES ─ */
.pill{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:20px;font-size:11px;font-weight:700;white-space:nowrap}
.pill-green{background:var(--teal-dim);color:var(--teal)}
.pill-red{background:var(--red-dim);color:var(--red)}
.pill-gold{background:var(--gold-dim);color:var(--gold)}
.pill-blue{background:var(--blue-dim);color:var(--blue)}
.pill-orange{background:rgba(251,146,60,0.15);color:var(--orange)}

/* ─ BUTTONS ─ */
.btn{padding:8px 16px;border-radius:9px;font-family:'Nunito',sans-serif;font-size:13px;
  font-weight:700;cursor:pointer;border:none;transition:all .18s;white-space:nowrap}
.btn-primary{background:var(--gold);color:#0d1117}
.btn-primary:hover{background:var(--gold2)}
.btn-outline{background:transparent;border:1.5px solid var(--border);color:var(--text)}
.btn-outline:hover{background:var(--surface2)}
.btn-sm{padding:5px 12px;font-size:12px;border-radius:7px}
.btn-danger{background:var(--red-dim);color:var(--red);border:1px solid rgba(248,113,113,0.2)}
.btn-teal{background:var(--teal-dim);color:var(--teal);border:1px solid rgba(45,212,191,0.2)}
.btn-icon{background:var(--surface2);border:1px solid var(--border);color:var(--muted);
  width:32px;height:32px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font-size:14px}
.btn-icon:hover{color:var(--text);background:var(--surface3)}

/* ─ MODAL ─ */
.overlay{position:fixed;inset:0;background:rgba(0,0,0,0.65);backdrop-filter:blur(4px);
  display:flex;align-items:flex-start;justify-content:center;z-index:200;padding:16px;overflow-y:auto}
.modal{background:var(--surface);border:1px solid var(--border);border-radius:18px;
  width:100%;max-width:580px;box-shadow:var(--shadow);margin:auto}
.modal-hd{padding:20px 24px 16px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between}
.modal-hd h3{font-size:16px;font-weight:800}
.modal-body{padding:22px 24px}
.modal-ft{padding:16px 24px;border-top:1px solid var(--border);display:flex;gap:10px;justify-content:flex-end}
.form-row{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px}
.form-group{margin-bottom:14px}

/* ─ KYC ─ */
.kyc-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px}
.kyc-doc{background:var(--surface2);border:2px dashed var(--border);border-radius:12px;
  padding:18px 12px;text-align:center;cursor:pointer;transition:all .2s;position:relative}
.kyc-doc:hover{border-color:var(--gold);background:var(--gold-dim)}
.kyc-doc.uploaded{border-style:solid;border-color:var(--teal)}
.kyc-doc-icon{font-size:24px;margin-bottom:6px}
.kyc-doc-label{font-size:11px;font-weight:700;color:var(--muted)}
.kyc-doc-status{font-size:10px;margin-top:4px;font-weight:700}
.photo-upload{width:100px;height:100px;border-radius:50%;border:3px dashed var(--border);
  display:flex;align-items:center;justify-content:center;cursor:pointer;margin:0 auto 14px;
  font-size:28px;overflow:hidden;background:var(--surface2);transition:border-color .2s}
.photo-upload:hover{border-color:var(--gold)}
.photo-upload img{width:100%;height:100%;object-fit:cover}
.kyc-status-bar{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:10px;
  font-size:13px;font-weight:600;margin-bottom:16px}
.kyc-verified{background:var(--teal-dim);border:1px solid rgba(45,212,191,0.25);color:var(--teal)}
.kyc-pending{background:var(--gold-dim);border:1px solid rgba(245,200,66,0.25);color:var(--gold)}
.kyc-rejected{background:var(--red-dim);border:1px solid rgba(248,113,113,0.25);color:var(--red)}

/* ─ COLLECTION ─ */
.col-form{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:20px;margin-bottom:18px}
.col-form-grid{display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:12px;align-items:end}
.cust-quick{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;align-items:center}
.info-chip{background:var(--surface2);border:1px solid var(--border);border-radius:8px;
  padding:5px 12px;font-size:12px;font-weight:600;color:var(--muted)}
.info-chip span{color:var(--text)}

/* ─ REPORT ─ */
.report-filters{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);
  padding:18px 20px;margin-bottom:18px}
.filter-row{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end}
.filter-group{display:flex;flex-direction:column;gap:6px}
.report-preview{background:var(--surface2);border:1px solid var(--border);border-radius:12px;overflow:hidden;margin-top:18px}
.report-header-print{background:var(--surface3);padding:20px 24px;border-bottom:1px solid var(--border)}
.report-company-row{display:flex;align-items:center;gap:14px;margin-bottom:8px}
.report-logo{width:44px;height:44px;border-radius:10px;background:var(--gold);
  display:flex;align-items:center;justify-content:center;font-size:20px;overflow:hidden}
.report-logo img{width:100%;height:100%;object-fit:cover}
.report-company-name{font-size:17px;font-weight:900}
.report-meta{font-size:11px;color:var(--muted);line-height:1.8}
.report-title-bar{display:flex;justify-content:space-between;align-items:center}
.report-title-text{font-size:14px;font-weight:700;color:var(--gold)}
.summary-boxes{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:16px 20px;border-bottom:1px solid var(--border)}
.sum-box{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:12px;text-align:center}
.sum-val{font-size:16px;font-weight:900;font-family:'JetBrains Mono',monospace;color:var(--gold)}
.sum-lbl{font-size:10px;color:var(--muted);font-weight:600;margin-top:3px}

/* ─ PROGRESS ─ */
.prog{background:var(--surface3);border-radius:99px;height:5px;overflow:hidden;flex:1}
.prog-fill{height:100%;border-radius:99px;transition:width .4s}

/* ─ TABS ─ */
.tabs{display:flex;gap:3px;background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:4px;width:fit-content;flex-wrap:wrap}
.tab{padding:7px 14px;border-radius:7px;font-size:12px;font-weight:700;color:var(--muted);cursor:pointer;transition:all .18s;white-space:nowrap}
.tab.active{background:var(--surface3);color:var(--text)}

/* ─ SETTINGS ─ */
.settings-section{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);
  padding:22px;margin-bottom:16px}
.settings-section h3{font-size:14px;font-weight:800;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--border)}
.logo-upload-area{width:88px;height:88px;border-radius:16px;border:3px dashed var(--border);
  display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:30px;
  overflow:hidden;background:var(--surface2);transition:border-color .2s;margin-bottom:12px}
.logo-upload-area:hover{border-color:var(--gold)}
.logo-upload-area img{width:100%;height:100%;object-fit:cover}
.color-swatch{width:32px;height:32px;border-radius:8px;border:2px solid var(--border);cursor:pointer}
.toast{position:fixed;bottom:20px;right:20px;background:var(--teal);color:#0d1117;
  border-radius:10px;padding:11px 18px;font-size:13px;font-weight:700;z-index:999;
  animation:slideUp .3s ease;box-shadow:var(--shadow)}
.toast.error{background:var(--red);color:#fff}
@keyframes slideUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}

/* ─ MOBILE ─ */
.mob-overlay{display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:49}
.mob-bottom-nav{display:none;position:fixed;bottom:0;left:0;right:0;background:var(--surface);
  border-top:1px solid var(--border);z-index:50;padding:6px 0 10px}
.mob-nav-row{display:flex;justify-content:space-around}
.mob-nav-btn{display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 10px;
  border-radius:8px;cursor:pointer;font-size:10px;font-weight:700;color:var(--muted);border:none;background:none}
.mob-nav-btn.active{color:var(--gold)}
.mob-nav-icon{font-size:19px}
.fab{display:none;position:fixed;bottom:76px;right:16px;width:52px;height:52px;border-radius:50%;
  background:var(--gold);color:#0d1117;font-size:22px;border:none;cursor:pointer;
  box-shadow:0 4px 20px rgba(245,200,66,0.4);z-index:50;align-items:center;justify-content:center}

@media(max-width:768px){
  .sidebar{transform:translateX(-100%)}
  .sidebar.open{transform:translateX(0)}
  .mob-overlay{display:block}
  .mob-overlay.hidden{display:none}
  .main{margin-left:0}
  .hamburger{display:block}
  .stats-grid{grid-template-columns:1fr 1fr}
  .col-form-grid{grid-template-columns:1fr 1fr}
  .form-row{grid-template-columns:1fr}
  .kyc-grid{grid-template-columns:1fr 1fr}
  .summary-boxes{grid-template-columns:1fr 1fr}
  .filter-row{flex-direction:column;align-items:stretch}
  .filter-group{width:100%}
  .filter-group .form-input,.filter-group .form-select{width:100%}
  .mob-bottom-nav{display:block}
  .fab{display:flex}
  .content{padding:14px;padding-bottom:80px}
  .topbar{padding:10px 14px}
  .card-hd{padding:14px 16px}
  .card-body{padding:14px}
  thead th,tbody td{padding:10px 12px}
}
@media(max-width:480px){
  .stats-grid{grid-template-columns:1fr 1fr}
  .stat-val{font-size:17px}
  .kyc-grid{grid-template-columns:1fr 1fr}
}
`;

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [company, setCompany] = useState(DEFAULT_COMPANY);
  const [users, setUsers] = useState(INITIAL_USERS);
  const [customers, setCustomers] = useState(INITIAL_CUSTOMERS);
  const [collections, setCollections] = useState(generateCollections);
  const [interestRate, setInterestRate] = useState(3.5);
  const [currentUser, setCurrentUser] = useState(null);
  const [page, setPage] = useState("dashboard");
  const [toast, setToast] = useState(null);

  const showToast = useCallback((msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [loginError, setLoginError] = useState("");

  const handleLogin = () => {
    const u = users.find(x => x.username === loginForm.username && x.password === loginForm.password && x.active);
    if (!u) { setLoginError("Invalid credentials or account is disabled."); return; }
    setCurrentUser(u); setLoginError(""); setPage("dashboard");
  };

  if (!currentUser) return (
    <>
      <style>{CSS}</style>
      <LoginScreen form={loginForm} setForm={setLoginForm} onLogin={handleLogin} error={loginError} company={company} />
      {toast && <div className={`toast ${toast.type === "error" ? "error" : ""}`}>{toast.msg}</div>}
    </>
  );

  return (
    <>
      <style>{CSS}</style>
      <MainApp
        company={company} setCompany={setCompany}
        currentUser={currentUser} users={users} setUsers={setUsers}
        customers={customers} setCustomers={setCustomers}
        collections={collections} setCollections={setCollections}
        interestRate={interestRate} setInterestRate={setInterestRate}
        page={page} setPage={setPage}
        showToast={showToast}
        onLogout={() => { setCurrentUser(null); setLoginForm({ username: "", password: "" }); }}
      />
      {toast && <div className={`toast ${toast.type === "error" ? "error" : ""}`}>{toast.msg}</div>}
    </>
  );
}

// ─── Login ────────────────────────────────────────────────────────────────────
function LoginScreen({ form, setForm, onLogin, error, company }) {
  return (
    <div className="login-bg">
      <div className="login-card">
        <div className="company-header">
          <div className="company-logo-wrap">
            {company.logo ? <img src={company.logo} alt="logo" className="company-logo-img" /> : "🏦"}
          </div>
          <div className="company-name">{company.name}</div>
          <div className="company-tag">{company.tagline}</div>
        </div>
        <div className="divider" />
        {error && <div className="login-error">⚠ {error}</div>}
        <div className="form-group">
          <label className="form-label">Username</label>
          <input className="form-input" placeholder="Enter username" value={form.username}
            onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
            onKeyDown={e => e.key === "Enter" && onLogin()} />
        </div>
        <div className="form-group">
          <label className="form-label">Password</label>
          <input className="form-input" type="password" placeholder="Enter password" value={form.password}
            onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
            onKeyDown={e => e.key === "Enter" && onLogin()} />
        </div>
        <button className="btn-login" onClick={onLogin}>Sign In →</button>
        <div className="login-demo">
          <strong style={{ color: "#e6edf3" }}>Demo Accounts</strong><br />
          Admin: <code>admin / admin123</code><br />
          Manager: <code>mgr1 / mgr123</code><br />
          Agent: <code>agent1 / agent123</code>
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
function MainApp({ company, setCompany, currentUser, users, setUsers, customers, setCustomers, collections, setCollections, interestRate, setInterestRate, page, setPage, showToast, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const role = currentUser.role;

  const allNavItems = [
    { id: "dashboard", label: "Dashboard", icon: "📊", roles: ["admin","manager","agent"] },
    { id: "collection", label: "Collection Entry", icon: "💰", roles: ["admin","manager","agent"] },
    { id: "customers", label: "Customers & KYC", icon: "👥", roles: ["admin","manager","agent"] },
    { id: "interest", label: "Interest Report", icon: "📈", roles: ["admin","manager"] },
    { id: "reports", label: "Download Reports", icon: "📥", roles: ["admin","manager","agent"] },
    { id: "agents", label: "Agents", icon: "🚶", roles: ["admin","manager"] },
    { id: "users", label: "User Management", icon: "🔐", roles: ["admin"] },
    { id: "settings", label: "Settings", icon: "⚙️", roles: ["admin"] },
  ];
  const navItems = allNavItems.filter(n => n.roles.includes(role));
  const mobNavItems = navItems.slice(0, 5);

  const visibleCustomers = useMemo(() => {
    if (role === "admin") return customers;
    if (role === "manager") {
      const aids = users.filter(u => u.role === "agent" && u.managerId === currentUser.id).map(u => u.id);
      return customers.filter(c => aids.includes(c.agentId));
    }
    return customers.filter(c => c.agentId === currentUser.id);
  }, [role, customers, users, currentUser]);

  const visibleCollections = useMemo(() => {
    const cids = visibleCustomers.map(c => c.id);
    return collections.filter(c => cids.includes(c.customerId));
  }, [collections, visibleCustomers]);

  const todayStr = today();
  const todayCollections = visibleCollections.filter(c => c.date === todayStr);
  const totalToday = todayCollections.reduce((s, c) => s + c.amount, 0);
  const totalBalance = visibleCustomers.reduce((s, c) => s + c.balance, 0);
  const now = new Date();

  const pageProps = { company, setCompany, currentUser, users, setUsers, customers, setCustomers, visibleCustomers, collections, setCollections, visibleCollections, interestRate, setInterestRate, showToast, todayCollections, totalToday, totalBalance, now };

  const pages = { dashboard: DashboardPage, collection: CollectionPage, customers: CustomersKYCPage, interest: InterestPage, reports: ReportsPage, agents: AgentsPage, users: UsersPage, settings: SettingsPage };
  const PageComp = pages[page] || DashboardPage;

  const setPageClose = (p) => { setPage(p); setSidebarOpen(false); };

  return (
    <div className="app">
      {sidebarOpen && <div className={`mob-overlay`} onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-top">
          <div className="s-company">
            <div className="s-logo">
              {company.logo ? <img src={company.logo} alt="logo" /> : "🏦"}
            </div>
            <div>
              <div className="s-name">{company.name.split(" ").slice(0, 2).join(" ")}</div>
              <div className="s-branch">{company.branch}</div>
            </div>
          </div>
        </div>
        <nav className="nav">
          <span className="nav-section-label">Menu</span>
          {navItems.map(n => (
            <div key={n.id} className={`nav-item ${page === n.id ? "active" : ""}`} onClick={() => setPageClose(n.id)}>
              <span className="nav-icon">{n.icon}</span> {n.label}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-row">
            <div className="user-av">{currentUser.name[0]}</div>
            <div><div className="user-nm">{currentUser.name}</div><div className="user-rl">{currentUser.role}</div></div>
          </div>
          <button className="btn-logout" onClick={onLogout}>← Sign Out</button>
        </div>
      </aside>

      <div className="main">
        <div className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button className="hamburger" onClick={() => setSidebarOpen(o => !o)}>☰</button>
            <div>
              <div className="topbar-title">{navItems.find(n => n.id === page)?.icon} {navItems.find(n => n.id === page)?.label || "Dashboard"}</div>
              <div className="topbar-sub">{now.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, color: "var(--muted)", display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--teal)", display: "inline-block" }}></span>
              {currentUser.name.split(" ")[0]}
            </span>
          </div>
        </div>

        <div className="content">
          <PageComp {...pageProps} />
        </div>
      </div>

      {/* Mobile bottom nav */}
      <div className="mob-bottom-nav">
        <div className="mob-nav-row">
          {mobNavItems.map(n => (
            <button key={n.id} className={`mob-nav-btn ${page === n.id ? "active" : ""}`} onClick={() => setPage(n.id)}>
              <span className="mob-nav-icon">{n.icon}</span>
              <span>{n.label.split(" ")[0]}</span>
            </button>
          ))}
        </div>
      </div>
      {page === "collection" && <button className="fab" onClick={() => {}}>+</button>}
    </div>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
function DashboardPage({ company, currentUser, visibleCustomers, visibleCollections, totalToday, totalBalance, interestRate, users, collections, now }) {
  const month = now.getMonth() + 1, year = now.getFullYear();
  const daysInMonth = new Date(year, month, 0).getDate();
  const daysPassed = now.getDate();
  const minDays = Math.ceil(daysInMonth * 0.75);

  const earnedCount = visibleCustomers.filter(c => didEarnInterest(visibleCollections, c.id, year, month).earned).length;
  const totalInterest = visibleCustomers.reduce((s, c) => {
    const { earned } = didEarnInterest(visibleCollections, c.id, year, month);
    return s + (earned ? calcInterest(c.balance, interestRate) : 0);
  }, 0);

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const ds = d.toISOString().split("T")[0];
    const total = visibleCollections.filter(c => c.date === ds).reduce((s, c) => s + c.amount, 0);
    return { label: d.toLocaleDateString("en-IN", { weekday: "short" }), total, isToday: i === 6 };
  });
  const maxBar = Math.max(...last7.map(d => d.total), 1);

  const agentPerf = [...new Set(visibleCustomers.map(c => c.agentId))].map(aid => {
    const agent = users.find(u => u.id === aid);
    const todayCols = visibleCollections.filter(c => c.agentId === aid && c.date === today());
    const monthCols = visibleCollections.filter(c => c.agentId === aid && c.month === month && c.year === year);
    return { name: agent?.name || "Unknown", todayAmt: todayCols.reduce((s, c) => s + c.amount, 0), monthAmt: monthCols.reduce((s, c) => s + c.amount, 0), count: todayCols.length };
  }).sort((a, b) => b.todayAmt - a.todayAmt);

  const pendingKYC = visibleCustomers.filter(c => c.kycStatus !== "verified").length;

  return (
    <div>
      <div style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 18, fontWeight: 900 }}>Good {now.getHours() < 12 ? "Morning" : now.getHours() < 17 ? "Afternoon" : "Evening"}, {currentUser.name.split(" ")[0]} 👋</div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 3 }}>FY {getFinancialYear()} • {company.name}</div>
      </div>

      <div className="stats-grid">
        {[
          { icon: "💰", label: "Today's Collection", val: fmt(totalToday), sub: `${visibleCollections.filter(c => c.date === today()).length} entries`, color: "var(--gold)" },
          { icon: "🏦", label: "Total Portfolio", val: fmt(totalBalance), sub: `${visibleCustomers.length} customers`, color: "var(--blue)" },
          { icon: "📈", label: "Monthly Interest", val: fmt(totalInterest), sub: `${interestRate}% p.a.`, color: "var(--teal)" },
          { icon: "⚠️", label: "KYC Pending", val: pendingKYC, sub: "Customers", color: "var(--red)" },
        ].map((s, i) => (
          <div key={i} className="stat-card">
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-val" style={{ color: s.color }}>{s.val}</div>
            <div className="stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-hd"><span className="card-title">📊 Last 7 Days</span></div>
          <div className="card-body">
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 110 }}>
              {last7.map((d, i) => (
                <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <div style={{ fontSize: 9, color: "var(--muted)", fontFamily: "JetBrains Mono", textAlign: "center" }}>{d.total > 0 ? (d.total >= 1000 ? (d.total / 1000).toFixed(0) + "k" : d.total) : ""}</div>
                  <div style={{ width: "100%", borderRadius: "4px 4px 0 0", height: Math.max(3, (d.total / maxBar) * 85) + "px", background: d.isToday ? "var(--gold)" : "rgba(245,200,66,0.2)", transition: "height .4s" }} />
                  <div style={{ fontSize: 10, color: d.isToday ? "var(--gold)" : "var(--muted)", fontWeight: d.isToday ? 800 : 600 }}>{d.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-hd"><span className="card-title">🚶 Agent Performance Today</span></div>
          <div style={{ padding: "12px 0" }}>
            {agentPerf.slice(0, 4).map((a, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 16px" }}>
                <div style={{ width: 30, height: 30, borderRadius: "50%", background: i === 0 ? "var(--gold)" : "var(--surface3)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 12, color: i === 0 ? "#0d1117" : "var(--text)", flexShrink: 0 }}>{a.name[0]}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>{a.name}</div>
                  <div className="prog" style={{ marginTop: 4 }}>
                    <div className="prog-fill" style={{ width: (a.todayAmt / Math.max(...agentPerf.map(x => x.todayAmt), 1) * 100) + "%", background: i === 0 ? "var(--gold)" : "var(--teal)" }} />
                  </div>
                </div>
                <div style={{ fontFamily: "JetBrains Mono", fontSize: 12, fontWeight: 700, color: "var(--teal)" }}>{fmt(a.todayAmt)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-hd">
          <span className="card-title">📅 Month Progress — {monthName(month)} {year}</span>
          <span className="pill pill-gold">Day {daysPassed} / {daysInMonth}</span>
        </div>
        <div className="card-body">
          <div className="prog" style={{ height: 8, marginBottom: 10 }}>
            <div className="prog-fill" style={{ width: (daysPassed / daysInMonth * 100) + "%", background: "linear-gradient(90deg, var(--gold), var(--teal))" }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--muted)" }}>
            <span>Interest threshold: <strong style={{ color: "var(--gold)" }}>{minDays} days</strong> (75%)</span>
            <span><strong style={{ color: "var(--teal)" }}>{earnedCount}</strong> / {visibleCustomers.length} eligible this month</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Collection Entry ─────────────────────────────────────────────────────────
function CollectionPage({ currentUser, visibleCustomers, collections, setCollections, setCustomers, showToast }) {
  const [form, setForm] = useState({ customerId: "", amount: "", date: today(), note: "" });
  const now = new Date();
  const todayStr = today();

  const selCust = visibleCustomers.find(c => c.id === +form.customerId);
  const alreadyToday = selCust && collections.some(c => c.customerId === selCust.id && c.date === form.date);
  const monthDeps = selCust ? collections.filter(c => c.customerId === selCust.id && c.year === now.getFullYear() && c.month === now.getMonth() + 1).length : 0;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const minDays = Math.ceil(daysInMonth * 0.75);

  const handleRecord = () => {
    if (!form.customerId || !form.amount || !form.date) { showToast("Fill all required fields", "error"); return; }
    if (alreadyToday) { showToast("Collection already recorded for this date!", "error"); return; }
    const dateObj = new Date(form.date);
    const newCol = { id: Date.now(), customerId: +form.customerId, agentId: currentUser.id, amount: +form.amount, date: form.date, month: dateObj.getMonth() + 1, year: dateObj.getFullYear(), note: form.note, branch: selCust?.branch };
    setCollections(p => [...p, newCol]);
    setCustomers(p => p.map(c => c.id === +form.customerId ? { ...c, balance: c.balance + +form.amount } : c));
    showToast(`✓ ${fmt(form.amount)} collected from ${selCust?.name}`);
    setForm(f => ({ ...f, customerId: "", amount: "", note: "" }));
  };

  const todayCols = collections.filter(c => visibleCustomers.some(vc => vc.id === c.customerId) && c.date === todayStr).sort((a, b) => b.id - a.id);

  return (
    <div>
      <div className="col-form">
        <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 16 }}>💰 Record Collection</div>
        <div className="col-form-grid">
          <div>
            <label className="form-label">Customer *</label>
            <select className="form-select" value={form.customerId} onChange={e => setForm(f => ({ ...f, customerId: e.target.value, amount: visibleCustomers.find(c => c.id === +e.target.value)?.targetAmount || "" }))}>
              <option value="">Select Customer</option>
              {visibleCustomers.map(c => <option key={c.id} value={c.id}>{c.name} ({c.accountNo})</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Amount (₹) *</label>
            <input className="form-input" type="number" placeholder="Amount" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Date *</label>
            <input className="form-input" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} max={todayStr} />
          </div>
          <div>
            <label className="form-label">&nbsp;</label>
            <button className="btn btn-primary" style={{ width: "100%" }} onClick={handleRecord}>+ Record</button>
          </div>
        </div>
        <div>
          <label className="form-label">Note (optional)</label>
          <input className="form-input" placeholder="Add a note..." value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} />
        </div>
        {selCust && (
          <div className="cust-quick">
            <div className="info-chip">Target: <span>{fmt(selCust.targetAmount)}/day</span></div>
            <div className="info-chip">Balance: <span style={{ color: "var(--gold)" }}>{fmt(selCust.balance)}</span></div>
            <div className="info-chip">This month: <span>{monthDeps}/{daysInMonth} days</span></div>
            {alreadyToday
              ? <span className="pill pill-red">⚠ Already collected on {form.date}</span>
              : monthDeps + 1 >= minDays
                ? <span className="pill pill-green">✓ Will earn interest</span>
                : <span className="pill pill-gold">Need {minDays - monthDeps} more days for interest</span>
            }
            <span className={`pill ${selCust.kycStatus === "verified" ? "pill-green" : selCust.kycStatus === "pending" ? "pill-gold" : "pill-red"}`}>KYC: {selCust.kycStatus}</span>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-hd">
          <span className="card-title">Today's Collections</span>
          <span className="pill pill-teal" style={{ background: "var(--teal-dim)", color: "var(--teal)" }}>{todayCols.length} entries · {fmt(todayCols.reduce((s, c) => s + c.amount, 0))}</span>
        </div>
        {todayCols.length === 0
          ? <div style={{ textAlign: "center", padding: 36, color: "var(--muted)" }}>📭 No collections today yet</div>
          : <div className="tbl-wrap"><table>
            <thead><tr><th>Customer</th><th>Account</th><th>Amount</th><th>Note</th><th>Status</th></tr></thead>
            <tbody>
              {todayCols.map(col => {
                const cust = visibleCustomers.find(c => c.id === col.customerId);
                return <tr key={col.id}>
                  <td><div style={{ fontWeight: 700 }}>{cust?.name}</div><div style={{ fontSize: 11, color: "var(--muted)" }}>{cust?.phone}</div></td>
                  <td className="mono" style={{ color: "var(--muted)" }}>{cust?.accountNo}</td>
                  <td className="mono" style={{ color: "var(--teal)", fontWeight: 700 }}>{fmt(col.amount)}</td>
                  <td style={{ fontSize: 12, color: "var(--muted)" }}>{col.note || "—"}</td>
                  <td><span className="pill pill-green">✓ Recorded</span></td>
                </tr>;
              })}
            </tbody>
          </table></div>}
      </div>
    </div>
  );
}

// ─── Customers & KYC ─────────────────────────────────────────────────────────
function CustomersKYCPage({ currentUser, visibleCustomers, customers, setCustomers, collections, users, showToast, interestRate }) {
  const [search, setSearch] = useState("");
  const [kycModal, setKycModal] = useState(null);
  const [addModal, setAddModal] = useState(false);
  const [viewModal, setViewModal] = useState(null);
  const [form, setForm] = useState({ name: "", accountNo: "", targetAmount: "", agentId: "", joinDate: today(), phone: "", email: "", address: "", dob: "", aadhar: "", pan: "", nominee: "", occupation: "", branch: "Main Branch" });
  const photoRef = useRef();
  const now = new Date();
  const agents = users.filter(u => u.role === "agent");

  const filtered = visibleCustomers.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.accountNo.toLowerCase().includes(search.toLowerCase()) ||
    c.phone?.includes(search)
  );

  const handleAdd = () => {
    if (!form.name || !form.accountNo || !form.targetAmount) { showToast("Fill required fields", "error"); return; }
    if (customers.some(c => c.accountNo === form.accountNo)) { showToast("Account number exists!", "error"); return; }
    setCustomers(p => [...p, { id: Date.now(), ...form, agentId: +form.agentId || currentUser.id, targetAmount: +form.targetAmount, balance: 0, kycStatus: "pending", kycDocs: [], photo: null }]);
    setAddModal(false); showToast("Customer added successfully!");
  };

  const kycColors = { verified: "pill-green", pending: "pill-gold", rejected: "pill-red" };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
        <input className="form-input" style={{ width: 220 }} placeholder="🔍 Search name, account, phone..." value={search} onChange={e => setSearch(e.target.value)} />
        {(currentUser.role === "admin" || currentUser.role === "manager") && (
          <button className="btn btn-primary" onClick={() => setAddModal(true)}>+ Add Customer</button>
        )}
      </div>

      <div className="card">
        <div className="card-hd">
          <span className="card-title">👥 Customers & KYC ({filtered.length})</span>
          <span className="pill pill-gold">{visibleCustomers.filter(c => c.kycStatus !== "verified").length} KYC pending</span>
        </div>
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Customer</th><th>Account</th><th>Daily Target</th><th>Balance</th><th>This Month</th><th>KYC</th><th>Actions</th></tr></thead>
            <tbody>
              {filtered.map(c => {
                const { days, daysInMonth, earned, minDays } = didEarnInterest(collections, c.id, now.getFullYear(), now.getMonth() + 1);
                const agent = users.find(u => u.id === c.agentId);
                return <tr key={c.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                      <div style={{ width: 34, height: 34, borderRadius: "50%", overflow: "hidden", background: "var(--surface3)", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>
                        {c.photo ? <img src={c.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : c.name[0]}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700 }}>{c.name}</div>
                        <div style={{ fontSize: 11, color: "var(--muted)" }}>{c.phone}</div>
                      </div>
                    </div>
                  </td>
                  <td className="mono" style={{ color: "var(--muted)" }}>{c.accountNo}</td>
                  <td className="mono">{fmt(c.targetAmount)}</td>
                  <td className="mono" style={{ color: "var(--gold)", fontWeight: 700 }}>{fmt(c.balance)}</td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                      <div className="prog" style={{ width: 55 }}>
                        <div className="prog-fill" style={{ width: Math.min(100, days / daysInMonth * 100) + "%", background: earned ? "var(--teal)" : "var(--gold)" }} />
                      </div>
                      <span style={{ fontSize: 11, color: "var(--muted)" }}>{days}/{daysInMonth}</span>
                    </div>
                  </td>
                  <td><span className={`pill ${kycColors[c.kycStatus]}`}>{c.kycStatus === "verified" ? "✓" : c.kycStatus === "pending" ? "⏳" : "✗"} {c.kycStatus}</span></td>
                  <td>
                    <div style={{ display: "flex", gap: 5 }}>
                      <button className="btn-icon" title="View Profile" onClick={() => setViewModal(c)}>👁</button>
                      <button className="btn-icon" title="KYC Documents" onClick={() => setKycModal(c)}>📋</button>
                    </div>
                  </td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Customer Modal */}
      {addModal && (
        <div className="overlay">
          <div className="modal">
            <div className="modal-hd"><h3>➕ Add New Customer</h3><button className="btn-icon" onClick={() => setAddModal(false)}>✕</button></div>
            <div className="modal-body">
              <div style={{ textAlign: "center", marginBottom: 16 }}>
                <div className="photo-upload" onClick={() => photoRef.current?.click()}>📷</div>
                <input ref={photoRef} type="file" accept="image/*" style={{ display: "none" }} />
                <div style={{ fontSize: 11, color: "var(--muted)" }}>Tap to upload photo</div>
              </div>
              <div className="form-row">
                <div><label className="form-label">Full Name *</label><input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
                <div><label className="form-label">Account No *</label><input className="form-input" value={form.accountNo} onChange={e => setForm(f => ({ ...f, accountNo: e.target.value }))} /></div>
              </div>
              <div className="form-row">
                <div><label className="form-label">Phone</label><input className="form-input" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></div>
                <div><label className="form-label">Date of Birth</label><input className="form-input" type="date" value={form.dob} onChange={e => setForm(f => ({ ...f, dob: e.target.value }))} /></div>
              </div>
              <div className="form-row">
                <div><label className="form-label">Daily Target (₹) *</label><input className="form-input" type="number" value={form.targetAmount} onChange={e => setForm(f => ({ ...f, targetAmount: e.target.value }))} /></div>
                <div><label className="form-label">Join Date</label><input className="form-input" type="date" value={form.joinDate} onChange={e => setForm(f => ({ ...f, joinDate: e.target.value }))} /></div>
              </div>
              <div className="form-row">
                <div><label className="form-label">Aadhar No</label><input className="form-input" placeholder="XXXX-XXXX-XXXX" value={form.aadhar} onChange={e => setForm(f => ({ ...f, aadhar: e.target.value }))} /></div>
                <div><label className="form-label">PAN No</label><input className="form-input" placeholder="ABCDE1234F" value={form.pan} onChange={e => setForm(f => ({ ...f, pan: e.target.value }))} /></div>
              </div>
              <div className="form-row">
                <div><label className="form-label">Occupation</label><input className="form-input" value={form.occupation} onChange={e => setForm(f => ({ ...f, occupation: e.target.value }))} /></div>
                <div><label className="form-label">Nominee Name</label><input className="form-input" value={form.nominee} onChange={e => setForm(f => ({ ...f, nominee: e.target.value }))} /></div>
              </div>
              <div className="form-group">
                <label className="form-label">Address</label>
                <textarea className="form-textarea" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
              </div>
              {currentUser.role !== "agent" && (
                <div className="form-group">
                  <label className="form-label">Assign Agent</label>
                  <select className="form-select" value={form.agentId} onChange={e => setForm(f => ({ ...f, agentId: e.target.value }))}>
                    <option value="">Select Agent</option>
                    {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div className="modal-ft">
              <button className="btn btn-outline" onClick={() => setAddModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAdd}>Add Customer</button>
            </div>
          </div>
        </div>
      )}

      {/* View Customer Modal */}
      {viewModal && <CustomerViewModal customer={viewModal} onClose={() => setViewModal(null)} collections={collections} users={users} interestRate={interestRate} />}

      {/* KYC Modal */}
      {kycModal && <KYCModal customer={kycModal} onClose={() => setKycModal(null)} setCustomers={setCustomers} showToast={showToast} />}
    </div>
  );
}

function CustomerViewModal({ customer: c, onClose, collections, users, interestRate }) {
  const now = new Date();
  const agent = users.find(u => u.id === c.agentId);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return { month: d.getMonth() + 1, year: d.getFullYear(), label: `${monthName(d.getMonth() + 1)} ${d.getFullYear()}` };
  });

  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 540 }}>
        <div className="modal-hd"><h3>👤 Customer Profile</h3><button className="btn-icon" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <div style={{ display: "flex", gap: 16, marginBottom: 18, alignItems: "center" }}>
            <div style={{ width: 70, height: 70, borderRadius: "50%", background: "var(--surface3)", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, flexShrink: 0 }}>
              {c.photo ? <img src={c.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : c.name[0]}
            </div>
            <div>
              <div style={{ fontSize: 17, fontWeight: 900 }}>{c.name}</div>
              <div className="mono" style={{ color: "var(--muted)", fontSize: 12 }}>{c.accountNo}</div>
              <div style={{ marginTop: 6, display: "flex", gap: 6 }}>
                <span className={`pill ${c.kycStatus === "verified" ? "pill-green" : c.kycStatus === "pending" ? "pill-gold" : "pill-red"}`}>{c.kycStatus}</span>
                <span className="pill pill-blue">{agent?.name || "—"}</span>
              </div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
            {[
              ["📱 Phone", c.phone], ["📧 Email", c.email || "—"], ["🎂 DOB", c.dob], ["💼 Occupation", c.occupation],
              ["🆔 Aadhar", c.aadhar], ["📄 PAN", c.pan || "—"], ["👨‍👩‍👧 Nominee", c.nominee || "—"], ["🗓 Joined", c.joinDate],
            ].map(([l, v], i) => (
              <div key={i} style={{ background: "var(--surface2)", borderRadius: 9, padding: "9px 12px" }}>
                <div style={{ fontSize: 10, color: "var(--muted)", fontWeight: 700 }}>{l}</div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{v}</div>
              </div>
            ))}
          </div>
          <div style={{ background: "var(--surface2)", borderRadius: 9, padding: "10px 12px", marginBottom: 14 }}>
            <div style={{ fontSize: 10, color: "var(--muted)", fontWeight: 700 }}>📍 Address</div>
            <div style={{ fontSize: 13, marginTop: 3 }}>{c.address || "—"}</div>
          </div>
          <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 10 }}>📊 Interest History (Last 6 Months)</div>
          {months.map(({ month, year, label }) => {
            const { earned, days, daysInMonth, minDays } = didEarnInterest(collections, c.id, year, month);
            const interest = earned ? calcInterest(c.balance, 3.5) : 0;
            return (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderBottom: "1px solid var(--border)" }}>
                <span style={{ fontSize: 12, width: 80, color: "var(--muted)", flexShrink: 0 }}>{label}</span>
                <div className="prog" style={{ flex: 1 }}>
                  <div className="prog-fill" style={{ width: Math.min(100, days / daysInMonth * 100) + "%", background: earned ? "var(--teal)" : "var(--red)" }} />
                </div>
                <span style={{ fontSize: 11, width: 40, color: "var(--muted)", textAlign: "center" }}>{days}/{daysInMonth}</span>
                <span style={{ fontSize: 12, width: 75, textAlign: "right", color: earned ? "var(--teal)" : "var(--red)", fontWeight: 700, fontFamily: "JetBrains Mono" }}>{earned ? fmt(interest) : "✗"}</span>
              </div>
            );
          })}
        </div>
        <div className="modal-ft"><button className="btn btn-outline" onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}

function KYCModal({ customer, onClose, setCustomers, showToast }) {
  const [c, setC] = useState(customer);
  const fileRefs = { aadhar: useRef(), pan: useRef(), photo: useRef(), income: useRef(), bank: useRef(), other: useRef() };

  const docs = [
    { key: "aadhar", label: "Aadhar Card", icon: "🆔" },
    { key: "pan", label: "PAN Card", icon: "📄" },
    { key: "photo", label: "Passport Photo", icon: "🖼" },
    { key: "income", label: "Income Proof", icon: "💵" },
    { key: "bank", label: "Bank Statement", icon: "🏦" },
    { key: "other", label: "Other Document", icon: "📎" },
  ];

  const handleFileUpload = (key, file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      if (key === "photo") {
        setC(prev => ({ ...prev, photo: e.target.result }));
      } else {
        setC(prev => ({ ...prev, kycDocs: [...(prev.kycDocs || []).filter(d => d.key !== key), { key, name: file.name, url: e.target.result, type: file.type }] }));
      }
      showToast(`${key} uploaded!`);
    };
    reader.readAsDataURL(file);
  };

  const isUploaded = key => key === "photo" ? !!c.photo : c.kycDocs?.some(d => d.key === key);

  const handleSave = (status) => {
    setCustomers(p => p.map(x => x.id === c.id ? { ...c, kycStatus: status } : x));
    showToast(`KYC ${status === "verified" ? "verified" : "status updated"}!`);
    onClose();
  };

  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 560 }}>
        <div className="modal-hd"><h3>📋 KYC — {customer.name}</h3><button className="btn-icon" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <div className={`kyc-status-bar ${c.kycStatus === "verified" ? "kyc-verified" : c.kycStatus === "pending" ? "kyc-pending" : "kyc-rejected"}`}>
            {c.kycStatus === "verified" ? "✓ KYC Verified" : c.kycStatus === "pending" ? "⏳ KYC Pending" : "✗ KYC Rejected"} — Account: {c.accountNo}
          </div>
          <div style={{ textAlign: "center", marginBottom: 16 }}>
            <div className="photo-upload" onClick={() => fileRefs.photo.current?.click()}>
              {c.photo ? <img src={c.photo} alt="" /> : "📷"}
            </div>
            <div style={{ fontSize: 11, color: "var(--muted)" }}>Customer Photo</div>
            <input ref={fileRefs.photo} type="file" accept="image/*" style={{ display: "none" }} onChange={e => handleFileUpload("photo", e.target.files[0])} />
          </div>
          <div style={{ fontWeight: 700, fontSize: 12, color: "var(--muted)", marginBottom: 10 }}>UPLOAD DOCUMENTS</div>
          <div className="kyc-grid">
            {docs.filter(d => d.key !== "photo").map(doc => (
              <div key={doc.key}>
                <input ref={fileRefs[doc.key]} type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: "none" }} onChange={e => handleFileUpload(doc.key, e.target.files[0])} />
                <div className={`kyc-doc ${isUploaded(doc.key) ? "uploaded" : ""}`} onClick={() => fileRefs[doc.key].current?.click()}>
                  <div className="kyc-doc-icon">{doc.icon}</div>
                  <div className="kyc-doc-label">{doc.label}</div>
                  <div className="kyc-doc-status" style={{ color: isUploaded(doc.key) ? "var(--teal)" : "var(--muted)" }}>{isUploaded(doc.key) ? "✓ Uploaded" : "Tap to upload"}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 14, padding: "12px", background: "var(--surface2)", borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700, marginBottom: 8 }}>VERIFICATION DETAILS</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div><label className="form-label">Aadhar No</label><input className="form-input" value={c.aadhar} onChange={e => setC(p => ({ ...p, aadhar: e.target.value }))} /></div>
              <div><label className="form-label">PAN No</label><input className="form-input" value={c.pan} onChange={e => setC(p => ({ ...p, pan: e.target.value }))} /></div>
            </div>
          </div>
        </div>
        <div className="modal-ft">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" onClick={() => handleSave("rejected")}>✗ Reject</button>
          <button className="btn btn-teal" onClick={() => handleSave("verified")}>✓ Verify KYC</button>
        </div>
      </div>
    </div>
  );
}

// ─── Interest Report ──────────────────────────────────────────────────────────
function InterestPage({ visibleCustomers, collections, interestRate, users }) {
  const now = new Date();
  const [selMonth, setSelMonth] = useState(now.getMonth() + 1);
  const [selYear, setSelYear] = useState(now.getFullYear());
  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const daysInMonth = new Date(selYear, selMonth, 0).getDate();
  const minDays = Math.ceil(daysInMonth * 0.75);

  const rows = visibleCustomers.map(c => {
    const { earned, days } = didEarnInterest(collections, c.id, selYear, selMonth);
    const interest = earned ? calcInterest(c.balance, interestRate) : 0;
    const agent = users.find(u => u.id === c.agentId);
    return { ...c, days, earned, interest, agentName: agent?.name || "—" };
  });

  const totalInterest = rows.reduce((s, r) => s + r.interest, 0);
  const eligible = rows.filter(r => r.earned).length;

  return (
    <div>
      <div style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap", alignItems: "center" }}>
        <select className="form-select" style={{ width: 160 }} value={selMonth} onChange={e => setSelMonth(+e.target.value)}>
          {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
        </select>
        <select className="form-select" style={{ width: 110 }} value={selYear} onChange={e => setSelYear(+e.target.value)}>
          {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <div style={{ padding: "10px 16px", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>
          Rate: <span style={{ color: "var(--gold)", fontFamily: "JetBrains Mono" }}>{interestRate}% p.a.</span>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => exportCSV(rows.map(r => ({ Name: r.name, Account: r.accountNo, Balance: r.balance, Days: r.days, Eligible: r.earned ? "Yes" : "No", Interest: r.interest.toFixed(2) })), `interest-${months[selMonth-1]}-${selYear}.csv`)}>⬇ Export CSV</button>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
        <div className="stat-card"><div className="stat-icon">💰</div><div className="stat-label">Total Interest</div><div className="stat-val" style={{ color: "var(--teal)" }}>{fmt(totalInterest)}</div><div className="stat-sub">{months[selMonth-1]} {selYear}</div></div>
        <div className="stat-card"><div className="stat-icon">✅</div><div className="stat-label">Eligible</div><div className="stat-val" style={{ color: "var(--gold)" }}>{eligible} / {rows.length}</div><div className="stat-sub">≥ {minDays} days</div></div>
        <div className="stat-card"><div className="stat-icon">❌</div><div className="stat-label">Not Eligible</div><div className="stat-val" style={{ color: "var(--red)" }}>{rows.length - eligible}</div><div className="stat-sub">&lt; {minDays} days</div></div>
      </div>

      <div className="card">
        <div className="card-hd"><span className="card-title">Interest Breakdown — {months[selMonth-1]} {selYear}</span></div>
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Customer</th><th>Account</th><th>Balance</th><th>Days ({minDays} min)</th><th>Eligibility</th><th>Interest</th><th>Agent</th></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 700 }}>{r.name}</td>
                  <td className="mono" style={{ color: "var(--muted)" }}>{r.accountNo}</td>
                  <td className="mono">{fmt(r.balance)}</td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                      <div className="prog" style={{ width: 60 }}>
                        <div className="prog-fill" style={{ width: Math.min(100, r.days / daysInMonth * 100) + "%", background: r.earned ? "var(--teal)" : "var(--red)" }} />
                      </div>
                      <span className="mono" style={{ fontSize: 11 }}>{r.days}/{daysInMonth}</span>
                    </div>
                  </td>
                  <td>{r.earned ? <span className="pill pill-green">✓ Eligible</span> : <span className="pill pill-red">✗ Not Eligible</span>}</td>
                  <td className="mono" style={{ color: r.earned ? "var(--teal)" : "var(--muted)", fontWeight: 700 }}>{r.earned ? fmt(r.interest) : "—"}</td>
                  <td style={{ fontSize: 12, color: "var(--muted)" }}>{r.agentName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Reports ─────────────────────────────────────────────────────────────────
function ReportsPage({ company, currentUser, users, visibleCustomers, collections, visibleCollections, interestRate, showToast }) {
  const now = new Date();
  const [reportType, setReportType] = useState("collection");
  const [filterScope, setFilterScope] = useState("company");
  const [filterAgent, setFilterAgent] = useState("");
  const [filterCustomer, setFilterCustomer] = useState("");
  const [filterBranch, setFilterBranch] = useState("");
  const [dateMode, setDateMode] = useState("month");
  const [selDate, setSelDate] = useState(today());
  const [selMonth, setSelMonth] = useState(now.getMonth() + 1);
  const [selYear, setSelYear] = useState(now.getFullYear());
  const [selFY, setSelFY] = useState(getFinancialYear());

  const agents = users.filter(u => u.role === "agent");
  const branches = [...new Set(visibleCustomers.map(c => c.branch).filter(Boolean))];
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  const filteredCols = useMemo(() => {
    let cols = visibleCollections;

    // Date filter
    if (dateMode === "date") cols = cols.filter(c => c.date === selDate);
    else if (dateMode === "month") cols = cols.filter(c => c.month === selMonth && c.year === selYear);
    else if (dateMode === "fy") {
      const [fyStart] = selFY.split("-").map(Number);
      cols = cols.filter(c => (c.year === fyStart && c.month >= 4) || (c.year === fyStart + 1 && c.month <= 3));
    }

    // Scope filter
    if (filterScope === "agent" && filterAgent) cols = cols.filter(c => c.agentId === +filterAgent);
    if (filterScope === "customer" && filterCustomer) cols = cols.filter(c => c.customerId === +filterCustomer);
    if (filterScope === "branch" && filterBranch) cols = cols.filter(c => c.branch === filterBranch);

    return cols;
  }, [visibleCollections, dateMode, selDate, selMonth, selYear, selFY, filterScope, filterAgent, filterCustomer, filterBranch]);

  const reportData = useMemo(() => {
    if (reportType === "collection") {
      return filteredCols.map(col => {
        const cust = visibleCustomers.find(c => c.id === col.customerId);
        const agent = users.find(u => u.id === col.agentId);
        return { Date: col.date, CustomerName: cust?.name, AccountNo: cust?.accountNo, Amount: col.amount, Agent: agent?.name, Branch: col.branch || "—", Note: col.note || "" };
      });
    }
    if (reportType === "interest") {
      return visibleCustomers.map(c => {
        const { earned, days, daysInMonth } = didEarnInterest(filteredCols, c.id, selYear, selMonth);
        const agent = users.find(u => u.id === c.agentId);
        return { Customer: c.name, Account: c.accountNo, Balance: c.balance, DaysDeposited: days, TotalDays: daysInMonth, EligibleForInterest: earned ? "Yes" : "No", Interest: earned ? calcInterest(c.balance, interestRate).toFixed(2) : "0.00", Agent: agent?.name };
      });
    }
    if (reportType === "customer") {
      return visibleCustomers.map(c => {
        const totalCols = collections.filter(col => col.customerId === c.id).reduce((s, col) => s + col.amount, 0);
        const agent = users.find(u => u.id === c.agentId);
        return { Name: c.name, AccountNo: c.accountNo, Phone: c.phone, Balance: c.balance, TotalCollected: totalCols, DailyTarget: c.targetAmount, KYCStatus: c.kycStatus, Agent: agent?.name, Branch: c.branch, JoinDate: c.joinDate };
      });
    }
    return [];
  }, [reportType, filteredCols, visibleCustomers, selYear, selMonth, interestRate, collections, users]);

  const totalAmount = filteredCols.reduce((s, c) => s + c.amount, 0);
  const uniqueCustomers = new Set(filteredCols.map(c => c.customerId)).size;
  const uniqueAgents = new Set(filteredCols.map(c => c.agentId)).size;

  const periodLabel = dateMode === "date" ? selDate : dateMode === "month" ? `${months[selMonth - 1]} ${selYear}` : `FY ${selFY}`;

  const handleExport = () => {
    if (!reportData.length) { showToast("No data to export", "error"); return; }
    exportCSV(reportData, `${reportType}-report-${periodLabel.replace(/\s/g, "-")}.csv`);
    showToast("CSV downloaded!");
  };

  const handlePrint = () => {
    window.print();
    showToast("Print dialog opened");
  };

  return (
    <div>
      <div className="report-filters">
        <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 14 }}>📥 Report Generator</div>
        <div className="filter-row" style={{ marginBottom: 14 }}>
          <div className="filter-group">
            <label className="form-label">Report Type</label>
            <select className="form-select" value={reportType} onChange={e => setReportType(e.target.value)}>
              <option value="collection">Collection Report</option>
              <option value="interest">Interest Report</option>
              <option value="customer">Customer Report</option>
            </select>
          </div>
          <div className="filter-group">
            <label className="form-label">Period</label>
            <select className="form-select" value={dateMode} onChange={e => setDateMode(e.target.value)}>
              <option value="date">Specific Date</option>
              <option value="month">Month-wise</option>
              <option value="fy">Financial Year</option>
            </select>
          </div>
          {dateMode === "date" && (
            <div className="filter-group">
              <label className="form-label">Select Date</label>
              <input className="form-input" type="date" value={selDate} onChange={e => setSelDate(e.target.value)} max={today()} />
            </div>
          )}
          {dateMode === "month" && <>
            <div className="filter-group">
              <label className="form-label">Month</label>
              <select className="form-select" value={selMonth} onChange={e => setSelMonth(+e.target.value)}>
                {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
              </select>
            </div>
            <div className="filter-group">
              <label className="form-label">Year</label>
              <select className="form-select" value={selYear} onChange={e => setSelYear(+e.target.value)}>
                {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </>}
          {dateMode === "fy" && (
            <div className="filter-group">
              <label className="form-label">Financial Year</label>
              <select className="form-select" value={selFY} onChange={e => setSelFY(e.target.value)}>
                {["2023-2024", "2024-2025", "2025-2026"].map(fy => <option key={fy} value={fy}>{fy}</option>)}
              </select>
            </div>
          )}
        </div>
        <div className="filter-row">
          <div className="filter-group">
            <label className="form-label">Filter By</label>
            <select className="form-select" value={filterScope} onChange={e => { setFilterScope(e.target.value); setFilterAgent(""); setFilterCustomer(""); setFilterBranch(""); }}>
              <option value="company">Entire Company</option>
              <option value="branch">Branch-wise</option>
              <option value="agent">Agent-wise</option>
              <option value="customer">Customer-wise</option>
            </select>
          </div>
          {filterScope === "agent" && (
            <div className="filter-group">
              <label className="form-label">Select Agent</label>
              <select className="form-select" value={filterAgent} onChange={e => setFilterAgent(e.target.value)}>
                <option value="">All Agents</option>
                {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          )}
          {filterScope === "customer" && (
            <div className="filter-group">
              <label className="form-label">Select Customer</label>
              <select className="form-select" value={filterCustomer} onChange={e => setFilterCustomer(e.target.value)}>
                <option value="">All Customers</option>
                {visibleCustomers.map(c => <option key={c.id} value={c.id}>{c.name} ({c.accountNo})</option>)}
              </select>
            </div>
          )}
          {filterScope === "branch" && (
            <div className="filter-group">
              <label className="form-label">Select Branch</label>
              <select className="form-select" value={filterBranch} onChange={e => setFilterBranch(e.target.value)}>
                <option value="">All Branches</option>
                {branches.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
          )}
          <div className="filter-group" style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            <button className="btn btn-primary" onClick={handleExport}>⬇ Download CSV</button>
            <button className="btn btn-outline" onClick={handlePrint}>🖨 Print</button>
          </div>
        </div>
      </div>

      {/* Report Preview */}
      <div className="report-preview">
        <div className="report-header-print">
          <div className="report-company-row">
            <div className="report-logo">{company.logo ? <img src={company.logo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "🏦"}</div>
            <div>
              <div className="report-company-name">{company.name}</div>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>{company.regNo} • {company.address}</div>
            </div>
          </div>
          <div className="report-title-bar">
            <div>
              <div className="report-title-text">{reportType === "collection" ? "Collection Report" : reportType === "interest" ? "Interest Report" : "Customer Report"}</div>
              <div className="report-meta">Period: {periodLabel} &nbsp;|&nbsp; Scope: {filterScope === "company" ? "Entire Company" : filterScope === "branch" ? filterBranch || "All Branches" : filterScope === "agent" ? (agents.find(a => a.id === +filterAgent)?.name || "All Agents") : (visibleCustomers.find(c => c.id === +filterCustomer)?.name || "All Customers")}</div>
              <div className="report-meta">Generated: {new Date().toLocaleString("en-IN")} &nbsp;|&nbsp; By: {currentUser.name}</div>
            </div>
          </div>
        </div>

        {reportType === "collection" && (
          <div className="summary-boxes">
            {[
              { val: fmt(totalAmount), lbl: "Total Collected" },
              { val: filteredCols.length, lbl: "Transactions" },
              { val: uniqueCustomers, lbl: "Customers" },
              { val: uniqueAgents, lbl: "Agents" },
            ].map((s, i) => <div key={i} className="sum-box"><div className="sum-val">{s.val}</div><div className="sum-lbl">{s.lbl}</div></div>)}
          </div>
        )}

        <div className="tbl-wrap">
          <table>
            <thead>
              <tr>{reportData[0] && Object.keys(reportData[0]).map(k => <th key={k}>{k}</th>)}</tr>
            </thead>
            <tbody>
              {reportData.slice(0, 100).map((row, i) => (
                <tr key={i}>
                  {Object.values(row).map((v, j) => (
                    <td key={j} className={typeof v === "number" ? "mono" : ""}>
                      {typeof v === "number" ? (String(v).includes(".") ? fmt(v) : v) : (v || "—")}
                    </td>
                  ))}
                </tr>
              ))}
              {reportData.length === 0 && <tr><td colSpan={10} style={{ textAlign: "center", padding: 32, color: "var(--muted)" }}>No data for selected filters</td></tr>}
            </tbody>
          </table>
        </div>
        {reportData.length > 100 && <div style={{ padding: "12px 20px", fontSize: 12, color: "var(--muted)", textAlign: "center" }}>Showing first 100 rows. Download CSV for complete data ({reportData.length} rows).</div>}
      </div>
    </div>
  );
}

// ─── Agents ───────────────────────────────────────────────────────────────────
function AgentsPage({ currentUser, users, setUsers, visibleCustomers, visibleCollections, showToast }) {
  const [addModal, setAddModal] = useState(false);
  const [form, setForm] = useState({ name: "", username: "", password: "", managerId: "", branch: "Main Branch" });
  const managers = users.filter(u => u.role === "manager");
  const todayStr = today();

  const agents = currentUser.role === "admin"
    ? users.filter(u => u.role === "agent")
    : users.filter(u => u.role === "agent" && u.managerId === currentUser.id);

  const handleAdd = () => {
    if (!form.name || !form.username || !form.password) { showToast("Fill required fields", "error"); return; }
    if (users.some(u => u.username === form.username)) { showToast("Username already exists!", "error"); return; }
    setUsers(p => [...p, { id: Date.now(), ...form, managerId: +form.managerId || currentUser.id, role: "agent", active: true }]);
    setAddModal(false); showToast("Agent added!");
    setForm({ name: "", username: "", password: "", managerId: "", branch: "Main Branch" });
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div><div style={{ fontWeight: 800, fontSize: 16 }}>🚶 Collection Agents</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{agents.length} agents</div></div>
        <button className="btn btn-primary" onClick={() => setAddModal(true)}>+ Add Agent</button>
      </div>

      {addModal && (
        <div className="overlay">
          <div className="modal">
            <div className="modal-hd"><h3>Add Collection Agent</h3><button className="btn-icon" onClick={() => setAddModal(false)}>✕</button></div>
            <div className="modal-body">
              <div className="form-row">
                <div><label className="form-label">Full Name *</label><input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
                <div><label className="form-label">Username *</label><input className="form-input" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} /></div>
              </div>
              <div className="form-row">
                <div><label className="form-label">Password *</label><input className="form-input" type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} /></div>
                <div><label className="form-label">Branch</label><input className="form-input" value={form.branch} onChange={e => setForm(f => ({ ...f, branch: e.target.value }))} /></div>
              </div>
              {currentUser.role === "admin" && (
                <div className="form-group">
                  <label className="form-label">Assign to Manager</label>
                  <select className="form-select" value={form.managerId} onChange={e => setForm(f => ({ ...f, managerId: e.target.value }))}>
                    <option value="">Select Manager</option>
                    {managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div className="modal-ft">
              <button className="btn btn-outline" onClick={() => setAddModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAdd}>Add Agent</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
        {agents.map(a => {
          const aCusts = visibleCustomers.filter(c => c.agentId === a.id);
          const todayCols = visibleCollections.filter(c => c.agentId === a.id && c.date === todayStr);
          const mgr = managers.find(m => m.id === a.managerId);
          const todayAmt = todayCols.reduce((s, c) => s + c.amount, 0);
          return (
            <div key={a.id} className="card" style={{ margin: 0 }}>
              <div className="card-body">
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                  <div style={{ width: 46, height: 46, borderRadius: "50%", background: a.active ? "var(--gold)" : "var(--surface3)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 18, color: a.active ? "#0d1117" : "var(--muted)", flexShrink: 0 }}>{a.name[0]}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 800 }}>{a.name}</div>
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>@{a.username}</div>
                  </div>
                  <span className={`pill ${a.active ? "pill-green" : "pill-red"}`}>{a.active ? "Active" : "Off"}</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 12 }}>
                  {[{ v: aCusts.length, l: "Customers" }, { v: todayCols.length, l: "Today" }, { v: fmt(todayAmt).replace("₹", "₹"), l: "Collected" }].map((s, i) => (
                    <div key={i} style={{ background: "var(--surface2)", borderRadius: 8, padding: "9px 6px", textAlign: "center" }}>
                      <div style={{ fontWeight: 800, fontSize: i === 2 ? 12 : 16, color: i === 2 ? "var(--teal)" : "var(--gold)", fontFamily: "JetBrains Mono" }}>{s.v}</div>
                      <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 2 }}>{s.l}</div>
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 10 }}>Manager: <strong style={{ color: "var(--text)" }}>{mgr?.name || "—"}</strong> • {a.branch}</div>
                <button className="btn btn-sm btn-outline" onClick={() => { setUsers(p => p.map(u => u.id === a.id ? { ...u, active: !u.active } : u)); showToast(a.active ? "Agent deactivated" : "Agent activated"); }}>
                  {a.active ? "Deactivate" : "Activate"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Users ────────────────────────────────────────────────────────────────────
function UsersPage({ users, setUsers, showToast }) {
  const [addModal, setAddModal] = useState(false);
  const [form, setForm] = useState({ name: "", username: "", password: "", role: "agent", managerId: "", branch: "Main Branch" });
  const managers = users.filter(u => u.role === "manager");
  const roleColors = { admin: "pill-red", manager: "pill-blue", agent: "pill-green" };

  const handleAdd = () => {
    if (!form.name || !form.username || !form.password) { showToast("Fill required fields", "error"); return; }
    if (users.some(u => u.username === form.username)) { showToast("Username exists!", "error"); return; }
    setUsers(p => [...p, { id: Date.now(), ...form, managerId: +form.managerId || null, active: true }]);
    setAddModal(false); showToast("User created!");
    setForm({ name: "", username: "", password: "", role: "agent", managerId: "", branch: "Main Branch" });
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ fontWeight: 800, fontSize: 16 }}>🔐 User Management</div>
        <button className="btn btn-primary" onClick={() => setAddModal(true)}>+ Add User</button>
      </div>

      {addModal && (
        <div className="overlay">
          <div className="modal">
            <div className="modal-hd"><h3>Create New User</h3><button className="btn-icon" onClick={() => setAddModal(false)}>✕</button></div>
            <div className="modal-body">
              <div className="form-row">
                <div><label className="form-label">Full Name *</label><input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
                <div><label className="form-label">Username *</label><input className="form-input" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} /></div>
              </div>
              <div className="form-row">
                <div><label className="form-label">Password *</label><input className="form-input" type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} /></div>
                <div><label className="form-label">Role *</label>
                  <select className="form-select" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                    <option value="agent">Collection Agent</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div><label className="form-label">Branch</label><input className="form-input" value={form.branch} onChange={e => setForm(f => ({ ...f, branch: e.target.value }))} /></div>
                {form.role === "agent" && (
                  <div><label className="form-label">Assign Manager</label>
                    <select className="form-select" value={form.managerId} onChange={e => setForm(f => ({ ...f, managerId: e.target.value }))}>
                      <option value="">Select Manager</option>
                      {managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  </div>
                )}
              </div>
            </div>
            <div className="modal-ft">
              <button className="btn btn-outline" onClick={() => setAddModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAdd}>Create User</button>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Branch</th><th>Manager</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {users.map(u => {
                const mgr = managers.find(m => m.id === u.managerId);
                return <tr key={u.id}>
                  <td style={{ fontWeight: 700 }}>{u.name}</td>
                  <td className="mono" style={{ color: "var(--muted)" }}>@{u.username}</td>
                  <td><span className={`pill ${roleColors[u.role]}`}>{u.role}</span></td>
                  <td style={{ fontSize: 12 }}>{u.branch}</td>
                  <td style={{ fontSize: 12, color: "var(--muted)" }}>{mgr?.name || "—"}</td>
                  <td><span className={`pill ${u.active ? "pill-green" : "pill-red"}`}>{u.active ? "Active" : "Inactive"}</span></td>
                  <td><button className="btn btn-sm btn-outline" onClick={() => { setUsers(p => p.map(x => x.id === u.id ? { ...x, active: !x.active } : x)); showToast(u.active ? "User disabled" : "User enabled"); }}>{u.active ? "Disable" : "Enable"}</button></td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Settings ─────────────────────────────────────────────────────────────────
const PRESET_COLORS = [
  { name: "Gold",    primary: "#f5c842", accent: "#e0b320", bg: "#0d1117" },
  { name: "Emerald", primary: "#10b981", accent: "#059669", bg: "#0a1512" },
  { name: "Royal",   primary: "#818cf8", accent: "#6366f1", bg: "#0e0d1a" },
  { name: "Rose",    primary: "#fb7185", accent: "#f43f5e", bg: "#160d0e" },
  { name: "Sky",     primary: "#38bdf8", accent: "#0ea5e9", bg: "#091420" },
  { name: "Amber",   primary: "#fb923c", accent: "#f97316", bg: "#160f08" },
];

function SettingsPage({ company, setCompany, interestRate, setInterestRate, showToast }) {
  const [tab, setTab] = useState("branding");
  const [c, setC] = useState({ ...company });
  const [rate, setRate] = useState(interestRate);
  const [minDaysPct, setMinDaysPct] = useState(75);
  const [isDirty, setIsDirty] = useState(false);
  const logoRef = useRef();
  const colorInputRef = useRef();

  const update = (key, val) => { setC(p => ({ ...p, [key]: val })); setIsDirty(true); };

  const handleLogoUpload = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => update("logo", e.target.result);
    reader.readAsDataURL(file);
  };

  const removeLogo = () => { update("logo", null); };

  const applyPreset = (preset) => {
    setC(p => ({ ...p, primaryColor: preset.primary, accentColor: preset.accent, bgColor: preset.bg, themeName: preset.name }));
    setIsDirty(true);
  };

  const handleSave = () => {
    setCompany(c);
    setInterestRate(+rate);
    setIsDirty(false);
    showToast("✓ All settings saved & applied!");
  };

  const handleReset = () => {
    setC({ ...DEFAULT_COMPANY });
    setRate(3.5);
    setIsDirty(true);
    showToast("Reset to defaults");
  };

  // Live preview card
  const PreviewCard = () => (
    <div style={{
      background: c.bgColor || "#0d1117",
      border: `1.5px solid ${c.primaryColor || "#f5c842"}30`,
      borderRadius: 16, overflow: "hidden",
      boxShadow: `0 8px 32px ${c.primaryColor || "#f5c842"}18`
    }}>
      {/* Preview Header */}
      <div style={{ background: `${c.primaryColor || "#f5c842"}12`, borderBottom: `1px solid ${c.primaryColor || "#f5c842"}20`, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: c.primaryColor || "#f5c842", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, overflow: "hidden", flexShrink: 0 }}>
          {c.logo ? <img src={c.logo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "🏦"}
        </div>
        <div>
          <div style={{ fontWeight: 900, fontSize: 14, color: "#e6edf3" }}>{c.name || "Company Name"}</div>
          <div style={{ fontSize: 10, color: "#8b949e" }}>{c.tagline || "Your tagline here"}</div>
        </div>
      </div>
      {/* Preview Body */}
      <div style={{ padding: "14px 16px" }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          {["Today", "Balance", "Interest"].map((l, i) => (
            <div key={l} style={{ flex: 1, background: "#ffffff08", borderRadius: 9, padding: "9px 8px", textAlign: "center" }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: i === 0 ? c.primaryColor || "#f5c842" : "#e6edf3" }}>₹{(i + 1) * 12}k</div>
              <div style={{ fontSize: 9, color: "#8b949e", marginTop: 2 }}>{l}</div>
            </div>
          ))}
        </div>
        <div style={{ background: "#ffffff06", borderRadius: 9, padding: "10px 12px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 11, color: "#8b949e" }}>Collection Entry</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#e6edf3", marginTop: 2 }}>Record daily deposit</div>
          </div>
          <div style={{ background: c.primaryColor || "#f5c842", color: c.bgColor || "#0d1117", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 800 }}>+ Add</div>
        </div>
        <div style={{ marginTop: 12, fontSize: 10, color: "#8b949e", textAlign: "center" }}>
          {c.branch || "Branch"} • {c.phone || "Phone"}<br />
          <span style={{ color: c.primaryColor || "#f5c842", fontWeight: 700 }}>{c.name || "Company"}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ maxWidth: 900 }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 18 }}>⚙️ System Settings</div>
          <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>Manage company branding, interest rules & system config</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {isDirty && <span style={{ fontSize: 12, color: "var(--orange)", padding: "7px 12px", background: "rgba(251,146,60,0.1)", borderRadius: 8, fontWeight: 700 }}>● Unsaved changes</span>}
          <button className="btn btn-outline btn-sm" onClick={handleReset}>↩ Reset</button>
          <button className="btn btn-primary" onClick={handleSave} style={{ position: "relative" }}>
            💾 Save & Apply {isDirty && <span style={{ position: "absolute", top: -4, right: -4, width: 10, height: 10, borderRadius: "50%", background: "var(--red)", border: "2px solid var(--bg)" }}></span>}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs" style={{ marginBottom: 20 }}>
        {[["branding","🎨 Branding"], ["contact","📍 Contact & Info"], ["interest","📈 Interest Rules"], ["security","🔒 Security"]].map(([id, label]) => (
          <div key={id} className={`tab ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}>{label}</div>
        ))}
      </div>

      {/* ── BRANDING TAB ── */}
      {tab === "branding" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: 18, alignItems: "start" }}>
          <div>
            {/* Logo Upload */}
            <div className="settings-section">
              <h3>🖼 Logo & Identity</h3>
              <div style={{ display: "flex", gap: 20, alignItems: "flex-start", marginBottom: 18 }}>
                {/* Logo drop zone */}
                <div style={{ flexShrink: 0 }}>
                  <div
                    className="logo-upload-area"
                    style={{ width: 100, height: 100, borderRadius: 20, fontSize: 36, border: `2px dashed ${c.logo ? "var(--teal)" : "var(--border)"}`, background: c.logo ? "transparent" : "var(--surface2)" }}
                    onClick={() => logoRef.current?.click()}
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => { e.preventDefault(); handleLogoUpload(e.dataTransfer.files[0]); }}
                  >
                    {c.logo ? <img src={c.logo} alt="logo" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 18 }} /> : "🏦"}
                  </div>
                  <input ref={logoRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => handleLogoUpload(e.target.files[0])} />
                  <div style={{ display: "flex", gap: 5, marginTop: 8, justifyContent: "center" }}>
                    <button className="btn btn-sm btn-outline" style={{ fontSize: 10, padding: "4px 8px" }} onClick={() => logoRef.current?.click()}>Upload</button>
                    {c.logo && <button className="btn btn-sm btn-danger" style={{ fontSize: 10, padding: "4px 8px" }} onClick={removeLogo}>Remove</button>}
                  </div>
                  <div style={{ fontSize: 9, color: "var(--muted)", textAlign: "center", marginTop: 4 }}>Drag & drop or tap<br />PNG, JPG, SVG</div>
                </div>
                {/* Name & Tagline */}
                <div style={{ flex: 1 }}>
                  <div className="form-group">
                    <label className="form-label">Company Name *</label>
                    <input className="form-input" value={c.name} onChange={e => update("name", e.target.value)} placeholder="e.g. Sunrise Finance Ltd." />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tagline / Motto</label>
                    <input className="form-input" value={c.tagline} onChange={e => update("tagline", e.target.value)} placeholder="e.g. Trusted • Transparent • Together" />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Short Name (for sidebar)</label>
                    <input className="form-input" value={c.shortName || c.name.split(" ").slice(0, 2).join(" ")} onChange={e => update("shortName", e.target.value)} placeholder="e.g. Sunrise Finance" />
                  </div>
                </div>
              </div>
            </div>

            {/* Theme Colors */}
            <div className="settings-section">
              <h3>🎨 Theme Colors</h3>
              {/* Preset swatches */}
              <div style={{ marginBottom: 16 }}>
                <div className="form-label" style={{ marginBottom: 10 }}>Quick Presets</div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  {PRESET_COLORS.map(preset => (
                    <div
                      key={preset.name}
                      onClick={() => applyPreset(preset)}
                      style={{
                        cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
                        opacity: c.primaryColor === preset.primary ? 1 : 0.65,
                        transition: "opacity .2s, transform .2s",
                        transform: c.primaryColor === preset.primary ? "scale(1.08)" : "scale(1)"
                      }}
                    >
                      <div style={{ width: 38, height: 38, borderRadius: 10, background: `linear-gradient(135deg, ${preset.primary}, ${preset.accent})`, border: c.primaryColor === preset.primary ? `2.5px solid white` : "2.5px solid transparent", boxSizing: "border-box" }} />
                      <div style={{ fontSize: 10, color: "var(--muted)", fontWeight: 700 }}>{preset.name}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom color pickers */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                {[
                  { label: "Primary Color", key: "primaryColor", desc: "Buttons, highlights, active nav" },
                  { label: "Accent Color", key: "accentColor", desc: "Hover states, secondary accents" },
                ].map(({ label, key, desc }) => (
                  <div key={key} style={{ background: "var(--surface2)", borderRadius: 12, padding: "14px 14px" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>{label}</div>
                        <div style={{ fontSize: 10, color: "var(--muted)" }}>{desc}</div>
                      </div>
                      <div style={{ position: "relative" }}>
                        <div
                          style={{ width: 36, height: 36, borderRadius: 9, background: c[key] || "#f5c842", cursor: "pointer", border: "2px solid rgba(255,255,255,0.15)", boxShadow: `0 0 12px ${c[key] || "#f5c842"}50` }}
                          onClick={() => { const inp = document.getElementById(`cp-${key}`); inp?.click(); }}
                        />
                        <input id={`cp-${key}`} type="color" value={c[key] || "#f5c842"} onChange={e => update(key, e.target.value)} style={{ position: "absolute", opacity: 0, width: 0, height: 0 }} />
                      </div>
                    </div>
                    <input className="form-input" value={c[key] || "#f5c842"} onChange={e => update(key, e.target.value)} style={{ fontFamily: "JetBrains Mono", fontSize: 12 }} placeholder="#f5c842" />
                  </div>
                ))}
              </div>
            </div>

            {/* Font Style */}
            <div className="settings-section">
              <h3>🔤 Display Options</h3>
              <div className="form-row">
                <div>
                  <label className="form-label">Currency Symbol</label>
                  <select className="form-select" value={c.currency || "₹"} onChange={e => update("currency", e.target.value)}>
                    <option value="₹">₹ Indian Rupee</option>
                    <option value="$">$ US Dollar</option>
                    <option value="€">€ Euro</option>
                    <option value="£">£ Pound</option>
                    <option value="৳">৳ Taka</option>
                    <option value="රු">රු Sri Lankan Rupee</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Date Format</label>
                  <select className="form-select" value={c.dateFormat || "DD/MM/YYYY"} onChange={e => update("dateFormat", e.target.value)}>
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div>
                  <label className="form-label">Financial Year Start</label>
                  <select className="form-select" value={c.fyStart || "April"} onChange={e => update("fyStart", e.target.value)}>
                    <option value="April">April (India)</option>
                    <option value="January">January</option>
                    <option value="July">July</option>
                    <option value="October">October</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Language</label>
                  <select className="form-select" value={c.language || "en"} onChange={e => update("language", e.target.value)}>
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                    <option value="mr">Marathi</option>
                    <option value="ta">Tamil</option>
                    <option value="te">Telugu</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Live Preview */}
          <div style={{ position: "sticky", top: 80 }}>
            <div style={{ fontWeight: 800, fontSize: 12, color: "var(--muted)", letterSpacing: 1, textTransform: "uppercase", marginBottom: 10 }}>Live Preview</div>
            <PreviewCard />
            <div style={{ marginTop: 14, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: "14px 16px" }}>
              <div style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700, marginBottom: 10, letterSpacing: .5 }}>LOGIN SCREEN PREVIEW</div>
              <div style={{ background: "#0d1117", borderRadius: 10, padding: "14px", textAlign: "center" }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: c.primaryColor || "#f5c842", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, margin: "0 auto 8px", overflow: "hidden" }}>
                  {c.logo ? <img src={c.logo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "🏦"}
                </div>
                <div style={{ fontWeight: 900, fontSize: 13, color: "#e6edf3" }}>{c.name || "Company Name"}</div>
                <div style={{ fontSize: 10, color: "#8b949e", marginTop: 2 }}>{c.tagline || "Tagline"}</div>
                <div style={{ marginTop: 10, background: "#161b22", borderRadius: 7, padding: "7px 10px", fontSize: 11, color: "#8b949e" }}>Username field</div>
                <div style={{ marginTop: 6, background: "#161b22", borderRadius: 7, padding: "7px 10px", fontSize: 11, color: "#8b949e" }}>Password field</div>
                <div style={{ marginTop: 8, background: c.primaryColor || "#f5c842", borderRadius: 7, padding: "7px 10px", fontSize: 11, fontWeight: 800, color: "#0d1117" }}>Sign In →</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── CONTACT TAB ── */}
      {tab === "contact" && (
        <div style={{ maxWidth: 600 }}>
          <div className="settings-section">
            <h3>📍 Branch & Registration</h3>
            <div className="form-row">
              <div><label className="form-label">Branch Name</label><input className="form-input" value={c.branch} onChange={e => update("branch", e.target.value)} placeholder="Main Branch" /></div>
              <div><label className="form-label">Registration / License No</label><input className="form-input" value={c.regNo} onChange={e => update("regNo", e.target.value)} placeholder="RBI/2024/XXX" /></div>
            </div>
            <div className="form-row">
              <div><label className="form-label">Founded Year</label><input className="form-input" value={c.foundedYear || ""} onChange={e => update("foundedYear", e.target.value)} placeholder="2019" /></div>
              <div><label className="form-label">GST Number</label><input className="form-input" value={c.gst || ""} onChange={e => update("gst", e.target.value)} placeholder="27AABCU9603R1ZX" /></div>
            </div>
          </div>

          <div className="settings-section">
            <h3>📞 Contact Information</h3>
            <div className="form-row">
              <div><label className="form-label">Primary Phone</label><input className="form-input" value={c.phone} onChange={e => update("phone", e.target.value)} placeholder="+91 98765 43210" /></div>
              <div><label className="form-label">Alternate Phone</label><input className="form-input" value={c.phone2 || ""} onChange={e => update("phone2", e.target.value)} placeholder="+91 98765 43211" /></div>
            </div>
            <div className="form-row">
              <div><label className="form-label">Email Address</label><input className="form-input" value={c.email} onChange={e => update("email", e.target.value)} placeholder="info@company.in" /></div>
              <div><label className="form-label">Website</label><input className="form-input" value={c.website || ""} onChange={e => update("website", e.target.value)} placeholder="www.company.in" /></div>
            </div>
            <div className="form-group">
              <label className="form-label">Full Address</label>
              <textarea className="form-textarea" value={c.address} onChange={e => update("address", e.target.value)} placeholder="Street, City, State - Pincode" />
            </div>
            <div className="form-row">
              <div><label className="form-label">City</label><input className="form-input" value={c.city || ""} onChange={e => update("city", e.target.value)} placeholder="Mumbai" /></div>
              <div><label className="form-label">State</label><input className="form-input" value={c.state || ""} onChange={e => update("state", e.target.value)} placeholder="Maharashtra" /></div>
            </div>
            <div className="form-row">
              <div><label className="form-label">PIN Code</label><input className="form-input" value={c.pin || ""} onChange={e => update("pin", e.target.value)} placeholder="400001" /></div>
              <div><label className="form-label">Country</label><input className="form-input" value={c.country || "India"} onChange={e => update("country", e.target.value)} /></div>
            </div>
          </div>

          {/* Report footer preview */}
          <div className="settings-section">
            <h3>🖨 Report Header Preview</h3>
            <div style={{ background: "var(--surface2)", borderRadius: 12, padding: "18px 20px" }}>
              <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 10, paddingBottom: 10, borderBottom: "1px solid var(--border)" }}>
                <div style={{ width: 44, height: 44, borderRadius: 10, background: c.primaryColor || "var(--gold)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, overflow: "hidden", flexShrink: 0 }}>
                  {c.logo ? <img src={c.logo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "🏦"}
                </div>
                <div>
                  <div style={{ fontWeight: 900, fontSize: 15 }}>{c.name || "Company Name"}</div>
                  <div style={{ fontSize: 11, color: "var(--muted)" }}>{c.tagline}</div>
                </div>
              </div>
              <div style={{ fontSize: 11, color: "var(--muted)", lineHeight: 1.8 }}>
                {c.regNo && <span>Reg No: <strong style={{ color: "var(--text)" }}>{c.regNo}</strong> &nbsp;|&nbsp;</span>}
                {c.phone && <span>📞 {c.phone} &nbsp;|&nbsp;</span>}
                {c.email && <span>✉ {c.email}</span>}<br />
                {c.address && <span>📍 {c.address}</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── INTEREST TAB ── */}
      {tab === "interest" && (
        <div style={{ maxWidth: 560 }}>
          <div className="settings-section">
            <h3>📈 Interest Rate</h3>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 16, marginBottom: 16 }}>
              <div style={{ flex: 1 }}>
                <label className="form-label">Annual Interest Rate (%)</label>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <input
                    className="form-input"
                    type="number" step="0.1" min="0" max="50" value={rate}
                    onChange={e => { setRate(e.target.value); setIsDirty(true); }}
                    style={{ fontFamily: "JetBrains Mono", fontSize: 24, fontWeight: 900, color: "var(--gold)", textAlign: "center", width: 130 }}
                  />
                  <div style={{ fontSize: 20, fontWeight: 900, color: "var(--muted)" }}>% p.a.</div>
                </div>
                <input type="range" min="0" max="30" step="0.1" value={rate} onChange={e => { setRate(e.target.value); setIsDirty(true); }}
                  style={{ width: "100%", marginTop: 10, accentColor: "var(--gold)" }} />
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              {[
                { label: "Monthly Rate", val: (rate / 12).toFixed(4) + "%" },
                { label: "Daily Rate", val: (rate / 365).toFixed(5) + "%" },
                { label: "Quarterly", val: (rate / 4).toFixed(3) + "%" },
              ].map(s => (
                <div key={s.label} style={{ background: "var(--surface2)", borderRadius: 10, padding: "11px 12px", textAlign: "center" }}>
                  <div style={{ fontFamily: "JetBrains Mono", fontSize: 14, fontWeight: 800, color: "var(--gold)" }}>{s.val}</div>
                  <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 3 }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="settings-section">
            <h3>📅 Minimum Deposit Rule</h3>
            <div style={{ marginBottom: 14 }}>
              <label className="form-label">Minimum Days Required for Interest (%)</label>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8 }}>
                <input type="range" min="50" max="100" step="5" value={minDaysPct} onChange={e => setMinDaysPct(+e.target.value)}
                  style={{ flex: 1, accentColor: "var(--gold)" }} />
                <div style={{ fontFamily: "JetBrains Mono", fontSize: 22, fontWeight: 900, color: "var(--gold)", width: 60, textAlign: "center" }}>{minDaysPct}%</div>
              </div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>
                In a 30-day month: customer must deposit on at least <strong style={{ color: "var(--text)" }}>{Math.ceil(30 * minDaysPct / 100)} days</strong>
              </div>
            </div>
            <div style={{ background: "var(--gold-dim)", border: "1px solid rgba(245,200,66,0.2)", borderRadius: 10, padding: "14px 16px", fontSize: 13, lineHeight: 2 }}>
              <strong style={{ color: "var(--gold)" }}>Current Rules:</strong><br />
              • Minimum deposit days: <strong>{minDaysPct}%</strong> of month<br />
              • Annual rate: <strong>{rate}%</strong><br />
              • Formula: <code style={{ background: "rgba(255,255,255,0.08)", padding: "1px 6px", borderRadius: 4 }}>Balance × {rate}% ÷ 12</code><br />
              • Below threshold → <span style={{ color: "var(--red)", fontWeight: 700 }}>No interest for that month</span>
            </div>
          </div>
        </div>
      )}

      {/* ── SECURITY TAB ── */}
      {tab === "security" && (
        <div style={{ maxWidth: 520 }}>
          <div className="settings-section">
            <h3>🔒 Session & Access</h3>
            <div className="form-row">
              <div>
                <label className="form-label">Session Timeout (minutes)</label>
                <select className="form-select" value={c.sessionTimeout || "30"} onChange={e => update("sessionTimeout", e.target.value)}>
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes</option>
                  <option value="60">1 hour</option>
                  <option value="120">2 hours</option>
                  <option value="0">Never</option>
                </select>
              </div>
              <div>
                <label className="form-label">Max Login Attempts</label>
                <select className="form-select" value={c.maxLogin || "5"} onChange={e => update("maxLogin", e.target.value)}>
                  <option value="3">3 attempts</option>
                  <option value="5">5 attempts</option>
                  <option value="10">10 attempts</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", background: "var(--surface2)", borderRadius: 10 }}>
                <input type="checkbox" id="twofa" checked={c.twoFA || false} onChange={e => update("twoFA", e.target.checked)} />
                <label htmlFor="twofa" style={{ fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Enable Two-Factor Auth (OTP)</label>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", background: "var(--surface2)", borderRadius: 10 }}>
                <input type="checkbox" id="actlog" checked={c.activityLog !== false} onChange={e => update("activityLog", e.target.checked)} />
                <label htmlFor="actlog" style={{ fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Enable Activity Logging</label>
              </div>
            </div>
          </div>

          <div className="settings-section">
            <h3>🛡 Data & Privacy</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                { id: "maskAadhar", label: "Mask Aadhar number in reports (XXXX-XXXX-1234)" },
                { id: "maskPAN", label: "Mask PAN number in agent view" },
                { id: "hideBalance", label: "Hide customer balance from agents" },
                { id: "requireKYC", label: "Require KYC before collection entry" },
              ].map(opt => (
                <div key={opt.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", background: "var(--surface2)", borderRadius: 10 }}>
                  <input type="checkbox" id={opt.id} checked={c[opt.id] || false} onChange={e => update(opt.id, e.target.checked)} />
                  <label htmlFor={opt.id} style={{ fontSize: 13, fontWeight: 600, cursor: "pointer" }}>{opt.label}</label>
                </div>
              ))}
            </div>
          </div>

          <div className="settings-section">
            <h3>📤 Backup & Export</h3>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button className="btn btn-outline" onClick={() => showToast("Backup downloaded! (demo)")}>⬇ Export All Data (JSON)</button>
              <button className="btn btn-teal" onClick={() => showToast("Settings exported!")}>📋 Export Settings</button>
              <button className="btn btn-danger" onClick={() => showToast("Cleared! (demo only)", "error")}>🗑 Clear Demo Data</button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Save Bar */}
      {isDirty && (
        <div style={{ position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)", background: "var(--surface)", border: "1.5px solid var(--gold)", borderRadius: 14, padding: "12px 24px", display: "flex", alignItems: "center", gap: 16, boxShadow: "0 8px 32px rgba(0,0,0,0.5)", zIndex: 90 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--orange)" }}>● You have unsaved changes</span>
          <button className="btn btn-outline btn-sm" onClick={() => { setC({ ...company }); setRate(interestRate); setIsDirty(false); }}>Discard</button>
          <button className="btn btn-primary btn-sm" onClick={handleSave}>💾 Save & Apply</button>
        </div>
      )}
    </div>
  );
}
