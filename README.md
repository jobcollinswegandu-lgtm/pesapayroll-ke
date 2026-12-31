# PesaPayroll KE — Client README & Buyer Onboarding Guide

## 1. Product Overview
- **Target Industry:** SMEs, Security Firms, Schools, Clinics & Accounting Bureaus
- **Commercial Licensing:** KES 18,000 (Self-Hosted) / KES 3,000/mo
- **Default Service Port:** `4400`
- **Architecture:** Zero-dependency Node.js engine with atomic local JSON storage and CSV accounting exports.

## 2. Quick-Start Installation (Ubuntu / Debian VPS)
1. Upload `pesapayroll-ke-v1.0.tar.gz` and `install.sh` to your server.
2. Run the automated systemd installer:
   ```bash
   sudo bash install.sh pesapayroll-ke-v1.0.tar.gz 4400
   ```
3. Open your browser at `http://<YOUR-SERVER-IP>:4400` (or reverse-proxy via Nginx/Caddy with SSL).

## 3. Day-1 Operational Onboarding Checklist
1. Import employee master list with KRA PINs, NSSF numbers, SHIF numbers, and M-Pesa phone numbers.
2. Run monthly payroll to auto-compute PAYE bands, NSSF Tier I/II, SHIF (2.75%), and Affordable Housing Levy (1.5%).
3. Download bulk M-Pesa B2C salary disbursement CSVs, printable payslips, and annual KRA P9A Tax Deduction Cards.

## 4. Core REST API & Export Endpoints
- `GET /api/state (Payroll Register)`
- `POST /api/run (Execute Monthly Statutory Run)`
- `GET /api/export/b2c (M-Pesa Bulk Salary CSV)`

## 5. Backup & License Support
- Back up the `data/` directory daily via cron or rsync.
- Keep your `NXF-PESAPAYROLL-KE-...` activation key stored safely for priority upgrades.
