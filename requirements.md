**Problem  – Mini Wiki (Internal Knowledge Base Portal)**

**Business Context**

Large organizations accumulate a huge amount of tribal knowledge across emails, chat 

threads, documents, and individual notes. Over time, teams struggle to find reliable, updated, 

and approved technical information (e.g., setup guides, troubleshooting steps, best practices).

The objective is to build a lightweight Mini Wiki that enables:

• Users to create and maintain internal knowledge articles

• Editors/Admins to curate and organize content via categories/tags

• Fast retrieval through search and filters

This is a small internal portal like a “Knowledge Base Mini Wiki” (CRUD + Search + basic 

governance), as commonly used in enterprise environments.

**Core Functional Requirements**

**User Management**

• Create a user with role: 

**o ADMIN / EDITOR / VIEWER**

• Capture: 

o Name

o Email

o Role (ADMIN / EDITOR / VIEWER)

Note: Role-based access is expected (e.g., only EDITOR/ADMIN can create/edit; VIEWER can 

only read).

**Article Management (Mini Wiki Core)**

Users should be able to:

• Create a new article with: 

o Title

o Content (plain text or markdown is enough)

o Category

o Tags (comma-separated is fine)

o Status (DRAFT / PUBLISHED / ARCHIVED)

• View article details

• Update article content (EDITORS/ADMINS only

• Soft delete / archive an article (ADMIN only recommended)

Soft delete / archival and CRUD workflows are typical for internal KB systems. Soft delete is 

explicitly suggested for the Mini Wiki problem theme. 

**Category Management**

• ADMIN can create/update/delete categories: 

o Category name

o Description (optional)

• Users can browse articles by category

**Version History (Basic Governance)**

• Each time an article is updated, a new version should be recorded: 

o Version number (or timestamp-based)

o Updated by

o Updated on

o Change summary (optional)

• Users can view version history of an article

• (Optional) Show a simple “difference view” between two versions (basic highlight is 

enough

**Search \& View**

• Search articles by: 

o Title keyword

o Tag keyword

o Category

• Support basic filters: 

o Status (DRAFT / PUBLISHED / ARCHIVED)

o Category

• Result listing should show: 

o Title

o Category

o Last updated date

Page 9 | Java CoP Hackathon 2026

o Status

Full text / keyword search is part of the Mini Wiki theme requirements. 

**REST API Expectations (Indicative)**

**User APIs**

• POST /api/users

• GET /api/users/{id}

**Category APIs**

• POST /api/categories (ADMIN)

• GET /api/categories

• PUT /api/categories/{id} (ADMIN)

• DELETE /api/categories/{id} (ADMIN)

**Article APIs**

• POST /api/articles (EDITOR/ADMIN)

• GET /api/articles/{id}

• PUT /api/articles/{id} (EDITOR/ADMIN)

• DELETE /api/articles/{id} (ADMIN → soft delete / archive)

• GET /api/articles (list + filters: category/status)

**Version APIs**

• GET /api/articles/{id}/versions

• GET /api/articles/{id}/versions/{versionId}

• (Optional) GET /api/articles/{id}/versions/compare?from=1\&to=3

**Search APIs**

• GET /api/articles/search?q=...\&category=...\&tag=...\&status=...

**Data Model (Indicative)**

**User**

• id

• name

• email

• role (ADMIN / EDITOR / VIEWER)

**Category**

• id

• name

• description

**Article**

• id

• title

• content

• status (DRAFT / PUBLISHED / ARCHIVED)

• category\_id

• created\_by (user\_id)

• created\_at

• updated\_at

• is\_deleted (boolean) OR deleted\_at (timestamp)

• tags (string) OR separate table (optional)

**ArticleVersion**

• id

• article\_id

• version\_no

• content\_snapshot

• updated\_by (user\_id)

• updated\_at

• change\_summary (optional)

**Frontend Expectations**

**Minimum Screens**

1\. User creation / login (simplified)

2\. Category list + create (admin)

3\. Article list with filters + search

4\. Article create/edit screen

5\. Article detail view (with version history)

Page 11 | Java CoP Hackathon 2026

6\. (Optional) Version comparison view

A rich text editor is optional; plain text area is acceptable.

