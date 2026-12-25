package io.github.rlinv1.hireloop.android.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.github.rlinv1.hireloop.android.AppViewModel
import io.github.rlinv1.hireloop.core.Account

/**
 * The Profile tab: who is signed in and Sign out on one line, then the
 * website's own Profile page in an in-app view.
 */
@Composable
fun ProfileScreen(model: AppViewModel, account: Account, holder: WebHolder) {
    val signingOut by model.signingOut.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(
                "Signed in as ${account.email}",
                color = Brand.Muted,
                style = MaterialTheme.typography.bodySmall,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            TextButton(onClick = { model.signOut() }, enabled = !signingOut) {
                Text(if (signingOut) "Signing out…" else "Sign out")
            }
        }
        HorizontalDivider()
        Box(Modifier.weight(1f)) { WebScreen(model, holder, "/profile") }
    }
}
