# BigQuery Release Notes Explorer & Tweeter

A modern, responsive web application designed to track, categorize, and share the latest Google Cloud BigQuery release updates. The application fetches the official BigQuery release notes XML feed, parses and structures the updates for easy browsing, and includes an interactive Tweet composer to share highlights on X (Twitter).

---

## ✨ Features

* **Upstream Feed Aggregation**: Dynamically pulls live updates from the official Google Cloud BigQuery RSS/Atom XML feed.
* **Granular Release Splitting**: Automatically parses composite updates into individual, classified notes (Features, Issues, Announcements, Deprecated, and General).
* **Fault-Tolerant Cache System**: Implements a 5-minute (300-second) server-side memory cache with automatic fallback to cached data if Google's endpoints are offline.
* **Aesthetic Dashboard**: Custom dark UI styling with responsive glow effects, interactive animated numerical stat cards, and smooth CSS transitions.
* **Advanced Client-Side Controls**: Real-time keywords search and filtering by update types, sorted by date (newest or oldest first).
* **Interactive Tweet Composer**:
  * Formats updates automatically with emojis and absolute source links.
  * Real-time character counter matching Twitter's 280-character limit.
  * Dynamic SVG circular character-count progress ring.
  * One-click hashtag builder and direct X web intent redirection.

---

## 🛠️ Technology Stack

* **Server/Backend**: [Python](https://www.python.org/) 3.x, [Flask](https://flask.palletsprojects.com/) (Web routing & APIs), [BeautifulSoup 4](https://www.crummy.com/software/BeautifulSoup/) (XML/HTML parsing and sanitization).
* **Frontend**: HTML5 (Semantic elements), CSS3 (Custom properties/variables, flexbox/grid layout, custom keyframe animations), Vanilla JavaScript (ES6+ async-fetch, event bindings, DOM manipulation).
* **Icons**: FontAwesome 6.4.

---

## 📂 Directory Layout

```
.
├── app.py                 # Flask server application (routes, parsing, caching)
├── templates/
│   └── index.html         # Main dashboard markup template
├── static/
│   ├── css/
│   │   └── style.css      # Custom dark-mode style sheets and layout variables
│   └── js/
│       └── app.js         # Client-side routing, filtering, and Tweet modal logic
└── README.md              # Project documentation (this file)
```

---

## 🚀 Getting Started

### 📋 Prerequisites
Make sure you have **Python 3.x** and **pip** installed on your system.

### 📥 Installation
1. Clone or copy the project files to your local workspace.
2. Open a terminal in the root directory and install the necessary dependencies:
   ```bash
   pip install Flask requests beautifulsoup4 lxml
   ```

### 🏃 Running the Application
1. Run the Flask application script:
   ```bash
   python app.py
   ```
2. The application will start running locally.
3. Open your browser and navigate to:
   [http://localhost:5001](http://localhost:5001)

---

## 🔄 Core Services Overview

### Caching Mechanism
The backend stores retrieved entries in an in-memory dictionary. Requests within a 5-minute window are serviced instantly from the local cache. Clients can bypass this and force a fresh retrieve by hitting the **Refresh** button, which appends `?refresh=true` to the request query parameters.

### Link Sanitizer
Because the Google Cloud RSS feed publishes internal relative references, the server automatically rewrites paths (e.g. `/bigquery/docs/` -> `https://docs.cloud.google.com/bigquery/docs/`) and sets them to open in target `_blank` windows, ensuring clean navigation.
