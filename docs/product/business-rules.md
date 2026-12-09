# Mehfooz Ghar
## Business Rules
**Version:** 0.1  
**Status:** MVP Definition  
**Purpose:** Define the operational, permission, validation, and workflow rules that govern the Mehfooz Ghar platform.

---

# 1. Rule Conventions

- **P0** = Required for MVP.
- **P1** = Important after MVP foundation.
- **P2** = Future enhancement.
- “Worker” refers to a verified service professional listed on the platform.
- “Customer” refers to an individual, family member, or organization booking a service.
- “HR” refers to platform staff responsible for reviewing and approving worker applications.
- “Admin” refers to platform staff responsible for operations, support, permissions, and platform configuration.

---

# 2. User Accounts and Roles

### BR-001 — Supported user roles
**Priority:** P0  
The system shall support the following roles:
- Customer
- Worker
- HR
- Admin
- Owner

### BR-002 — One primary role per account
**Priority:** P0  
Each account shall have one primary role for the MVP.

### BR-003 — Customer self-registration
**Priority:** P0  
Customers may create their own accounts without HR or admin approval.

### BR-004 — Worker account creation
**Priority:** P0  
Workers shall not create an active worker account directly. They shall first submit an application.

### BR-005 — HR-created worker accounts
**Priority:** P0  
After approving a worker, HR shall create or activate the worker account.

### BR-006 — HR and admin creation
**Priority:** P0  
HR and admin accounts shall only be created by an authorized admin.

### BR-007 — Role-based access
**Priority:** P0  
Users shall only access screens, data, and actions permitted for their role.

### BR-008 — Account status
**Priority:** P0  
Every account shall have one of the following statuses:
- Active
- Suspended
- Deactivated
- Pending activation

### BR-009 — Suspended accounts
**Priority:** P0  
Suspended users shall not create bookings, accept jobs, or access protected operational features.

### BR-010 — Profile ownership
**Priority:** P0  
Users may edit only their own profile unless an authorized HR or admin user is performing an approved administrative action.

---

# 3. Authentication and Access

### BR-011 — MVP authentication method
**Priority:** P0  
The MVP shall use email and password authentication.

### BR-012 — Unique email
**Priority:** P0  
Each email address shall belong to only one user account.

### BR-013 — Password reset
**Priority:** P0  
Users shall be able to reset their password through a secure email-based process.

### BR-014 — Protected routes
**Priority:** P0  
Dashboard and operational pages shall require authentication.

### BR-015 — Session expiry
**Priority:** P0  
Expired or invalid sessions shall redirect the user to login.

### BR-016 — Sensitive action confirmation
**Priority:** P1  
Sensitive actions such as account deletion, worker suspension, and booking cancellation may require confirmation.

---

# 4. Worker Application and Verification

### BR-017 — Public worker application
**Priority:** P0  
Any eligible applicant may submit a worker application without first having an active worker account.

### BR-018 — Required application fields
**Priority:** P0  
A worker application shall require:
- Full name
- Email
- Phone number
- City
- Address
- Preferred service category
- Experience summary
- Profile photograph
- CNIC, national ID card, or passport
- Resume

### BR-019 — Optional certificates
**Priority:** P0  
Applicants may upload one or more certificates where relevant.

### BR-020 — Supported identity documents
**Priority:** P0  
Accepted identity documents shall include:
- CNIC
- National identity card
- Passport

### BR-021 — Application status
**Priority:** P0  
A worker application shall have one of the following statuses:
- Draft
- Submitted
- Under review
- Interview required
- Approved
- Rejected
- More information required

### BR-022 — Submitted applications become read-only
**Priority:** P0  
After submission, applicants shall not directly edit an application unless HR requests additional information.

### BR-023 — HR review permission
**Priority:** P0  
Only HR and admin users may review worker applications.

### BR-024 — Manual verification
**Priority:** P0  
Identity documents, resumes, and certificates shall be manually reviewed by HR for the MVP.

