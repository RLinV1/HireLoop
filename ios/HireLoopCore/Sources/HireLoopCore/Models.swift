import Foundation

struct WebViewCode: Decodable { let code: String }

/// Tokens from POST /autofill/session, as the extension keeps them. `expiresAt` is Unix seconds.
public struct Session: Codable, Equatable, Sendable {
    public var accessToken: String
    public var refreshToken: String
    public var expiresAt: Int64
    public var email: String?

    public init(accessToken: String, refreshToken: String, expiresAt: Int64 = 0, email: String? = nil) {
        self.accessToken = accessToken
        self.refreshToken = refreshToken
        self.expiresAt = expiresAt
        self.email = email
    }

    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token", refreshToken = "refresh_token", expiresAt = "expires_at", email
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        accessToken = try c.decode(String.self, forKey: .accessToken)
        refreshToken = try c.decode(String.self, forKey: .refreshToken)
        expiresAt = try c.decodeIfPresent(Int64.self, forKey: .expiresAt) ?? 0
        email = try c.decodeIfPresent(String.self, forKey: .email)
    }
}

/// GET /auth/me. An applicant's id is also their applicant id in every /applicants/{id} route.
public struct Account: Decodable, Equatable, Sendable {
    public var id: String
    public var email: String
    public var fullName: String
    public var accountType: String

    public init(id: String, email: String, fullName: String = "", accountType: String = "") {
        self.id = id
        self.email = email
        self.fullName = fullName
        self.accountType = accountType
    }

    enum CodingKeys: String, CodingKey { case id, email, fullName = "full_name", accountType = "account_type" }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        email = try c.decodeIfPresent(String.self, forKey: .email) ?? ""
        fullName = try c.decodeIfPresent(String.self, forKey: .fullName) ?? ""
        accountType = try c.decodeIfPresent(String.self, forKey: .accountType) ?? ""
    }
}

/// GET /autofill/config: the public check that an address is a HireLoop API.
public struct ServerConfig: Decodable, Equatable, Sendable {
    public var service: String
    public var version: Int
    public var webUrl: String

    enum CodingKeys: String, CodingKey { case service, version, webUrl = "web_url" }

    public init(service: String = "", version: Int = 0, webUrl: String = "") {
        self.service = service
        self.version = version
        self.webUrl = webUrl
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        service = try c.decodeIfPresent(String.self, forKey: .service) ?? ""
        version = try c.decodeIfPresent(Int.self, forKey: .version) ?? 0
        webUrl = try c.decodeIfPresent(String.self, forKey: .webUrl) ?? ""
    }
}

/// One reason a job matches, or doesn't (the Jobs page's match rail).
public struct Highlight: Codable, Equatable, Sendable {
    public var text: String
    public var met: Bool

    public init(text: String, met: Bool = true) {
        self.text = text
        self.met = met
    }

    enum CodingKeys: String, CodingKey { case text, met }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        text = try c.decode(String.self, forKey: .text)
        met = try c.decodeIfPresent(Bool.self, forKey: .met) ?? true
    }
}

/// A job posting as the Jobs page's card has it (the API's JobListing and
/// ScoredJob). Only the fields the app shows; the rest are ignored. It
/// encodes with the same keys, so a saved card (`SavedDeck`) reads back.
public struct JobCard: Codable, Equatable, Identifiable, Sendable {
    public var id: String
    public var title: String
    public var company: String
    public var applyUrl: String = ""
    public var site: String?
    public var source: String?
    public var location: String?
    public var locationLabel: String?
    public var workStyle: String?
    public var experienceLevel: String?
    public var minYearsExperience: Int?
    public var sponsorship: String?
    public var jobType: String?
    public var postedAt: String?
    public var logoUrl: String?
    /// The employer's website ("acme.com"), whose icon the server keeps (GET /company-logos/{domain}).
    public var companyDomain: String?
    public var startTerm: String?
    public var salary: Double?
    public var salaryMin: Double?
    public var salaryMax: Double?
    public var salaryCurrency: String?
    public var salaryPeriod: String?
    public var match: Int?
    public var highlights: [Highlight] = []

    public init(id: String, title: String, company: String) {
        self.id = id
        self.title = title
        self.company = company
    }

    /// "San Francisco, CA", else the raw location.
    public var place: String? { locationLabel ?? location }

