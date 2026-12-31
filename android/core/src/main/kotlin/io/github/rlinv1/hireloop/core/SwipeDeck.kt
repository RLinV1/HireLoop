package io.github.rlinv1.hireloop.core

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.IOException
import kotlinx.serialization.Serializable
import java.util.concurrent.atomic.AtomicLong

@Serializable
enum class Swipe { RIGHT, LEFT }

/** What the deck needs from the server; [HireLoopApi] behind it in the app, a fake in tests. */
interface DeckSource {
    suspend fun matches(): List<JobCard>
    suspend fun stage(jobId: String): String?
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
    override suspend fun stage(jobId: String) = this@deckSource.stage(applicantId, jobId)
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
    /**
     * Why the last load of matches failed, until one works: the empty deck
     * says it after [message]'s snackbar has gone.
     */
    val loadError: String? = null,
    /** Swipes made and not yet written; their landing refills the deck. */
    val writing: Int = 0,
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
) {
    /**
     * Nothing to swipe and nothing coming: what the app checks when it comes
     * back to the front, to look for new matches.
     */
    val needsReload: Boolean get() = cards.isEmpty() && !loading && writing == 0
}

/**
 * The swipe screen's state: a deck of the applicant's best matches. A right
 * swipe queues the job for auto apply (the extension fills it later, and
 * submits the forms it fills completely, with Submit for me on); a left swipe skips it. The card leaves the deck at
 * once; when the server refuses or can't be reached, it comes back on top
 * with the reason. The last swipe can be undone.
 *
 * With [saved], the swipes still on their way and the last Undo are kept on
 * the phone as they change: the first [load] after the app was killed sends
 * the unsent swipes again, in order, before it deals, and offers that Undo.
 */
