# Local Opportunity Intelligence System

The **Local Opportunity Intelligence System** is a full-stack web application designed to help users discover, track, and be notified of local opportunities (jobs, events, etc.) through a map-based interactive interface.

## 🚀 Tech Stack

### Frontend
- **Framework**: React with Vite
- **Styling**: Tailwind CSS, clsx
- **Routing**: React Router DOM
- **Maps**: Leaflet & React-Leaflet
- **HTTP Client**: Axios
- **Icons**: Lucide React
- **Date Formatting**: Date-fns

### Backend
- **Server**: Node.js with Express
- **Database**: MongoDB (via Mongoose)
- **Authentication**: JWT (JSON Web Tokens) & bcryptjs for password hashing
- **Task Scheduling**: Node-cron (for background tasks like data scraping)
- **Email Notifications**: Nodemailer
- **Data Ingestion**: RSS-parser

## 📁 Project Structure

The project is structured as a monorepo with separate `frontend` and `backend` directories:

```
local-opportunity-intelligence-system/
├── backend/                # Node.js Express server
│   ├── config/             # Environment and DB configurations
│   ├── controllers/        # Route logic and handlers
│   ├── cron/               # Scheduled jobs (e.g., RSS parsing)
│   ├── middleware/         # Custom Express middlewares (auth, etc.)
│   ├── models/             # Mongoose schemas
│   ├── routes/             # API route definitions
│   ├── utils/              # Helper functions
│   └── server.js           # Backend entry point
│
└── frontend/               # React Vite application
    ├── src/                # UI components, pages, and hooks
    ├── package.json
    ├── tailwind.config.js
    └── vite.config.js
```

## 🛠️ Installation & Setup

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) (v16+) and [MongoDB](https://www.mongodb.com/) installed on your machine.

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd local-opportunity-intelligence-system
```

### 2. Backend Setup
```bash
cd backend
npm install
```
Create a `.env` file in the `backend` directory with the required environment variables:
```env
PORT=5000
MONGO_URI=<your-mongodb-connection-string>
JWT_SECRET=<your-secret-key>
EMAIL_USER=<your-email-address>
EMAIL_PASS=<your-email-password>
```
Start the backend server:
```bash
# Development mode
npm run dev
# or Production mode
npm start
```

### 3. Frontend Setup
Open a new terminal and navigate to the frontend directory:
```bash
cd frontend
npm install
```
Create a `.env` file in the `frontend` directory if you need to configure custom API endpoints (usually Vite uses `VITE_API_URL`):
```env
VITE_API_URL=http://localhost:5000
```
Start the frontend development server:
```bash
npm run dev
```

## ✨ Features
- **Interactive Map**: View local opportunities seamlessly using React-Leaflet.
- **Automated Ingestion**: Scheduled cron jobs fetch the latest data via RSS feeds.
- **User Authentication**: Secure signup and login using JWT.
- **Email Alerts**: Receive notifications via Nodemailer when new opportunities arise.


