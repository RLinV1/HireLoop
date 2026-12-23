package io.github.rlinv1.hireloop.android.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Info
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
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

@Composable
private fun SignedIn(model: AppViewModel, screen: Screen.SignedIn) {
    // HireLoop (the whole website), Swipe, Statistics.
    var tab by rememberSaveable { mutableIntStateOf(0) }
    // One in-app view for as long as this screen lives, so a tab change keeps its page.
    val web = remember { WebHolder() }
    // Back on Swipe or Statistics goes to the HireLoop tab first, as in most tabbed apps; the
    // HireLoop tab's own Back steps through the website's pages (WebScreen) before the app closes.
    BackHandler(enabled = tab != 0) { tab = 0 }
    // Leaving the signed-in screen (Sign out, a session that ended) ends the view too, with its
    // history of the website's pages. A rotation keeps this screen (configChanges), so it stays then.
    DisposableEffect(web) {
        onDispose {
            web.view?.apply {
                stopLoading()
                destroy()
            }
            web.view = null
        }
    }
    Scaffold(
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = tab == 0,
                    onClick = { tab = 0 },
                    icon = { Icon(Icons.Filled.Home, contentDescription = null) },
                    label = { Text("HireLoop") },
                )
                NavigationBarItem(
                    selected = tab == 1,
                    onClick = { tab = 1 },
                    icon = { Icon(Icons.Filled.Favorite, contentDescription = null) },
                    label = { Text("Swipe") },
                )
                NavigationBarItem(
                    selected = tab == 2,
                    onClick = {
                        tab = 2
                        model.refreshStats()
                    },
                    icon = { Icon(Icons.Filled.Info, contentDescription = null) },
                    label = { Text("Statistics") },
                )
            }
        },
    ) { padding ->
        Box(Modifier.padding(padding)) {
            val deck = model.deck
            when {
                tab == 0 -> WebScreen(model, web)
                tab == 1 && deck != null -> SwipeScreen(model, deck)
                else -> StatsScreen(model, screen.account)
            }
        }
    }
}