### BR-025 — Verification does not imply legal certification
**Priority:** P0  
The platform shall distinguish between “document reviewed” and “government or issuing-authority verified.”

### BR-026 — Approval requirement
**Priority:** P0  
A worker shall not appear in customer search results until the application is approved and the worker profile is activated.

### BR-027 — Rejection reason
**Priority:** P0  
HR shall provide an internal rejection reason when rejecting an application.

### BR-028 — More information request
**Priority:** P0  
HR may request additional documents or corrections before making a final decision.

### BR-029 — Interview record
**Priority:** P1  
HR may record interview date, notes, outcome, and evaluator.

### BR-030 — Worker category assignment
**Priority:** P0  
HR shall assign at least one approved service category before activating a worker.

### BR-031 — Worker account activation
**Priority:** P0  
Approved workers shall receive account access only after HR activates the worker profile.

### BR-032 — Verification badge
**Priority:** P0  
Only approved workers may display a verified badge.

### BR-033 — Verified document editing
**Priority:** P0  
Workers shall not replace an approved identity document without triggering a new HR review.

### BR-034 — Certificate expiry
**Priority:** P1  
Certificates may include issue and expiry dates. Expired certificates shall not display as currently valid.

---

# 5. Worker Profiles

### BR-035 — Public profile visibility
**Priority:** P0  
Only active and approved worker profiles shall be visible to customers.

### BR-036 — Public profile information
**Priority:** P0  
A worker profile may display:
- Name
- Profile photograph
- Service category
- City
- Experience
- Skills
- Languages
- Verified status
- Certificate summary
- Rating
- Completed jobs
- Availability summary
- Hourly or service rate

### BR-037 — Private worker information
**Priority:** P0  
Identity document numbers, personal address, uploaded resume, private certificates, HR notes, and internal review records shall not be publicly visible.

### BR-038 — Profile completeness
**Priority:** P1  
The system may calculate a profile-completion percentage based on required worker fields.

### BR-039 — Worker rate changes
**Priority:** P1  
Worker rate changes may require HR approval.

### BR-040 — Service area
**Priority:** P0  
Workers shall specify one or more cities or service areas where they are available.

### BR-041 — Worker availability
**Priority:** P0  
Workers shall be able to define available days and time ranges.

### BR-042 — Unavailable workers
**Priority:** P0  
Workers marked unavailable shall not appear as immediately bookable for affected times.

### BR-043 — Multiple categories
**Priority:** P1  
A worker may belong to multiple approved service categories.

### BR-044 — Worker status
**Priority:** P0  
A worker profile shall have one of the following statuses:
- Active
- Inactive
- Suspended
- On leave
- Pending review

---

# 6. Services and Categories

### BR-045 — Primary service focus
**Priority:** P0  
Healthcare and care-related services shall be presented as the primary category group.

### BR-046 — Secondary services
**Priority:** P0  
Childcare, home services, and professional support may be offered as secondary categories.

### BR-047 — Admin category management
**Priority:** P0  
Only admins may create, edit, reorder, activate, or deactivate service categories.

### BR-048 — Category activation
**Priority:** P0  
Inactive categories shall not appear in customer browsing or booking flows.

### BR-049 — Category requirements
**Priority:** P1  
Each category may define required qualifications, documents, or certificates.

### BR-050 — Service pricing
**Priority:** P0  
A service may use:
- Hourly pricing
- Fixed pricing
- Custom quote pricing

### BR-051 — Special requirements
**Priority:** P0  
Customers may submit free-text special requirements during booking.

### BR-052 — Permanent hiring request
**Priority:** P1  
Customers may submit a request for a permanent worker instead of an hourly or one-time booking.

---

# 7. Search and Discovery

### BR-053 — Search eligibility
**Priority:** P0  
Only active, approved, and publicly visible workers shall appear in search.

### BR-054 — Basic search
**Priority:** P0  
Customers shall be able to search workers by service category and city.

