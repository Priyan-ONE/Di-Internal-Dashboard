# OneOrigin Team Performance Dashboard

A comprehensive, real-time team performance and analytics dashboard built with modern web technologies. This application allows teams to track daily, weekly, and monthly performance metrics, manage workflows across different roles (Reviewer/Validator), and visualize data effectively.

## 🚀 Features

- **Real-Time Data Sync:** Powered by Firebase Firestore for instant updates across all clients.
- **Role-Based Workflows:** Tracks performance differently for "Reviewer", "Validator", or "Both" modes.
- **Analytics & Insights:** Visualizes data using Chart.js with dynamic bar, line, and pie charts.
- **Advanced Summaries:** View detailed daily, weekly, and monthly tracking with specific goals.
- **Leaderboards:** Gamified leaderboard system to highlight top performers based on volume and error rates.
- **Leave Management:** Built-in tracker for sick, casual, unauthorized, and compensatory leaves.
- **Theme & UI:** A sleek, dark-themed, glassmorphism UI leveraging Tailwind CSS.
- **Authentication:** Secure Google Sign-In via Firebase Auth.
- **Admin Configuration:** Add/remove users and clients directly from the dashboard.

## 💻 Tech Stack

- **Frontend Core:** HTML5, Vanilla JavaScript (ES6+), CSS3
- **Styling:** Tailwind CSS (via CDN)
- **Charts:** Chart.js 
- **Backend & Database:** Firebase (Firestore, Authentication)
- **Hosting:** Firebase Hosting

## 📂 Project Structure

```
dashboard-project/
├── public/
│   ├── index.html        # Main application entry point and UI layout
│   ├── app.js            # Core application logic, Firebase integration, and state management
│   ├── ui.js             # UI rendering logic, event handlers, and DOM manipulation
│   └── style.css         # Additional custom styling and animations
├── functions/            # Firebase cloud functions directory
├── firebase.json         # Firebase project configuration and hosting rules
├── firestore.rules       # Firestore security rules
├── firestore.indexes.json# Firestore database indexes
└── .firebaserc           # Firebase project aliases
```

## 🛠️ Setup & Installation

To run this project locally, follow these steps:

1. **Clone the repository:**
   (If applicable, clone via `git clone <repository_url>`)
   Navigate to the project directory:
   ```bash
   cd dashboard-project
   ```

2. **Install Firebase CLI (if not already installed):**
   ```bash
   npm install -g firebase-tools
   ```

3. **Login to Firebase:**
   ```bash
   firebase login
   ```

4. **Initialize Firebase (if not already done):**
   ```bash
   firebase init
   ```
   *Select Hosting and Firestore when prompted.*

5. **Start the local emulators/server:**
   ```bash
   firebase serve
   # OR
   firebase emulators:start
   ```

6. **Open the App:**
   Navigate to `http://localhost:5000` (or the port specified by the Firebase CLI) in your web browser.

## 🔥 Firebase Configuration Details

The project utilizes specific Firebase services:
- **Firestore:** The primary NoSQL database storing user metrics, configurations (`config/users`, `config/clients`, `config/admins`), goals, and leave tracking.
- **Authentication:** Google OAuth provider is used to secure the application. Only users listed in the `admins` or authorized configurations can access the main dashboard.
- **Hosting:** The production and staging environments use Firebase Hosting for static asset delivery.

*Note: Ensure your `firebaseConfig` object in `public/app.js` is up to date with your Firebase console settings before deployment.*

## 🚀 Deployment

To deploy the app to production via Firebase Hosting:

```bash
firebase deploy --only hosting
```

To deploy Firestore rules and indexes:
```bash
firebase deploy --only firestore
```

## ⚙️ Configuration & Customization

- **Updating Goals:** Monthly and Weekly file targets can be updated via the dashboard UI (available to Admins).
- **Managing Teams:** Navigate to the `Team Hub` tab to add users, configure emails, and update client lists.
- **Time Setup:** Time estimations for reviewers and validators can be configured to accurately calculate the estimated workload.

## 📄 License

This project is proprietary and intended for internal use by the specified teams.