    enum CodingKeys: String, CodingKey {
        case id, title, company, site, source, location, salary, match, highlights, sponsorship
        case applyUrl = "apply_url", locationLabel = "location_label", workStyle = "work_style"
        case minYearsExperience = "min_years_experience"
        case experienceLevel = "experience_level", jobType = "job_type", postedAt = "posted_at"
        case logoUrl = "logo_url", companyDomain = "company_domain", startTerm = "start_term", salaryMin = "salary_min", salaryMax = "salary_max"
        case salaryCurrency = "salary_currency", salaryPeriod = "salary_period"
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        title = try c.decodeIfPresent(String.self, forKey: .title) ?? ""
        company = try c.decodeIfPresent(String.self, forKey: .company) ?? ""
        applyUrl = try c.decodeIfPresent(String.self, forKey: .applyUrl) ?? ""
        site = try c.decodeIfPresent(String.self, forKey: .site)
        source = try c.decodeIfPresent(String.self, forKey: .source)
        location = try c.decodeIfPresent(String.self, forKey: .location)
        locationLabel = try c.decodeIfPresent(String.self, forKey: .locationLabel)
        workStyle = try c.decodeIfPresent(String.self, forKey: .workStyle)
        experienceLevel = try c.decodeIfPresent(String.self, forKey: .experienceLevel)
        minYearsExperience = try c.decodeIfPresent(Int.self, forKey: .minYearsExperience)
        sponsorship = try c.decodeIfPresent(String.self, forKey: .sponsorship)
        jobType = try c.decodeIfPresent(String.self, forKey: .jobType)
        postedAt = try c.decodeIfPresent(String.self, forKey: .postedAt)
        logoUrl = try c.decodeIfPresent(String.self, forKey: .logoUrl)
        companyDomain = try c.decodeIfPresent(String.self, forKey: .companyDomain)
        startTerm = try c.decodeIfPresent(String.self, forKey: .startTerm)
        salary = try c.decodeIfPresent(Double.self, forKey: .salary)
        salaryMin = try c.decodeIfPresent(Double.self, forKey: .salaryMin)
        salaryMax = try c.decodeIfPresent(Double.self, forKey: .salaryMax)
        salaryCurrency = try c.decodeIfPresent(String.self, forKey: .salaryCurrency)
        salaryPeriod = try c.decodeIfPresent(String.self, forKey: .salaryPeriod)
        // A score the server sends as 87.0 still reads as 87.
        if let m = try? c.decodeIfPresent(Int.self, forKey: .match) {
            match = m
        } else if let m = try? c.decodeIfPresent(Double.self, forKey: .match) {
            match = Int(m.rounded())
        }
        highlights = (try? c.decodeIfPresent([Highlight].self, forKey: .highlights)) ?? []
    }
}

/// One row of GET /applicants/{id}/applications.
public struct Application: Decodable, Equatable, Sendable {
    public var job: JobCard
    public var stage: String
    public var addedAt: String
    public var appliedAt: String?
    public var open: Bool

    public init(job: JobCard, stage: String, addedAt: String = "", appliedAt: String? = nil, open: Bool = true) {
        self.job = job
        self.stage = stage
        self.addedAt = addedAt
        self.appliedAt = appliedAt
        self.open = open
    }

    enum CodingKeys: String, CodingKey { case job, stage, open, addedAt = "added_at", appliedAt = "applied_at" }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        job = try c.decode(JobCard.self, forKey: .job)
        stage = try c.decode(String.self, forKey: .stage)
        addedAt = try c.decodeIfPresent(String.self, forKey: .addedAt) ?? ""
        appliedAt = try c.decodeIfPresent(String.self, forKey: .appliedAt)
        open = try c.decodeIfPresent(Bool.self, forKey: .open) ?? true
    }
}

public struct StageRow: Decodable, Equatable, Sendable {
    public var stage: String
    public var appliedAt: String?

    public init(stage: String, appliedAt: String? = nil) {
        self.stage = stage
        self.appliedAt = appliedAt
    }

    enum CodingKeys: String, CodingKey { case stage, appliedAt = "applied_at" }
}

/// Where one job's application stands after a write.
public struct ApplicationStage: Decodable, Equatable, Sendable {
    public var jobId: String
    public var stage: String

    public init(jobId: String, stage: String) {
        self.jobId = jobId
        self.stage = stage
    }

    enum CodingKeys: String, CodingKey { case jobId = "job_id", stage }
}

/// The API's stages (backend app/models/dto.py, application_stage).
public enum Stages {
    public static let saved = "saved"
    public static let inProgress = "in_progress"
    public static let queued = "queued"
    public static let needsYou = "needs_you"
    public static let skipped = "skipped"
    public static let applied = "applied"
    public static let interviewing = "interviewing"
    public static let offer = "offer"
    public static let rejected = "rejected"

    /// The stages that mean the applicant applied (the API's APPLIED_STAGES).
    public static let appliedStages: Set<String> = [applied, interviewing, offer, rejected]
}

/// GET /jobs/locations: one place the Jobs page's Location filter offers.
public struct LocationOption: Decodable, Equatable, Sendable {
    public var code: String
    public var label: String
    public var jobs: Int = 0

    public init(code: String, label: String, jobs: Int = 0) {
        self.code = code
        self.label = label
        self.jobs = jobs
    }

    enum CodingKeys: String, CodingKey { case code, label, jobs }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        code = try c.decode(String.self, forKey: .code)
        label = try c.decodeIfPresent(String.self, forKey: .label) ?? code
        jobs = (try? c.decodeIfPresent(Int.self, forKey: .jobs)) ?? 0
    }
}