### BR-055 — Basic filters
**Priority:** P0  
The MVP shall support filters for:
- Category
- City
- Availability
- Rating
- Price range

### BR-056 — Search results
**Priority:** P0  
Search results shall display enough information for comparison without exposing private worker data.

### BR-057 — Sort options
**Priority:** P1  
Customers may sort results by:
- Recommended
- Rating
- Price
- Experience
- Availability

### BR-058 — No guaranteed recommendation
**Priority:** P1  
Any automated recommendation shall be presented as a suggestion, not a guarantee of suitability.

---

# 8. Bookings

### BR-059 — Booking ownership
**Priority:** P0  
Every booking shall belong to one customer account.

### BR-060 — Assigned worker
**Priority:** P0  
A confirmed booking shall have exactly one assigned worker in the MVP.

### BR-061 — Booking types
**Priority:** P0  
The MVP shall support:
- One-time booking
- Hourly booking
- Multi-day booking

### BR-062 — Permanent hiring
**Priority:** P1  
Permanent hiring shall be handled as a request workflow rather than an instant booking.

### BR-063 — Booking status
**Priority:** P0  
A booking shall have one of the following statuses:
- Draft
- Requested
- Pending worker response
- Confirmed
- Worker en route
- In progress
- Completed
- Cancelled
- Disputed

### BR-064 — Required booking details
**Priority:** P0  
A booking shall require:
- Service category
- Worker
- Service address
- Date
- Start time
- Expected duration
- Customer contact
- Service recipient
- Special requirements

### BR-065 — Service recipient
**Priority:** P0  
A customer may book for themselves or another person.

### BR-066 — Family contact
**Priority:** P0  
A customer may add one or more family contacts for a booking.

### BR-067 — Booking availability validation
**Priority:** P0  
The system shall prevent confirmed bookings that overlap with the worker’s existing confirmed booking.

### BR-068 — Worker response
**Priority:** P0  
A worker may accept or decline a booking request.

### BR-069 — Declined booking
**Priority:** P0  
A declined booking shall not become confirmed.

### BR-070 — Booking confirmation
**Priority:** P0  
A booking becomes confirmed only after the worker accepts or an authorized HR/admin user assigns and confirms it.

### BR-071 — Booking changes
**Priority:** P1  
Material changes to date, time, duration, worker, or service address may require worker reconfirmation.

### BR-072 — Customer cancellation
**Priority:** P0  
Customers may cancel a booking before completion.

### BR-073 — Worker cancellation
**Priority:** P0  
Workers may request cancellation, but the reason shall be recorded.

### BR-074 — Cancellation reason
**Priority:** P0  
All cancellations shall include a reason.

### BR-075 — In-progress cancellation
**Priority:** P1  
Bookings in progress may only be cancelled by admin or through a dispute workflow.

### BR-076 — Completion
**Priority:** P0  
A booking may be marked completed only after it has been in progress or confirmed for its scheduled period.

### BR-077 — Booking history
**Priority:** P0  
Customers and workers shall be able to view their booking history.

---

# 9. Availability and Scheduling

### BR-078 — Worker-defined availability
**Priority:** P0  
Workers shall maintain their regular availability schedule.

### BR-079 — Time-off blocks
**Priority:** P1  
Workers may add temporary unavailable periods.

### BR-080 — Double-booking prevention
**Priority:** P0  
The system shall prevent overlapping confirmed bookings for the same worker.

### BR-081 — Past-time restriction
**Priority:** P0  
Customers shall not create bookings for a date and time in the past.

### BR-082 — Minimum lead time
**Priority:** P1  
Admins may define a minimum advance-booking period per service category.

### BR-083 — Duration validation
**Priority:** P0  
Booking duration shall be greater than zero and within category-specific limits.

---

# 10. Location and Tracking

### BR-084 — Map provider abstraction
**Priority:** P1  
The application should avoid tightly coupling the product to one map provider.

### BR-085 — Location consent
**Priority:** P0  
Worker location shall only be shared after explicit permission.

