package io.github.rlinv1.hireloop.core

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** Tokens from POST /autofill/session, as the extension keeps them. `expiresAt` is Unix seconds. */
@Serializable
data class Session(
    @SerialName("access_token") val accessToken: String,
    @SerialName("refresh_token") val refreshToken: String,
    @SerialName("expires_at") val expiresAt: Long = 0,
    val email: String? = null,
)

@Serializable
data class WebViewCode(val code: String)

/** GET /auth/me. An applicant's id is also their applicant id in every /applicants/{id} route. */
@Serializable
data class Account(
    val id: String,
    val email: String,
    @SerialName("full_name") val fullName: String = "",
    @SerialName("account_type") val accountType: String = "",
)

/** GET /autofill/config: the public check that an address is a HireLoop API. */
@Serializable
data class ServerConfig(
    val service: String = "",
    val version: Int = 0,
    @SerialName("web_url") val webUrl: String = "",
)

/** One reason a job matches, or doesn't (the Jobs page's match rail). */
@Serializable
data class Highlight(
    val text: String,
    val met: Boolean = true,
)

/**
 * A job posting as the Jobs page's card has it (the API's JobListing and
 * ScoredJob). Only the fields the app shows; the rest are ignored.
 */
@Serializable
data class JobCard(
    val id: String,
    val title: String,
    val company: String,
    @SerialName("apply_url") val applyUrl: String = "",
    val site: String? = null,
    val source: String? = null,
    val location: String? = null,
    @SerialName("location_label") val locationLabel: String? = null,
    @SerialName("work_style") val workStyle: String? = null,
    @SerialName("experience_level") val experienceLevel: String? = null,
    @SerialName("min_years_experience") val minYearsExperience: Int? = null,
    val sponsorship: String? = null,
    @SerialName("job_type") val jobType: String? = null,
    @SerialName("posted_at") val postedAt: String? = null,
    @SerialName("logo_url") val logoUrl: String? = null,
    /** The employer's website ("acme.com"), whose icon the server keeps (GET /company-logos/{domain}). */
    @SerialName("company_domain") val companyDomain: String? = null,
    @SerialName("start_term") val startTerm: String? = null,
    val salary: Double? = null,
    @SerialName("salary_min") val salaryMin: Double? = null,
    @SerialName("salary_max") val salaryMax: Double? = null,
    @SerialName("salary_currency") val salaryCurrency: String? = null,
    @SerialName("salary_period") val salaryPeriod: String? = null,
    val match: Int? = null,
    val highlights: List<Highlight> = emptyList(),
) {
    /** "San Francisco, CA", else the raw location. */
    val place: String? get() = locationLabel ?: location
}

/** One row of GET /applicants/{id}/applications. */
@Serializable
data class Application(
    val job: JobCard,
    val stage: String,
    @SerialName("added_at") val addedAt: String,
    @SerialName("applied_at") val appliedAt: String? = null,
    val open: Boolean = true,
)

@Serializable
data class StageRow(
    val stage: String,
    @SerialName("applied_at") val appliedAt: String? = null,
)

/** Where one job's application stands after a write. */
@Serializable
data class ApplicationStage(
    @SerialName("job_id") val jobId: String,
    val stage: String,
)

/** The API's stages (backend app/models/dto.py, application_stage). */
object Stages {
    const val SAVED = "saved"
    const val IN_PROGRESS = "in_progress"
    const val QUEUED = "queued"
    const val NEEDS_YOU = "needs_you"
    const val SKIPPED = "skipped"
    const val APPLIED = "applied"
    const val INTERVIEWING = "interviewing"
    const val OFFER = "offer"
    const val REJECTED = "rejected"

    /** The stages that mean the applicant applied (the API's APPLIED_STAGES). */
    val APPLIED_STAGES = setOf(APPLIED, INTERVIEWING, OFFER, REJECTED)
}

/** GET /jobs/locations: one place the Jobs page's Location filter offers. */
@Serializable
data class LocationOption(
    val code: String,
    val label: String,
    val jobs: Int = 0,
)

/** One job_roles role, as GET /jobs/facets' `role` lists it. */
@Serializable
data class RoleOption(
    val value: String,
    val label: String,
    val jobs: Int = 0,
)

/** One filter option and how many jobs hold it, as GET /jobs/facets lists start_term. */
@Serializable
data class FacetCount(
    val value: String,
    val jobs: Int = 0,
)

/** The part of GET /jobs/facets the app reads: Role and Start Date. */
@Serializable
data class Facets(
    val role: List<RoleOption> = emptyList(),
    @SerialName("start_term") val startTerm: List<FacetCount> = emptyList(),
)

/**
 * GET/PUT /applicants/{id}/auto-apply/settings: how Auto Apply finishes a
 * queued job (the website's Settings > Auto Apply), with the server's defaults.
 */
@Serializable
data class AutoApplySettings(
    val enabled: Boolean = false,
    @SerialName("submit_for_me") val submitForMe: Boolean = true,
) {
    fun isOn(switch: AutoApplySwitch): Boolean = when (switch) {
        AutoApplySwitch.ENABLED -> enabled
        AutoApplySwitch.SUBMIT_FOR_ME -> submitForMe
    }

    fun with(switch: AutoApplySwitch, on: Boolean): AutoApplySettings = when (switch) {
        AutoApplySwitch.ENABLED -> copy(enabled = on)
        AutoApplySwitch.SUBMIT_FOR_ME -> copy(submitForMe = on)
    }
}

enum class AutoApplySwitch(val key: String, val title: String, val line: String) {
    ENABLED(
        "enabled",
        "Auto Apply",
        "HireLoop does each queued job for you: it creates the account, signs in, fills every step and answers written questions. CAPTCHAs and questions it can't answer wait for you.",
    ),
    SUBMIT_FOR_ME(
        "submit_for_me",
        "Submit for Me",
        "Auto Apply also presses Submit, without you reading the application first. Turn this off to press Submit yourself. You can't take an application back once it is sent.",
    ),
}

object AutoApplyPermission {
    const val TITLE = "Turn On Auto Apply?"
    const val ABOUT = "HireLoop opens each job you queue in Chrome on your computer, fills the form from your profile and resume, and submits it."
    val allows = listOf(
        "Create accounts on job sites, with your email and a password kept in your Password Manager",
        "Sign in to those accounts",
        "Agree to a site's terms, privacy policy and application messages",
        "Write answers with HireLoop AI when you have none saved",
        "Submit applications without you reading them first",
    )
    const val AFTER = "You can't take an application back once it is sent. A CAPTCHA or a question HireLoop can't answer waits for you, and you get a notification on the website. For sites that email you a code, also turn on Fill Verification Codes From Gmail in the website's Settings > Notifications. To press Submit yourself, turn off Submit for Me."
}
