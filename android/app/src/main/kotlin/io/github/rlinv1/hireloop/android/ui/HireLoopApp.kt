package io.github.rlinv1.hireloop.android.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Info
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
        is Screen.SignedIn -> SignedIn(model, s)
    }
}

@Composable
private fun SignedIn(model: AppViewModel, screen: Screen.SignedIn) {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    Scaffold(
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = tab == 0,
                    onClick = { tab = 0 },
                    icon = { Icon(Icons.Filled.Favorite, contentDescription = null) },
                    label = { Text("Swipe") },
                )
                NavigationBarItem(
                    selected = tab == 1,
                    onClick = {
                        tab = 1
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
            if (tab == 0 && deck != null) {
                SwipeScreen(model, deck)
            } else {
                StatsScreen(model, screen.account)
            }
        }
    }
}
