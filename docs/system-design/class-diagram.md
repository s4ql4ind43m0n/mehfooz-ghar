# class diagram — domain / service layer

This models the **domain and service objects** the Next.js app and Edge
Functions reason about — request/response shapes, validation, and
orchestration — not a mirror of `database-schema.md`. A "class" here is a
conceptual TypeScript module boundary (a service class or a typed
domain/DTO shape), consistent with the RLS-vs-Edge-Function split in
`docs/architecture/system-architecture.md` §4: services either wrap a
direct RLS-scoped PostgREST call or wrap an Edge Function invocation —
either way, UI components call the service layer, never Postgres/Edge
directly, so business rules have one home.

```mermaid
classDiagram
    class Profile {
        <<abstract domain>>
        +string id
        +UserRole role
        +string fullName
        +string phone
        +string cityId
        +boolean isActive
    }

    class ClientProfile {
        +listMyAppointments() Appointment[]
        +listMyPermanentRequests() PermanentStaffRequest[]
        +listMyInterviews() Interview[]
    }

    class WorkerProfile {
        +string workerId
        +number rate
        +RateUnit rateUnit
        +WorkerProfileStatus status
        +number ratingAvg
        +listMySubcategories() Subcategory[]
        +listMyAppointments() Appointment[]
        +updateAvailability(windows) void
    }

    class AdminProfile {
        +listApplicationQueue(filter) WorkerApplication[]
        +listAppointmentQueue(filter) Appointment[]
        +listLedger(filter) CommissionLedgerEntry[]
    }

    Profile <|-- ClientProfile
    Profile <|-- WorkerProfile
    Profile <|-- AdminProfile

    class WorkerApplication {
        +string id
        +ApplicationStatus status
        +ServiceFamily desiredServiceFamily
        +string[] desiredSubcategoryIds
        +submit(payload) WorkerApplication
        +attachDocuments(files) ApplicationDocument[]
    }

    class ApplicationDocument {
        +string id
        +DocType docType
        +string storagePath
    }

    class VerificationRecord {
        +string id
        +VerificationMethod method
        +VerificationResult result
        +string credentialId
        +string verifiedBy
        +string note
    }

    class WorkerPublicCredential {
        <<read DTO, public view>>
        +string workerId
        +string credentialId
        +string credentialName
        +string issuingBody
        +string verifiedOn
    }

    WorkerApplication "1" o-- "many" ApplicationDocument
    WorkerApplication "1" o-- "many" VerificationRecord

    class Appointment {
        +string id
        +string clientId
        +string workerId
        +AppointmentStatus status
        +DateRange requestedWindow
        +DateRange acceptedSlot
        +number priceAgreed
        +canTransitionTo(next) boolean
    }

    class ShiftEvent {
        +ShiftEventType type
        +GeoPoint location
        +DateTime recordedAt
    }

    Appointment "1" o-- "many" ShiftEvent

    class PermanentStaffRequest {
        +string id
        +PermanentRequestStatus status
        +SalaryRange salaryRange
        +proposeCandidate(workerId) void
    }

    class PermanentStaffCandidate {
        +string workerId
        +ClientDecision decision
    }

    PermanentStaffRequest "1" o-- "many" PermanentStaffCandidate

    class SpecialJobApplication {
        +string id
        +SpecialJobStatus status
        +string matchedWorkerId
    }

    class Interview {
        +string id
        +InterviewContext context
        +InterviewStatus status
        +string dailyRoomUrl
        +string meetingUrlFallback
        +boolean recordingRequested
    }

    class Review {
        +string id
        +string appointmentId
        +number rating
        +string reviewText
        +ModerationStatus moderationStatus
    }

    class Payment {
        +string id
        +number amount
        +PaymentMethod method
        +PaymentStatus status
    }

    class CommissionLedgerEntry {
        +number grossAmount
        +number commissionAmount
        +number netToWorker
    }

    class Notification {
        +string recipientId
        +string type
        +NotificationChannel[] channels
        +DateTime readAt
    }

    class ConsentRecord {
        +ConsentScope scope
        +string referenceType
        +string referenceId
        +DateTime grantedAt
        +DateTime revokedAt
    }

    %% ===== service layer =====

    class VerificationService {
        <<service>>
        +recordVerification(applicationId, method, result, note, credentialId?) VerificationRecord
        +hasRequiredChecks(applicationId) boolean
        -requiredChecksFor(serviceFamily) VerificationMethod[]
    }

    class ApplicationService {
        <<service>>
        +submitApplication(payload) WorkerApplication
        +issueUploadUrls(applicationId, docTypes) SignedUrl[]
        +approve(applicationId) WorkerProfile
        +reject(applicationId, reason) void
    }

    class BookingService {
        <<service>>
        +createAppointment(clientId, workerId, details) Appointment
        +accept(appointmentId, workerId, slot) Appointment
        +reject(appointmentId, workerId, reason) Appointment
        +cancel(appointmentId, actorId, reason) Appointment
        +recordShiftEvent(appointmentId, type, geo) ShiftEvent
        +complete(appointmentId) Appointment
        -assertNoDoubleBooking(workerId, slot) void
    }

    class PermanentPlacementService {
        <<service>>
        +createRequest(clientId, payload) PermanentStaffRequest
        +proposeCandidates(requestId, workerIds) PermanentStaffCandidate[]
        +recordClientDecision(candidateId, decision) void
        +place(requestId, workerId) PermanentStaffRequest
    }

    class SpecialJobService {
        <<service>>
        +createRequest(clientId, payload) SpecialJobApplication
        +triage(requestId, status, notes) SpecialJobApplication
        +match(requestId, workerId) SpecialJobApplication
    }

    class InterviewService {
        <<service>>
        +requestInterview(clientId, workerId, context) Interview
        +acceptSlot(interviewId, workerId, slot) Interview
        +createDailyRoom(interviewId) Interview
        +issueMeetingToken(interviewId, participantId) MeetingToken
        +requestRecordingConsent(interviewId, participantId) void
        +markCompleted(interviewId) Interview
    }

    class RatingService {
        <<service>>
        +submitReview(appointmentId, clientId, rating, text) Review
        +flagReview(reviewId, workerId, reason) void
        +moderate(reviewId, adminId, status) Review
        -recomputeAggregate(workerId) void
    }

    class PaymentLedgerService {
        <<service>>
        +recordPayment(scopeId, amount, method, markedBy) Payment
        +confirmPayment(paymentId, clientId) Payment
        +disputePayment(paymentId, actorId, reason) Payment
        +postCommission(paymentId) CommissionLedgerEntry
        -currentRateFor(serviceFamily, rateType) CommissionRate
    }

    class NotificationService {
        <<service>>
        +notify(recipientId, type, payload, channels) Notification
        +markRead(notificationId, actorId) void
        -resolveChannelsFor(type, recipient) NotificationChannel[]
    }

    class ConsentService {
        <<service>>
        +grant(subjectId, scope, referenceType, referenceId) ConsentRecord
        +revoke(consentId, subjectId) ConsentRecord
        +hasAllPartyConsent(referenceType, referenceId, subjectIds) boolean
    }

    class AdminService {
        <<service>>
        +suspendWorker(workerId, adminId, reason) void
        +terminateWorker(workerId, adminId, reason) void
        +createCategory(payload) Category
        +auditAction(actorId, action, targetType, targetId, reason) void
    }

    class SearchDirectoryService {
        <<service, read-only>>
        +searchWorkers(filters) WorkerProfile[]
        +getWorkerProfile(workerId) WorkerProfile
        +listWorkerCredentials(workerId) WorkerPublicCredential[]
    }

    ApplicationService --> VerificationService : checks
    ApplicationService --> WorkerApplication : mutates
    ApplicationService --> WorkerProfile : creates on approve
    ApplicationService --> NotificationService : triggers
    ApplicationService --> AdminService : audits via

    BookingService --> Appointment : mutates
    BookingService --> ShiftEvent : appends
    BookingService --> NotificationService : triggers
    BookingService --> RatingService : unlocks on complete

    PermanentPlacementService --> PermanentStaffRequest : mutates
    PermanentPlacementService --> InterviewService : may schedule
    PermanentPlacementService --> NotificationService : triggers

    SpecialJobService --> SpecialJobApplication : mutates
    SpecialJobService --> NotificationService : triggers

    InterviewService --> Interview : mutates
    InterviewService --> ConsentService : gates recording via
    InterviewService --> NotificationService : triggers

    RatingService --> Review : mutates
    RatingService --> WorkerProfile : recomputes aggregate on

    PaymentLedgerService --> Payment : mutates
    PaymentLedgerService --> CommissionLedgerEntry : appends
    PaymentLedgerService --> NotificationService : triggers

    AdminService --> WorkerProfile : suspends/terminates
    AdminService --> Notification : audit-only, no PII payload

    SearchDirectoryService --> WorkerProfile : reads (public view)
    SearchDirectoryService --> WorkerPublicCredential : reads (worker_public_credentials view)
    VerificationService --> WorkerPublicCredential : catalog-links surface as
```

