# 🏦 FinCollect Pro
### Daily Collection Management System for Financial Institutes

<p align="center">
  <img src="https://img.shields.io/badge/React-18.2-61DAFB?style=for-the-badge&logo=react&logoColor=white" />
  <img src="https://img.shields.io/badge/Vite-5.0-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Mobile-Friendly-34D399?style=for-the-badge&logo=android&logoColor=white" />
</p>

---

## 📋 Overview

**FinCollect Pro** is a full-featured daily collection management system built for microfinance institutions, NBFCs, chit funds, and daily savings groups. It handles multi-agent collection, flexible interest calculations, KYC document management, and comprehensive reporting — all in a clean, mobile-friendly interface.

---

## ✨ Features

### 🔐 Authentication & Roles
| Role | Access |
|------|--------|
| **Admin** | Full system access — users, settings, all data |
| **Manager** | Their team's customers, agents & reports |
| **Collection Agent** | Only their assigned customers |

### 💰 Daily Collection
- Record daily deposits per customer
- Duplicate-date protection
- Live interest eligibility indicator
- Per-customer deposit notes
- Today's collection summary

### 👥 Customer Management & KYC
- Full customer profile with photo upload
- KYC document upload (Aadhar, PAN, Income Proof, Bank Statement)
- KYC verification workflow (Pending → Verified / Rejected)
- Customer interest history (last 6 months)

### 📈 Interest Engine
- Flexible annual interest rate (default **3.5% p.a.**)
- **75% rule** — customer must deposit on ≥ 75% of days in a month to earn interest
- Monthly interest calculation: `Balance × Rate ÷ 12`
- Configurable minimum deposit threshold

### 📥 Reports & Export
| Report | Filters |
|--------|---------|
| Collection Report | Date / Month / Financial Year |
| Interest Report | Month / FY + Agent / Customer |
| Customer Report | Branch / Agent / Company-wide |
| All reports | CSV export + Print |

### 🎨 Company Branding (Settings)
- Upload company logo (drag & drop)
- Set company name, tagline, registration no, branch
- **6 colour theme presets** + custom colour picker
- Currency symbol, date format, FY start month
- Live preview of login screen & dashboard
- Report header auto-populated with company info

### 📱 Smartphone Friendly
- Bottom navigation bar on mobile
- Collapsible hamburger sidebar
- Floating action button
- All tables scroll horizontally
- Responsive grid layouts

---

## 🚀 Getting Started

### Prerequisites
- Node.js **18+**
- npm or yarn

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/ngesoffice-sudo/DAILY_COLLECTION.git
cd DAILY_COLLECTION

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

The app will open at **http://localhost:3000**

### Build for Production

```bash
npm run build
# Output in /dist folder — deploy to any static host
```

---

## 🗂 Project Structure

```
DAILY_COLLECTION/
├── public/
│   └── favicon.svg
├── src/
│   ├── App.jsx          ← Main application (all components)
│   └── main.jsx         ← React entry point
├── index.html
├── vite.config.js
├── package.json
├── .gitignore
├── .eslintrc.cjs
└── README.md
```

---

## 🔑 Demo Login Credentials

| Role | Username | Password |
|------|----------|----------|
| Admin | `admin` | `admin123` |
| Manager | `mgr1` | `mgr123` |
| Manager | `mgr2` | `mgr456` |
| Agent | `agent1` | `agent123` |
| Agent | `agent2` | `agent456` |
| Agent | `agent3` | `agent789` |

---

## 📐 Interest Calculation

```
Monthly Interest = (Customer Balance × Annual Rate%) ÷ 12

Eligibility Rule:
  Days Deposited ÷ Days in Month ≥ 75%  →  Interest earned ✓
  Days Deposited ÷ Days in Month < 75%  →  No interest ✗
```

**Example:**
- Balance: ₹10,000 | Rate: 3.5% | Month: June (30 days)
- Minimum days required: ⌈30 × 0.75⌉ = **23 days**
- If deposited 25 days → Interest = ₹10,000 × 3.5% ÷ 12 = **₹29.17**
- If deposited 20 days → Interest = **₹0**

---

## 🌐 Deployment

### Deploy to Vercel (Recommended)
```bash
npm install -g vercel
vercel --prod
```

### Deploy to Netlify
```bash
npm run build
# Drag /dist folder to netlify.com/drop
```

### Deploy to GitHub Pages
```bash
npm install --save-dev gh-pages
# Add to package.json scripts: "deploy": "gh-pages -d dist"
npm run build && npm run deploy
```

---

## 🛣 Roadmap

- [ ] Backend API integration (Node.js / Django)
- [ ] Database persistence (PostgreSQL / MongoDB)
- [ ] SMS / WhatsApp collection reminders
- [ ] Biometric agent verification
- [ ] Offline PWA mode with sync
- [ ] Multi-language support (Hindi, Tamil, Telugu, Marathi)
- [ ] EMI & loan module
- [ ] Audit trail & activity log

---

## 🤝 Contributing

1. Fork the repo
2. Create your feature branch: `git checkout -b feature/AmazingFeature`
3. Commit your changes: `git commit -m 'Add AmazingFeature'`
4. Push to the branch: `git push origin feature/AmazingFeature`
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**ngesoffice-sudo**
- GitHub: [@ngesoffice-sudo](https://github.com/ngesoffice-sudo)

---

<p align="center">Built with ❤️ using React + Vite</p>
