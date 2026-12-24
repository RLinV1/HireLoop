package io.github.rlinv1.hireloop.core

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.IOException

enum class Swipe { RIGHT, LEFT }

/** What the deck needs from the server; [HireLoopApi] behind it in the app, a fake in tests. */
interface DeckSource {
    suspend fun matches(): List<JobCard>
    suspend fun queue(jobId: String): ApplicationStage
    suspend fun dequeue(jobId: String)
    suspend fun pass(jobId: String): ApplicationStage
    suspend fun unpass(jobId: String)
}

/** [postedWithin] and [filters] are read at each refill, so a new choice applies from the next [SwipeDeck.restart]. */
fun HireLoopApi.deckSource(
    applicantId: String,
    size: Int = 20,
    postedWithin: () -> Int? = { null },
    filters: () -> DeckFilters = { DeckFilters() },
) = object : DeckSource {
    override suspend fun matches() = this@deckSource.matches(applicantId, size, postedWithin(), filters())
    override suspend fun queue(jobId: String) = this@deckSource.queue(applicantId, jobId)
    override suspend fun dequeue(jobId: String) = this@deckSource.dequeue(applicantId, jobId)
    override suspend fun pass(jobId: String) = this@deckSource.pass(applicantId, jobId)
    override suspend fun unpass(jobId: String) = this@deckSource.unpass(applicantId, jobId)
}

data class DeckState(
    /** Top card first. */
    val cards: List<JobCard> = emptyList(),
    val loading: Boolean = false,
    /** The server has no more matches (until the next refresh). */
    val exhausted: Boolean = false,
    /** A sentence for the user, cleared by [SwipeDeck.clearMessage]. */
    val message: String? = null,
    /** The last swipe the server took, if it can be taken back. */
    val undo: Pair<JobCard, Swipe>? = null,
    /** Right swipes the server queued this session. */
    val queuedCount: Int = 0,
    /**
     * Counts the cards put back on top (a failed swipe, an Undo). The screen
     * keys the top card on it, so a card that comes back is drawn afresh in
     * the middle, never where it flew out to.
     */
    val returns: Int = 0,
)

/**
 * The swipe screen's state: a deck of the applicant's best matches. A right
 * swipe queues the job for auto apply (the extension fills it later, and
 * submits the forms it fills completely, with Submit for me on); a left swipe skips it. The card leaves the deck at
 * once; when the server refuses or can't be reached, it comes back on top
 * with the reason. The last swipe can be undone.
 */
class SwipeDeck(private val source: DeckSource, private val refillBelow: Int = 3) {
    private val _state = MutableStateFlow(DeckState())
    val state: StateFlow<DeckState> = _state.asStateFlow()

    /** Every job shown this session: a refill never deals one twice. */
    private val seen = mutableSetOf<String>()
    private val lock = Mutex()
    /**
     * One server write at a time, in the order the swipes were made: a fast
     * second swipe waits for the first, and Undo waits for every swipe
     * before it, so it always takes back the last one. (kotlinx's Mutex
     * serves waiters first come, first served.)
     */
    private val writes = Mutex()
    /**
     * The last change the server took that Undo can take back, kept under
     * [writes] so it follows the writes' order. A swipe that changes
     * nothing (it failed, or the job was already queued or skipped) leaves
     * it as it was, so Undo still offers the change before.
     */
    private var lastChange: Pair<JobCard, Swipe>? = null

    suspend fun load() = refill(force = true)

    /**
     * Deals a new deck, as after a new Date Posted choice: the cards shown
     * and not swiped go, and may come back if they still match.
     */
    suspend fun restart() {
        // The swipes still on their way to the server land first: a job swiped a moment ago is
        // still a match there until its write does, and a card that a failed write puts back
        // would sit beside the same card dealt again.
        writes.withLock {
            lock.withLock {
                seen.clear()
                _state.update { it.copy(cards = emptyList(), exhausted = false) }
            }
        }
        refill(force = true)
    }