## notes on the diagram

- **`Profile` inheritance is conceptual, not polymorphic storage.**
  `ClientProfile`/`WorkerProfile`/`AdminProfile` are role-shaped facades
  over the same `profiles` row plus role-specific joined data
  (`worker_profiles` for `WorkerProfile`) — there is one physical table
  family (`database-schema.md` §1/§4), and the class hierarchy exists so
  UI code can depend on a narrow, role-appropriate interface instead of a
  God object with every field.
- **Services map 1:1 onto the RLS-vs-Edge-Function line**
  (`system-architecture.md` §4). Methods that are plain RLS-scoped CRUD
  (`ClientProfile.listMyAppointments`, `WorkerProfile.updateAvailability`,
  `SearchDirectoryService.searchWorkers`) compile down to a direct
  PostgREST call from the browser. Methods that touch a secret, cross a
  principal boundary, or enforce a multi-step invariant
  (`ApplicationService.approve`, `InterviewService.createDailyRoom`,
  `PaymentLedgerService.postCommission`, `AdminService.suspendWorker`) are
  Edge Function calls. See `interface-design.md` for the exact split.
- **`BookingService.assertNoDoubleBooking`** is the one business rule
  called out by name in the brief: before accepting an appointment, the
  worker's `accepted_start`/`accepted_end` window for the day must not
  overlap another `accepted`/`in_progress` appointment for the same
  worker. This is enforced twice — as a Postgres exclusion constraint
  (belt) and as a pre-check in the service so the UI can show a friendly
  error instead of a raw constraint violation (suspenders). See
  `business-layer-design.md` §1.
- **`WorkerPublicCredential` is a read-only projection, not a stored
  entity.** It maps 1:1 onto the `worker_public_credentials` view
  (`database-schema.md` §4.2b), read by `SearchDirectoryService` as a plain
  RLS/anon PostgREST select for the APP-12 profile page. It carries only the
  worker-facing trust claim (credential name, issuing body, date verified);
  the sensitive `VerificationRecord` fields (`note`, `verifiedBy`,
  `credentialId` aside) never cross into it. `VerificationService.recordVerification`
  is the write side — an admin credential check with a `credentialId` is what
  later surfaces here.
- **`NotificationService` and `ConsentService` are cross-cutting**,
  injected into every other service that needs them rather than each
  service reimplementing "who do I tell" or "do I have consent" logic —
  this mirrors the single-choke-point design of the `notify` Edge
  Function in `supabase-plan.md` §4.
