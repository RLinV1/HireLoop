package io.github.rlinv1.hireloop.core

import kotlinx.serialization.Serializable

/** Where [SavedSwipes] keeps its text: the app's encrypted store, memory in tests. */
interface DeckStore {
    fun read(): String?
    fun write(text: String?)
}

class MemoryDeckStore(var text: String? = null) : DeckStore {
    override fun read() = text
    override fun write(text: String?) {
        this.text = text
    }
}

/** One swipe as the phone keeps it: the card as it was dealt, and which way. */
@Serializable
data class SavedSwipe(val card: JobCard, val direction: Swipe)

/** What outlives the app being killed: the swipes not yet written, oldest first, and what Undo takes back. */
@Serializable
data class SavedDeck(
    /** The server and applicant these belong to ([SavedSwipes.owner]). */
    val owner: String,
    val unsent: List<SavedSwipe> = emptyList(),
    val undo: SavedSwipe? = null,
)

/**
 * The deck's swipes on their way to the server and its last Undo, kept on
 * the phone so a kill in the background loses neither: [SwipeDeck] sends
 * the unsent ones again at its first load and offers Undo again.
 *
 * One account's: a saved deck of another server or applicant (the phone
 * signed in elsewhere) is dropped unread. [retire] at sign-out clears it and
 * stops a write still on its way from saving it again.
 */
class SavedSwipes(private val store: DeckStore, private val owner: String) {
    @Volatile
    private var retired = false

    /** The saved deck, if it is this account's; anything else is dropped. */
    fun read(): SavedDeck? {
        if (retired) return null
        val text = store.read() ?: return null
        val saved = try {
            HireLoopApi.JSON.decodeFromString(SavedDeck.serializer(), text)
        } catch (_: Exception) {
            null
        }
        if (saved?.owner != owner) {
            store.write(null)
            return null
        }
        return saved
    }

    fun save(unsent: List<SavedSwipe>, undo: SavedSwipe?) {
        if (retired) return
        store.write(
            if (unsent.isEmpty() && undo == null) {
                null
            } else {
                HireLoopApi.JSON.encodeToString(SavedDeck.serializer(), SavedDeck(owner, unsent.toList(), undo))
            },
        )
    }

    /** Signed out: the saved swipes go, and nothing saves them again. */
    fun retire() {
        retired = true
        store.write(null)
    }

    companion object {
        /** The owner for one applicant on one server. */
        fun owner(server: String, applicantId: String) = "$server $applicantId"
    }
}