    suspend fun swipe(direction: Swipe) {
        // The card leaves at once, before any wait, so the next swipe takes the next card.
        val card = _state.value.cards.firstOrNull() ?: return
        _state.update { it.copy(cards = it.cards.drop(1), undo = null) }
        writes.withLock { send(card, direction) }
        if (_state.value.cards.size < refillBelow) refill(force = false)
    }

    private suspend fun send(card: JobCard, direction: Swipe) {
        try {
            val stage = when (direction) {
                Swipe.RIGHT -> source.queue(card.id)
                Swipe.LEFT -> source.pass(card.id)
            }.stage
            val changed = (direction == Swipe.RIGHT && stage == Stages.QUEUED) ||
                (direction == Swipe.LEFT && stage == Stages.SKIPPED)
            if (changed) lastChange = card to direction
            _state.update {
                it.copy(
                    undo = lastChange,
                    queuedCount = it.queuedCount + if (direction == Swipe.RIGHT && changed) 1 else 0,
                    message = if (changed) null else alreadyMessage(card, stage),
                )
            }
        } catch (e: ApiException) {
            if (e.status == 404) {
                // The job closed, or auto apply can't fill it: nothing to retry.
                _state.update { it.copy(message = e.message, undo = lastChange) }
            } else {
                putBack(card, e.message)
            }
        } catch (e: IOException) {
            putBack(card, UNREACHABLE)
        }
    }

    /** Takes back the last swipe: the job leaves the queue (or stops being skipped) and returns on top. */
    suspend fun undo() = writes.withLock {
        val (card, direction) = lastChange ?: return@withLock
        try {
            when (direction) {
                Swipe.RIGHT -> source.dequeue(card.id)
                Swipe.LEFT -> source.unpass(card.id)
            }
            lastChange = null
            _state.update {
                it.copy(
                    cards = listOf(card) + it.cards,
                    returns = it.returns + 1,
                    undo = null,
                    queuedCount = it.queuedCount - if (direction == Swipe.RIGHT) 1 else 0,
                )
            }
        } catch (e: ApiException) {
            // A 409: the extension already started this job, so it stays.
            lastChange = null
            _state.update { it.copy(undo = null, message = e.message) }
        } catch (e: IOException) {
            // The server wasn't reached, so nothing changed: Undo stays, to try again.
            _state.update { it.copy(message = UNREACHABLE) }
        }
    }

    fun clearMessage() = _state.update { it.copy(message = null) }

    private companion object {
        const val UNREACHABLE = Unreachable.MESSAGE
    }

    private fun putBack(card: JobCard, why: String?) =
        _state.update { it.copy(cards = listOf(card) + it.cards, returns = it.returns + 1, message = why, undo = lastChange) }

    private fun alreadyMessage(card: JobCard, stage: String) = when (stage) {
        Stages.QUEUED, Stages.NEEDS_YOU -> "${card.title} at ${card.company} is already in your queue."
        Stages.IN_PROGRESS -> "You started applying to ${card.title} at ${card.company}."
        Stages.SKIPPED -> "You skipped ${card.title} at ${card.company} before."
        else -> "You already applied to ${card.title} at ${card.company}."
    }

    private suspend fun refill(force: Boolean) = lock.withLock {
        if (!force && _state.value.exhausted) return
        _state.update { it.copy(loading = true, exhausted = false) }
        try {
            val fresh = source.matches().filter { seen.add(it.id) }
            _state.update {
                it.copy(cards = it.cards + fresh, loading = false, exhausted = fresh.isEmpty())
            }
        } catch (e: ApiException) {
            val why = if (e.status == 404) {
                "Add your experience in HireLoop first. Your matches are scored against it."
            } else {
                e.message
            }
            _state.update { it.copy(loading = false, message = why) }
        } catch (e: IOException) {
            // The empty deck's Check again button tries again (there is no pull to refresh).
            _state.update { it.copy(loading = false, message = UNREACHABLE) }
        }
    }
}
