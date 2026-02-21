# 🏥 Multi-Tenant Medical Records Management System

A secure, scalable, SaaS-based **Multi-Tenant Medical System** built using Django, Django REST Framework (DRF), JWT Authentication, PostgreSQL, HTML, Bootstrap, and JavaScript.

This platform allows multiple hospitals (tenants) to manage their medical operations securely using a single shared infrastructure with strict data isolation.

---

## 🚀 Project Overview

This project demonstrates:

- Real-world SaaS architecture
- Secure multi-tenant implementation
- Role-Based Access Control (RBAC)
- JWT authentication with token-based security
- Production-ready backend design
- RESTful API development
- Secure deployment practices

---

## 🛠 Tech Stack

### Backend
- Python
- Django
- Django REST Framework (DRF)
- JWT Authentication
- PostgreSQL

### Frontend
- HTML5
- Bootstrap 5
- JavaScript (Fetch API)

### Architecture
- SaaS Model
- Multi-Tenant Design (Shared Database, Tenant Isolation)
- RESTful APIs
- Role-Based Dashboards

---

## 🏗 System Architecture

- Single shared database
- Tenant-based data filtering using `tenant_id`
- Role-based dashboard redirection
- Secure API permission control
- Environment-based configuration using `.env`

---

## 👥 User Roles

1. **Super Admin**
   - Manage hospitals (tenants)
   - Manage subscriptions
   - Platform-level control

2. **Hospital Admin**
   - Manage doctors and staff
   - View hospital records
   - Manage patients

3. **Doctor**
   - View assigned patients
   - Add prescriptions
   - Update medical history

4. **Receptionist**
   - Register patients
   - Book appointments

5. **Lab Technician**
   - Upload lab reports
   - Update test status

6. **Patient**
   - View prescriptions
   - View lab reports
   - Access personal records

---

## 🔐 Security Features

- JWT Authentication (Access + Refresh Tokens)
- Role-Based Access Control
- Tenant-level data isolation
- Secure password hashing
- Environment variables for secrets
- DEBUG disabled in production
- Token expiration handling
- API permission enforcement
- Secure file upload validation

---

## 🧪 Testing Strategy

The project supports:

- Unit Testing
- Role-based access validation
- Tenant data isolation testing
- Expired token validation
- Permission checks
- API endpoint testing

Tools:
- pytest
- pytest-django
- Coverage reports
---

## ⚙ Installation Guide

### 1️⃣ Clone Repository

```bash
git clone https://github.com/Rutujak004/multi-tenant-medical-system.git
cd multi-tenant-medical-system
```

### 2️⃣ Create Virtual Environment

```bash
python -m venv venv
venv\Scripts\activate
```

### 3️⃣ Install Dependencies

```bash
pip install -r requirements.txt
```

### 4️⃣ Create `.env` File

Create a `.env` file in the project root:

```
SECRET_KEY=your_secret_key
DEBUG=True
DATABASE_NAME=your_db_name
DATABASE_USER=your_db_user
DATABASE_PASSWORD=your_db_password
DATABASE_HOST=localhost
DATABASE_PORT=5432
```

---

### 5️⃣ Run Migrations

```bash
python manage.py makemigrations
python manage.py migrate
```

---

### 6️⃣ Create Superuser

```bash
python manage.py createsuperuser
```

---

### 7️⃣ Run Development Server

```bash
python manage.py runserver
```

Server will run at:

```
http://127.0.0.1:8000/
```

---

## 🔄 System Workflow

1. Super Admin creates hospital (tenant)
2. Hospital Admin registers staff
3. Receptionist registers patient
4. Doctor consults and adds prescription
5. Lab technician uploads reports
6. Patient logs in to view records

---

## 📈 Future Improvements

- Two-Factor Authentication (2FA)
- Payment Gateway Integration
- Audit Logging
- Advanced Dashboard Analytics
- Docker Deployment
- CI/CD Pipeline Integration
- API Rate Limiting
- Email Notification System

---

## 🎯 Project Purpose

This project was built to demonstrate:

- Secure SaaS architecture
- Multi-tenant system design
- Clean scalable backend structure
- Professional full-stack development practices

It represents a real-world healthcare management platform suitable for enterprise-level deployment.

---

## 👩‍💻 Author

**Rutuja**  
Computer Science Engineering Student  
Full-Stack Developer  
