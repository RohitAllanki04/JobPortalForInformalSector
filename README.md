
# 💼 [Job Portal for Informal Sector]

A web-based platform connecting **job seekers** and **job providers** in the **informal employment sector**.
The system simplifies hiring through **OTP-based authentication**, **real-time notifications**, and **smart job recommendations** based on **skills** and **location proximity**.

---

## 🧩 [System Overview]
### **Database Schema**

The system is built around four key entities:

* **[JOB_PROVIDERS]** – Manages provider details and organization profiles
* **[JOBS]** – Stores job listings posted by providers
* **[JOB_SEEKERS]** – Contains candidate profiles, skills, and experiences
* **[APPLICATIONS]** – Tracks applications, statuses, and hiring outcomes
---

## 🔐 [Authentication Flow](#authentication-flow)

1. User enters phone number → clicks **“Send OTP”**
2. **Frontend → Backend:**
   `POST /jobSeeker|Provider/mobileNumber` → returns **JWT token**
3. **Frontend → Backend:**
   `POST /getOtp` with **Bearer token** → Backend sends OTP via SMS
4. User enters OTP → clicks **“Access Dashboard”**
5. **Frontend → Backend:**
   `POST /verifyOtp` with **token and OTP**
6. **Backend verifies OTP** → returns success
7. **Frontend decodes JWT** → redirects to **/dashboard**

👉 Ensures **secure**, **fast**, and **frictionless login** for users even in low-connectivity areas.

---

## ⚙️ [Features](#features)

* ✅ [OTP-based authentication](#authentication-flow) for both seekers and providers
* 💼 [Smart job recommendations](#algorithm-optimization) using skills and proximity
* 🌐 [Real-time SMS notifications](#notifications-system) for rural accessibility
* ⭐ [Feedback and rating system](#future-scope) to enhance trust
* 🔒 [Data security and scalable backend](#tech-stack-core)

---

## 🚀 [Upcoming Enhancements](#upcoming-enhancements)

* 🔔 **Notifications System:** Instant alerts for job updates and application status
* 📄 **Document Verification:** Validate authenticity of job seekers and providers
* 🧠 **Algorithm Optimization:**

  * [Cosine Similarity](https://en.wikipedia.org/wiki/Cosine_similarity) for skill-based matching
  * [Haversine Formula](https://en.wikipedia.org/wiki/Haversine_formula) for accurate distance-based recommendations

---

## 🏗️ [Tech Stack (Core)](#tech-stack-core)

| Layer         | Technology                                                                                   |
| ------------- | -------------------------------------------------------------------------------------------- |
| **Backend**   | [Spring Boot](https://spring.io/projects/spring-boot)                                        |
| **Database**  | [MySQL]                                                    |
| **Frontend**  | [React.js](https://react.dev/)                                                               |
| **Auth**      | [JWT](https://jwt.io/) + [OTP Verification](https://en.wikipedia.org/wiki/One-time_password) |
| **Messaging** | [Twilio](https://www.twilio.com/) / SMS Gateway                                              |



---