class SwipeDeck(
    private val source: DeckSource,
    private val refillBelow: Int = 3,
    private val saved: SavedSwipes? = null,
) {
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
    /**
     * Swipes made, and swipes whose write has ended (taken, refused or not
     * reached). A refill that read the server while one was still on its way
     * can't tell "no more matches" from "a page of jobs just swiped".
     */
    private val started = AtomicLong()
    private val landed = AtomicLong()

    /** The swipes made and not yet written, oldest first: what [saved] keeps. */
    private val unsent = mutableListOf<SavedSwipe>()
    private var resumed = false

    suspend fun load() {
        if (!resumed) {
            resumed = true
            resume()
        }
        refill(force = true)
    }

    /**
     * What a killed app left: Undo as it was, and the swipes it never heard
     * back on, sent again before the first deal (so none is dealt again). A
     * job that has an application by now keeps it: the swipe had arrived, or
     * the user changed the job on the website since. One
     * that still fails comes back on top, as any failed swipe does.
     */
    private suspend fun resume() {
        val deck = saved?.read() ?: return
        lastChange = deck.undo?.let { it.card to it.direction }
        _state.update { it.copy(undo = lastChange) }
        // As if it had been shown, as the iPhone app does: once Undo takes it
        // back, a refill must not deal it a second time.
        deck.undo?.let { undo -> lock.withLock { seen.add(undo.card.id) } }
        val swipes = deck.unsent
        if (swipes.isEmpty()) return
        lock.withLock { swipes.forEach { seen.add(it.card.id) } }
        unsent += swipes
        started.addAndGet(swipes.size.toLong())
        _state.update { it.copy(writing = it.writing + swipes.size) }
        var done = 0
        var sent = 0
        try {
            writes.withLock {
                for (entry in swipes) {
                    try {
                        if (write(entry, replayed = true)) sent++
                    } finally {
                        // Counted by write() itself, cancelled or not.
                        done++
                    }
                }
            }
        } finally {
            // Cancelled part way: the rest stay saved for the next launch, and stop counting as on their way.
            val left = swipes.size - done
            if (left > 0) {
                landed.addAndGet(left.toLong())
                _state.update { it.copy(writing = it.writing - left) }
            }
        }
        if (sent > 0) {
            val line = "Sent $sent ${if (sent == 1) "swipe" else "swipes"} from before."
            _state.update { it.copy(message = it.message ?: line) }
        }
    }

    /**
     * Sends one swipe (the caller holds [writes]). Once its write ends (taken,
     * refused or not reached) it is no longer unsent. Cancelled (the app
     * closed), it may never have left: it stays saved, to send at the next
     * launch. Answers whether it was sent and changed the job.
     */
    private suspend fun write(entry: SavedSwipe, replayed: Boolean = false): Boolean {
        var cancelled = false
        try {
            return send(entry.card, entry.direction, replayed)
        } catch (e: CancellationException) {
            cancelled = true
            throw e
        } finally {
            if (!cancelled) {
                val at = unsent.indexOfFirst { it === entry }
                if (at >= 0) unsent.removeAt(at)
            }
            keep()
            landed.incrementAndGet()
            _state.update { it.copy(writing = it.writing - 1) }
        }
    }

    private fun keep() = saved?.save(unsent, lastChange?.let { (card, direction) -> SavedSwipe(card, direction) })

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
        started.incrementAndGet()
        _state.update { it.copy(cards = it.cards.drop(1), undo = null, writing = it.writing + 1) }
        val entry = SavedSwipe(card, direction)
        unsent += entry
        keep()
        var waiting = true
        try {
            writes.withLock {
                waiting = false
                write(entry)
            }
        } finally {
            // Cancelled while it waited its turn: it never left, so it stays saved, and isn't on its way now.
            if (waiting) {
                keep()
                landed.incrementAndGet()
                _state.update { it.copy(writing = it.writing - 1) }
            }
        }
        if (_state.value.cards.size < refillBelow) refill(force = false)
    }

    private suspend fun send(card: JobCard, direction: Swipe, replayed: Boolean): Boolean {
        try {
            val kept = if (replayed) source.stage(card.id) else null
            val stage = kept ?: when (direction) {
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
            return changed && kept == null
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
        return false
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
            keep()
            _state.update {
                it.copy(
                    cards = listOf(card) + it.cards,
                    returns = it.returns + 1,
                    undo = null,
                    // An Undo kept from before a kill takes back a swipe this deck never counted.
                    queuedCount = (it.queuedCount - if (direction == Swipe.RIGHT) 1 else 0).coerceAtLeast(0),
                )
            }
        } catch (e: ApiException) {
            // A 409: the extension already started this job, so it stays.
            lastChange = null
            keep()
            _state.update { it.copy(undo = null, message = e.message) }
        } catch (e: IOException) {
            // The server wasn't reached, so nothing changed: Undo stays, to try again.
            _state.update { it.copy(message = UNREACHABLE) }
        }
    }

    fun clearMessage() = _state.update { it.copy(message = null) }

    private companion object {
        const val UNREACHABLE = Unreachable.MESSAGE
        const val NO_EXPERIENCE = "Add your experience in HireLoop first. Your matches are scored against it."
    }

    private fun putBack(card: JobCard, why: String?) =
        _state.update { it.copy(cards = listOf(card) + it.cards, returns = it.returns + 1, message = why, undo = lastChange) }

    private fun alreadyMessage(card: JobCard, stage: String) = when (stage) {
        Stages.QUEUED, Stages.NEEDS_YOU -> "${card.title} at ${card.company} is already in your queue."
        Stages.IN_PROGRESS -> "You started applying to ${card.title} at ${card.company}."
        Stages.SAVED -> "You saved ${card.title} at ${card.company}."
        Stages.SKIPPED -> "You skipped ${card.title} at ${card.company} before."
        else -> "You already applied to ${card.title} at ${card.company}."
    }

    private suspend fun refill(force: Boolean) = lock.withLock {
        // A refill asked for while another was dealing (two swipes landed close together) is
        // no longer needed once that one filled the deck. Reading again then would see only
        // the cards just dealt and mark the deck done while the server has more.
        if (!force && (_state.value.exhausted || _state.value.cards.size >= refillBelow)) return
        _state.update { it.copy(loading = true, exhausted = false) }
        try {
            val landedBefore = landed.get()
            val fresh = source.matches().filter { seen.add(it.id) }
            // A swipe on its way during the read is still a match on the server, so a page of
            // only shown cards may hide more. Not done: that swipe's landing refills again.
            val sure = started.get() == landedBefore
            _state.update {
                it.copy(
                    cards = it.cards + fresh,
                    loading = false,
                    exhausted = fresh.isEmpty() && sure,
                    loadError = null,
                )
            }
        } catch (e: ApiException) {
            failed(if (e.status == 404) NO_EXPERIENCE else e.message ?: UNREACHABLE)
        } catch (e: IOException) {
            // The empty deck's Check again button tries again (there is no pull to refresh).
            failed(UNREACHABLE)
        }
    }

    /** The snackbar says why once; the empty deck keeps saying it until a load works. */
    private fun failed(why: String) =
        _state.update { it.copy(loading = false, message = why, loadError = why) }
}