### BR-086 — Tracking window
**Priority:** P1  
Live location tracking shall be available only around the active booking period.

### BR-087 — Customer visibility
**Priority:** P1  
Only the booking customer and authorized family members may view the worker’s booking-related live location.

### BR-088 — Admin access
**Priority:** P1  
Admin access to booking location history shall be limited to support, safety, or dispute handling.

### BR-089 — No continuous background tracking
**Priority:** P0  
The platform shall not continuously track workers outside active booking-related use.

### BR-090 — Arrival status
**Priority:** P1  
A worker may mark themselves “en route” and “arrived.”

---

# 11. Live Sessions

### BR-091 — Live session scope
**Priority:** P1  
Live sessions shall connect the worker with the booking customer and invited family members.

### BR-092 — Booking dependency
**Priority:** P1  
A live session shall be linked to a valid booking.

### BR-093 — Session access
**Priority:** P1  
Only authorized participants shall join a live session.

### BR-094 — Family invitations
**Priority:** P1  
The customer may invite family members through a secure invitation link or approved account.

### BR-095 — HR and admin restriction
**Priority:** P1  
HR and admin users shall not join a live session by default.

### BR-096 — Issue-based access
**Priority:** P1  
HR or admin access may be granted only when a complaint, safety issue, or dispute is reported and access is permitted by policy.

### BR-097 — Participant visibility
**Priority:** P1  
All participants shall be informed when another participant joins.

### BR-098 — Recording consent
**Priority:** P2  
Recording shall require clear participant notice and explicit consent.

### BR-099 — No hidden recording
**Priority:** P1  
The system shall not support hidden recording.

### BR-100 — Session audit record
**Priority:** P1  
The system may record session metadata such as start time, end time, and participant identities without recording media.

---

# 12. Payments and Billing

### BR-101 — MVP payment method
**Priority:** P0  
The MVP may support offline payment methods such as cash or bank transfer.

### BR-102 — Payment status
**Priority:** P0  
A booking payment shall have one of the following statuses:
- Unpaid
- Pending
- Paid
- Partially paid
- Refunded
- Not applicable

### BR-103 — Manual payment update
**Priority:** P0  
Authorized users may manually update payment status for the MVP.

### BR-104 — No real gateway assumption
**Priority:** P0  
The interface shall not imply that a live payment gateway exists unless it is actually integrated.

### BR-105 — Price snapshot
**Priority:** P0  
The agreed rate and estimated total shall be stored on the booking so later worker rate changes do not alter existing bookings.

### BR-106 — Additional charges
**Priority:** P1  
Additional charges shall require a reason and customer visibility.

### BR-107 — Refund workflow
**Priority:** P2  
Automated refunds shall be introduced only after online payments are integrated.

---

# 13. Ratings and Reviews

### BR-108 — Completion requirement
**Priority:** P0  
Only completed bookings may receive ratings and reviews.

### BR-109 — One review per booking
**Priority:** P0  
A customer may submit one worker review per completed booking.

### BR-110 — Rating range
**Priority:** P0  
Ratings shall use a 1-to-5 scale.

### BR-111 — Review ownership
**Priority:** P0  
A customer may edit or remove only their own review within the allowed review window.

### BR-112 — Review moderation
**Priority:** P1  
Admins may hide reviews that violate platform policy while preserving an internal moderation record.

### BR-113 — Average rating
**Priority:** P0  
Worker average rating shall be calculated from published ratings only.

### BR-114 — No rating on cancelled booking
**Priority:** P0  
Cancelled bookings shall not receive ratings.

---

# 14. Complaints and Disputes

### BR-115 — Complaint eligibility
**Priority:** P0  
Customers and workers may submit complaints related to a booking.

### BR-116 — Complaint categories
**Priority:** P0  
Complaint categories may include:
- Safety
- Conduct
- Service quality
- Payment
- Attendance
- Identity concern
- Technical issue
- Other

