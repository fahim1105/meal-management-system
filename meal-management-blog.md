# Portfolio Blog Post: Meal Management (Mess Manager)

**Title:** Building Meal Management: Automating Shared Mess Life with React, Node.js, and MongoDB

**URL Slug:** `building-meal-management-automating-shared-mess-life`

**Short Excerpt:** How I built and continuously evolve my favorite full-stack web application—Meal Management—to solve daily meal tracking, bazar expenses, automatic meal-rate calculation, and transparent group finance for shared living.

**Read Time:** 5 min read

**Tags:** `React`, `Node.js`, `Express`, `MongoDB`, `Firebase`, `Tailwind CSS`, `Full-Stack`, `Web Development`

---

## Content (Markdown) *

```markdown
Managing a shared mess or bachelor house is notoriously messy—pun intended. Between tracking who ate breakfast, lunch, or dinner, recording daily bazar costs, collecting deposits, and calculating the exact meal rate at the end of the month, spreadsheets and notebooks quickly fall apart.

That frustration is what inspired **Meal Management (Mess Manager)**—easily my favorite and most actively maintained full-stack project. What started as a simple utility to replace manual calculations has grown into a complete, day-by-day evolving platform for transparent shared living.

---

### Why I Built It

In a typical mess, one wrong entry or forgotten bazar receipt can cause confusion at the end of the month. I wanted a single source of truth where:
- Every member can see their exact meal count, deposit, cost, and balance in real time.
- Managers can configure meals, update bazar expenses, and manage members without manual math.
- Everything stays accurate even when members join, leave, or transfer the manager role mid-month.

---

### Core Features

1. **Daily Meal Sheet & Flexible Configuration**
   - Admins/Managers can enable or disable specific meal types (Breakfast, Lunch, Dinner) per member for each month.
   - Members and managers can track daily meal entries cleanly, with built-in safeguards so meal types with existing entries aren't accidentally disabled.

2. **Automated Finance & Meal Rate Calculation**
   - Tracks individual **Deposits** and daily **Bazar Costs**.
   - Automatically calculates the **Meal Rate** (`Total Bazar / Total Group Meals`) and each member's **Cost** and **Balance** in real time.

3. **Seamless Manager Transfer & History**
   - Supports transferring the Manager role to another member mid-month.
   - Tracks manager history accurately so the running month always reflects the current manager, while past months preserve their historical manager stamp.

4. **Member Lifecycle & Clean Data Management**
   - Join request approvals, rejections, and cancellations.
   - Clean handling when a member leaves or is removed—purging or isolating data properly so group calculations remain accurate and rejoining members start fresh.

5. **Personal History & PDF Reports**
   - A dedicated `/my-history` dashboard with interactive charts (Donut, Area, and Bar charts) and sortable monthly cards.
   - One-click **PDF Export** for monthly reports and personal meal history.

---

### Tech Stack

- **Frontend:** React, React Router, TanStack Query, Tailwind CSS, DaisyUI, Recharts
- **Backend:** Node.js, Express.js
- **Database:** MongoDB (Mongoose)
- **Authentication:** Firebase Authentication
- **Deployment:** Vercel

---

### Continuous Updates & What's Next

Meal Management isn't a "build once and forget" project for me—I update it day by day based on real-world edge cases and user feedback. From refining responsive alerts and role permissions to handling complex mid-month state changes, every update teaches me something new about building reliable, user-focused software.

If you're living in a shared mess or building full-stack apps that solve everyday problems, this project is my favorite example of turning daily chaos into clean code.
```
