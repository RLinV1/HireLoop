package io.github.rlinv1.hireloop.core

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.io.IOException

/** What the Auto Apply tab needs from the server; [HireLoopApi] behind it in the app, a fake in tests. */
interface AutoApplySource {
    suspend fun read(): AutoApplySettings
    suspend fun save(settings: AutoApplySettings): AutoApplySettings
}

fun HireLoopApi.autoApplySource(applicantId: String) = object : AutoApplySource {
    override suspend fun read() = autoApplySettings(applicantId)
    override suspend fun save(settings: AutoApplySettings) = saveAutoApplySettings(applicantId, settings)
}

/** Auto Apply's settings as the server keeps them; null until read. A save in flight shows as [saving]. */
data class AutoApplyState(
    val settings: AutoApplySettings? = null,
    val saving: Boolean = false,
    val error: String? = null,
)

const val OLD_SERVER = "Your HireLoop server doesn't have these settings yet. Update it to change them here."

/** What the Auto Apply tab says when a read or save fails: an older server has no settings to read. */
fun autoApplyError(e: IOException, fallback: String): String =
    if (e.olderServer) OLD_SERVER else e.message ?: fallback

/**
 * The Auto Apply tab's two switches (the website's Settings > Auto Apply).
 * A switch flips at once and goes back if the save fails. One save at a
 * time: a second tap while one is on its way changes nothing. A read that
 * overlapped a save (it may have reached the server before the save did)
 * is dropped, so it can't flip a switch back to the old value, and so is a
 * read that a newer read overtook (as iOS's `AutoApplyPanel`).
 *
 * Called from one thread (the app's main thread), as [SwipeDeck] is.
 */
class AutoApplyPanel {
    private val _state = MutableStateFlow(AutoApplyState())
    val state: StateFlow<AutoApplyState> = _state.asStateFlow()

    /** Moves when a save starts and ends, and on [clear]: a read that saw it move is stale. */
    private var version = 0
    /** Numbers the reads, so only the newest one's answer shows. */
    private var reads = 0

    suspend fun refresh(source: AutoApplySource) {
        val read = ++reads
        val started = version
        try {
            val settings = source.read()
            if (current(read, started)) _state.value = AutoApplyState(settings = settings)
        } catch (e: IOException) {
            if (current(read, started)) {
                _state.update { it.copy(error = autoApplyError(e, "Couldn't load your Auto Apply settings.")) }
            }
        }
    }

    private fun current(read: Int, started: Int) = read == reads && version == started && !_state.value.saving

    /**
     * Saves one switch. The server takes the whole object, so this reads it
     * first: a change made on the website since the tab opened is kept.
     */
    suspend fun set(source: AutoApplySource, change: (AutoApplySettings) -> AutoApplySettings) {
        val now = _state.value
        val shown = now.settings ?: return
        if (now.saving) return
        val started = ++version
        _state.value = AutoApplyState(settings = change(shown), saving = true)
        val next = try {
            AutoApplyState(settings = source.save(change(source.read())))
        } catch (e: IOException) {
            AutoApplyState(settings = shown, error = autoApplyError(e, "Couldn't save that."))
        }
        // A sign-out while it was on its way cleared the tab: the answer belongs to no one now.
        if (version != started) return
        version++
        _state.value = next
    }

    /** Signed out: nothing shown, and anything still on its way is dropped. */
    fun clear() {
        version++
        reads++
        _state.value = AutoApplyState()
    }
}