### BR-117 — Complaint status
**Priority:** P0  
A complaint shall have one of the following statuses:
- Open
- Under review
- Waiting for information
- Resolved
- Closed

### BR-118 — Evidence uploads
**Priority:** P1  
Users may attach supporting files to a complaint.

### BR-119 — Restricted access
**Priority:** P0  
Complaint details shall be visible only to involved users and authorized HR/admin staff.

### BR-120 — Administrative action
**Priority:** P0  
Admins may suspend a worker or customer while a serious complaint is under review.

### BR-121 — Audit trail
**Priority:** P0  
Important complaint actions and status changes shall be logged.

---

# 15. Notifications

### BR-122 — In-app notifications
**Priority:** P0  
The MVP shall support in-app notifications.

### BR-123 — Email notifications
**Priority:** P0  
The MVP may send email notifications for important account, application, and booking events.

### BR-124 — Notification events
**Priority:** P0  
Notifications may be created for:
- Account activation
- Application submission
- Application status change
- Booking request
- Booking acceptance
- Booking rejection
- Booking cancellation
- Upcoming booking
- Worker en route
- Booking completion
- Complaint update

### BR-125 — WhatsApp limitation
**Priority:** P1  
WhatsApp notifications shall only be enabled through an approved provider and shall not be assumed to be free.

### BR-126 — Push notifications
**Priority:** P1  
Browser push notifications may be introduced after PWA support.

### BR-127 — Notification preferences
**Priority:** P1  
Users may control optional notifications but not critical security and account notifications.

---

# 16. HR Operations

### BR-128 — HR application queue
**Priority:** P0  
HR users shall view worker applications in a review queue.

### BR-129 — HR assignment
**Priority:** P1  
Applications may be assigned to a specific HR reviewer.

### BR-130 — Internal notes
**Priority:** P0  
HR notes shall never be visible to applicants, customers, or workers.

### BR-131 — Interview scheduling
**Priority:** P1  
HR may schedule and record worker interviews.

### BR-132 — Approval authority
**Priority:** P0  
HR may approve or reject worker applications unless restricted by admin policy.

### BR-133 — Account creation after approval
**Priority:** P0  
HR shall activate the worker account only after approval.

### BR-134 — Reverification
**Priority:** P1  
HR may place an active worker profile into pending review when documents are replaced, expire, or become disputed.

---

# 17. Administration

### BR-135 — Admin user management
**Priority:** P0  
Admins may view, suspend, reactivate, and deactivate user accounts.

### BR-136 — Admin worker management
**Priority:** P0  
Admins may manage worker visibility and status.

### BR-137 — Admin service management
**Priority:** P0  
Admins may manage service categories and platform configuration.

### BR-138 — Admin booking oversight
**Priority:** P0  
Admins may view bookings for operational support.

### BR-139 — Admin intervention logging
**Priority:** P0  
Manual admin changes to bookings, accounts, payments, or complaints shall be logged.

### BR-140 — Owner access
**Priority:** P1  
Owner accounts may view business analytics without receiving unrestricted access to sensitive identity documents by default.

---

# 18. Data Privacy and Security

### BR-141 — Minimum necessary data
**Priority:** P0  
The platform shall collect only the data needed for application review, booking, communication, safety, and operations.

### BR-142 — Identity document privacy
**Priority:** P0  
Identity document files shall be stored privately and accessed only by authorized HR/admin users.

### BR-143 — Private file access
**Priority:** P0  
Private files shall use authenticated or time-limited access links.

### BR-144 — Public file separation
**Priority:** P0  
Public profile photographs shall be stored separately from private identity and certificate files.

### BR-145 — Sensitive data logging
**Priority:** P0  
Passwords, identity document numbers, and private file URLs shall not be written into general application logs.

### BR-146 — Audit logs
**Priority:** P0  
The system shall log security-sensitive and administrative actions.

### BR-147 — Data deletion
**Priority:** P1  
Account deletion requests may be subject to legal, payment, complaint, and audit retention requirements.

