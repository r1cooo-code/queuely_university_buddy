Queuely: A Web-Based University Registrar Buddy & Transaction Management System
Project Description

Queuely is a web-based University Registrar Buddy and Transaction Management System designed to make registrar transactions easier, faster, and less time-consuming for students and school personnel. It allows students to check real-time registrar office status and employee/window availability, browse document requirements and guides, submit and track document requests online, and interact with an AI voice/text assistant in English or Filipino.

The system also helps registrar personnel manage live office and counter statuses, review and update student document requests, publish announcements, FAQs, schedules, and calendar events, while administrators can provision staff accounts and monitor login security confirmations, AI inquiry transcripts, and system audit logs.

Project Objectives

Main Objective

The main objective of Queuely is to develop a web-based system that provides a convenient, accessible, and organized platform for managing university registrar inquiries, office availability updates, and student document requests.

Specific Objectives

To provide students and registrar personnel with a secure role-based registration and login system.
To allow students to view real-time registrar office status, operating schedules, and staff/window availability.
To enable students to browse document guides, submit document requests online, and monitor request status updates with notifications.
To provide an AI-powered voice and text assistant (Queuely AI) supporting English and Filipino inquiries.
To enable registrar staff to manage live office status, counter availability, announcements, FAQs, schedules, and calendar holidays/deadlines.
To allow supervisors and administrators to manage staff accounts and monitor security emails, login history, AI transcripts, and activity audit logs.

Features
Student
Register and log in to the Student Portal (with Remember Me and password reset).
View live registrar office status (OPEN, ON BREAK, BUSY, CLOSED) and employee/window availability.
Browse operating schedules, academic calendar events, announcements, Smart FAQs, and step-by-step Document Guides.
Submit online document requests and monitor real-time request statuses (Pending, Processing, Ready for Pickup, Completed, Action Required) and notifications.
Ask questions using the AI Voice & Text Buddy (with speech-to-text, text-to-speech, bilingual English/Filipino toggle, accessibility preferences, and feedback submission).
Registrar Staff / Personnel
Log in securely to the Personnel Portal with automated login confirmation and unfamiliar-device email alerts.
Switch office operations between Auto Schedule (Monday–Friday hours in Philippine Time) and Manual Override, and update individual employee/window statuses (Available, Busy, On Break, Off Duty).
Review incoming student document requests, add officer remarks/pickup notes, and update request statuses (automatically notifying the student).
Publish and delete announcements, Smart FAQs, office schedule slots, and calendar holidays/deadlines.
Supervisor & Administrator
All Registrar Staff features.
View student AI inquiry transcripts and system activity audit logs.
Provision new role-scoped Registrar Personnel accounts (Registrar Staff, Supervisor, or Administrator), automatically syncing them to the Student Employee Directory.
Inspect dispatched personnel login security emails and recent login history across portals.
Technology Stack
Technology	Purpose
React 19	Frontend user interface library
TypeScript	Type-safe frontend and backend development
Tailwind CSS v4	Utility-first styling, responsive layout, and dark/high-contrast themes
Motion & Lucide React	UI animations and iconography
Vite 8	Frontend asset bundling and build tool
Node.js & Express 4	Backend REST API server and static file serving
JSON File Storage (data/queuely-db.json)	Lightweight local persistence for users, requests, schedules, and logs
Google Gemini AI (@google/genai)	AI chat replies, audio transcription, and text-to-speech (with Demo Mode fallback)
Nodemailer	Automated personnel login security emails and password reset emails
Git & GitHub	Version control, source code repository, and collaboration
Render	Cloud application deployment and hosting
System Requirements
Node.js (v22.12.0 or higher) and npm
Git
Modern Web Browser (Google Chrome, Microsoft Edge, etc. — microphone optional for voice input)
(Optional) GEMINI_API_KEY for live Gemini AI responses and SMTP_* credentials for live email delivery
Deployment
Queuely is deployed and hosted on Render, which builds the Vite frontend (npm run build) and runs the Express + TypeScript backend (npm start → node server.ts) directly from the GitHub repository (r1cooo-code/queuely_university_buddy).

APP URL: https://queuely-university-buddy.onrender.com

Project Limitations

The system focuses on registrar queue visibility, inquiries, announcements, and document request tracking; it does not process online payments or cashiering transactions.
The system does not send external SMS notifications (notifications are in-app, plus optional SMTP email for personnel security alerts and password resets).
The system is not directly connected to an external Student Information System (SIS) for automated grade encoding or official subject enrollment/dropping.
Persistent storage uses a local JSON file (data/queuely-db.json), so new records entered on Render's free tier reset when the server sleeps or redeploys unless backed by persistent disk storage or an external database.
When optional GEMINI_API_KEY or SMTP_* environment variables are not configured, AI responses run in built-in Demo Mode and emails use Ethereal/test transport previews.
Developers
Group: Group 3

Members:

Eric Richarc Ropan

Elainne Perillo

Charls Funelas

John Benedict Obstaculo

Dhen Marc Berot

Karl Valencicano

Janesa Santo-Alla

Hans Philip Lubang

Academic Project
This system was developed as an academic project for the Bachelor of Science in Information Technology (BSIT) program.

Section: BSIT 3C

School: Bicol University Polangui