/// One job_roles role, as GET /jobs/facets' `role` lists it.
public struct RoleOption: Decodable, Equatable, Sendable {
    public var value: String
    public var label: String
    public var jobs: Int = 0

    public init(value: String, label: String, jobs: Int = 0) {
        self.value = value
        self.label = label
        self.jobs = jobs
    }

    enum CodingKeys: String, CodingKey { case value, label, jobs }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        value = try c.decode(String.self, forKey: .value)
        label = try c.decodeIfPresent(String.self, forKey: .label) ?? value
        jobs = (try? c.decodeIfPresent(Int.self, forKey: .jobs)) ?? 0
    }
}

/// One filter option and how many jobs hold it, as GET /jobs/facets lists start_term.
public struct FacetCount: Decodable, Equatable, Sendable {
    public var value: String
    public var jobs: Int = 0

    public init(value: String, jobs: Int = 0) {
        self.value = value
        self.jobs = jobs
    }

    enum CodingKeys: String, CodingKey { case value, jobs }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        value = try c.decode(String.self, forKey: .value)
        jobs = (try? c.decodeIfPresent(Int.self, forKey: .jobs)) ?? 0
    }
}

/// The part of GET /jobs/facets the app reads: Role and Start Date.
public struct Facets: Decodable, Equatable, Sendable {
    public var role: [RoleOption] = []
    public var startTerm: [FacetCount] = []

    public init(role: [RoleOption] = [], startTerm: [FacetCount] = []) {
        self.role = role
        self.startTerm = startTerm
    }

    enum CodingKeys: String, CodingKey {
        case role
        case startTerm = "start_term"
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        role = try c.decodeIfPresent([RoleOption].self, forKey: .role) ?? []
        startTerm = try c.decodeIfPresent([FacetCount].self, forKey: .startTerm) ?? []
    }
}

/// GET/PUT /applicants/{id}/auto-apply/settings: how Auto Apply finishes a
/// queued job (the website's Settings > Auto Apply), with the server's defaults.
public struct AutoApplySettings: Decodable, Equatable, Sendable {
    public var submitForMe: Bool
    public var submitWithoutReview: Bool
    public var createAccountForMe: Bool

    public init(submitForMe: Bool = true, submitWithoutReview: Bool = false, createAccountForMe: Bool = true) {
        self.submitForMe = submitForMe
        self.submitWithoutReview = submitWithoutReview
        self.createAccountForMe = createAccountForMe
    }

    public subscript(_ item: AutoApplySwitch) -> Bool {
        get {
            switch item {
            case .submitForMe: submitForMe
            case .submitWithoutReview: submitWithoutReview
            case .createAccounts: createAccountForMe
            }
        }
        set {
            switch item {
            case .submitForMe: submitForMe = newValue
            case .submitWithoutReview: submitWithoutReview = newValue
            case .createAccounts: createAccountForMe = newValue
            }
        }
    }

    enum CodingKeys: String, CodingKey {
        case submitForMe = "submit_for_me", submitWithoutReview = "submit_without_review", createAccountForMe = "create_account_for_me"
    }

    /// A key the server leaves out takes its default (as Android's and the
    /// website's), so an older or newer server's answer still reads.
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let defaults = AutoApplySettings()
        submitForMe = try c.decodeIfPresent(Bool.self, forKey: .submitForMe) ?? defaults.submitForMe
        submitWithoutReview = try c.decodeIfPresent(Bool.self, forKey: .submitWithoutReview) ?? defaults.submitWithoutReview
        createAccountForMe = try c.decodeIfPresent(Bool.self, forKey: .createAccountForMe) ?? defaults.createAccountForMe
    }
}

public enum AutoApplySwitch: String, CaseIterable, Identifiable, Sendable {
    case submitForMe = "submit_for_me"
    case submitWithoutReview = "submit_without_review"
    case createAccounts = "create_account_for_me"

    public var id: String { rawValue.replacingOccurrences(of: "_", with: "-") }

    public var title: String {
        switch self {
        case .submitForMe: "Submit for Me"
        case .submitWithoutReview: "Submit Without Review"
        case .createAccounts: "Create Accounts for Me"
        }
    }

    public var line: String {
        switch self {
        case .submitForMe:
            "Press Submit on a queued job's form once every field it needs is filled. Forms with a CAPTCHA, an account to make, an answer HireLoop AI wrote or more than one step wait for you."
        case .submitWithoutReview:
            "Send queued jobs without you reading them first, while Submit for Me is on. That includes answers HireLoop AI wrote. You can't take an application back once it is sent. CAPTCHAs, a code the application asks for and questions HireLoop has no answer for still wait for you."
        case .createAccounts:
            "Press Create Account on job sites, and Sign In in Auto Apply's tabs, with the account saved in your Password Manager. CAPTCHAs are left to you. Emailed codes are filled and verified only with Fill Verification Codes From Gmail on."
        }
    }
}

