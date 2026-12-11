# elytedu-realtime-chat
# Connectly — Real-Time Chat Application

A full-stack, real-time messaging application built using the **MERN stack, Socket.IO, and Cloudinary**. Connectly enables users to communicate through private one-to-one conversations, exchange text messages and emojis, record voice messages, and share images and videos.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [Project Architecture](#project-architecture)
5. [Prerequisites](#prerequisites)
6. [Getting Started](#getting-started)
7. [Environment Variables](#environment-variables)
8. [Running the Application](#running-the-application)
9. [Application Workflow](#application-workflow)
10. [Real-Time Communication](#real-time-communication)
11. [Media Upload and Storage](#media-upload-and-storage)
12. [API Overview](#api-overview)
13. [Message Rules](#message-rules)
14. [Deployment](#deployment)
15. [Troubleshooting](#troubleshooting)

---

## Project Overview

Connectly is a real-time one-to-one chat application where authenticated users can find other users and communicate instantly.

The application uses:

- **MongoDB** for storing users, conversations, and messages.
- **Express.js** for REST API development.
- **React.js** for the frontend interface.
- **Node.js** for backend execution.
- **Socket.IO** for real-time messaging.
- **Cloudinary** for secure image, video, and voice message uploads and delivery.

The project follows a monorepo architecture, keeping the frontend and backend in a single repository while maintaining separate applications.

## Features

### Authentication and Users
- User registration and login.
- JWT-based authentication.
- Protected frontend routes.
- Authenticated backend API endpoints.
- User directory with search and pagination.
- One-to-one private conversations.

### Messaging
- Real-time text messaging using Socket.IO.
- Emoji picker with Unicode emoji support.
- Message timestamps.
- Chat history persistence.
- Pagination for retrieving older messages.
- Edit sent text messages.
- Delete messages.
- Automatic conversation preview updates.
- Unread message counts.

### Image Messaging
- Send images in conversations.
- Image preview before sending.
- Upload progress indication.
- Upload cancellation and retry support.
- Secure authenticated Cloudinary uploads.
- Image delivery after refreshing the application.

### Video Messaging
- Send video messages.
- Preview videos before sending.
- Play received videos in the conversation.
- Upload progress, cancellation, and retry support.
- Secure authenticated Cloudinary uploads.

### Voice Messaging
- Record voice messages using the microphone.
- Preview recordings before sending.
- Play received voice messages.
- Recording duration display.
- Microphone permission handling.
- Upload progress, cancellation, and retry support.
- Secure authenticated Cloudinary uploads.

### Additional Capabilities
- Responsive chat interface.
- Conversation list with latest message previews.
- Real-time updates for incoming messages.
- Message deletion and editing notifications.
- Support for media files up to **50 MB per file**.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Styling | Tailwind CSS |
| Routing | React Router |
| State Management | Zustand |
| HTTP Client | Axios |
| Form Handling | React Hook Form, Zod |
| Icons | Lucide React |
| Emoji Picker | emoji-picker-react |
| Real-Time Client | Socket.IO Client |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Validation | express-validator |
| Real-Time Server | Socket.IO |
| Media Storage | Cloudinary |
| Monorepo | pnpm Workspaces, Turborepo |

---

## Project Architecture

```text
realtime-chat-app/
│
├── apps/
│   │
│   ├── frontend/
│   │   ├── src/
│   │   │   ├── api/
│   │   │   ├── app/
│   │   │   ├── components/
│   │   │   ├── features/
│   │   │   │   └── auth/
│   │   │   ├── routes/
│   │   │   ├── App.jsx
│   │   │   ├── index.css
│   │   │   └── main.jsx
│   │   ├── public/
│   │   ├── package.json
│   │   └── vite.config.js
│   │
│   └── backend/
│       ├── src/
│       │   ├── config/
│       │   ├── middleware/
│       │   ├── models/
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   ├── chat/
│       │   │   └── users/
│       │   ├── socket/
│       │   ├── utils/
│       │   └── app.js
│       ├── index.js
│       ├── package.json
│       └── .env
│
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── pnpm-lock.yaml
└── README.md
```

*Note: The structure above represents the main application areas. Individual files may vary as the project evolves.*

### Architecture Explanation

**Frontend (`apps/frontend`)**

Responsible for the user interface, authentication screens, chat workspace, user directory, message composer, media previews, and Socket.IO client connection.

**Backend (`apps/backend`)**

Responsible for authentication, REST APIs, database operations, message validation, media upload signatures, media verification, and Socket.IO event handling.

**Database**

MongoDB stores user accounts, conversation records, and message history.

**Cloudinary**

Stores uploaded image, video, and voice assets. The backend verifies uploaded assets before accepting them as messages.

---

## Prerequisites

Install the following before running the application:

- Node.js (20 or later recommended).
- pnpm package manager.
- MongoDB database (local installation or MongoDB Atlas).
- Cloudinary account.

Check your installed versions:

```bash
node -v
pnpm -v
```

If pnpm is not installed:

```bash
npm install -g pnpm
```

---

## Getting Started

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
```

Navigate into the project:

```bash
cd realtime-chat-app
```

### 2. Install Dependencies

Run the following command from the project root:

```bash
pnpm install
```

This installs dependencies for the frontend and backend workspaces.

### 3. Configure Environment Variables

Create the required environment files:

- `apps/backend/.env`
- `apps/frontend/.env` (if required by the frontend configuration)

Refer to the environment variable section below.

### 4. Start the Application

Run both applications using the root development command:

```bash
pnpm dev
```

This command uses the root workspace scripts and Turborepo to start the development applications.

If you prefer to start each application separately, open two terminals.

**Terminal 1 — Backend**

```bash
cd apps/backend
pnpm dev
```

**Terminal 2 — Frontend**

```bash
cd apps/frontend
pnpm dev
```

The frontend is typically available at:

```text
http://localhost:5173
```

The backend runs on the port configured in its environment variables or application configuration.

---

## Environment Variables

### Backend Environment

Create `apps/backend/.env`:

```env
# Server
PORT=5000
NODE_ENV=development

# MongoDB
MONGO_URL=your_mongodb_connection_string

# JWT Authentication
JWT_SECRET=your_long_random_secret

# Frontend URL
CLIENT_URL=http://localhost:5173

# Cloudinary Configuration
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

**Environment variable descriptions**

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `NODE_ENV` | Application environment |
| `MONGO_URL` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign and verify JWTs |
| `CLIENT_URL` | Allowed frontend origin for CORS and Socket.IO |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |

### Frontend Environment

Configure the frontend API URL using the environment variable expected by `apps/frontend/src/api/axiosClient.js`.

For example, if the Axios client uses `VITE_API_URL`:

Create `apps/frontend/.env`:

```env
VITE_API_URL=http://localhost:5000
```

Make sure the value matches how the Axios client constructs its API base URL. Do not add `/api/v1` twice if the client already appends it.

For production, replace the local backend URL with the deployed backend URL.

### Important Security Notes

- Never commit `.env` files.
- Never expose `JWT_SECRET` or `CLOUDINARY_API_SECRET` in frontend code.
- Keep Cloudinary signing operations on the backend.
- Use strong, randomly generated secrets.
- Configure production environment variables through your hosting provider.

---

## Running the Application

### Development

From the project root:

```bash
pnpm dev
```

### Build

From the project root:

```bash
pnpm build
```

### Lint

```bash
pnpm lint
```

### Run Frontend Separately

```bash
pnpm --filter frontend dev
