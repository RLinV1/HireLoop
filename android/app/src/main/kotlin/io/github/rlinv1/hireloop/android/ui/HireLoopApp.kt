package io.github.rlinv1.hireloop.android.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.github.rlinv1.hireloop.android.AppViewModel
import io.github.rlinv1.hireloop.android.Screen

@Composable
fun HireLoopApp(model: AppViewModel) {
    val screen by model.screen.collectAsStateWithLifecycle()
    when (val s = screen) {
        Screen.Starting -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        Screen.SignIn -> SignInScreen(model)
        is Screen.Offline -> OfflineScreen(model, s.why)
        is Screen.SignedIn -> SignedIn(model, s)
    }
}

/** The four tabs, in bar order. Swipe is the first and opens at sign-in. */
private enum class Tab(val label: String) { SWIPE("Swipe"), AUTO_APPLY("Auto Apply"), DOCUMENTS("Documents"), PROFILE("Profile") }

@Composable
private fun SignedIn(model: AppViewModel, screen: Screen.SignedIn) {
    // Swipe is the main screen (Raymond, 2026-12-23: "the swipe is default on the mobile app and is
    // the main screen"); the bottom tabs are how the user moves between views.
    var tab by rememberSaveable { mutableStateOf(Tab.SWIPE) }
    // One in-app view for each website tab, for as long as this screen lives, so a tab change keeps its page.
    val documents = remember { WebHolder() }
    val profile = remember { WebHolder() }
    // Back on another tab goes to Swipe first, as in most tabbed apps; a website tab's own Back
    // steps through its pages (WebScreen) before that.
    BackHandler(enabled = tab != Tab.SWIPE) { tab = Tab.SWIPE }
    // Back in front after the app was out of sight (perhaps for hours): an empty deck looks for
    // new matches and the Auto Apply tab reads its numbers again. ON_START also comes when this
    // screen first shows; that one is skipped, since sign-in has just loaded both.
    var wasStopped by remember { mutableStateOf(false) }
    SideEffect { model.autoApplyShowing = tab == Tab.AUTO_APPLY }
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { wasStopped = true }
    LifecycleEventEffect(Lifecycle.Event.ON_START) {
        if (wasStopped) {
            wasStopped = false
            model.cameBack()
        }
    }
    // Leaving the signed-in screen (Sign out, a session that ended) ends the views too, with their
    // history of the website's pages. A rotation keeps this screen (configChanges), so they stay then.
    DisposableEffect(documents, profile) {
        onDispose {
            for (holder in listOf(documents, profile)) {
                holder.view?.apply {
                    stopLoading()
                    destroy()
                }
                holder.view = null
            }
        }
    }
    Scaffold(
        bottomBar = {
            NavigationBar {
                for (each in Tab.entries) {
                    NavigationBarItem(
                        selected = tab == each,
                        onClick = {
                            tab = each
                            if (each == Tab.AUTO_APPLY) {
                                model.refreshStats()
                                model.refreshAutoApply()
                            }
                        },
                        icon = { Icon(iconOf(each), contentDescription = null) },
                        label = { Text(each.label) },
                    )
                }
            }
        },
    ) { padding ->
        Box(Modifier.padding(padding)) {
            when (tab) {
                Tab.SWIPE -> model.deck?.let { SwipeScreen(model, it) }
                    ?: Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
                Tab.AUTO_APPLY -> AutoApplyScreen(model)
                Tab.DOCUMENTS -> WebScreen(model, documents, "/resumes")
                Tab.PROFILE -> ProfileScreen(model, screen.account, profile)
            }
        }
    }
}

private fun iconOf(tab: Tab): ImageVector = when (tab) {
    Tab.SWIPE -> Icons.Filled.Favorite
    Tab.AUTO_APPLY -> Icons.Filled.CheckCircle
    Tab.DOCUMENTS -> Icons.Filled.Edit
    Tab.PROFILE -> Icons.Filled.Person
}
