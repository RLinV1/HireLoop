package io.github.rlinv1.hireloop.core

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import java.io.IOException
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The server's settings; a read or a save can be held, as on a slow server. */
private class FakeSettings(var kept: AutoApplySettings = AutoApplySettings()) : AutoApplySource {
    var fail: IOException? = null
    var holdRead: CompletableDeferred<Unit>? = null
    var holdSave: CompletableDeferred<Unit>? = null
    val calls = mutableListOf<String>()

    override suspend fun read(): AutoApplySettings {
        calls += "read"
        val seen = kept
        holdRead?.let { holdRead = null; it.await() }
        fail?.let { throw it }
        // What the server had when the read reached it, as a real read on its way back.
        return seen
    }

    override suspend fun save(switch: AutoApplySwitch, on: Boolean): AutoApplySettings {
        calls += "save"
        holdSave?.let { holdSave = null; it.await() }
        fail?.let { throw it }
        kept = kept.with(switch, on)
        return kept
    }
}

class AutoApplyPanelTest {
    @Test
    fun eachSwitchMovesItsOwnSettingAndNoOther() {
        val start = AutoApplySettings()
        assertEquals(listOf(true, false, true), AutoApplySwitch.entries.map(start::isOn))
        for (switch in AutoApplySwitch.entries) {
            val moved = start.with(switch, !start.isOn(switch))
            assertEquals(listOf(switch), AutoApplySwitch.entries.filter { moved.isOn(it) != start.isOn(it) })
        }
    }

    @Test
    fun aSwitchSavesOverWhatTheServerHasNow() = runTest {
        val server = FakeSettings()
        val panel = AutoApplyPanel()
        panel.refresh(server)
        // Changed on the website since the tab opened.
        server.kept = server.kept.copy(submitWithoutReview = true)
        panel.set(server, AutoApplySwitch.CREATE_ACCOUNTS, false)
        assertEquals(AutoApplySettings(createAccountForMe = false, submitWithoutReview = true), server.kept)
        assertEquals(server.kept, panel.state.value.settings)
        assertFalse(panel.state.value.saving)
    }

    @Test
    fun aFailedSaveFlipsTheSwitchBackWithTheReason() = runTest {
        val server = FakeSettings()
        val panel = AutoApplyPanel()
        panel.refresh(server)
        server.fail = Unreachable(IOException("timeout"))
        panel.set(server, AutoApplySwitch.SUBMIT_FOR_ME, false)
        assertTrue(panel.state.value.settings!!.submitForMe)
        assertEquals(Unreachable.MESSAGE, panel.state.value.error)
        assertFalse(panel.state.value.saving)
    }

    @Test
    fun aReadThatStartedBeforeASaveCantFlipTheSwitchBack() = runTest {
        val server = FakeSettings()
        val panel = AutoApplyPanel()
        panel.refresh(server)
        // The tab opens again: a slow read leaves with the old value...
        val gate = CompletableDeferred<Unit>()
        server.holdRead = gate
        val read = launch { panel.refresh(server) }
        runCurrent()
        // ...and the switch is turned off before it comes back.
        panel.set(server, AutoApplySwitch.SUBMIT_FOR_ME, false)
        assertFalse(server.kept.submitForMe)
        gate.complete(Unit)
        read.join()
        assertFalse(panel.state.value.settings!!.submitForMe)
    }

    @Test
    fun aReadDuringASaveIsDropped() = runTest {
        val server = FakeSettings()
        val panel = AutoApplyPanel()
        panel.refresh(server)
        val slow = CompletableDeferred<Unit>()
        server.holdSave = slow
        val save = launch { panel.set(server, AutoApplySwitch.CREATE_ACCOUNTS, false) }
        runCurrent()
        assertTrue(panel.state.value.saving)
        // The server still has the old value: this read must not show it.
        panel.refresh(server)
        assertFalse(panel.state.value.settings!!.createAccountForMe)
        assertTrue(panel.state.value.saving)
        slow.complete(Unit)
        save.join()
        assertFalse(panel.state.value.settings!!.createAccountForMe)
        assertFalse(panel.state.value.saving)
    }

    @Test
    fun aSecondTapWhileSavingSendsNothing() = runTest {
        val server = FakeSettings()
        val panel = AutoApplyPanel()
        panel.refresh(server)
        val slow = CompletableDeferred<Unit>()
        server.holdSave = slow
        val first = launch { panel.set(server, AutoApplySwitch.CREATE_ACCOUNTS, false) }
        runCurrent()
        panel.set(server, AutoApplySwitch.SUBMIT_FOR_ME, false)
        slow.complete(Unit)
        first.join()
        assertEquals(listOf("read", "save"), server.calls)
        assertEquals(AutoApplySettings(createAccountForMe = false), server.kept)
    }

    @Test
    fun signingOutDropsASaveStillOnItsWay() = runTest {
        val server = FakeSettings()
        val panel = AutoApplyPanel()
        panel.refresh(server)
        val slow = CompletableDeferred<Unit>()
        server.holdSave = slow
        val save = launch { panel.set(server, AutoApplySwitch.CREATE_ACCOUNTS, false) }
        runCurrent()
        panel.clear()
        slow.complete(Unit)
        save.join()
        assertNull(panel.state.value.settings)
        assertFalse(panel.state.value.saving)
    }

    @Test
    fun onlyTheNewestReadShows() = runTest {
        val server = FakeSettings()
        val panel = AutoApplyPanel()
        val gate = CompletableDeferred<Unit>()
        server.holdRead = gate
        val old = launch { panel.refresh(server) }
        runCurrent()
        // Changed on the website; a second read (the tab opened again) sees it.
        server.kept = server.kept.copy(createAccountForMe = false)
        panel.refresh(server)
        assertFalse(panel.state.value.settings!!.createAccountForMe)
        // The older read, with the old value, ends last: it is dropped.
        gate.complete(Unit)
        old.join()
        assertFalse(panel.state.value.settings!!.createAccountForMe)
    }

    @Test
    fun anOlderReadsFailureDoesntShowOverANewerAnswer() = runTest {
        val server = FakeSettings()
        val panel = AutoApplyPanel()
        val gate = CompletableDeferred<Unit>()
        server.holdRead = gate
        val old = launch { panel.refresh(server) }
        runCurrent()
        panel.refresh(server)
        server.fail = Unreachable(IOException("timeout"))
        gate.complete(Unit)
        old.join()
        assertNull(panel.state.value.error)
        assertEquals(AutoApplySettings(), panel.state.value.settings)
    }

    @Test
    fun signingOutDropsAReadStillOnItsWay() = runTest {
        val server = FakeSettings()
        val panel = AutoApplyPanel()
        val gate = CompletableDeferred<Unit>()
        server.holdRead = gate
        val read = launch { panel.refresh(server) }
        runCurrent()
        panel.clear()
        gate.complete(Unit)
        read.join()
        assertNull(panel.state.value.settings)
    }

    @Test
    fun nothingToSaveBeforeTheFirstRead() = runTest {
        val server = FakeSettings()
        val panel = AutoApplyPanel()
        panel.set(server, AutoApplySwitch.SUBMIT_FOR_ME, false)
        assertEquals(emptyList(), server.calls)
        assertNull(panel.state.value.settings)
    }

    @Test
    fun anOlderServerSaysToUpdateIt() = runTest {
        val server = FakeSettings()
        server.fail = ApiException(404, "Not Found")
        val panel = AutoApplyPanel()
        panel.refresh(server)
        assertNull(panel.state.value.settings)
        assertEquals(OLD_SERVER, panel.state.value.error)
    }
}
