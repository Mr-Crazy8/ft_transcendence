During the next meeting:
- The detailed requirements for the README are specified in the README Requirements section at the end of this document.

- add in register date of birth
- reset password
- either change bcrypt with other hashing pass like Argon2 or limit password size to less than 70 ☣️☣️☣️☣️☣️.

Req:
- Git must be used with clear and meaningful commit messages. The repository must
show:
◦ Commits from all team members.
◦ Clear commit messages describing the changes.
◦ Proper work distribution across the team.
- Deployment must use a containerization solution (Docker, Podman, or equivalent) and run with a single command. (☣️☣️☣️☣️☣️☣️)
- The project must include accessible Privacy Policy and Terms of Service pages
with relevant content.(for more read the subject) (Missing or inadequate Privacy Policy/Terms of Service pages will result in project rejection. ☣️☣️☣️)(dit will be the last thing more down below)
- A “Description” section that clearly presents the project, including its goal and a
brief overview.

```Taking shortcuts or implementing trivial features will result in rejection.```

```The module should be relevant to your project context```


My Part(abrami): ```MUST USE HTTPS'```
- The database must have a clear schema and well-defined relations.
- user management system
- A profile system (view user information). (+1 Major)
- Minor: Server-Side Rendering (SSR) for improved performance and SEO.
- Minor: Progressive Web App (PWA) with offline support and installability. (???)
- Minor: File upload and management system.
    ◦ Support multiple file types (images, documents, etc.).
    ◦ Client-side and server-side validation (type, size, format).
    ◦ Secure file storage with proper access control.
    ◦ File preview functionality where applicable.
    ◦ Progress indicators for uploads.
    ◦ Ability to delete uploaded files.

- Minor: Right-to-left (RTL) language support.(if i could a place one)
    ◦ Support for at least one RTL language (Arabic, Hebrew, etc.).
    ◦ Complete layout mirroring (not just text direction).
    ◦ RTL-specific UI adjustments where needed.
    ◦ Seamless switching between LTR and RTL.

- Minor: Support for additional browsers.
    ◦ Full compatibility with at least 2 additional browsers (Firefox, Safari, Edge, etc.).
    ◦ Test and fix all features in each browser.
    ◦ Document any browser-specific limitations.
    ◦ Consistent UI/UX across all supported browsers
```User Management```
- Major: Standard user management and authentication.
    ◦ Users can update their profile information.
    ◦ Users can upload an avatar (with a default avatar if none provided).
    ◦ Users can add other users as friends and see their online status.
    ◦ Users have a profile page displaying their information.

- Minor: Implement remote authentication with OAuth 2.0 (Google, GitHub, 42, etc.).

- Major: Advanced permissions system:
    ◦ View, edit, and delete users (CRUD).
    ◦ Roles management (admin, user, guest, moderator, etc.).
    ◦ Different views and actions based on user role.

- Major: An organization system:
    ◦ Create, edit, and delete organizations.
    ◦ Add users to organizations.
    ◦ Remove users from organizations.
    ◦ View organizations and allow users to perform specific actions within an organization (minimum: create, read, update).

- Minor: Implement a complete 2FA (Two-Factor Authentication) system for the
users.
- Minor: User activity analytics and insights dashboard.

```Cybersecurity```
- Major: Implement WAF/ModSecurity (hardened) + HashiCorp Vault for secrets:
    ◦ Configure strict ModSecurity/WAF.
    ◦ Manage secrets in Vault (API keys, credentials, environment variables), encrypted and isolated.

```Devops```
- Major: Monitoring system with Prometheus and Grafana.
    ◦ Set up Prometheus to collect metrics.
    ◦ Configure exporters and integrations.
    ◦ Create custom Grafana dashboards.
    ◦ Set up alerting rules.
    ◦ Secure access to Grafana.

- Minor: Health check and status page system with automated backups and disaster recovery procedures.

- Major: Infrastructure for log management using ELK (Elasticsearch, Logstash, Kibana). (if i have time)
    ◦ Elasticsearch to store and index logs.
    ◦ Logstash to collect and transform logs.
    ◦ Kibana for visualization and dashboards.
    ◦ Implement log retention and archiving policies.
    ◦ Secure access to all components.

```Data and Analytics``` (If I could)
- Major: Advanced analytics dashboard with data visualization.
    ◦ Interactive charts and graphs (line, bar, pie, etc.).
    ◦ Real-time data updates.
    ◦ Export functionality (PDF, CSV, etc.).
    ◦ Customizable date ranges and filters.
- Minor: Data export and import functionality.
    ◦ Export data in multiple formats (JSON, CSV, XML, etc.).
    ◦ Import data with validation.
    ◦ Bulk operations support.
- Minor: GDPR compliance features.
    ◦ Allow users to request their data.
    ◦ Data deletion with confirmation.
    ◦ Export user data in a readable format.
    ◦ Confirmation emails for data operations.

(while using Python: Django ORM, SQLAlchemy)

P & P/T:
What the Privacy cf should cover

Who runs the service and how to contact you. A team email is fine.
Data you collect: email, username, password (stored hashed), avatar, posts, chat messages, friend lists, and data received from the 42 API if you use OAuth.
Why you collect it and how it’s protected (hashing, HTTPS, JWT handling).
Cookies or tokens used for login.
Who it’s shared with (for example, the 42 API during login).
How long you keep data and how users can edit or delete their account.
How you’ll announce changes to the policy.

What the Terms of Service should cover

Accepting the terms and the rules for accounts, such as one account per person and keeping your password safe.
Acceptable use: no harassment, spam or illegal content in chat and posts.
Who owns user content, and your right to moderate or remove it.
Account suspension or termination.
A disclaimer that it’s an educational project with no warranty.
Contact details and how changes are announced.

19/10/2026:
Set up the DB for prod
