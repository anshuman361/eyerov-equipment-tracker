# EyeROV Equipment Tracker

Full-stack real-time equipment tracking web application built for ROV operators to manage assets (`name`, `type`, `status`) with instant multi-tab synchronization over WebSockets, JWT authentication.

## Features

- **CRUD Operations:** Add, edit, delete, filter, and search equipment via a REST API backed by PostgreSQL.
- **Live Updates (WebSockets):** Any create, update, status change, or delete event broadcasts via Socket.io to every open browser tab in real time.
- **Authentication (Bonus):** JWT-based login/registration protecting write endpoints while allowing read-only monitoring.

```

```