### BR-148 — Address privacy
**Priority:** P0  
Customer service addresses shall be visible only to the assigned worker and authorized staff when operationally necessary.

### BR-149 — Family access
**Priority:** P1  
Family members shall receive access only to the booking or live session to which they are invited.

---

# 19. Content and Localization

### BR-150 — MVP language
**Priority:** P0  
The MVP interface shall be written in English.

### BR-151 — Urdu readiness
**Priority:** P1  
Interface text should be stored in a way that allows Urdu localization later.

### BR-152 — Clear worker terminology
**Priority:** P0  
The English interface shall use understandable terms such as “Worker,” “Professional,” or “Care Professional.”

### BR-153 — Muhafiz branding
**Priority:** P1  
“Muhafiz” may be used as a branded cultural term where context explains that it means a trusted worker or guardian.

### BR-154 — Medical disclaimer
**Priority:** P0  
The platform shall state that it facilitates access to professionals and does not replace emergency or institutional medical care.

---

# 20. Platform and MVP Boundaries

### BR-155 — Web-first product
**Priority:** P0  
The MVP shall be a responsive web application optimized for mobile devices.

### BR-156 — No native app dependency
**Priority:** P0  
Core MVP functionality shall not require a native Android or iOS application.

### BR-157 — PWA readiness
**Priority:** P1  
The frontend should be structured so PWA installation can be added later.

### BR-158 — No forced AI
**Priority:** P0  
Core workflows shall function without AI.

### BR-159 — Optional AI assistance
**Priority:** P2  
AI may later assist with search, summaries, profile writing, or recommendations but shall not make final worker approval decisions.

### BR-160 — Human approval remains final
**Priority:** P0  
Worker approval, suspension, and dispute decisions shall remain human-controlled.

---

# 21. MVP Priority Summary

## P0 — Build First
- Customer registration and login
- Worker application
- Document upload
- HR review and approval
- Worker account activation
- Service categories
- Worker profiles
- Search and filters
- Availability
- Booking workflow
- Booking status
- Offline payment status
- Ratings and reviews
- Complaints
- In-app notifications
- Responsive mobile-first interface
- Role-based dashboards
- Privacy controls
- Audit logging for critical actions

## P1 — Build After Core MVP
- Interview scheduling
- Permanent hiring requests
- Family live-session invitations
- Live location tracking
- Integrated live video
- Browser push notifications
- PWA support
- Certificate expiry
- Advanced sorting
- Profile completeness
- Time-off management

## P2 — Future
- AI recommendations
- AI profile assistance
- AI interview summaries
- Online payment gateway
- Automated refunds
- WhatsApp messaging
- Session recording
- Government verification integrations
- Native mobile applications

---

# 22. Lovable Implementation Guidance

For the first frontend generation, Lovable should create role-aware interfaces for:

1. Public landing page
2. Customer sign-up and login
3. Worker application wizard
4. Customer dashboard
5. Worker directory and filters
6. Worker profile
7. Booking form
8. Booking details and status timeline
9. HR application-review dashboard
10. HR worker review page
11. Worker dashboard
12. Admin dashboard
13. Notifications
14. Complaints
15. Account settings

The frontend should use mock data initially but keep data models consistent with these business rules so Supabase can be connected afterward.

---

# 23. Source Alignment

These rules modernize and preserve the original Mehfooz Ghar concepts of:
- customer and worker registration,
- HR-led worker approval,
- service categories and subcategories,
- worker search and filtering,
- booking appointments,
- permanent worker requests,
- special job requirements,
- ratings,
- location tracking,
- online interviews,
- and live remote supervision.

The implementation has been narrowed for a realistic MVP while keeping the original focus on trust, safety, home healthcare, and employment.

---

# 24. Next Deliverable

**Information Architecture and Complete User Flows**

These should be completed before generating the full production frontend, but the P0 rules in this document are sufficient to begin the first Lovable UI prototype.
